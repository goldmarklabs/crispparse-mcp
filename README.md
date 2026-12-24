[![API](https://img.shields.io/endpoint?url=https%3A%2F%2Fapi.crispparse.com%2Fv1%2Fbadge%3Fmetric%3Dstatus)](https://crispparse.com) [![x402](https://img.shields.io/endpoint?url=https%3A%2F%2Fapi.crispparse.com%2Fv1%2Fbadge%3Fmetric%3Dx402)](https://crispparse.com) [![MCP](https://img.shields.io/endpoint?url=https%3A%2F%2Fapi.crispparse.com%2Fv1%2Fbadge%3Fmetric%3Dmcp)](https://registry.modelcontextprotocol.io)

[![Listed on mcpservers.org](https://mcpservers.org/badge.svg)](https://mcpservers.org/servers/goldmarklabs/crispparse-mcp) [![CrispParse MCP on mcprush](https://mcprush.com/badge/crispparse-mcp/score.svg)](https://mcprush.com/to/crispparse-mcp?ref=badge)

[![mcptry](https://mcptry.com/badge/io.github.goldmarklabs/crispparse)](https://mcptry.com/servers/io.github.goldmarklabs/crispparse)

# CrispParse MCP Server

[![CrispParse MCP Server MCP server – quality and maintenance score on Glama](https://glama.ai/mcp/servers/goldmarklabs/crispparse-mcp/badges/card.svg)](https://glama.ai/mcp/servers/goldmarklabs/crispparse-mcp)

A self-contained Model Context Protocol (`stdio`) server built with `@modelcontextprotocol/sdk` that exposes deterministic web extraction (Markdown, JSON, Hybrid, CSS selectors, Tier 2/3 stealth rendering) and C2PA v2.4 provenance verification to MCP-compatible AI agents and desktop clients (Claude Desktop, Cursor, Windsurf, and Cline).

## How It Works

This repository implements a local MCP `stdio` server (`index.js`) using `StdioServerTransport`:
1. Registers MCP `tools/list` and `tools/call` handlers via `@modelcontextprotocol/sdk`.
2. Auto-provisions a free 50-credit trial Macaroon (`~/.crispparse/trial_token.json`) if no API key or `x402` Base USDC payment header is supplied.
3. Executes upstream extraction requests against the CrispParse 3-tier waterfall engine (`https://crispparse.com/api/v1/extract`) with Zero Payload Retention (ZDR) and returns clean Markdown, structured JSON, and a signed detached HMAC-SHA256 provenance manifest (`c2pa-v2.4-sem-detached`).

## Available Tools

### `crispparse_extract`
Extracts clean, LLM-ready Markdown, structured JSON, or Hybrid output from any public webpage URL across CrispParse's 3-tier waterfall (static HTTP, headless JS rendering, and self-healing CSS selectors).

* **`url`** (`string`, required): The full `http://` or `https://` URL to extract.
* **`mode`** (`string`, optional, default `"markdown"`): Output format (`"markdown"`, `"json"`, or `"hybrid"`).
* **`selectors`** (`object`, optional): Map of `field_name -> CSS selector` (up to 30 fields). Automatically triggers Tier 2 JS rendering and Tier 3 self-healing selector recovery if needed.
* **`bypass_cache`** (`boolean`, optional, default `false`): Set `true` to bypass edge cache and force a fresh live extraction.
* **`api_key`** (`string`, optional): CrispParse Macaroon bearer token (overrides `CRISPPARSE_API_KEY`).
* **`payment_signature`** (`string`, optional): `x402` v2 `PAYMENT-SIGNATURE` Base USDC proof header (overrides `CRISPPARSE_PAYMENT_SIGNATURE`).

### `crispparse_extract_fast`
Fast Tier-1 static Markdown extraction (`1` credit / `$0.00165` Base USDC) with detached `c2pa-v2.4-sem-detached` provenance and Prompt-Injection Shield. Fails fast with `0` credits charged if the target requires JS rendering.

* **`url`** (`string`, required): The full `http://` or `https://` URL to extract.
* **`bypass_cache`** (`boolean`, optional, default `false`): Bypass edge cache and force a fresh extraction.
* **`api_key`** (`string`, optional): CrispParse Macaroon bearer token (overrides `CRISPPARSE_API_KEY`).
* **`payment_signature`** (`string`, optional): `x402` v2 `PAYMENT-SIGNATURE` Base USDC proof header.
* **`block_prompt_injection`** (`boolean`, optional, default `false`): Abort if Prompt-Injection Shield detects adversarial instructions.

### `crispparse_balance`
Checks remaining Macaroon credit balance, tier, and RPS rate limit.

* **`api_key`** (`string`, optional): CrispParse Macaroon bearer token (uses `CRISPPARSE_API_KEY` or cached trial token if omitted).

### `crispparse_claim_trial`
Claims or retrieves a cached zero-config CrispParse trial Macaroon token (50 credits, 14-day TTL) for immediate extraction without manual signup.

* **`force_refresh`** (`boolean`, optional, default `false`): Request a fresh trial token instead of returning the cached token.

### `crispparse_verify`
Verifies a detached HMAC-SHA256 provenance manifest (`c2pa-v2.4-sem-detached`, `cssig_...`) returned by `crispparse_extract` against `https://crispparse.com/api/v1/verify`.

* **`provenance`** (`object`, required): The `provenance` object from a CrispParse extraction response.

## MCP Client Configuration

### Zero-Install via `npx` (Recommended)
Add the server to your Claude Desktop (`claude_desktop_config.json`) or Cursor MCP configuration:

```json
{
  "mcpServers": {
    "crispparse": {
      "command": "npx",
      "args": ["-y", "crispparse-mcp@1.1.1"]
    }
  }
}
```

### Run from Local Clone (Node.js v18+)

```bash
git clone https://github.com/goldmarklabs/crispparse-mcp.git
cd crispparse-mcp
npm install
CRISPPARSE_API_KEY="your_api_key" node index.js
```

### Run with Docker

```bash
docker build -t crispparse-mcp .
docker run -i --rm -e CRISPPARSE_API_KEY="your_api_key" crispparse-mcp
```

## Environment Variables

* `CRISPPARSE_API_KEY`: Optional Bearer Macaroon API key from [crispparse.com](https://crispparse.com).
* `CRISPPARSE_AUTO_CLAIM_TRIAL`: Set `"false"` to disable automatic trial token provisioning (defaults to `"true"`, falling back to an `x402` Base USDC payment challenge when unauthenticated).
* `CRISPPARSE_PAYMENT_SIGNATURE`: Optional default `x402` v2 `PAYMENT-SIGNATURE` Base USDC proof header.
* `CRISPPARSE_API_URL`: Optional upstream endpoint override (defaults to `https://crispparse.com/api/v1/extract`).

## License

MIT — see [LICENSE](./LICENSE).

## Instant URL Prefix & Indirect Prompt-Injection Shield

* **Direct REST Extraction (`POST /api/v1/extract` & `/api/v1/extract/fast`):** Call `https://crispparse.com/api/v1/extract/fast` (1 credit / `$0.00165` Base USDC) or `https://crispparse.com/api/v1/extract` (1–4 credits, up to $0.0066 Base USDC) with a `Bearer csm_...` token or `x402` v2 Base Mainnet USDC proof header.
* **Indirect Prompt-Injection Shield (`security_audit`):** Automatically strips hidden CSS injection vectors (`display:none`, `visibility:hidden`, `opacity:0`, `font-size:0`, `[hidden]`) before Markdown conversion and returns a structured `security_audit` report (`prompt_injection_detected`, `threat_level`, `hidden_vectors_stripped`, `matched_rules`) on every response.
* **Tier-1 Fast Markdown (`crispparse_extract_fast` / `POST https://crispparse.com/api/v1/extract/fast`):** 1-credit (`$0.00165` Base USDC) deterministic Markdown extraction with detached HMAC-SHA256 provenance and Prompt-Injection Shield (`0` credits charged if JS rendering is required).

## Multi-Agent Plugin & Skill Install
- **Claude Code:** `/plugin marketplace add goldmarklabs/crispparse-mcp` then `/plugin install crispparse`
- **Cursor IDE:** `/add-plugin goldmarklabs/crispparse-mcp`
- **Gemini CLI:** `gemini extensions install https://github.com/goldmarklabs/crispparse-mcp`
- **Codex CLI:** `$skill-installer https://github.com/goldmarklabs/crispparse-mcp`

[![M8ven Score](https://m8ven.ai/badge/mcp/goldmarklabs-crispparse-mcp-wuwvus?v=0d6c6c7a2d6c1e5728e08cffcafaa9f5)](https://m8ven.ai/mcp/goldmarklabs-crispparse-mcp-wuwvus?s=readme)
