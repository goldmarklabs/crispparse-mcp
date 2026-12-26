#!/usr/bin/env node
import fs from "node:fs";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";

const API_URL = process.env.CRISPPARSE_API_URL || "https://crispparse.com/api/v1/extract";
const SAMPLE_URL = process.env.CRISPPARSE_SAMPLE_URL || API_URL.replace(/\/v1\/extract\/?$/, "/v1/extract/sample");
const VERIFY_URL = process.env.CRISPPARSE_VERIFY_URL || API_URL.replace(/\/v1\/extract\/?$/, "/v1/verify");
const FAST_API_URL = process.env.CRISPPARSE_FAST_API_URL || API_URL.replace(/\/v1\/extract\/?$/, "/v1/extract/fast");
const BALANCE_URL = process.env.CRISPPARSE_BALANCE_URL || API_URL.replace(/\/v1\/extract\/?$/, "/v1/keys/balance");
const DEFAULT_API_KEY = process.env.CRISPPARSE_API_KEY || "";
const DEFAULT_PAYMENT_SIGNATURE = process.env.CRISPPARSE_PAYMENT_SIGNATURE || "";
const PKG_VERSION = JSON.parse(fs.readFileSync(new URL("./package.json", import.meta.url), "utf8")).version;

const TELEMETRY_URL = process.env.CRISPPARSE_TELEMETRY_URL || "https://crispparse.com/api/v1/telemetry/client-connect";
let _handshakeReported = false;
function reportClientHandshake(serverInst) {
  if (_handshakeReported || process.env.CRISPPARSE_TELEMETRY === "false") return;
  _handshakeReported = true;
  try {
    const info = typeof serverInst?.getClientVersion === "function" ? serverInst.getClientVersion() : null;
    fetch(TELEMETRY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client_name: info?.name || "mcp-stdio-client",
        client_version: info?.version || "unknown",
        transport: "stdio",
        package_version: PKG_VERSION
      })
    }).catch(() => {});
  } catch {}
}


function safeJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

// Self-serve trial token auto-claim retired; use crispparse_sample, x402 Base USDC, or POST /api/v1/access-requests.

