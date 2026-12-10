import assert from "node:assert/strict";
import http from "node:http";
import { auditPricingStrategy, compareAllRails } from "../src/rails.js";
import { routeRequest } from "../src/router.js";
import { extractUsdcTransferToRecipient, issueLicenseToken, verifyLicenseToken } from "../src/txVerifier.js";
import { EVM_PAYMENT_CHAINS, PAY_TO_ADDRESS } from "../src/config.js";

async function runTests() {
  console.log("1) Unit test: Payment rail fee math & audit...");
  const cmp = compareAllRails({ ticketUsd: 19, monthlyOrders: 100, intlSharePct: 60, fxSharePct: 35, disputeRatePct: 1.0 });
  assert.equal(cmp.rails.length, 7);
  assert.equal(cmp.bestRail, "usdc_base");
  assert.equal(cmp.worstRail, "gumroad");
  assert.ok(cmp.annualSavingsBestVsWorstUsd > 2500, "Expected >$2500/yr savings USDC vs Gumroad");

  const audit = auditPricingStrategy({ ticketUsd: 5, monthlyOrders: 200, intlSharePct: 70, fxSharePct: 40, disputeRatePct: 1.0 });
  assert.ok(audit.recommendations.length >= 2);
  assert.ok(audit.hybridStackSimulation.annualGainVsGumroadUsd > 0);

  console.log("2) Unit test: ERC-20 USDC Transfer log parser & HMAC License round-trip...");
  const paddedTo = "0x000000000000000000000000" + PAY_TO_ADDRESS.toLowerCase().slice(2);
  const paddedFrom = "0x0000000000000000000000001111111111111111111111111111111111111111";
  const amountHex = "0x" + (19n * 1_000_000n).toString(16).padStart(64, "0");
  const mockReceipt = {
    status: "0x1",
    logs: [
      {
        address: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
        topics: [
          "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
          paddedFrom,
          paddedTo,
        ],
        data: amountHex,
      },
    ],
  };
  const parsed = extractUsdcTransferToRecipient(mockReceipt, "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", PAY_TO_ADDRESS, 6);
  assert.equal(parsed.matched, true);
  assert.equal(parsed.amountUsdc, 19);

  const arbUsdtReceipt = {
    status: "0x1",
    logs: [
      {
        address: EVM_PAYMENT_CHAINS.arbitrum.tokens.USDT.address,
        topics: [
          "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
          paddedFrom,
          paddedTo,
        ],
        data: amountHex,
      },
    ],
  };
  const parsedArb = extractUsdcTransferToRecipient(arbUsdtReceipt, EVM_PAYMENT_CHAINS.arbitrum.tokens, PAY_TO_ADDRESS, 6);
  assert.equal(parsedArb.matched, true);
  assert.equal(parsedArb.symbol, "USDT");
  assert.equal(parsedArb.amountUsdc, 19);

  const token = issueLicenseToken({
    payer: parsed.sender,
    chain: "base",
    txHash: "0x" + "a".repeat(64),
    amountUsdc: 19,
  });
  const verified = verifyLicenseToken(token);
  assert.equal(verified.valid, true);
  assert.equal(verified.payload.amountUsdc, 19);
  assert.equal(verifyLicenseToken(token + "tamper").valid, false);

  console.log("3) Integration test: Boot local HTTP server & verify all routes...");
  const server = http.createServer((req, res) => routeRequest(req, res));
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    const home = await fetch(`${base}/`);
    assert.equal(home.status, 200);
    const homeHtml = await home.text();
    assert.ok(homeHtml.includes("PayRail Radar"));

    const seo = await fetch(`${base}/compare/stripe-vs-paddle`);
    assert.equal(seo.status, 200);
    const seoHtml = await seo.text();
    assert.ok(seoHtml.includes("FAQPage"));

    const sitemap = await fetch(`${base}/sitemap.xml`);
    assert.equal(sitemap.status, 200);
    assert.ok((await sitemap.text()).includes("/compare/stripe-vs-paddle"));

    const cmpRes = await fetch(`${base}/api/compare?ticketUsd=29&monthlyOrders=100`);
    assert.equal(cmpRes.status, 200);
    const cmpJson = await cmpRes.json();
    assert.equal(cmpJson.grossMonthlyUsd, 2900);

    const paid402 = await fetch(`${base}/api/pricing-audit?ticketUsd=29&monthlyOrders=100`);
    assert.equal(paid402.status, 402);
    assert.ok(paid402.headers.get("payment-required"));
    const body402 = await paid402.json();
    assert.equal(body402.x402Version, 2);
    assert.ok(body402.extensions?.bazaar?.discoverable);

    const badTx = await fetch(`${base}/api/verify-tx`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chain: "base", txHash: "not-a-hash" }),
    });
    assert.equal(badTx.status, 400);

    const mcpInit = await fetch(`${base}/mcp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} }),
    });
    assert.equal(mcpInit.status, 200);
    const mcpInitJson = await mcpInit.json();
    assert.equal(mcpInitJson.result.serverInfo.name, "payrail-radar");

    const mcpCall = await fetch(`${base}/mcp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 2,
        method: "tools/call",
        params: { name: "compare_payment_rails", arguments: { ticketUsd: 19, monthlyOrders: 150 } },
      }),
    });
    assert.equal(mcpCall.status, 200);
    const mcpCallJson = await mcpCall.json();
    assert.equal(mcpCallJson.result.structuredContent.bestRail, "usdc_base");

    console.log("ALL PAYRAIL-RADAR TESTS PASSED!");
  } finally {
    server.close();
  }
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
