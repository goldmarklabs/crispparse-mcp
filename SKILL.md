---
name: crispparse
description: Deterministic web-to-Markdown, JSON-LD, multi-URL fusion, and C2PA v2.4 provenance extraction via CrispParse MCP or REST API. Use when fetching webpages, docs, or structured web data for LLM context.
license: MIT
---

# CrispParse Web Extraction Skill

1. **Auth:** Use `CRISPPARSE_API_KEY` (`Bearer csm_...`) or pay per request via x402 v2 Base Mainnet USDC (`$0.00165`/credit). Preview output without a key via `crispparse_sample`, or request a reviewed eval key (48h TTL) at `POST https://crispparse.com/api/v1/access-requests`.
2. **Fast Markdown (1 credit):** `POST https://crispparse.com/api/v1/extract/fast` with `{"url": "<target>", "mode": "markdown"}`.
3. **Structured JSON-LD / C2PA (2-4 credits, up to $0.0066 Base USDC):** `POST https://crispparse.com/api/v1/extract` with `{"url": "<target>", "mode": "json"}`.
4. **Verify Receipt:** `POST https://crispparse.com/api/v1/verify` with the returned `provenance` JSON object.