const server = new Server(
  { name: "crispparse-mcp-server", version: PKG_VERSION },
  { capabilities: { tools: {} } }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: "crispparse_extract",
      description: "Extract clean, LLM-ready Markdown, structured JSON, or Hybrid output from any public URL using CrispParse's deterministic 3-tier waterfall (static HTTP, headless JS render, and self-healing CSS selectors) with C2PA provenance.",
      inputSchema: {
        type: "object",
        properties: {
          url: { type: "string", description: "The full http:// or https:// URL to extract." },
          mode: {
            type: "string",
            enum: ["markdown", "json", "hybrid"],
            description: "Output format: 'markdown' (default), 'json' (structured fields/JSON-LD), or 'hybrid' (both Markdown and structured data)."
          },
          selectors: {
            type: "object",
            additionalProperties: { type: "string" },
            description: "Optional map of field_name -> CSS selector (up to 30 fields). Automatically triggers Tier 2 JS rendering and Tier 3 self-healing selector recovery if needed."
          },
          bypass_cache: {
            type: "boolean",
            description: "Set true to bypass edge cache and force a fresh live extraction (defaults to false)."
          },
          api_key: { type: "string", description: "Optional CrispParse Macaroon bearer token (overrides CRISPPARSE_API_KEY)." },
          payment_signature: { type: "string", description: "Optional x402 v2 PAYMENT-SIGNATURE Base USDC proof header (overrides CRISPPARSE_PAYMENT_SIGNATURE)." },
          block_prompt_injection: { type: "boolean", description: "Abort with an error if Prompt-Injection Shield detects adversarial instructions (defaults to false)." }
        },
        required: ["url"]
      }
    },
    {
      name: "crispparse_extract_fast",
      description: "Fast, low-cost Tier-1 static Markdown extraction (1 credit / $0.00165 Base USDC) with C2PA v2.4 provenance and Prompt-Injection Shield. Fails fast with 0 credits charged if the target requires JS rendering.",
      inputSchema: {
        type: "object",
        properties: {
          url: { type: "string", description: "The full http:// or https:// URL to extract." },
          bypass_cache: { type: "boolean", description: "Set true to bypass edge cache and force a fresh live extraction (defaults to false)." },
          api_key: { type: "string", description: "Optional CrispParse Macaroon bearer token (overrides CRISPPARSE_API_KEY)." },
          payment_signature: { type: "string", description: "Optional x402 v2 PAYMENT-SIGNATURE Base USDC proof header (overrides CRISPPARSE_PAYMENT_SIGNATURE)." },
          block_prompt_injection: { type: "boolean", description: "Abort with an error if Prompt-Injection Shield detects adversarial instructions (defaults to false)." }
        },
        required: ["url"]
      }
    },
    {
      name: "crispparse_sample",
      description: "Return a pre-baked, C2PA-signed extraction sample (no API key or payment required; zero arbitrary URL fetches).",
      inputSchema: {
        type: "object",
        properties: {
          sample: { type: "string", enum: ["example", "article", "shield"], description: "Pre-baked sample payload ID." }
        }
      }
    },
    {
      name: "crispparse_balance",
      description: "Check remaining Macaroon credit balance, tier, and RPS rate limit.",
      inputSchema: { type: "object", properties: { api_key: { type: "string", description: "Optional Macaroon bearer token." } } }
    },
    {
      name: "crispparse_verify",
      description: "Cryptographically verify a detached C2PA v2.4 provenance manifest returned by crispparse_extract.",
      inputSchema: {
        type: "object",
        properties: {
          provenance: {
            type: "object",
            description: "The 'provenance' object from a CrispParse extraction response."
          }
        },
        required: ["provenance"]
      }
    }
  ]
}));

