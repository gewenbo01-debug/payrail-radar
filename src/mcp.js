/**
 * Streamable HTTP MCP Server (JSON-RPC 2.0) for PayRail Radar.
 */

import { PRICING, SERVICE_ID, SERVICE_VERSION } from "./config.js";
import { auditPricingStrategy, compareAllRails } from "./rails.js";
import { buildPaymentRequiredBody, extractPaymentHeader, verifyAndSettleX402 } from "./x402.js";

export const MCP_TOOLS = [
  {
    name: "compare_payment_rails",
    description:
      "FREE. Compare net take-home revenue, effective fee rates, VAT handling, and freeze risk across Stripe, Paddle, Lemon Squeezy, Gumroad, PayPal, WeChat/Alipay, and Base/Polygon USDC.",
    inputSchema: {
      type: "object",
      properties: {
        ticketUsd: { type: "number", description: "Order price in USD (default 19)" },
        monthlyOrders: { type: "integer", description: "Monthly orders (default 100)" },
        intlSharePct: { type: "number", description: "International buyers percentage 0-100 (default 60)" },
        fxSharePct: { type: "number", description: "FX conversion percentage 0-100 (default 35)" },
        disputeRatePct: { type: "number", description: "Dispute/chargeback rate percentage (default 1.0)" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "audit_checkout_economics",
    description:
      "PAID ($0.005 USDC on Base via x402). Run a full SaaS/AI pricing & checkout stack audit with actionable margin-recovery findings and hybrid stack savings.",
    inputSchema: {
      type: "object",
      properties: {
        ticketUsd: { type: "number", description: "Order price in USD" },
        monthlyOrders: { type: "integer", description: "Monthly orders" },
        intlSharePct: { type: "number", description: "International buyers percentage 0-100" },
        fxSharePct: { type: "number", description: "FX conversion percentage 0-100" },
        disputeRatePct: { type: "number", description: "Dispute rate percentage" },
      },
      required: ["ticketUsd", "monthlyOrders"],
      additionalProperties: false,
    },
  },
];

function okJsonRpc(id, result) {
  return { status: 200, body: { jsonrpc: "2.0", id: id ?? null, result } };
}

function errJsonRpc(id, code, message, data = undefined, httpStatus = 200) {
  return {
    status: httpStatus,
    body: {
      jsonrpc: "2.0",
      id: id ?? null,
      error: { code, message, ...(data !== undefined ? { data } : {}) },
    },
  };
}

export async function handleMcpRequest({ body, headers, baseUrl }) {
  if (!body || typeof body !== "object" || body.jsonrpc !== "2.0" || !body.method) {
    return errJsonRpc(body?.id, -32600, "Invalid JSON-RPC 2.0 Request", undefined, 400);
  }

  const { id, method, params } = body;

  if (method === "initialize") {
    return okJsonRpc(id, {
      protocolVersion: "2024-11-05",
      capabilities: { tools: { listChanged: false } },
      serverInfo: { name: SERVICE_ID, version: SERVICE_VERSION },
    });
  }

  if (method === "notifications/initialized" || method === "ping") {
    return okJsonRpc(id, {});
  }

  if (method === "tools/list") {
    return okJsonRpc(id, { tools: MCP_TOOLS });
  }

  if (method === "tools/call") {
    const toolName = params?.name;
    const args = params?.arguments || {};
    const meta = params?._meta || null;

    if (toolName === "compare_payment_rails") {
      const data = compareAllRails(args);
      return okJsonRpc(id, {
        content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
        structuredContent: data,
      });
    }

    if (toolName === "audit_checkout_economics") {
      const resourceUrl = `${baseUrl}/api/pricing-audit`;
      const paymentPayload = extractPaymentHeader(headers, meta);
      if (!paymentPayload) {
        const reqBody = buildPaymentRequiredBody({
          amountAtomic: PRICING.pricingAuditAtomic,
          resourceUrl,
          description: "SaaS checkout & payment rail margin audit",
        });
        return errJsonRpc(id, 402, "Payment Required ($0.005 USDC on Base via x402)", reqBody, 200);
      }
      const settled = await verifyAndSettleX402({
        paymentPayload,
        amountAtomic: PRICING.pricingAuditAtomic,
        resourceUrl,
        description: "SaaS checkout & payment rail margin audit",
      });
      if (!settled.ok) {
        return errJsonRpc(id, 402, "x402 Payment verification failed", settled, 200);
      }
      const data = auditPricingStrategy(args);
      return okJsonRpc(id, {
        content: [{ type: "text", text: JSON.stringify({ ...data, x402_settlement: settled.settlement }, null, 2) }],
        structuredContent: { ...data, x402_settlement: settled.settlement },
      });
    }

    return errJsonRpc(id, -32601, `Unknown tool: ${toolName}`);
  }

  return errJsonRpc(id, -32601, `Method not found: ${method}`);
}
