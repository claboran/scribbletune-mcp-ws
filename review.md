# Scribbletune MCP — Upgrade & Goal Review

_Date: 2026-12-05 · Branch: `feature/revamp_and_rework` (not pushed)_

## 1. Summary

The workspace was brought up to date (NestJS 12, `@rekog/mcp-nest` 2 on MCP SDK v2, Nx 24) and checked against the project's goal: **an AI agent acts as a creative co-producer.** You describe a musical idea, the agent reads the Scribbletune docs, calls the tools, the MIDI clip is stored in Valkey, and you get a download link for your DAW.

**Verdict:** the core loop works end to end. Until this round, the chord/arp path broke whenever the agent followed the server's own hint; that is now fixed. The biggest remaining risks to the goal are (a) whether agents ever see the docs and (b) download links that only work on the local machine.

## 2. What was done

| Commit | Change |
|---|---|
| `d0ea104` | Baseline fixes. A markdown escaping bug in the docs resource (`\|` in table cells) was found by lint. |
| `f8a8b49` … `5bf8ac4` | Nx 22 → 24 guided migration (one commit per migration). Brings TypeScript 6, ESLint 10 and webpack-cli 7. |
| `a3c1fea` | **feat!:** NestJS 11 → 12 and `@rekog/mcp-nest` 1.9 → 2.2 (MCP SDK v2). |
| `bd6cc88` | **fix:** `get-progression` told agents to pass chord names to `generate-clip`. |
| `7652e76` | In-range dependency bumps and security fixes. |
| `aa9bb48` | README and PLAN.md updated. |

### Key changes

- **MCP server.** Tools and resources are `@McpController` classes running through `McpStrategy` (a Nest microservice transport). The single `/mcp` endpoint (stateless Streamable HTTP, JSON responses) serves both the 2025-era protocol and the stateless `2026-07-28` revision.
- **Server instructions.** On `initialize`, the server now tells clients to read `scribbletune://docs/overview` (and the genre guide) and to call `get-progression` before chord/arp clips.
- **Error surfacing.** `McpExceptionFilter` keeps tool errors (e.g. "progression is required") visible to the agent. Without it, mcp-nest 2 masks them as "Internal server error".
- **midi-store.** `nestjs-zod` was removed because it has no Nest 12 release. Swagger 12 documents the zod schema directly through a small `standardSchemaConverter` (`config/zod-openapi.converter.ts`). The OpenAPI component name is unchanged, so the generated client still matches. `uuid` was replaced by `node:crypto` `randomUUID`.
- **Removed packages:** `@modelcontextprotocol/sdk` (replaced by `@modelcontextprotocol/server|core|node` v2), `nestjs-zod`, `axios`, `uuid`, `webpack-dev-server` (unused; it carried the remaining critical advisories).
- **New tests:** `mcp.protocol.spec.ts` sends real JSON-RPC over HTTP. It covers initialize, tools/resources list and read, `get-progression`, `generate-clip` (checks the MThd header), the degrees round trip, error surfacing and argument validation.

### Deviations from the plan

- **Steps 3 and 4 were merged.** Nest 12 and mcp-nest 2 can't be installed separately: mcp-nest 1.9 and nestjs-zod both pin Nest 11.
- **Nx provenance check.** `nx migrate` fails under npm 12 because `npm view --json` now returns an array. Skipping the check was *not* done. Instead, Nx 24.1.1's attestation was verified by hand, Nx was installed normally, `npm audit signatures` passed, and the migration ran from the local install (`NX_MIGRATE_USE_LOCAL=true`).
- **Build args.** webpack-cli 7 dropped `--node-env`; the builds now use `--config-node-env=X --mode=X`.

### Verification

- `nx run-many -t lint test build`: all 6 tasks pass. 45 tests in the MCP server, 11 in midi-store.
- Full stack (Valkey via docker compose, both built apps): initialize, resources, both tools, descriptive errors and `.mid` download (200, `audio/midi`, MThd header). Checked with both the 2025 and the 2026-07-28 protocol.
- `npm audit --omit=dev`: 0 vulnerabilities. Dev dependencies have 39 low/moderate issues and none high or critical. zod 4.6.7 and hono fix high-severity issues on the request path.

## 3. Goal review

### What works

| Step of the goal | Status |
|---|---|
| Agent discovers the tools | ✅ `tools/list` with zod-derived JSON schemas |
| Agent reads the music docs | ⚠️ Served as 7 resources (~15 KB / ~3.8k tokens). Whether they get read depends on the client (see gap 1). |
| Agent picks a progression | ✅ `get-progression` (fixed this round) |
| Agent generates a clip | ✅ `generate-clip`: riff / chord / arp / explicit notes |
| MIDI stored with an expiry | ✅ Valkey, 1 h TTL |
| User gets a DAW-ready file | ⚠️ Works on the same machine only (see gap 2) |

