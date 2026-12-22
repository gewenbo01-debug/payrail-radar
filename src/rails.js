/**
 * Deterministic Payment Rail & Merchant-of-Record (MoR) Fee Engine
 * Models real card, MoR, marketplace, PayPal, China QR, and Base/Polygon USDC economics.
 */

export const RAILS = [
  {
    id: "usdc_base",
    name: "Base / Polygon USDC (Self-Custody)",
    category: "Web3 Stablecoin",
    basePct: 0.0,
    fixedFeeUsd: 0.002, // ~0.2 cents L2 gas paid by sender or subsidized
    intlSurchargePct: 0.0,
    fxPct: 0.0,
    disputeFeeUsd: 0.0,
    chargebackShield: "Finality (0% chargeback)",
    taxHandling: "B2B / Self-reported",
    settlementDays: "Instant (~2s)",
    freezeRisk: "Zero (Self-custody)",
    notes: "0% platform take-rate, instant finality, zero rolling reserves.",
  },
  {
    id: "wechat_alipay",
    name: "WeChat Pay / Alipay Direct",
    category: "Domestic & Cross-Border QR",
    basePct: 0.006,
    fixedFeeUsd: 0.0,
    intlSurchargePct: 0.01,
    fxPct: 0.006,
    disputeFeeUsd: 0.0,
    chargebackShield: "Low friendly-fraud risk",
    taxHandling: "Merchant self-reported",
    settlementDays: "T+1",
    freezeRisk: "Low (Verified entity)",
    notes: "0.6% standard domestic rate; ideal for Chinese/APAC creators & SaaS.",
  },
  {
    id: "stripe",
    name: "Stripe (Standard + Billing)",
    category: "Payment Processor",
    basePct: 0.029,
    fixedFeeUsd: 0.3,
    intlSurchargePct: 0.015,
    fxPct: 0.01,
    disputeFeeUsd: 15.0,
    chargebackShield: "Dispute fee $15 even if won (unless Radar/Smart)",
    taxHandling: "Extra 0.5% for Stripe Tax",
    settlementDays: "2–7 days",
    freezeRisk: "Moderate (Entity & category checks)",
    notes: "2.9% + $0.30 domestic; +1.5% intl card + 1% FX conversion.",
  },
  {
    id: "paddle",
    name: "Paddle (Merchant of Record)",
    category: "Merchant of Record",
    basePct: 0.05,
    fixedFeeUsd: 0.5,
    intlSurchargePct: 0.0,
    fxPct: 0.0,
    disputeFeeUsd: 15.0,
    chargebackShield: "MoR absorbs global VAT/sales tax compliance",
    taxHandling: "Included (100+ jurisdictions)",
    settlementDays: "Monthly / Bi-weekly payout",
    freezeRisk: "Moderate (Strict SaaS onboarding)",
    notes: "Flat 5% + $0.50 includes global VAT/GST remittance.",
  },
  {
    id: "lemonsqueezy",
    name: "Lemon Squeezy (MoR)",
    category: "Merchant of Record",
    basePct: 0.05,
    fixedFeeUsd: 0.5,
    intlSurchargePct: 0.015,
    fxPct: 0.0,
    disputeFeeUsd: 15.0,
    chargebackShield: "MoR handles global VAT/Sales Tax",
    taxHandling: "Included (Global MoR)",
    settlementDays: "Bi-weekly payout",
    freezeRisk: "Moderate (Manual review on spikes)",
    notes: "5% + $0.50 base; +1.5% for international cards or PayPal.",
  },
  {
    id: "paypal",
    name: "PayPal Standard Checkout",
    category: "Global Wallet & Card",
    basePct: 0.0349,
    fixedFeeUsd: 0.49,
    intlSurchargePct: 0.015,
    fxPct: 0.03,
    disputeFeeUsd: 20.0,
    chargebackShield: "Buyer-leaning dispute process ($20 fee)",
    taxHandling: "Merchant self-reported",
    settlementDays: "1–3 days (or 21-day hold on new accounts)",
    freezeRisk: "High (21-day reserves common)",
    notes: "3.49% + $0.49 domestic; +1.5% cross-border + ~3% FX spread.",
  },
  {
    id: "gumroad",
    name: "Gumroad (Direct Sale)",
    category: "Creator Marketplace",
    basePct: 0.1,
    fixedFeeUsd: 0.5,
    intlSurchargePct: 0.0,
    fxPct: 0.0,
    disputeFeeUsd: 0.0,
    chargebackShield: "MoR handles VAT/Sales Tax",
    taxHandling: "Included (Direct 10% + $0.50; Discover 30%)",
    settlementDays: "Weekly payout",
    freezeRisk: "Moderate (Strict content policy)",
    notes: "10% + $0.50 flat fee on direct sales; 30% if sold via Gumroad Discover.",
  },
];