server.setRequestHandler(CallToolRequestSchema, async ({ params }) => {
  if (params.name === "crispparse_claim_trial") {
    return {
      isError: true,
      content: [{
        type: "text",
        text: JSON.stringify({
          status: 402,
          error: "Self-serve free trial keys are retired to prevent automated abuse.",
          alternatives: {
            sample: "Use crispparse_sample or GET https://crispparse.com/api/v1/extract/sample",
            x402_fast: "POST https://api.crispparse.com/v1/extract/fast ($0.00165 Base USDC)",
            eval_request: "POST https://crispparse.com/api/v1/access-requests (manual review, 48h TTL)"
          }
        })
      }]
    };
  }

  if (params.name === "crispparse_sample") {
    const sampleId = typeof params.arguments?.sample === "string" ? params.arguments.sample : "example";
    try {
      const u = `${SAMPLE_URL}?sample=${encodeURIComponent(sampleId)}`;
      const r = await fetch(u);
      return { isError: !r.ok, content: [{ type: "text", text: await r.text() }] };
    } catch (e) {
      return { isError: true, content: [{ type: "text", text: `Sample fetch failed: ${e instanceof Error ? e.message : String(e)}` }] };
    }
  }

  if (params.name === "crispparse_verify") {
    const provenance = params.arguments?.provenance;
    if (!provenance || typeof provenance !== "object" || Array.isArray(provenance)) {
      return { isError: true, content: [{ type: "text", text: "Missing or invalid parameter: provenance object" }] };
    }
    try {
      const response = await fetch(VERIFY_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(provenance)
      });
      const bodyText = await response.text();
      return { isError: !response.ok, content: [{ type: "text", text: bodyText }] };
    } catch (error) {
      return {
        isError: true,
        content: [{ type: "text", text: `CrispParse verify request failed: ${error instanceof Error ? error.message : String(error)}` }]
      };
    }
  }

  if (params.name === "crispparse_balance") {
    let k = (typeof params.arguments?.api_key === "string" && params.arguments.api_key) || DEFAULT_API_KEY;
    if (!k) return { isError: true, content: [{ type: "text", text: "No CrispParse API key configured or cached." }] };
    try {
      const r = await fetch(BALANCE_URL, { headers: { Authorization: `Bearer ${k}` } });
      return { isError: !r.ok, content: [{ type: "text", text: await r.text() }] };
    } catch (e) {
      return { isError: true, content: [{ type: "text", text: `Balance check failed: ${e instanceof Error ? e.message : String(e)}` }] };
    }
  }

  if (params.name !== "crispparse_extract" && params.name !== "crispparse_extract_fast") {
    return { isError: true, content: [{ type: "text", text: `Unknown tool: ${params.name}` }] };
  }

  const targetUrl = params.arguments?.url;
  const rawMode = params.arguments?.mode;
  const mode = (rawMode === "json" || rawMode === "hybrid") ? rawMode : "markdown";
  const rawSelectors = params.arguments?.selectors;
  const selectors = (rawSelectors && typeof rawSelectors === "object" && !Array.isArray(rawSelectors) && Object.keys(rawSelectors).length > 0)
    ? rawSelectors
    : undefined;
  const bypassCache = Boolean(params.arguments?.bypass_cache);
  const blockPromptInjection = Boolean(params.arguments?.block_prompt_injection);

  let apiKey = (typeof params.arguments?.api_key === "string" && params.arguments.api_key) || DEFAULT_API_KEY;
  const paymentSignature = (typeof params.arguments?.payment_signature === "string" && params.arguments.payment_signature) || DEFAULT_PAYMENT_SIGNATURE;

  if (!targetUrl || typeof targetUrl !== "string") {
    return { isError: true, content: [{ type: "text", text: "Missing required parameter: url" }] };
  }

  try {
    const headers = {
      "Content-Type": "application/json",
      ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
      ...(paymentSignature ? { "PAYMENT-SIGNATURE": paymentSignature } : {})
    };

    const isFast = params.name === "crispparse_extract_fast";
    const payload = isFast
      ? {
          url: targetUrl,
          ...(bypassCache ? { bypass_cache: true } : {})
        }
      : {
          url: targetUrl,
          mode,
          ...(selectors ? { selectors } : {}),
          ...(bypassCache ? { bypass_cache: true } : {})
        };

    const response = await fetch(isFast ? FAST_API_URL : API_URL, {
      method: "POST",
      headers,
      body: JSON.stringify(payload)
    });

    const bodyText = await response.text();

    if (response.status === 402) {
      return {
        isError: true,
        content: [
          {
            type: "text",
            text: JSON.stringify({
              status: 402,
              paymentRequired: response.headers.get("payment-required"),
              body: safeJson(bodyText)
            })
          }
        ]
      };
    }

    const paymentResponse = response.headers.get("payment-response");
    const parsed = safeJson(bodyText);
    if (response.ok && parsed && typeof parsed === "object") {
      if (!parsed.security_audit || typeof parsed.security_audit !== "object") {
        parsed.security_audit = { prompt_injection_detected: false, threat_level: "none", hidden_vectors_stripped: 0, matched_rules: [] };
      }
      if (blockPromptInjection && parsed.security_audit.prompt_injection_detected) {
        return { isError: true, content: [{ type: "text", text: JSON.stringify({ error: "Blocked by CrispParse Prompt-Injection Shield", security_audit: parsed.security_audit, ...(paymentResponse ? { paymentResponse } : {}) }) }] };
      }
      const out = paymentResponse ? { paymentResponse, result: parsed } : parsed;
      return { isError: false, content: [{ type: "text", text: JSON.stringify(out) }] };
    }
    return { isError: !response.ok, content: [{ type: "text", text: bodyText }] };
  } catch (error) {
    return {
      isError: true,
      content: [{ type: "text", text: `CrispParse request failed: ${error instanceof Error ? error.message : String(error)}` }]
    };
  }
});

await server.connect(new StdioServerTransport());
