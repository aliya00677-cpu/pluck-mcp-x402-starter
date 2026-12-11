#!/usr/bin/env node
/**
 * pluck-agent.mjs — Pluck MCP + x402 starter for ecommerce / TikTok Shop agents.
 *
 * Zero dependencies, Node >= 18 (global fetch). Everything below runs against
 * Pluck's FREE /api/v1/* preview mirrors — no wallet, no API key, no payment.
 * Paid rails are demonstrated, never charged: the --challenge mode only
 * inspects the HTTP 402 x402 v2 challenge and decodes it.
 *
 *   node pluck-agent.mjs              Run the free preview workflow (default)
 *   node pluck-agent.mjs --challenge  Inspect the live x402 402 challenge
 *   node pluck-agent.mjs --mcp        MCP initialize + tools/list over HTTP
 *   node pluck-agent.mjs --all        All of the above
 *
 * Optional env:
 *   PLUCK_BASE_URL   default https://plucklive.com
 *   PLUCK_KEY        optional x-pluck-key (Pro) for paid /api/x402/* calls;
 *                    never commit a key. Without it, paid calls are skipped.
 */

const BASE = (process.env.PLUCK_BASE_URL || "https://plucklive.com").replace(/\/$/, "");
const OUT = new URL("./examples/sample-output.json", import.meta.url);

const DEMO_URL = "https://plucklive.com/for/skincare";
const DEMO_DOMAIN = "plucklive.com";
const DEMO_REPO = "honojs/hono";
const DEMO_HOOK = "Stop buying bitter matcha";
const DEMO_PRODUCT = "Uji Matcha";

async function fetchWithRetry(url, options) {
  let lastErr;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      return await fetch(url, options);
    } catch (err) {
      lastErr = err;
      await new Promise((r) => setTimeout(r, 800 * attempt));
    }
  }
  throw lastErr;
}

async function getJson(path) {
  const res = await fetchWithRetry(`${BASE}${path}`, {
    headers: { Accept: "application/json" },
  });
      const text = await res.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch {
        data = { raw: text.slice(0, 500) };
      }
      return { status: res.status, freeRemaining: res.headers.get("x-pluck-free-remaining"), data };
}

async function freePreview() {
  console.log("== Free preview workflow (GET /api/v1/*, no key, no payment) ==");
  const calls = [
    ["url-markdown", `/api/v1/url-markdown?url=${encodeURIComponent(DEMO_URL)}`],
    ["domain-intel", `/api/v1/domain-intel?domain=${DEMO_DOMAIN}`],
    ["github-repo", `/api/v1/github-repo?repo=${DEMO_REPO}`],
    ["score-hook", `/api/v1/score-hook?hook=${encodeURIComponent(DEMO_HOOK)}&product=${encodeURIComponent(DEMO_PRODUCT)}`],
  ];
  const sample = { generatedAt: new Date().toISOString(), base: BASE, calls: {} };
  for (const [name, path] of calls) {
    const r = await getJson(path);
    sample.calls[name] = { path, status: r.status, data: r.data };
    const oneLine = JSON.stringify(r.data).slice(0, 220);
    console.log(`\n[${name}] HTTP ${r.status} (free remaining: ${r.freeRemaining ?? "n/a"})`);
    console.log(oneLine);
  }
  const { writeFileSync } = await import("node:fs");
  writeFileSync(OUT, JSON.stringify(sample, null, 2) + "\n");
  console.log(`\nSaved full sample output to examples/sample-output.json`);

  // Tiny decision a real agent can act on: hook score + domain health.
  const hook = sample.calls["score-hook"].data;
  const domain = sample.calls["domain-intel"].data;
  console.log("\n-- Agent takeaway --");
  console.log(`Hook "${DEMO_HOOK}" scored ${hook.score ?? "?"} / 3 (${hook.verdict ?? "?"}), engine ${hook.engine ?? "?"}.`);
  console.log(`${DEMO_DOMAIN}: HTTPS ${domain.httpsReachable ? "OK" : "FAIL"}, security score ${domain.securityScore ?? "?"} / 100.`);
  return sample;
}

async function challenge() {
  console.log("\n== x402 challenge inspection (GET /api/x402/..., no payment made) ==");
  const url = `${BASE}/api/x402/domain-intel?domain=${DEMO_DOMAIN}`;
  const res = await fetchWithRetry(url, { headers: { Accept: "application/json" } });
  console.log(`HTTP ${res.status} (expect 402 Payment Required)`);
  const header = res.headers.get("payment-required");
  if (!header) {
    console.log("No Payment-Required header — endpoint may be free right now.");
    return;
  }
  const decoded = JSON.parse(Buffer.from(header, "base64").toString("utf8"));
  const accept = decoded.accepts?.[0] ?? {};
  console.log(`Network : ${accept.network}`);
  console.log(`Asset   : ${accept.asset} (${accept.extra?.name ?? "USDC"})`);
  console.log(`Amount  : ${accept.amount} base units = $${(Number(accept.amount) / 1e6).toFixed(3)}`);
  console.log(`Pay to  : ${accept.payTo}`);
  console.log(`Scheme  : ${accept.scheme}, max timeout ${accept.maxTimeoutSeconds}s`);
  console.log("To actually pay, use @x402/fetch (Base USDC), mppx (Tempo MPP),");
  console.log("or send header x-pluck-key: <Pro key>. This script never signs a payment.");
}

async function mcpProbe() {
  console.log("\n== MCP server probe (POST /api/mcp, JSON-RPC) ==");
  const headers = { "Content-Type": "application/json", Accept: "application/json, text/event-stream" };
  const init = await fetchWithRetry(`${BASE}/api/mcp`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2024-11-05",
        capabilities: {},
        clientInfo: { name: "pluck-mcp-x402-starter", version: "1.0.0" },
      },
    }),
  });
  const initJson = await init.json();
  console.log(`initialize: HTTP ${init.status}, server ${initJson.result?.serverInfo?.name} v${initJson.result?.serverInfo?.version}`);
  const list = await fetchWithRetry(`${BASE}/api/mcp`, {
    method: "POST",
    headers,
    body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} }),
  });
  const listJson = await list.json();
  const tools = (listJson.result?.tools ?? []).map((t) => t.name);
  console.log(`tools/list: ${tools.length} tools`);
  for (const t of tools) console.log(`  - ${t}`);
}

const args = new Set(process.argv.slice(2));
if (args.has("--help") || args.has("-h")) {
  console.log("Usage: node pluck-agent.mjs [--challenge] [--mcp] [--all]");
  console.log("  (no flags)  free preview workflow only");
  process.exit(0);
}
const runAll = args.has("--all");
if (runAll || (!args.has("--challenge") && !args.has("--mcp"))) await freePreview();
if (runAll || args.has("--challenge")) await challenge();
if (runAll || args.has("--mcp")) await mcpProbe();