export function clampNum(val, fallback, min, max) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function normalizeCalcInput(raw = {}) {
  return {
    ticketUsd: clampNum(raw.ticketUsd ?? raw.price ?? 19, 19, 0.5, 100000),
    monthlyOrders: Math.round(clampNum(raw.monthlyOrders ?? raw.orders ?? 100, 100, 1, 1000000)),
    intlSharePct: clampNum(raw.intlSharePct ?? raw.intlPct ?? 60, 60, 0, 100),
    fxSharePct: clampNum(raw.fxSharePct ?? raw.fxPct ?? 35, 35, 0, 100),
    disputeRatePct: clampNum(raw.disputeRatePct ?? raw.refundPct ?? 1.0, 1.0, 0, 25),
  };
}

export function calculateRailBreakdown(rail, input) {
  const { ticketUsd, monthlyOrders, intlSharePct, fxSharePct, disputeRatePct } = input;
  const grossMonthlyUsd = ticketUsd * monthlyOrders;
  const intlRatio = intlSharePct / 100;
  const fxRatio = fxSharePct / 100;
  const disputeRatio = disputeRatePct / 100;

  const pctFeePerOrder =
    ticketUsd * (rail.basePct + rail.intlSurchargePct * intlRatio + rail.fxPct * fxRatio);
  const processingFeePerOrder = pctFeePerOrder + rail.fixedFeeUsd;
  const disputeCountPerMonth = monthlyOrders * disputeRatio;
  const monthlyDisputeFeesUsd = disputeCountPerMonth * rail.disputeFeeUsd;

  const totalMonthlyFeesUsd = processingFeePerOrder * monthlyOrders + monthlyDisputeFeesUsd;
  const netMonthlyUsd = Math.max(0, grossMonthlyUsd - totalMonthlyFeesUsd);
  const effectiveFeePct = grossMonthlyUsd > 0 ? (totalMonthlyFeesUsd / grossMonthlyUsd) * 100 : 0;

  return {
    id: rail.id,
    name: rail.name,
    category: rail.category,
    grossMonthlyUsd: round2(grossMonthlyUsd),
    monthlyFeesUsd: round2(totalMonthlyFeesUsd),
    monthlyDisputeFeesUsd: round2(monthlyDisputeFeesUsd),
    netMonthlyUsd: round2(netMonthlyUsd),
    netAnnualUsd: round2(netMonthlyUsd * 12),
    netPerOrderUsd: round2(netMonthlyUsd / monthlyOrders),
    effectiveFeePct: round2(effectiveFeePct),
    taxHandling: rail.taxHandling,
    settlementDays: rail.settlementDays,
    freezeRisk: rail.freezeRisk,
    notes: rail.notes,
  };
}

