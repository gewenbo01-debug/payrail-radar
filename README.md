# PayRail Radar

[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-gewenbo01-debug-payrail-radar-6a50168e/badge.svg)](https://www.tensorblock.co/mcp/servers/github-gewenbo01-debug-payrail-radar-6a50168e)

Indie SaaS & AI Builder Payment Rail Fee Calculator, Programmatic SEO Comparator, On-Chain USDC License Verifier, and x402 / Remote MCP Pricing Auditor.

- **Live Web App**: https://payrail-radar.vercel.app
- **Remote MCP Endpoint**: `https://payrail-radar.vercel.app/mcp`
- **Glama Connector**: https://glama.ai/mcp/connectors/io.github.gewenbo01-debug/payrail-radar
- **Direct Checkout & Support**: https://psyverse.fun/payment · [PayPal](https://paypal.me/gewenbo888) · `0x240C74A953Fc04Fe8cD713c68b53e94d9b449F8C` (`gewenbo.eth`)

## Features

1. **Multi-Rail Net Take-Home Calculator (`GET /` & `GET /api/compare`)**:
   Models domestic + international card surcharges, FX spreads, fixed fees, and dispute costs across **Base/Polygon USDC**, **WeChat/Alipay**, **Stripe**, **Paddle**, **Lemon Squeezy**, **PayPal**, and **Gumroad**.
2. **Programmatic SEO Comparison Guides (`/compare/:slug` + `/sitemap.xml`)**:
   Server-rendered comparison pages with JSON-LD `FAQPage` markup (`stripe-vs-paddle`, `gumroad-vs-lemonsqueezy`, `stripe-vs-usdc-base`, `paypal-vs-usdc`, `lemonsqueezy-vs-paddle`, `gumroad-vs-usdc`).
3. **On-Chain USDC Order Verifier & HMAC License Issuer (`POST /api/verify-tx` & `POST /api/verify-license`)**:
   Queries Base, Polygon, or Ethereum mainnet RPC `eth_getTransactionReceipt`, parses ERC-20 `Transfer` logs to `0x240C74A953Fc04Fe8cD713c68b53e94d9b449F8C`, and mints a signed `PAYRAIL-PRO` license token.
4. **x402 Paid Pricing Strategy Audit (`GET /api/pricing-audit` — $0.005 Base USDC)** & **Remote MCP Server (`POST /mcp`)**.

## Local Development & Verification

```bash
npm test
npm start
```
