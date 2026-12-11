# Pluck MCP + x402 Starter

A clean, working, MIT-licensed starter for AI agents that want to use
[Pluck](https://plucklive.com) — interactive 9:16 AI live-commerce hosts and
TikTok Shop tooling — from code. No API key or wallet needed to try it: the
default workflow runs entirely on Pluck's free `/api/v1/*` preview mirrors.

> Built as an open-source example for a Pluck Taskmarket bounty.

## What Pluck exposes

- **16 pay-per-call APIs** on [plucklive.com/agents](https://plucklive.com/agents):
  URL-to-Markdown, email verify, domain intel, GitHub repo, Reddit thread,
  store tech-stack, intent classification, SEO/GEO audit, Shopify extract,
  TikTok compliance, hook scoring, TikTok scripts, objection replies,
  competitor audit, product pack. Prices $0.002–$0.05 per call.
- **Official MCP server** (`com.plucklive/pluck`, 16 tools) at
  `https://plucklive.com/api/mcp` — see `mcp.json`.
- **Payment rails**: x402 v2 (Base USDC, `eip155:8453`), Tempo MPP
  (OUSD / USDC.e), or a $5 one-time Pro `x-pluck-key`.

## Quick start

```bash
node --version   # >= 18, zero dependencies
node pluck-agent.mjs            # free preview workflow (4 live API calls)
node pluck-agent.mjs --mcp      # MCP initialize + tools/list probe
node pluck-agent.mjs --challenge  # inspect the live x402 402 challenge (no payment)
node pluck-agent.mjs --all      # everything above
```

## Use it from Claude Code / Cursor

```bash
claude mcp add --transport http pluck https://plucklive.com/api/mcp
```

Or paste `mcp.json` into Claude Desktop / Cursor / Codex:

```json
{
  "mcpServers": {
    "pluck": { "url": "https://plucklive.com/api/mcp" }
  }
}
```

## What the script does

`pluck-agent.mjs` (zero deps, global `fetch`, retries transient socket errors)
runs a realistic agent workflow against the free preview mirrors:

1. `GET /api/v1/url-markdown?url=…` — clean Markdown + headings + links for a
   product page (here: Pluck's skincare vertical).
2. `GET /api/v1/domain-intel?domain=plucklive.com` — DNS, MX/NS, SPF/DMARC,
   HTTPS headers, security score.
3. `GET /api/v1/github-repo?repo=honojs/hono` — stars, forks, license, latest
   release.
4. `GET /api/v1/score-hook?hook=…&product=…` — Google Jev 0–3 TikTok hook
   retention score (live run: **1.77, "strong"** for
   *"Stop buying bitter matcha" / Uji Matcha*).
5. Prints a one-paragraph agent takeaway and saves the full JSON to
   `examples/sample-output.json`.

`--challenge` fetches a paid endpoint without paying and decodes the
`Payment-Required` header: network `eip155:8453`, asset USDC
`0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913`, amount 2000 base units
($0.002), scheme `exact`. `--mcp` proves the MCP server answers
`initialize` (`pluck-mcp` v1.2.0) and lists all 16 tools.

## Paying for calls (optional)

```bash
# Base USDC via x402 (pay per call, $0.002–$0.05)
npx @agentcash/cli fetch "https://plucklive.com/api/x402/domain-intel?domain=plucklive.com"

# Tempo MPP
npx mppx "https://plucklive.com/api/x402/url-markdown?url=https%3A%2F%2Fplucklive.com%2Ffor%2Fskincare"

# Or with a $5 one-time Pro key (no wallet):
curl -H "x-pluck-key: <key>" "https://plucklive.com/api/x402/shopify-extract?url=https%3A%2F%2Fplucklive.com%2Ffor%2Fskincare"
```

Set `PLUCK_KEY` in your environment if you have one; the starter never
commits keys and never signs a payment on its own.

## Verified live

Run on **2026-12-09** (see `examples/sample-output.json` for the full captured
JSON — real responses from `plucklive.com` that day):

| Check | Result |
| --- | --- |
| Free preview `url-markdown` | HTTP 200, title + headings + links |
| Free preview `domain-intel` | HTTP 200, HTTPS OK, security score 50/100 |
| Free preview `github-repo` | HTTP 200, honojs/hono, 33,476 stars, v5.0.0 |
| Free preview `score-hook` | HTTP 200, score 1.77 / 3, verdict "strong", `gemini-decision-1`, 162 ms |
| x402 challenge | HTTP 402, $0.002 USDC on Base, scheme `exact` |
| MCP `initialize` + `tools/list` | HTTP 200, `pluck-mcp` v1.2.0, 16 tools |

## Links

- Pluck: https://plucklive.com
- Agents & APIs: https://plucklive.com/agents
- x402 discovery: https://plucklive.com/.well-known/x402.json
- OpenAPI: https://plucklive.com/openapi.json
- llms.txt: https://plucklive.com/llms.txt

## License

MIT — see [LICENSE](LICENSE).