export function compareAllRails(rawInput = {}) {
  const input = normalizeCalcInput(rawInput);
  const results = RAILS.map((r) => calculateRailBreakdown(r, input)).sort(
    (a, b) => b.netMonthlyUsd - a.netMonthlyUsd
  );
  const best = results[0];
  const worst = results[results.length - 1];

  return {
    input,
    grossMonthlyUsd: round2(input.ticketUsd * input.monthlyOrders),
    grossAnnualUsd: round2(input.ticketUsd * input.monthlyOrders * 12),
    bestRail: best.id,
    worstRail: worst.id,
    annualSavingsBestVsWorstUsd: round2(best.netAnnualUsd - worst.netAnnualUsd),
    rails: results,
  };
}

export function auditPricingStrategy(rawInput = {}) {
  const comparison = compareAllRails(rawInput);
  const { ticketUsd, monthlyOrders, intlSharePct } = comparison.input;
  const byId = Object.fromEntries(comparison.rails.map((r) => [r.id, r]));

  const recs = [];
  if (ticketUsd < 10) {
    recs.push({
      severity: "HIGH",
      finding: `Fixed per-transaction fees ($0.30-$0.50) eat ${byId.stripe.effectiveFeePct}% on Stripe and ${byId.gumroad.effectiveFeePct}% on Gumroad at $${ticketUsd}.`,
      action: "Bundle micro-items above $15-$29, use annual plans, or route sub-$5 calls to x402 / Base USDC ($0.002 gas).",
    });
  }
  if (byId.gumroad.monthlyFeesUsd - byId.paddle.monthlyFeesUsd > 50) {
    recs.push({
      severity: "MEDIUM",
      finding: `Gumroad costs $${round2(byId.gumroad.monthlyFeesUsd - byId.paddle.monthlyFeesUsd)}/mo ($${round2((byId.gumroad.monthlyFeesUsd - byId.paddle.monthlyFeesUsd) * 12)}/yr) more than Paddle for identical global VAT handling.`,
      action: "Migrate digital products from Gumroad (10%+$0.50) to Paddle or a self-hosted multi-rail checkout.",
    });
  }
  if (intlSharePct >= 40) {
    recs.push({
      severity: "HIGH",
      finding: `With ${intlSharePct}% international buyers, Stripe/PayPal cross-border & FX surcharges lift effective fees to ${byId.stripe.effectiveFeePct}% / ${byId.paypal.effectiveFeePct}%.`,
      action: "Offer Base/Polygon USDC at a 5% discount or instant bonus; you still keep more net margin than card MoRs.",
    });
  }

  const hybridNetMonthlyUsd = round2(
    byId.usdc_base.netMonthlyUsd * 0.3 +
      byId.paddle.netMonthlyUsd * 0.5 +
      byId.wechat_alipay.netMonthlyUsd * 0.2
  );
  const cardOnlyMonthlyUsd = byId.gumroad.netMonthlyUsd;

  return {
    ...comparison,
    hybridStackSimulation: {
      allocation: "30% Base USDC + 50% Paddle/Stripe + 20% WeChat/Alipay",
      netMonthlyUsd: hybridNetMonthlyUsd,
      netAnnualUsd: round2(hybridNetMonthlyUsd * 12),
      annualGainVsGumroadUsd: round2((hybridNetMonthlyUsd - cardOnlyMonthlyUsd) * 12),
    },
    recommendations: recs,
    optimalStack:
      monthlyOrders * ticketUsd < 2000
        ? "Base/Polygon USDC + PayPal/WeChat Direct (Zero MoR overhead) -> Add Paddle once EU/UK VAT threshold approaches."
        : "Hybrid Sovereign Stack: Paddle (global VAT card fallback) + Base/Polygon USDC (0% fee crypto/agent rail) + WeChat/Alipay (APAC).",
  };
}

