/**
 * Machine Discovery & Programmatic SEO Metadata:
 * /.well-known/x402.json, /openapi.json, /llms.txt, /robots.txt, /sitemap.xml
 */

import {
  BASE_USDC_ADDRESS,
  ENS_NAME,
  PAYMENT_PORTAL,
  PAYPAL_ME,
  PAY_TO_ADDRESS,
  PRICING,
  SERVICE_NAME,
  SERVICE_VERSION,
} from "./config.js";
import { COMPARISON_PAGES } from "./rails.js";

export function buildX402Catalog(baseUrl) {
  return {
    version: 2,
    service: SERVICE_NAME,
    description:
      "Indie SaaS & AI Builder Payment Rail Fee Calculator, Programmatic MoR Comparator, On-Chain USDC License Verifier & x402 Pricing Auditor.",
    wallet: PAY_TO_ADDRESS,
    ens: ENS_NAME,
    human_payment_portal: PAYMENT_PORTAL,
    paypal: PAYPAL_ME,
    mcp_endpoint: `${baseUrl}/mcp`,
    resources: [`${baseUrl}/api/pricing-audit`],
    endpoints: [
      {
        path: "/api/compare",
        method: "GET",
        pricing: "free",
        description: "Compare net take-home across Stripe, Paddle, Lemon Squeezy, Gumroad, PayPal, WeChat/Alipay, and Base USDC.",
      },
      {
        path: "/api/pricing-audit",
        method: "GET",
        pricing: {
          scheme: "exact",
          network: "eip155:8453",
          asset: BASE_USDC_ADDRESS,
          amountAtomic: PRICING.pricingAuditAtomic,
          amountUsd: "0.005",
          payTo: PAY_TO_ADDRESS,
        },
        description: "Full SaaS checkout & pricing optimization audit with hybrid stack simulation and actionable recommendations.",
      },
      {
        path: "/api/verify-tx",
        method: "POST",
        pricing: "free",
        description: "Verify a Base/Polygon/Ethereum $19+ USDC payment txHash on-chain and issue a signed PAYRAIL-PRO license token.",
      },
    ],
  };
}

export function buildOpenApiSpec(baseUrl) {
  return {
    openapi: "3.1.0",
    info: {
      title: `${SERVICE_NAME} API`,
      version: SERVICE_VERSION,
      description: "Payment Rail Fee Calculator, On-Chain USDC Order Verifier, and x402 SaaS Pricing Audit API.",
    },
    servers: [{ url: baseUrl }],
    paths: {
      "/api/health": {
        get: { summary: "Health check", responses: { 200: { description: "OK" } } },
      },
      "/api/compare": {
        get: {
          summary: "Free payment rail fee comparison",
          parameters: [
            { name: "ticketUsd", in: "query", schema: { type: "number", default: 19 } },
            { name: "monthlyOrders", in: "query", schema: { type: "integer", default: 100 } },
            { name: "intlSharePct", in: "query", schema: { type: "number", default: 60 } },
            { name: "fxSharePct", in: "query", schema: { type: "number", default: 35 } },
            { name: "disputeRatePct", in: "query", schema: { type: "number", default: 1.0 } },
          ],
          responses: { 200: { description: "Net revenue breakdown across 7 rails" } },
        },
      },
      "/api/pricing-audit": {
        get: {
          summary: "Paid x402 SaaS checkout & pricing strategy audit ($0.005 Base USDC)",
          "x-payment-info": {
            protocols: ["x402"],
            pricingMode: "fixed",
            price: "0.005",
            currency: "USDC",
            network: "eip155:8453",
          },
          parameters: [
            { name: "ticketUsd", in: "query", schema: { type: "number", default: 29 } },
            { name: "monthlyOrders", in: "query", schema: { type: "integer", default: 150 } },
            { name: "intlSharePct", in: "query", schema: { type: "number", default: 65 } },
          ],
          responses: {
            200: { description: "Pricing audit report + hybrid simulation" },
            402: { description: "x402 Payment Required" },
          },
        },
      },
      "/api/verify-tx": {
        post: {
          summary: "Verify on-chain Base/Polygon/Ethereum USDC payment ($19+) and mint signed commercial license token",
          responses: {
            200: { description: "Signed PAYRAIL-PRO license token" },
            402: { description: "No matching USDC transfer >= $19" },
          },
        },
      },
    },
  };
}

export function buildLlmsTxt(baseUrl) {
  const compareLinks = Object.keys(COMPARISON_PAGES)
    .map((slug) => `- ${baseUrl}/compare/${slug}`)
    .join("\n");
  return `# ${SERVICE_NAME}
> Indie SaaS & AI Builder Payment Rail Fee Calculator, MoR Comparator & Sovereign Checkout Verifier.

## Live Endpoints
- Interactive Calculator: ${baseUrl}/
- Free Rail Comparison JSON: ${baseUrl}/api/compare?ticketUsd=19&monthlyOrders=100
- Paid x402 Pricing Audit ($0.005 Base USDC): ${baseUrl}/api/pricing-audit
- Remote MCP Endpoint (Streamable HTTP): ${baseUrl}/mcp
- On-Chain USDC License Verifier: POST ${baseUrl}/api/verify-tx
- Direct Pro Checkout ($19 / ¥138): ${PAYMENT_PORTAL} | ${PAYPAL_ME}

## Programmatic Comparison Pages
${compareLinks}
`;
}

export function buildRobotsTxt(baseUrl) {
  return `User-agent: *\nAllow: /\n\nSitemap: ${baseUrl}/sitemap.xml\n`;
}

export function buildSitemapXml(baseUrl) {
  const urls = ["/", ...Object.keys(COMPARISON_PAGES).map((s) => `/compare/${s}`)];
  const entries = urls
    .map(
      (u) => `  <url>
    <loc>${baseUrl}${u}</loc>
    <changefreq>weekly</changefreq>
    <priority>${u === "/" ? "1.0" : "0.8"}</priority>
  </url>`
    )
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries}
</urlset>`;
}
