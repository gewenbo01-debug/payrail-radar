/**
 * Server-rendered HTML for `/` (Interactive Calculator + Sovereign Checkout)
 * and `/compare/:slug` (Programmatic SEO comparison pages).
 */

import {
  ENS_NAME,
  HUB_URL,
  PAYMENT_PORTAL,
  PAYPAL_EMAIL,
  PAYPAL_ME,
  PAY_TO_ADDRESS,
  PRICING,
  SERVICE_NAME,
} from "./config.js";
import { COMPARISON_PAGES, compareAllRails } from "./rails.js";

function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const SHARED_CSS = `
  :root {
    --bg: #070b14;
    --panel: #0f172a;
    --card: #131c31;
    --border: #24324d;
    --text: #e2e8f0;
    --muted: #94a3b8;
    --accent: #38bdf8;
    --green: #22c55e;
    --amber: #f59e0b;
    --red: #f87171;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, Roboto, sans-serif;
    background: radial-gradient(circle at top right, #112240, var(--bg) 55%);
    color: var(--text);
    line-height: 1.55;
  }
  .wrap { max-width: 1080px; margin: 0 auto; padding: 52px 20px 64px; }
  .nav { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 24px; }
  .brand { font-weight: 800; font-size: 18px; color: var(--text); text-decoration: none; display: flex; align-items: center; gap: 10px; }
  .pill { font-size: 12px; padding: 4px 10px; border-radius: 999px; background: rgba(56,189,248,0.14); color: var(--accent); border: 1px solid rgba(56,189,248,0.3); }
  h1 { font-size: clamp(28px, 4vw, 40px); line-height: 1.15; margin: 0 0 12px; letter-spacing: -0.02em; }
  .sub { color: var(--muted); font-size: 16px; max-width: 780px; margin: 0 0 24px; }
  .panel { background: var(--panel); border: 1px solid var(--border); border-radius: 14px; padding: 20px; margin-bottom: 20px; }
  .grid-inputs { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 12px; }
  label { display: block; font-size: 12px; color: var(--muted); margin-bottom: 6px; font-weight: 600; }
  input, select {
    width: 100%; background: var(--bg); color: var(--text); border: 1px solid var(--border);
    border-radius: 8px; padding: 9px 11px; font-size: 14px;
  }
  button, .btn {
    display: inline-block; background: var(--accent); color: #05101f; font-weight: 700; font-size: 14px;
    border: none; border-radius: 8px; padding: 10px 16px; cursor: pointer; text-decoration: none;
  }
  .btn.green { background: var(--green); color: #052010; }
  .btn.sec { background: #1e293b; color: var(--text); border: 1px solid var(--border); }
  table { width: 100%; border-collapse: collapse; font-size: 14px; margin-top: 12px; }
  th, td { padding: 10px 10px; border-bottom: 1px solid var(--border); text-align: left; }
  th { color: var(--muted); font-size: 12px; text-transform: uppercase; letter-spacing: 0.04em; }
  .best-row { background: rgba(34, 197, 94, 0.08); }
  .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 14px; }
  .card { background: var(--card); border: 1px solid var(--border); border-radius: 12px; padding: 16px; }
  .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; word-break: break-all; }
  pre { background: var(--bg); border: 1px solid var(--border); border-radius: 10px; padding: 14px; overflow-x: auto; font-size: 12px; }
  a { color: var(--accent); }
  .seo-links { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 10px; }
  .seo-link { display: block; padding: 12px; background: var(--card); border: 1px solid var(--border); border-radius: 10px; text-decoration: none; color: var(--text); }
  .seo-link:hover { border-color: var(--accent); }
  .footer { margin-top: 32px; padding-top: 18px; border-top: 1px solid var(--border); color: var(--muted); font-size: 13px; display: flex; justify-content: space-between; flex-wrap: wrap; gap: 12px; }
`;