export const COMPARISON_PAGES = {
  "stripe-vs-paddle": {
    slug: "stripe-vs-paddle",
    title: "Stripe vs Paddle Fee Calculator & Net Take-Home Comparison (2026)",
    h1: "Stripe vs Paddle: True Net Margin & Tax Overhead",
    description:
      "Compare Stripe (2.9% + $0.30 + international/FX fees) against Paddle Merchant of Record (5% + $0.50 with global VAT included).",
    railA: "stripe",
    railB: "paddle",
    defaultInput: { ticketUsd: 29, monthlyOrders: 150, intlSharePct: 65, fxSharePct: 40, disputeRatePct: 1.0 },
    pitfalls: [
      "Stripe Tax adds +0.5% per transaction once you cross EU/UK/US sales-tax nexus thresholds, turning 2.9% into 3.4%+ before cross-border surcharges.",
      "Stripe international cards (+1.5%) and currency conversion (+1%) quietly lift effective cost to 5.4%–5.9% + $0.30 on global indie SaaS.",
      "Stripe chargeback disputes charge a $15 fee upfront and can trigger 10% rolling reserves, whereas Paddle handles disputes and VAT remittance as MoR.",
    ],
    honestTradeoff:
      "Choose Stripe if you run a funded US/EU company with an accounting team that needs custom invoicing, Stripe Connect, or enterprise billing control. Pick Paddle (or pair Base USDC) if you are a 1–5 person indie SaaS team wanting zero global VAT registration headaches.",
    faqs: [
      {
        q: "When is Paddle cheaper than Stripe for global SaaS?",
        a: "Once international card surcharges (+1.5%), FX (+1%), and Stripe Tax (+0.5%) are factored in, Stripe often reaches 5.4%-5.9% + $0.30 while Paddle stays at 5% + $0.50 with VAT compliance included.",
      },
      {
        q: "Does Stripe require me to register for EU VAT and UK sales tax myself?",
        a: "Yes. Stripe is a payment processor, not a Merchant of Record, so VAT filing, local registration, and audit liability remain yours.",
      },
      {
        q: "Can I run Stripe or Paddle alongside Base USDC?",
        a: "Yes. Keeping cards on an MoR while routing Web3/AI buyers to Base USDC cuts effective fees to 0% on that cohort and eliminates chargeback reserves.",
      },
      {
        q: "What happens to Stripe fees on $15–$29 SaaS plans with 60%+ non-US buyers?",
        a: "At $29 with 65% international buyers, blended Stripe effective rate exceeds 5.3% before disputes or Stripe Tax overhead.",
      },
      {
        q: "Can PayRail Radar calculate Stripe vs Paddle margins dynamically?",
        a: "Yes. Adjust the ticket price, monthly orders, and international buyer share above to compare net monthly and annual take-home instantly.",
      },
    ],
  },
  "gumroad-vs-lemonsqueezy": {
    slug: "gumroad-vs-lemonsqueezy",
    title: "Gumroad vs Lemon Squeezy Fees: How Much Margin Do Creators Lose?",
    h1: "Gumroad vs Lemon Squeezy: Real Take-Home Math",
    description:
      "Calculate exact net payout differences between Gumroad (10% + $0.50) and Lemon Squeezy (5% + $0.50 + intl surcharges) for digital products.",
    railA: "gumroad",
    railB: "lemonsqueezy",
    defaultInput: { ticketUsd: 19, monthlyOrders: 200, intlSharePct: 60, fxSharePct: 30, disputeRatePct: 0.8 },
    pitfalls: [
      "Gumroad's flat 10% + $0.50 cut strips ~$12.63 out of every $100 in $19 digital template sales before payout spreads.",
      "Gumroad Discover marketplace sales take an even steeper 30% fee, crushing margins if you already bring your own X or SEO traffic.",
      "Lemon Squeezy's advertised 5% + $0.50 increases by +1.5% on non-US cards and PayPal checkouts, averaging ~6.2% effective globally.",
    ],
    honestTradeoff:
      "Choose Gumroad if you have zero audience and rely purely on Gumroad Discover marketplace referrals for your first $500. Pick Lemon Squeezy or self-hosted Base USDC + PayPal once you drive your own traffic and want to keep 94–100% of revenue.",
    faqs: [
      {
        q: "How much does switching from Gumroad save per $10k/mo?",
        a: "At $19 x 500 orders ($9,500/mo), Gumroad takes ~$1,200/mo whereas Lemon Squeezy or Paddle takes ~$550-$725/mo, saving $5,700-$7,800 per year.",
      },
      {
        q: "Does Lemon Squeezy still act as Merchant of Record for EU VAT?",
        a: "Yes. Both Gumroad and Lemon Squeezy act as Merchant of Record, collecting and remitting EU/UK VAT on digital downloads.",
      },
      {
        q: "Why does Lemon Squeezy cost more than 5% on international orders?",
        a: "Lemon Squeezy adds a +1.5% international card fee and +1.5% PayPal fee on top of its 5% + $0.50 base rate.",
      },
      {
        q: "Can I sell digital templates without giving Gumroad 10%?",
        a: "Yes. Self-hosting an on-chain USDC receipt verifier plus PayPal/WeChat QR fallback keeps up to 100% on crypto orders.",
      },
      {
        q: "How fast can I compare Gumroad vs Lemon Squeezy for my ticket size?",
        a: "Enter your exact ticket price and monthly volume in the calculator above to see the exact monthly and annual payout gap.",
      },
    ],
  },
  "stripe-vs-usdc-base": {
    slug: "stripe-vs-usdc-base",
    title: "Stripe vs Base USDC (0% Fee): SaaS & AI API Unit Economics",
    h1: "Stripe vs Base USDC: Why Micro-Transactions Need L2 Stablecoins",
    description:
      "See why Stripe's $0.30 fixed fee destroys sub-$5 SaaS & AI agent pricing, and how Base USDC / x402 preserves 99.9% margin.",
    railA: "stripe",
    railB: "usdc_base",
    defaultInput: { ticketUsd: 5, monthlyOrders: 1000, intlSharePct: 70, fxSharePct: 40, disputeRatePct: 1.5 },
    pitfalls: [
      "On a $1 AI API top-up or $2 micro-purchase, Stripe's $0.30 fixed fee consumes 15%–30% instantly before percentage fees.",
      "High-velocity micro-transactions attract friendly fraud; a single $15 Stripe chargeback wipes out 30 successful $0.50 API calls.",
      "Base L2 USDC transfers settle in ~2 seconds with <$0.002 gas and zero chargebacks, unlocking $0.005–$5 agentic x402 paywalls.",
    ],
    honestTradeoff:
      "Choose Stripe if your customers are non-technical mainstream consumers paying >$29/mo via credit card or Apple Pay. Pick Base USDC (with x402 or on-chain receipt verification) if you sell developer tools, MCP endpoints, or sub-$5 API credits to AI agents and global devs.",
    faqs: [
      {
        q: "Why does Stripe fail under $5?",
        a: "A $0.30 fixed fee on a $2 payment is an instant 15% tax before percentage fees and international surcharges. Base USDC transfers settle for fractions of a cent with 0% platform take-rate.",
      },
      {
        q: "How do I accept Base USDC without paying a 1% crypto gateway fee?",
        a: "Verify ERC-20 Transfer event logs directly against Base mainnet RPC (`eth_getTransactionReceipt`) and unlock access immediately.",
      },
      {
        q: "Can AI coding agents pay Base USDC endpoints automatically?",
        a: "Yes. Using the HTTP 402 x402 protocol, autonomous agents pay per-call ($0.005–$0.05) directly from an L2 wallet with zero human checkout friction.",
      },
      {
        q: "Are there chargebacks or 14-day rolling reserves on Base USDC?",
        a: "No. On-chain USDC settlement is final once confirmed in ~2 seconds, eliminating chargeback penalties and processor freezes.",
      },
      {
        q: "What if some buyers still need card checkout?",
        a: "Run a hybrid stack: route crypto/agent buyers to 0%-fee Base USDC and offer Paddle or PayPal as a card fallback.",
      },
    ],
  },
  "paypal-vs-usdc": {
    slug: "paypal-vs-usdc",
    title: "PayPal Cross-Border Fees vs Base/Polygon USDC Calculator",
    h1: "PayPal vs USDC: Cross-Border FX Spread & Reserve Risk",
    description:
      "Model PayPal's 3.49% + $0.49 + 1.5% international + 3% FX conversion spread against self-custody Base/Polygon USDC.",
    railA: "paypal",
    railB: "usdc_base",
    defaultInput: { ticketUsd: 49, monthlyOrders: 80, intlSharePct: 80, fxSharePct: 60, disputeRatePct: 1.2 },
    pitfalls: [
      "PayPal stacks a 3.49% + $0.49 base fee, +1.5% international fee, and ~3% currency conversion spread, reaching ~7.8%–8.8% effective cost.",
      "Sudden 21-day to 180-day PayPal account holds frequently lock indie SaaS cash flow right after a viral Product Hunt or X launch.",
      "PayPal buyer disputes cost $15–$20 per claim even on digital downloads with clear server delivery logs.",
    ],
    honestTradeoff:
      "Choose PayPal if you sell to mainstream retail buyers who refuse crypto wallets and insist on PayPal Buyer Protection. Pick Base/Polygon USDC (and offer PayPal as a secondary option) for B2B indie creators, Web3 founders, and cross-border retainers.",
    faqs: [
      {
        q: "What is PayPal's real international take rate?",
        a: "Combined domestic base (3.49% + $0.49), cross-border surcharge (1.5%), and currency conversion spread (~3%), effective costs frequently exceed 7.5%-8.5%.",
      },
      {
        q: "How much does $49 x 80 orders/mo lose to PayPal FX spreads?",
        a: "With 80% international buyers and 60% FX conversions, PayPal deducts ~$280–$320/month (~$3,600/year) compared to $0 platform cut on Base USDC.",
      },
      {
        q: "How can indie sellers reduce PayPal reserve freeze risk?",
        a: "Keep crypto/developer volume on direct USDC rails and cap single-rail exposure rather than routing 100% of launch spikes through one PayPal account.",
      },
      {
        q: "Which stablecoin chains have the lowest buyer gas fees?",
        a: "Base and Arbitrum cost under $0.01 per USDC transfer, while Polygon costs ~$0.01–$0.03.",
      },
      {
        q: "Does PayRail Radar verify both Base and Polygon USDC receipts?",
        a: "Yes. The included RPC receipt verifier checks ERC-20 Transfer logs across Base, Polygon, Arbitrum, Optimism, and Ethereum mainnet.",
      },
    ],
  },
  "lemonsqueezy-vs-paddle": {
    slug: "lemonsqueezy-vs-paddle",
    title: "Lemon Squeezy vs Paddle: Which MoR Pays Out More in 2026?",
    h1: "Lemon Squeezy vs Paddle: MoR Fee & International Surcharge Audit",
    description:
      "Side-by-side net revenue breakdown comparing Lemon Squeezy's international card/PayPal fees against Paddle's flat 5% + $0.50.",
    railA: "lemonsqueezy",
    railB: "paddle",
    defaultInput: { ticketUsd: 39, monthlyOrders: 120, intlSharePct: 75, fxSharePct: 35, disputeRatePct: 0.7 },
    pitfalls: [
      "Lemon Squeezy charges +1.5% extra on non-US cards and +1.5% on PayPal transactions, pushing international SaaS rates to ~6.5% + $0.50.",
      "Lemon Squeezy payout fees can add another ~1% for cross-border bank wires depending on country.",
      "Paddle charges a flat 5% + $0.50 including international cards and PayPal, though strict SaaS onboarding checks reject thin wrapper sites.",
    ],
    honestTradeoff:
      "Choose Lemon Squeezy if you sell lightweight digital kits, Notion templates, or indie licenses and want faster day-one store setup. Pick Paddle if you run a recurring B2B SaaS with >50% non-US revenue and want predictable 5% + $0.50 flat MoR billing.",
    faqs: [
      {
        q: "Does Lemon Squeezy charge extra outside the US?",
        a: "Yes, Lemon Squeezy adds +1.5% for international card transactions and PayPal checkouts, whereas Paddle keeps a uniform 5% + $0.50 schedule.",
      },
      {
        q: "Which Merchant of Record is easier to get approved on?",
        a: "Lemon Squeezy is typically faster for small digital downloads, while Paddle requires clear privacy, terms, refund, and SaaS pricing pages upfront.",
      },
      {
        q: "How much does 75% international volume change the Lemon Squeezy vs Paddle gap?",
        a: "On $4,680/mo ($39 x 120 orders), international surcharges add ~$50–$70/mo (~$700/yr) on Lemon Squeezy compared to Paddle.",
      },
      {
        q: "Do both Paddle and Lemon Squeezy remit EU VAT automatically?",
        a: "Yes. Both act as Merchant of Record and handle VAT/GST calculation, collection, and filing.",
      },
      {
        q: "Can I bypass MoR fees for crypto-native buyers?",
        a: "Yes. Offering a parallel Base USDC checkout lets technical buyers pay with 0% platform cut while keeping Paddle/Lemon Squeezy for cards.",
      },
    ],
  },
  "gumroad-vs-usdc": {
    slug: "gumroad-vs-usdc",
    title: "Gumroad 10% Fee vs Direct Multi-Rail Checkout (USDC + WeChat + PayPal)",
    h1: "Escaping Gumroad's 10% + $0.50 Fee With Sovereign Multi-Rail Checkout",
    description:
      "Calculate how much indie digital product creators save by pairing Base/Polygon USDC and direct local QR rails alongside card fallback.",
    railA: "gumroad",
    railB: "usdc_base",
    defaultInput: { ticketUsd: 19, monthlyOrders: 150, intlSharePct: 50, fxSharePct: 25, disputeRatePct: 0.5 },
    pitfalls: [
      "At $19 x 150 orders/mo ($2,850 gross), Gumroad deducts ~$360/mo ($4,320/yr) in platform cuts before FX conversion losses.",
      "Single-platform dependence exposes creators to sudden Gumroad payout holds or policy delistings without an owned checkout endpoint.",
      "Accepting Base/Polygon USDC + WeChat/Alipay direct QR reduces effective blended fees below 1.2% with instant settlement.",
    ],
    honestTradeoff:
      "Choose Gumroad if you want a zero-code hosted storefront in 5 minutes and accept paying 10% + $0.50 for convenience. Pick a Sovereign Multi-Rail Checkout (USDC + PayPal + WeChat/Alipay) if you sell developer kits, AI tools, or digital bundles and want 0% platform cut.",
    faqs: [
      {
        q: "How can indie creators verify USDC payments without Stripe?",
        a: "Use an RPC receipt verifier checking ERC-20 Transfer logs directly on Base or Polygon mainnet, then issue an HMAC-signed license token immediately.",
      },
      {
        q: "How much can a $19 digital kit save by leaving Gumroad?",
        a: "On 150 orders/mo ($2,850/mo), switching from Gumroad (10%+$0.50) to Base USDC saves ~$4,320 per year.",
      },
      {
        q: "What if some customers prefer WeChat Pay, Alipay, or PayPal?",
        a: "A multi-rail checkout displays direct WeChat/Alipay QR codes and PayPal links alongside your 0%-fee USDC wallet address.",
      },
      {
        q: "Do I need a backend database to issue verified license keys?",
        a: "No. Stateless HMAC-SHA256 license tokens encode the txHash, chain, and tier so any Node or Edge runtime can verify keys offline.",
      },
      {
        q: "Where can I get a ready-to-deploy multi-rail USDC checkout template?",
        a: "The $19 PayRail Pro Checkout Kit includes the zero-dependency Base/Polygon/ETH RPC verifier and HMAC license issuer.",
      },
    ],
  },
};

function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}