### Fixed this round: the chord/arp path

`get-progression` returned chord names (`Cmaj_4 Fmaj_4 …`) and its hint said to pass them to `generate-clip`. That tool expects Roman numeral degrees (`I IV V`), so following the hint failed with `Cannot read properties of undefined`. The error came from the original PLAN.md spec (section 7.2).

Now:
- `get-progression` returns `{ degrees, progression, chordNames, hint }`. `progression` can be passed straight to `generate-clip`.
- `generate-clip` rejects anything that isn't a degree with a clear message.
- `III+` is not accepted: scribbletune resolves it, but `clip()` can't render the result.
- A protocol test covers the round trip.

### Remaining gaps (priority order)

1. **Agents may never read the docs.** Most MCP clients, Claude Desktop included, don't let the model fetch resources on its own; the user must attach them. The genre/scale guide is the project's most valuable part and it's small. Options:
   - Expose the docs through a `get-docs(topic)` tool, or fold the key guidance into the tool descriptions.
   - Offer them as MCP prompts (e.g. "produce a clip in genre X"), or use mcp-nest 2's Skills support.
   - The new server `instructions` text is a partial fix only.
2. **Download links are local only.** `downloadUrl` points at `http://localhost:3001`, which works only when agent, server and DAW share a machine. For remote use:
   - A configurable public base URL.
   - Container images for both apps (there are no Dockerfiles yet).
   - Return the clip as an MCP `resource_link` content item, plus `outputSchema`/`structuredContent`, instead of a URL inside JSON text.
3. **Musically wrong results.**
   - `V7` produces `Gmaj7` (major 7th) instead of the dominant `G7`.
   - `ii` in a minor key gives a minor chord; only `ii°` gives the diminished `Bm7b5`.
   - Random minor progressions sometimes use major-key casing.
   - `get-progression` accepts 9 modes, while `generate-clip` accepts any of scribbletune's 80+ scales.
   - `chordNames` carry octave suffixes (`_4`), which read oddly to agents.

   Jazz and neo-soul requests are the most affected. Either map degrees to the intended chords yourself, or document the quirks in the genre guide.
4. **Single clips only.** There is no way to build an arrangement (several parts sharing a key and tempo, e.g. bass + chords + arp). A multi-clip tool or a zip download would fit the "co-producer" idea better.
5. **Onboarding.** The roadmap item "example client config" is still open and is the cheapest adoption win:
   ```sh
   claude mcp add --transport http scribbletune http://localhost:3000/mcp
   ```
   Plus a Claude Desktop / other client JSON snippet in the README.
6. **Hardening.**
   - DNS-rebinding/Origin protection is off. mcp-nest 2 enables it with `security: { allowedOrigins: 'localhost' }`.
   - Neither the MCP server nor the store has authentication. That's fine on localhost and required before exposing either one.
   - There is no CI. It would need Node ≥ 24.9 and Docker for the testcontainers tests.

## 4. Needs your attention

- **npm 12 blocked install scripts** for 7 packages: `@parcel/watcher`, `@scarf/scarf`, `@swc/core`, `cpu-features`, `nx`, `protobufjs`, `ssh2`. Everything works without them. Review them with `npm install-scripts ls` and approve what you trust.
- **Node ≥ 24.9 for tests.** NestJS 12 is ESM-only, and Jest loads it via `--experimental-vm-modules`. The apps themselves run on Node 20.19+.
- **Held back:** TypeScript 7, `@types/node` 26, ioredis 6, testcontainers 12.
- **Tech debt before TypeScript 7:**
  - The tsconfigs use `ignoreDeprecations: "6.0"` for `baseUrl` and the old module resolution.
  - `nx.json` has `affected.legacy: true`.
  - Several older files aren't prettier-formatted; they were left alone to keep the diffs readable.
  - The OpenAPI client generator needs Java.

## 5. Suggested next steps

1. Expose the docs as a tool or prompts (gap 1). This is a small change with the biggest effect on output quality.
2. Add the client config snippet and the Origin allowlist (gaps 5 and 6). Each takes minutes.
3. Fix the `V7` and minor `ii` mapping (gap 3).
4. Add CI (lint, test, build on Node 24.9+ with Docker).
5. Then: `resource_link` output, a public base URL with Dockerfiles, multi-clip arrangements.