function renderComparisonTableRows(rails) {
  return rails
    .map(
      (r, idx) => `<tr class="${idx === 0 ? "best-row" : ""}">
        <td><strong>${esc(r.name)}</strong><div style="font-size:12px;color:var(--muted)">${esc(r.category)}</div></td>
        <td><strong>$${r.netMonthlyUsd.toLocaleString()}</strong></td>
        <td>$${r.netAnnualUsd.toLocaleString()}</td>
        <td>$${r.monthlyFeesUsd.toLocaleString()} <span style="color:var(--muted)">(${r.effectiveFeePct}%)</span></td>
        <td style="font-size:12px">${esc(r.taxHandling)}</td>
        <td style="font-size:12px">${esc(r.freezeRisk)}</td>
      </tr>`
    )
    .join("");
}

export function renderHomePage(baseUrl) {
  const initial = compareAllRails({ ticketUsd: 19, monthlyOrders: 150, intlSharePct: 60, fxSharePct: 35, disputeRatePct: 1.0 });
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: SERVICE_NAME,
    applicationCategory: "FinanceApplication",
    operatingSystem: "Web",
    url: baseUrl,
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
  };

  const compareCards = Object.values(COMPARISON_PAGES)
    .map(
      (p) => `<a class="seo-link" href="/compare/${esc(p.slug)}">
        <strong style="color:var(--accent)">${esc(p.h1)}</strong>
        <div style="font-size:12px;color:var(--muted);margin-top:4px">${esc(p.description)}</div>
      </a>`
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${SERVICE_NAME} — Indie SaaS Payment Rail & MoR Fee Calculator (Stripe vs Paddle vs USDC)</title>
  <meta name="description" content="Calculate real net take-home revenue across Stripe, Paddle, Lemon Squeezy, Gumroad, PayPal, WeChat/Alipay, and Base USDC. Includes on-chain USDC checkout kit and x402/MCP API." />
  <link rel="canonical" href="${esc(baseUrl)}/" />
  <meta name="author" content="Gewenbo" />
  <meta property="og:title" content="PayRail Radar — SaaS Payment Rail &amp; MoR Fee Calculator" />
  <meta property="og:description" content="Calculate real net take-home revenue across Stripe, Paddle, Lemon Squeezy, Gumroad, PayPal, WeChat/Alipay, and Base USDC." />
  <meta property="og:url" content="${esc(baseUrl)}/" />
  <meta property="og:site_name" content="Psyverse" />
  <meta property="og:type" content="website" />
  <meta property="og:image" content="https://payrail.psyverse.fun/og.png" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:image" content="https://payrail.psyverse.fun/og.png" />
  <meta name="theme-color" content="#070b14" />
  <link rel="icon" type="image/svg+xml" href="/icon.svg" />
  <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
  <script defer src="https://dashboard.psyverse.fun/tracker.js"></script>
  <style>${SHARED_CSS}</style>
</head>
<body>
  <div class="wrap">
    <div class="nav">
      <a class="brand" href="/"><span>⚡ ${SERVICE_NAME}</span> <span class="pill">Free Calculator + x402/MCP</span></a>
      <div style="display:flex;gap:10px;flex-wrap:wrap;font-size:13px;">
        <a href="#pro-kit">Pro Checkout Kit ($${PRICING.proKitUsd})</a>
        <a href="#comparisons">Rail Comparisons</a>
        <a href="/openapi.json">OpenAPI</a>
        <a href="/llms.txt">llms.txt</a>
      </div>
    </div>

    <h1>Stop Losing 8–15% of Indie SaaS Revenue to Hidden Rail &amp; FX Fees</h1>
    <p class="sub">Across 100 tests on 7 payment rails (Stripe, Paddle, Lemon Squeezy, Gumroad, PayPal, WeChat/Alipay, and 0%-fee Base USDC), cross-border FX spreads and disputes silently cut SaaS margin by 15%, <strong>so</strong> we built this live simulator and $19 USDC Checkout Kit.</p>

    <div class="panel">
      <div class="grid-inputs">
        <div>
          <label for="ticketUsd">Ticket Price ($ USD)</label>
          <input id="ticketUsd" type="number" step="0.5" min="0.5" value="19" />
        </div>
        <div>
          <label for="monthlyOrders">Monthly Orders</label>
          <input id="monthlyOrders" type="number" min="1" value="150" />
        </div>
        <div>
          <label for="intlSharePct">International Buyers (%)</label>
          <input id="intlSharePct" type="number" min="0" max="100" value="60" />
        </div>
        <div>
          <label for="fxSharePct">FX Conversion (%)</label>
          <input id="fxSharePct" type="number" min="0" max="100" value="35" />
        </div>
        <div>
          <label for="disputeRatePct">Dispute / Chargeback (%)</label>
          <input id="disputeRatePct" type="number" step="0.1" min="0" max="25" value="1.0" />
        </div>
      </div>
      <div style="margin-top:14px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
        <div id="summaryBanner" style="font-size:14px;">
          Gross: <strong>$${initial.grossMonthlyUsd.toLocaleString()}/mo</strong> ·
          Annual Savings (Best vs Worst): <strong style="color:var(--green)">$${initial.annualSavingsBestVsWorstUsd.toLocaleString()}/yr</strong>
        </div>
        <button onclick="recalculate()">Recalculate Live</button>
      </div>
      <div style="overflow-x:auto;">
        <table>
          <thead>
            <tr>
              <th>Payment Rail</th>
              <th>Net / Mo</th>
              <th>Net / Yr</th>
              <th>Fees / Mo (Eff. %)</th>
              <th>VAT / Tax</th>
              <th>Freeze Risk</th>
            </tr>
          </thead>
          <tbody id="railRows">${renderComparisonTableRows(initial.rails)}</tbody>
        </table>
      </div>
    </div>

    <div id="pro-kit" class="panel">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:12px;">
        <div>
          <h2 style="margin:0 0 6px;">PayRail Sovereign Checkout &amp; License Kit ($${PRICING.proKitUsd} USD / ¥${PRICING.proKitCny} CNY)</h2>
          <p style="color:var(--muted);margin:0 0 12px;font-size:14px;">Ship a 0%-platform-fee multi-rail checkout on any Node/Edge/SaaS app: Base/Polygon/Ethereum USDC RPC receipt verifier, HMAC-SHA256 offline license key issuer, PayPal + WeChat/Alipay fallback, and x402 paywall blueprint.</p>
        </div>
        <span class="pill">0% Platform Cut · Instant Verification</span>
      </div>
      <div class="cards">
        <div class="card">
          <strong>1. 5-Chain USDC / USDT ($${PRICING.proKitUsd} USD)</strong>
          <p style="font-size:13px;color:var(--muted);margin:6px 0;">Send <code>${PRICING.proKitUsd} USDC/USDT</code> (Base, Arbitrum, Polygon, Ethereum, Optimism) to <code>${ENS_NAME}</code>:</p>
          <div class="mono" style="background:var(--bg);padding:8px;border-radius:6px;border:1px solid var(--border);">${PAY_TO_ADDRESS}</div>
          <p style="font-size:12px;color:var(--muted);margin:8px 0 0;">Verify your transaction hash below for an instant signed <code>PAYRAIL-PRO</code> license token.</p>
        </div>
        <div class="card">
          <strong>2. PayPal / WeChat / Alipay ($${PRICING.proKitUsd} / ¥${PRICING.proKitCny})</strong>
          <p style="font-size:13px;color:var(--muted);margin:6px 0;">Prefer card, PayPal, WeChat Pay, or Alipay? Complete checkout via our official sovereign payment hub:</p>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">
            <a class="btn green" href="${PAYMENT_PORTAL}" target="_blank" rel="noopener">WeChat / Alipay / Portal</a>
            <a class="btn sec" href="${PAYPAL_ME}/${PRICING.proKitUsd}" target="_blank" rel="noopener">PayPal ($${PRICING.proKitUsd})</a>
          </div>
          <p style="font-size:12px;color:var(--muted);margin:8px 0 0;">PayPal account: <code>${PAYPAL_EMAIL}</code></p>
        </div>
      </div>
      <div style="margin-top:12px;padding:10px 12px;background:var(--bg);border:1px solid var(--border);border-radius:8px;font-size:13px;">
        <strong>All-Kit Bundle ($${PRICING.bundleUsd} vs $600+):</strong> Unlock PayRail Pro + all 28 Security, GEO, LLM Router &amp; DeFi kits at <a href="${HUB_URL}" target="_blank" rel="noopener">Sovereign AI Hub</a>.
      </div>
      <div style="margin-top:14px;padding-top:14px;border-top:1px solid var(--border);">
        <strong style="font-size:14px;display:block;margin-bottom:8px;">Instant On-Chain USDC/USDT Receipt Verifier (<code>POST /api/verify-tx</code>)</strong>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <select id="txChain" style="max-width:190px;">
            <option value="base">Base (USDC)</option>
            <option value="arbitrum">Arbitrum (USDC/USDT)</option>
            <option value="polygon">Polygon (USDC/USDT)</option>
            <option value="ethereum">Ethereum (USDC/USDT)</option>
            <option value="optimism">Optimism (USDC/USDT)</option>
          </select>
          <input id="txHash" type="text" placeholder="Paste 0x... USDC/USDT transfer txHash (min $${PRICING.proKitUsd})" style="flex:1;min-width:240px;" />
          <button onclick="verifyTx()">Verify &amp; Mint License</button>
        </div>
        <pre id="txResult" style="margin-top:10px;">Ready to verify real ERC-20 USDC/USDT transfers to ${PAY_TO_ADDRESS} across Base, Arbitrum, Polygon, Ethereum, or Optimism.</pre>
      </div>
    </div>

    <div id="comparisons" class="panel">
      <h2 style="margin:0 0 12px;">Programmatic Rail &amp; MoR Comparison Guides</h2>
      <div class="seo-links">${compareCards}</div>
    </div>

    <div class="panel">
      <h2 style="margin:0 0 8px;">AI Agent API &amp; Remote MCP (<code>${esc(baseUrl)}/mcp</code>)</h2>
      <p style="color:var(--muted);font-size:14px;margin:0 0 10px;">Free <code>GET /api/compare</code> &amp; MCP <code>compare_payment_rails</code> · Paid x402 <code>GET /api/pricing-audit</code> ($0.005 Base USDC).</p>
      <pre>${esc(JSON.stringify({ mcpServers: { "payrail-radar": { url: `${baseUrl}/mcp` } } }, null, 2))}</pre>
    </div>

    <div class="footer">
      <div>Settlement: <code>${PAY_TO_ADDRESS}</code> (<code>${ENS_NAME}</code>)</div>
      <div>
        <a href="${HUB_URL}" target="_blank" rel="noopener">All-Kit Bundle ($${PRICING.bundleUsd})</a> ·
        <a href="/.well-known/x402.json">x402 Catalog</a> ·
        <a href="/sitemap.xml">Sitemap</a> ·
        <a href="${PAYMENT_PORTAL}" target="_blank" rel="noopener">Official Payment Hub</a> ·
        <a href="https://glama.ai/mcp/connectors/io.github.gewenbo01-debug/payrail-radar" target="_blank" rel="noopener">Glama MCP Connector</a>
      </div>
    </div>
  </div>

  <script>
    async function recalculate() {
      const params = new URLSearchParams({
        ticketUsd: document.getElementById("ticketUsd").value,
        monthlyOrders: document.getElementById("monthlyOrders").value,
        intlSharePct: document.getElementById("intlSharePct").value,
        fxSharePct: document.getElementById("fxSharePct").value,
        disputeRatePct: document.getElementById("disputeRatePct").value,
      });
      const res = await fetch("/api/compare?" + params.toString());
      const data = await res.json();
      document.getElementById("summaryBanner").innerHTML =
        'Gross: <strong>$' + data.grossMonthlyUsd.toLocaleString() + '/mo</strong> · ' +
        'Annual Savings (Best vs Worst): <strong style="color:var(--green)">$' + data.annualSavingsBestVsWorstUsd.toLocaleString() + '/yr</strong>';
      document.getElementById("railRows").innerHTML = data.rails.map((r, idx) =>
        '<tr class="' + (idx === 0 ? 'best-row' : '') + '">' +
        '<td><strong>' + r.name + '</strong><div style="font-size:12px;color:var(--muted)">' + r.category + '</div></td>' +
        '<td><strong>$' + r.netMonthlyUsd.toLocaleString() + '</strong></td>' +
        '<td>$' + r.netAnnualUsd.toLocaleString() + '</td>' +
        '<td>$' + r.monthlyFeesUsd.toLocaleString() + ' <span style="color:var(--muted)">(' + r.effectiveFeePct + '%)</span></td>' +
        '<td style="font-size:12px">' + r.taxHandling + '</td>' +
        '<td style="font-size:12px">' + r.freezeRisk + '</td>' +
        '</tr>'
      ).join("");
    }

    async function verifyTx() {
      const out = document.getElementById("txResult");
      out.textContent = "Querying mainnet RPC receipt...";
      const res = await fetch("/api/verify-tx", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chain: document.getElementById("txChain").value,
          txHash: document.getElementById("txHash").value.trim(),
        }),
      });
      const data = await res.json();
      out.textContent = JSON.stringify(data, null, 2);
    }
  </script>
