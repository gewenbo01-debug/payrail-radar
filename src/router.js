/**
 * Unified HTTP Router for Vercel Serverless and Local Node HTTP server.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PRICING, SERVICE_NAME, SERVICE_VERSION } from "./config.js";
import {
  buildLlmsTxt,
  buildOpenApiSpec,
  buildRobotsTxt,
  buildSitemapXml,
  buildX402Catalog,
} from "./discovery.js";
import { handleMcpRequest } from "./mcp.js";
import { renderComparisonPage, renderHomePage } from "./pages.js";
import { auditPricingStrategy, compareAllRails } from "./rails.js";
import { verifyLicenseToken, verifyOnChainUsdcOrder } from "./txVerifier.js";
import {
  buildPaymentRequiredBody,
  encodeBase64Json,
  extractPaymentHeader,
  verifyAndSettleX402,
} from "./x402.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ICON_PATH = path.resolve(__dirname, "../public/icon.svg");

function corsHeaders(extra = {}) {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, PAYMENT-SIGNATURE, X-PAYMENT, Authorization",
    "Access-Control-Expose-Headers": "PAYMENT-REQUIRED, PAYMENT-RESPONSE, X-PAYMENT-RESPONSE",
    ...extra,
  };
}

function sendJson(res, statusCode, data, extraHeaders = {}) {
  res.writeHead(statusCode, corsHeaders({ "Content-Type": "application/json; charset=utf-8", ...extraHeaders }));
  res.end(JSON.stringify(data, null, 2));
}

function sendText(res, statusCode, text, contentType = "text/plain; charset=utf-8") {
  res.writeHead(statusCode, corsHeaders({ "Content-Type": contentType }));
  res.end(text);
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) return {};
  return JSON.parse(raw);
}

function getBaseUrl(req) {
  const proto = req.headers["x-forwarded-proto"] || "http";
  const host = req.headers["x-forwarded-host"] || req.headers.host || "localhost:3404";
  return `${proto}://${host}`;
}

export async function routeRequest(req, res) {
  if (req.method === "OPTIONS") {
    res.writeHead(204, corsHeaders());
    return res.end();
  }

  const baseUrl = getBaseUrl(req);
  const urlObj = new URL(req.url, baseUrl);
  const pathname = urlObj.pathname;
  const query = Object.fromEntries(urlObj.searchParams.entries());

  if (pathname === "/icon.svg" && req.method === "GET") {
    const svg = fs.readFileSync(ICON_PATH, "utf8");
    return sendText(res, 200, svg, "image/svg+xml; charset=utf-8");
  }

  if (pathname === "/api/health" && req.method === "GET") {
    return sendJson(res, 200, { ok: true, service: SERVICE_NAME, version: SERVICE_VERSION });
  }

  if (pathname === "/.well-known/x402.json" || pathname === "/.well-known/x402" || pathname === "/api/x402/catalog") {
    return sendJson(res, 200, buildX402Catalog(baseUrl));
  }

  if (pathname === "/openapi.json") {
    return sendJson(res, 200, buildOpenApiSpec(baseUrl));
  }

  if (pathname === "/llms.txt") {
    return sendText(res, 200, buildLlmsTxt(baseUrl), "text/plain; charset=utf-8");
  }

  if (pathname === "/robots.txt") {
    return sendText(res, 200, buildRobotsTxt(baseUrl), "text/plain; charset=utf-8");
  }

  if (pathname === "/sitemap.xml") {
    return sendText(res, 200, buildSitemapXml(baseUrl), "application/xml; charset=utf-8");
  }

  if (pathname === "/api/compare" && req.method === "GET") {
    return sendJson(res, 200, compareAllRails(query));
  }

  if (pathname === "/api/pricing-audit" && req.method === "GET") {
    const resourceUrl = `${baseUrl}${pathname}`;
    const paymentPayload = extractPaymentHeader(req.headers);
    const description = "Full SaaS & AI builder payment rail audit with hybrid margin simulation ($0.005 Base USDC).";
    if (!paymentPayload) {
      const body = buildPaymentRequiredBody({
        amountAtomic: PRICING.pricingAuditAtomic,
        resourceUrl,
        description,
      });
      return sendJson(res, 402, body, { "PAYMENT-REQUIRED": encodeBase64Json(body) });
    }
    const settled = await verifyAndSettleX402({
      paymentPayload,
      amountAtomic: PRICING.pricingAuditAtomic,
      resourceUrl,
      description,
    });
    if (!settled.ok) {
      const body = {
        ...buildPaymentRequiredBody({ amountAtomic: PRICING.pricingAuditAtomic, resourceUrl, description }),
        verificationFailedReason: settled.reason,
        verificationDetail: settled.detail || null,
      };
      return sendJson(res, 402, body, { "PAYMENT-REQUIRED": encodeBase64Json(body) });
    }
    const audit = auditPricingStrategy(query);
    const receiptHeader = encodeBase64Json({ success: true, payer: settled.payer, settlement: settled.settlement });
    return sendJson(
      res,
      200,
      { ...audit, x402_settlement: settled.settlement },
      { "PAYMENT-RESPONSE": receiptHeader, "X-PAYMENT-RESPONSE": receiptHeader }
    );
  }

  if (pathname === "/api/verify-tx" && req.method === "POST") {
    let body = {};
    try {
      body = await readJsonBody(req);
    } catch {
      return sendJson(res, 400, { ok: false, reason: "invalid_json_body" });
    }
    const result = await verifyOnChainUsdcOrder({
      chain: body.chain || "base",
      txHash: body.txHash,
      minUsdc: PRICING.proKitUsd,
    });
    return sendJson(res, result.status || 400, result);
  }

  if (pathname === "/api/verify-license" && req.method === "POST") {
    let body = {};
    try {
      body = await readJsonBody(req);
    } catch {
      return sendJson(res, 400, { valid: false, reason: "invalid_json_body" });
    }
    const verified = verifyLicenseToken(body.licenseKey || body.token);
    return sendJson(res, verified.valid ? 200 : 400, verified);
  }

  if (pathname === "/mcp" && req.method === "POST") {
    let body = null;
    try {
      body = await readJsonBody(req);
    } catch {
      return sendJson(res, 400, { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } });
    }
    const out = await handleMcpRequest({ body, headers: req.headers, baseUrl });
    return sendJson(res, out.status, out.body);
  }

  if (pathname.startsWith("/compare/") && req.method === "GET") {
    const slug = pathname.replace("/compare/", "").replace(/\/+$/, "");
    const html = renderComparisonPage(slug, baseUrl);
    if (!html) return sendText(res, 404, "Comparison page not found");
    return sendText(res, 200, html, "text/html; charset=utf-8");
  }

  if (pathname === "/" && req.method === "GET") {
    return sendText(res, 200, renderHomePage(baseUrl), "text/html; charset=utf-8");
  }

  return sendJson(res, 404, { error: "not_found", path: pathname });
}
