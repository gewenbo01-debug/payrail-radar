/**
 * Real On-Chain EVM USDC Transfer Receipt Verifier + HMAC-SHA256 Commercial License Issuer.
 * Verifies ERC-20 Transfer(address,address,uint256) logs on Base / Polygon / Ethereum mainnet.
 */

import crypto from "node:crypto";
import { EVM_USDC_CHAINS, LICENSE_SIGNING_SECRET, PAY_TO_ADDRESS, PRICING } from "./config.js";

const TRANSFER_TOPIC = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";

export function isValidTxHash(hash) {
  return typeof hash === "string" && /^0x[0-9a-fA-F]{64}$/.test(hash.trim());
}

export function issueLicenseToken({ payer, chain, txHash, tier = "pro-kit", amountUsdc }) {
  const payload = {
    product: "payrail-sovereign-kit",
    tier,
    payer: String(payer || "").toLowerCase(),
    chain,
    txHash: String(txHash || "").toLowerCase(),
    amountUsdc,
    issuedAt: new Date().toISOString(),
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", LICENSE_SIGNING_SECRET)
    .update(encoded)
    .digest("base64url");
  return `PAYRAIL-PRO.${encoded}.${sig}`;
}

export function verifyLicenseToken(token) {
  if (typeof token !== "string" || !token.startsWith("PAYRAIL-PRO.")) {
    return { valid: false, reason: "invalid_format" };
  }
  const parts = token.split(".");
  if (parts.length !== 3) return { valid: false, reason: "invalid_segments" };
  const [, encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", LICENSE_SIGNING_SECRET)
    .update(encoded)
    .digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { valid: false, reason: "bad_signature" };
  }
  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    return { valid: true, payload };
  } catch {
    return { valid: false, reason: "corrupt_payload" };
  }
}

export function extractUsdcTransferToRecipient(receipt, usdcContract, recipient, decimals = 6) {
  if (!receipt || receipt.status !== "0x1" || !Array.isArray(receipt.logs)) {
    return { matched: false, reason: "tx_not_confirmed_or_reverted" };
  }
  const targetToken = usdcContract.toLowerCase();
  const targetTo = "0x" + recipient.toLowerCase().replace(/^0x/, "").padStart(64, "0");

  let totalRaw = 0n;
  let sender = null;
  for (const log of receipt.logs) {
    if (!log || String(log.address || "").toLowerCase() !== targetToken) continue;
    const topics = log.topics || [];
    if (topics.length < 3) continue;
    if (String(topics[0]).toLowerCase() !== TRANSFER_TOPIC) continue;
    if (String(topics[2]).toLowerCase() !== targetTo) continue;

    const val = BigInt(log.data || "0x0");
    if (val > 0n) {
      totalRaw += val;
      sender = "0x" + String(topics[1]).slice(-40);
    }
  }

  if (totalRaw === 0n) {
    return { matched: false, reason: "no_matching_usdc_transfer_to_payrail_wallet" };
  }

  const amountUsdc = Number(totalRaw) / 10 ** decimals;
  return { matched: true, sender, amountUsdc, rawAtomic: totalRaw.toString() };
}

async function rpcGetReceipt(rpcUrl, txHash) {
  const res = await fetch(rpcUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json", "User-Agent": "PayRail-Radar/1.0" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "eth_getTransactionReceipt",
      params: [txHash],
    }),
  });
  if (!res.ok) throw new Error(`RPC HTTP ${res.status}`);
  const data = await res.json();
  return data.result || null;
}

export async function verifyOnChainUsdcOrder({ chain = "base", txHash, minUsdc = PRICING.proKitUsd }) {
  const chainKey = String(chain || "base").toLowerCase();
  const cfg = EVM_USDC_CHAINS[chainKey];
  if (!cfg) {
    return { ok: false, status: 400, reason: "unsupported_chain", supported: Object.keys(EVM_USDC_CHAINS) };
  }
  if (!isValidTxHash(txHash)) {
    return { ok: false, status: 400, reason: "invalid_tx_hash_format" };
  }

  try {
    const receipt = await rpcGetReceipt(cfg.rpc, txHash.trim());
    if (!receipt) {
      return { ok: false, status: 404, reason: "tx_not_found_on_chain", chain: cfg.name };
    }
    const parsed = extractUsdcTransferToRecipient(receipt, cfg.usdc, PAY_TO_ADDRESS, cfg.decimals);
    if (!parsed.matched) {
      return { ok: false, status: 402, reason: parsed.reason, chain: cfg.name };
    }
    if (parsed.amountUsdc < minUsdc) {
      return {
        ok: false,
        status: 402,
        reason: "underpaid_usdc_amount",
        paidUsdc: parsed.amountUsdc,
        requiredUsdc: minUsdc,
        chain: cfg.name,
      };
    }

    const licenseKey = issueLicenseToken({
      payer: parsed.sender,
      chain: chainKey,
      txHash: txHash.trim(),
      amountUsdc: parsed.amountUsdc,
    });

    return {
      ok: true,
      status: 200,
      chain: cfg.name,
      txHash: txHash.trim(),
      explorerUrl: `${cfg.explorer}${txHash.trim()}`,
      payer: parsed.sender,
      recipient: PAY_TO_ADDRESS,
      amountUsdc: parsed.amountUsdc,
      licenseKey,
      deliverables: {
        hmacVerifierEndpoint: "/api/verify-license",
        supportPortal: "https://psyverse.fun/payment",
        note: "Present this signed PAYRAIL-PRO token for commercial use, Pro kit archive delivery, and custom rail setup.",
      },
    };
  } catch (err) {
    return { ok: false, status: 502, reason: "rpc_verification_error", detail: err.message };
  }
}