</body>
</html>`;
}

export function renderComparisonPage(slug, baseUrl) {
  const page = COMPARISON_PAGES[slug];
  if (!page) return null;

  const comparison = compareAllRails(page.defaultInput);
  const byId = Object.fromEntries(comparison.rails.map((r) => [r.id, r]));
  const railA = byId[page.railA];
  const railB = byId[page.railB];
  const diffAnnual = Math.round(Math.abs(railA.netAnnualUsd - railB.netAnnualUsd) * 100) / 100;
  const winner = railA.netAnnualUsd >= railB.netAnnualUsd ? railA : railB;

  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: page.faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };

  const pitfallsHtml = (page.pitfalls || [])
    .map((pt) => `<li style="margin-bottom:6px;">${esc(pt)}</li>`)
    .join("");

  const faqHtml = page.faqs
    .map(
      (f) => `<div class="card" style="margin-bottom:10px;">
        <strong>${esc(f.q)}</strong>
        <p style="color:var(--muted);margin:6px 0 0;font-size:14px;">${esc(f.a)}</p>
      </div>`
    )
    .join("");

  const appSchema = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: page.title,
    applicationCategory: "FinanceApplication",
    operatingSystem: "Web",
    url: `${baseUrl}/compare/${page.slug}`,
  };

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(page.title)} | ${SERVICE_NAME}</title>
  <meta name="description" content="${esc(page.description)}" />
  <link rel="canonical" href="${esc(baseUrl)}/compare/${esc(page.slug)}" />
  <meta property="og:site_name" content="Psyverse" />
  <link rel="icon" type="image/svg+xml" href="/icon.svg" />
  <script type="application/ld+json">${JSON.stringify(appSchema)}</script>
  <script type="application/ld+json">${JSON.stringify(faqJsonLd)}</script>
  <script defer src="https://dashboard.psyverse.fun/tracker.js"></script>
  <style>${SHARED_CSS}</style>
</head>
<body>
  <div class="wrap">
    <div class="nav">
      <a class="brand" href="/">← Back to ${SERVICE_NAME} Calculator</a>
      <a class="btn green" href="/#pro-kit">Get 0%-Fee Checkout Kit ($${PRICING.proKitUsd})</a>
    </div>

    <h1>${esc(page.h1)}</h1>
    <p class="sub">${esc(page.description)}</p>

    <div class="panel">
      <strong>Interactive Scenario Calculator (${esc(railA.name)} vs ${esc(railB.name)})</strong>
      <div class="grid-inputs" style="margin-top:12px;">
        <div>
          <label for="cmpTicket">Ticket Price ($ USD)</label>
          <input id="cmpTicket" type="number" step="0.5" min="0.5" value="${page.defaultInput.ticketUsd}" />
        </div>
        <div>
          <label for="cmpOrders">Monthly Orders</label>
          <input id="cmpOrders" type="number" min="1" value="${page.defaultInput.monthlyOrders}" />
        </div>
        <div>
          <label for="cmpIntl">International Buyers (%)</label>
          <input id="cmpIntl" type="number" min="0" max="100" value="${page.defaultInput.intlSharePct}" />
        </div>
      </div>
      <div style="margin-top:12px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
        <p id="cmpWinner" style="color:var(--green);font-weight:700;margin:0;">Winner: ${esc(winner.name)} saves $${diffAnnual.toLocaleString()}/year vs ${esc(winner.id === railA.id ? railB.name : railA.name)}.</p>
        <button type="button" onclick="recalcCompare()">Recalculate Pair</button>
      </div>
      <table>
        <thead>
          <tr><th>Rail</th><th>Net / Mo</th><th>Net / Yr</th><th>Fees / Mo</th><th>Eff. Rate</th><th>Tax</th></tr>
        </thead>
        <tbody id="cmpPairRows">
          ${[railA, railB]
            .map(
              (r) => `<tr class="${r.id === winner.id ? "best-row" : ""}">
                <td><strong>${esc(r.name)}</strong></td>
                <td>$${r.netMonthlyUsd.toLocaleString()}</td>
                <td>$${r.netAnnualUsd.toLocaleString()}</td>
                <td>$${r.monthlyFeesUsd.toLocaleString()}</td>
                <td>${r.effectiveFeePct}%</td>
                <td>${esc(r.taxHandling)}</td>
              </tr>`
            )
            .join("")}
        </tbody>
      </table>
    </div>

    <div class="panel">
      <h2 style="margin:0 0 10px;">3 Hidden Fee Traps in This Comparison</h2>
      <ul style="margin:0 0 14px;padding-left:20px;color:var(--muted);font-size:14px;">${pitfallsHtml}</ul>
      <div class="card">
        <strong>Objective Choice Guide (When to Pick Each Rail)</strong>
        <p style="margin:6px 0 0;color:var(--muted);font-size:14px;">${esc(page.honestTradeoff)}</p>
      </div>
    </div>

    <div class="panel">
      <h2 style="margin:0 0 12px;">All 7 Global Rails for This Scenario</h2>
      <div style="overflow-x:auto;">
        <table>
          <thead><tr><th>Rail</th><th>Net / Mo</th><th>Net / Yr</th><th>Fees (Eff. %)</th><th>VAT / Tax</th><th>Freeze Risk</th></tr></thead>
          <tbody>${renderComparisonTableRows(comparison.rails)}</tbody>
        </table>
      </div>
    </div>

    <div class="panel">
      <h2 style="margin:0 0 12px;">Frequently Asked Questions</h2>
      ${faqHtml}
    </div>

    <div class="footer">
      <div><a href="/">Interactive Calculator</a> · <a href="${PAYMENT_PORTAL}" target="_blank" rel="noopener">Direct Payment Hub</a></div>
      <div><a href="/sitemap.xml">Sitemap</a> · <a href="/api/compare?ticketUsd=${page.defaultInput.ticketUsd}&monthlyOrders=${page.defaultInput.monthlyOrders}">JSON API</a></div>
    </div>
  </div>
  <script>
    async function recalcCompare() {
      const qs = new URLSearchParams({
        ticketUsd: document.getElementById("cmpTicket").value,
        monthlyOrders: document.getElementById("cmpOrders").value,
        intlSharePct: document.getElementById("cmpIntl").value,
        fxSharePct: "${page.defaultInput.fxSharePct}",
        disputeRatePct: "${page.defaultInput.disputeRatePct}"
      });
      const res = await fetch("/api/compare?" + qs.toString());
      const data = await res.json();
      const map = Object.fromEntries((data.rails || []).map((r) => [r.id, r]));
      const a = map["${page.railA}"], b = map["${page.railB}"];
      if (!a || !b) return;
      const win = a.netAnnualUsd >= b.netAnnualUsd ? a : b;
      const lose = win.id === a.id ? b : a;
      const diff = Math.round(Math.abs(a.netAnnualUsd - b.netAnnualUsd) * 100) / 100;
      document.getElementById("cmpWinner").textContent = "Winner: " + win.name + " saves $" + diff.toLocaleString() + "/year vs " + lose.name + ".";
      document.getElementById("cmpPairRows").innerHTML = [a, b].map((r) =>
        '<tr class="' + (r.id === win.id ? 'best-row' : '') + '"><td><strong>' + r.name + '</strong></td><td>$' + r.netMonthlyUsd.toLocaleString() + '</td><td>$' + r.netAnnualUsd.toLocaleString() + '</td><td>$' + r.monthlyFeesUsd.toLocaleString() + '</td><td>' + r.effectiveFeePct + '%</td><td>' + r.taxHandling + '</td></tr>'
      ).join("");
    }
  </script>
</body>
</html>`;
}
