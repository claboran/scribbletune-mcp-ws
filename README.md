# scribbletune-mcp-server

> **Work in progress.** The server is functional but actively evolving. Feedback, ideas, bug reports, and contributions are warmly welcome — please open an issue or a PR.

An [MCP (Model Context Protocol)](https://modelcontextprotocol.io/) server that brings MIDI generation into AI agent workflows. It wraps [Scribbletune](https://scribbletune.com/) — a wonderful open-source library by [Walmik Deshpande](https://github.com/walmik) — and exposes it as a set of tools and resources that an LLM can call to compose and export MIDI clips.

---

## The idea

Modern AI assistants can talk about music — genres, moods, harmony, rhythm — but they can't *produce* it in a form you can load into your DAW. This project bridges that gap.

The intended workflow is an **AI agent acting as a creative co-producer**:

1. You describe a musical idea in natural language —  
   *"2-bar Deep Tech bassline in G# minor, 131 BPM, plucky, 16th-note groove"*
2. The agent reads the Scribbletune concept docs exposed as MCP resources to understand scales, patterns, and articulation parameters
3. It translates your idea into a structured tool call, discussing options with you if needed
4. The server generates a MIDI file and stores it in a key-value store
5. The agent hands you a download link — drag the `.mid` file straight into Ableton, Logic, FL Studio, or any DAW

No coding required on your end. The agent handles the translation from musical intent to MIDI.

---

## Features

- **Streamable HTTP transport** — stateless MCP over HTTP; one endpoint serves both the 2025-era protocol (`initialize` handshake) and the stateless `2026-07-28` revision, so it works with older and current MCP clients (Claude Desktop, Claude Code, custom agents, etc.)
- **`generate-clip` tool** — generate a MIDI clip from a musical description (riff, chord progression, or arpeggio)
- **`get-progression` tool** — resolve scale degrees to chord names before generating a clip
- **7 MCP resources** — Scribbletune concept documentation as Markdown so the agent understands notes, patterns, scales, chords, progressions, and genre-specific guidance out of the box
- **MIDI store service** — dedicated NestJS service backed by [Valkey](https://valkey.io/) for storing and serving MIDI files with Swagger UI
- Built with [NestJS](https://nestjs.com/) 12, [@rekog/mcp-nest](https://github.com/rekog-labs/MCP-Nest) 2 (on the MCP TypeScript SDK v2), and [Nx](https://nx.dev/) 24

---

## Architecture

```
Your AI Agent (Claude, GPT, etc.)
        │
        │  MCP  (Streamable HTTP, stateless)
        ▼
scribbletune-mcp-server   :3000
        │
        │  POST /clips
        ▼
scribbletune-midi-store   :3001
        │
        ▼
   Redis / Valkey

        ↓
User downloads .mid → imports into DAW
```

---

## Getting started

### Prerequisites

- Node.js 24.9+ (the apps themselves run on 20.19+, but Jest needs 24.9+ to load the ESM-only NestJS 12 packages)
- npm 11+
- Docker (for Valkey and the midi-store integration tests)

### Install

```bash
git clone https://github.com/claboran/scribbletune-mcp-ws.git
cd scribbletune-mcp-ws
npm install
```

### Start the full local stack

```bash
npm run valkey:up   # start Valkey in Docker
npm run dev         # start both apps in parallel
```

- MCP server: `http://localhost:3000/mcp`
- MIDI store: `http://localhost:3001`
- MIDI store Swagger UI: `http://localhost:3001/api`

To run apps individually:

```bash
npm run mcp:dev     # MCP server only
npm run store:dev   # MIDI store only
```

### Inspect with MCP Inspector

With the dev server running, open a second terminal:

```bash
npm run mcp:inspect
```

This launches the [@modelcontextprotocol/inspector](https://github.com/modelcontextprotocol/inspector) UI in your browser. Follow these steps to connect:

1. Set **Transport Type** to `Streamable HTTP`
2. Set **URL** to `http://localhost:3000/mcp`
3. Click **Connect**
4. Use the **Resources** tab to read the Scribbletune concept docs
5. Use the **Tools** tab to call `generate-clip` or `get-progression` interactively

![MCP Inspector showing generate-clip and get-progression tools connected to the local server](doc-images/using-mcp-inspector.png)

### Connect Claude Code

With the stack running, register the server with [Claude Code](https://docs.claude.com/en/docs/claude-code/mcp):

```bash
claude mcp add --transport http scribbletune http://localhost:3000/mcp
```

This adds it for the current project only (the default `local` scope). Add `--scope user` to use it in every project, or `--scope project` to write a shared `.mcp.json` into the repo. Check the connection with `claude mcp list` or `/mcp` inside a session, then ask for a clip, e.g. *"Write a 2-bar deep house bassline in F minor at 124 BPM"*. Remove it again with `claude mcp remove scribbletune`.

The download link points at `localhost:3001`, so Claude Code and your DAW need to run on the same machine as the stack.

### Build

```bash
npm run mcp:build
```

---

## Example — multi-turn creative session

The real value of the MCP server is the back-and-forth between you and the agent. Here's what a real session looks like, including the `notes` override for precise melodic control.

---

**You:** I want a Deep Tech top bassline, 2 bars, 1/16 notes, D#2, a bit of movement in the second bar going up a perfect fifth.

**Agent:**
> Perfect fifth from D#2 is A#2 (+7 semitones). I'll keep bar 1 sparse and anchored, then climb in bar 2. Using phrygian feel — the minor 2nd (E2/F2) adds that hypnotic tension typical of deep tech.
>
> *(calls `generate-clip`)*

```json
{
  "command": "riff",
  "notes": "D#2 D#2 F2 D#2 F2 D#2 D#2 F2 G2 G#2 A#2 A#2 A#2 A#2 G#2 A#2",
  "pattern": "x--x-x--x---x--xx-x-xx-x-xx-x-xx",
  "subdiv": "16n",
  "bpm": 131,
  "amp": 90
}
```

> Download your clip: `http://localhost:3001/clips/8c7d8d4e-…`
>
> A rendered example of this exact clip is available at [midi/clip.mid](midi/clip.mid).

---

**You:** Nice. The second bar feels a bit crowded — space it out and make the climb slower.

**Agent:**
> I'll thin out bar 2 — fewer hits, longer gaps between the ascending notes, so the climb breathes more.
>
> *(calls `generate-clip` again with revised notes and pattern)*

---

**You:** Can you add a sub bass underneath? Same key, just D#1, whole notes.

**Agent:**
> That's a separate clip — one whole note per bar, sitting underneath.
>
> *(calls `generate-clip` with `root=D#1`, `mode=phrygian`, `pattern=x_`, `subdiv=1m`)*
> Download your sub: `http://localhost:3001/clips/…`

---

Import both `.mid` files into separate DAW tracks, layer them — done.

> **Note on the `notes` override:** Whenever you describe a melody with specific pitches ("go up a fifth", "land on the major 7th"), the agent uses the `notes` parameter directly rather than deriving from a scale. This gives it precise per-step melodic control that scale-based generation can't provide.

---

## MCP tools

### `generate-clip`

Generates a MIDI clip and returns a download key and URL.

| Parameter | Type | Description |
|-----------|------|-------------|
| `command` | `riff` \| `chord` \| `arp` | Type of clip: melodic line, chord block, or arpeggio |
| `root` | string | Root note with octave, e.g. `"G#3"` — not needed with `notes` |
| `mode` | string | Scale name, e.g. `"minor"`, `"dorian"`, `"phrygian"` — not needed with `notes` |
| `notes` | string | Explicit notes and/or chord names, e.g. `"C4 Eb4 G4"` or `"Gm11_3 C9th_3 Fmaj7_3"` — replaces `root`/`mode`/`progression` |
| `pattern` | string | Rhythm pattern: `x`=hit `-`=rest `_`=sustain `R`=random |
| `subdiv` | string | Step duration: `"16n"` `"8n"` `"4n"` `"1m"` … |
| `progression` | string | Roman numeral scale degrees, e.g. `"I IV V ii"` or `"i VI III VII"` — required for `chord` / `arp`. Use `get-progression` to discover degrees. |
| `bpm` | number | Tempo in BPM |
| `sizzle` | string | Velocity envelope: `sin` `cos` `rampUp` `rampDown` |
| `amp` | number | Max velocity 0–127 |
| `accent` | string | Accent pattern, e.g. `"x--x"` |
| `arpCount` | number | Notes per chord for `arp` command (default 4) |
| `arpOrder` | string | Arp note order, e.g. `"3210"` descending; each digit < `arpCount`. Default ascending (`"0123"`) |

Returns `{ key, downloadUrl, ttlSeconds, meta }`, plus `chordNamesRewritten` and `warnings` when they apply.

> **Pattern vs chord count:** each `x` in the pattern plays the *next* chord (or arp note) and the pattern is not repeated.
> It needs one `x` per chord for `chord`, and chords × `arpCount` for `arp`; with fewer, the rest is dropped and the response carries a warning.
> With 4 chords, `pattern: "x___x___x___x___"` at `subdiv: "4n"` plays one chord per bar.

> **Chord names in `notes`** use `<Root><Type>_<Octave>`, e.g. `Fmaj7_3`, `Gm11_3`, `F9th_3`. Common spellings are respelled for you
> (`F9_3`→`F9th_3`, `Fadd9_3`→`FMadd9_3`, `CM7`→`Cmaj7`) and reported in `chordNamesRewritten`; unknown names fail with the list of valid types.
> A bare `F9` on its own is the *note* F in octave 9, as in Scribbletune.

### `get-progression`

Resolves scale degrees to chord names. Call this before `generate-clip` when working with `chord` or `arp` commands — then pass the returned **`progression`** string (the Roman numeral degrees, not the chord names) as `generate-clip`'s `progression` parameter. Not needed for basslines or melodic riffs.

| Parameter | Type | Description |
|-----------|------|-------------|
| `root` | string | Root note with octave |
| `mode` | enum | Scale/mode name |
| `degrees` | string | Space-separated degrees, e.g. `"I IV V ii"` — random if omitted |
| `count` | number | Number of chords when generating randomly (2–8) |

Returns `{ degrees, progression, chordNames, hint }`. Pass `progression` together with `root`/`mode`, or pass `chordNames` (optionally edited) as `notes`. Chord names in `progression` are rejected with a descriptive error.

---

## MCP resources

The agent reads these before making tool calls to avoid hallucinating invalid parameter values. They describe **tool parameters** (not the Scribbletune JavaScript API), with ready-to-copy `generate-clip` calls.

| URI | Description |
|-----|-------------|
| `scribbletune://docs/overview` | The two tools, the three ways to choose notes, the rules behind most failed calls, examples |
| `scribbletune://docs/clip` | Every `generate-clip` parameter and the response fields |
| `scribbletune://docs/notes-and-patterns` | Note names, the `notes` parameter, pattern syntax, how many `x` a pattern needs |
| `scribbletune://docs/scales` | All 80+ valid `mode` values |
| `scribbletune://docs/chords` | Chord names for `notes`, the "th" rule and respellings, every valid chord type |
| `scribbletune://docs/progression` | `get-progression`, Roman numeral degrees by mode, quirks (`V7` → maj7) |
| `scribbletune://docs/genre-scale-guide` | Genre → scale, BPM, and pattern recommendations |

---

## MIDI store client — OpenAPI code generation

The `scribbletune-midi-store` exposes a full OpenAPI 3 spec via its Swagger UI (served at `/api`). The `scribbletune-mcp-server` consumes this spec through a **generated TypeScript client** rather than a hand-written HTTP wrapper.

### How it works

1. The MIDI store serves its spec as JSON and YAML:
   - `GET http://localhost:3001/api-json`
   - `GET http://localhost:3001/api-yaml`

2. The spec is committed to `apps/scribbletune-mcp-server/open-api/scribbletune-open-api.yml`

3. The [OpenAPI Generator](https://openapi-generator.tech/) CLI produces a `typescript-fetch` client into `apps/scribbletune-mcp-server/src/midi-store-client/`

4. The `MidiStoreClient` in the MCP server imports the generated `ClipsApi` class instead of making raw `axios` / `form-data` calls

### Prerequisites

- Java 11+ (required by openapi-generator)
- The generator JAR at `open-api-generator-cli/openapi-generator-cli.jar` — download from the [OpenAPI Generator releases](https://github.com/OpenAPITools/openapi-generator/releases):

```bash
mkdir -p open-api-generator-cli
curl -L https://repo1.maven.org/maven2/org/openapitools/openapi-generator-cli/7.19.0/openapi-generator-cli-7.19.0.jar \
     -o open-api-generator-cli/openapi-generator-cli.jar
```

### Regenerate the client

With the MIDI store running (`npm run store:dev`), export the current spec, then regenerate:

```bash
# 1. Export the live spec
curl http://localhost:3001/api-yaml -o apps/scribbletune-mcp-server/open-api/scribbletune-open-api.yml

# 2. Regenerate the TypeScript fetch client
npm run store:generate:client
```

The generated files land in `apps/scribbletune-mcp-server/src/midi-store-client/` and are committed alongside the spec. Re-run these two steps whenever the MIDI store API changes.

### Generated client location

```
apps/scribbletune-mcp-server/
├── open-api/
│   └── scribbletune-open-api.yml     # committed spec snapshot
└── src/
    └── midi-store-client/            # generated — do not edit by hand
        ├── apis/
        │   └── ClipsApi.ts
        ├── models/
        │   └── SaveClipResponseDto.ts
        └── ...
```

---

## Project structure

This is an [Nx](https://nx.dev/) monorepo.

```
apps/
  scribbletune-mcp-server/   # MCP server — tools, resources, Scribbletune integration
  scribbletune-midi-store/   # MIDI store REST service — Valkey-backed, Swagger UI at /api
docker-compose.yml           # Valkey 8 for local development
```

---

## Testing

The test suite is split by concern: unit-style tests for the MIDI generation logic, and
container-backed integration tests for the storage layer.

### Running the tests

```bash
npm run mcp:test    # ScribbletunService + MCP protocol tests (Jest, no Docker needed)
npm run store:test  # ClipsService + ClipsController — Valkey integration (requires Docker)
```

### MCP server — MIDI generation (`mcp:test`)

Tests live in `apps/scribbletune-mcp-server/src/scribbletune/scribbletune.service.spec.ts`.

`ScribbletunService` is instantiated directly — no NestJS bootstrap needed — and the
generated MIDI buffers are parsed with [midi-file](https://github.com/nicktindall/midi-file)
to make structural assertions on the binary output.

**Musical scenarios covered:**

| Scenario | What is verified |
|----------|-----------------|
| README Deep Tech bassline (`notes` override, 16n, sizzle:sin) | Pitches match the note string, correct BPM, velocities within `[1, amp]` range, hit count equals `x` steps in pattern |
| G minor riff (scale-based `riff`) | All pitch classes belong to G natural minor, BPM encoding, hit count |
| C major chord progression `I IV V I` | Multi-voice noteOn events (> chord count), pitch class C present, BPM |
| Descending arpeggio `i v` in A minor | Buffer parseable, noteOn events produced, BPM |
| Sub bass D#1 whole note | MIDI note number 27, sub-bass register confirmed (< 30) |
| BPM → µs/beat encoding at 60 / 120 / 130 / 174 BPM | `microsecondsPerBeat` within ±1 µs of `60 000 000 / bpm` |
| Error paths | Throws when `root`+`mode` missing, when `progression` absent for `chord` or `arp` |

> **Why these tests matter:**
> Writing the tests surfaced three real bugs in the original documentation and tool schema:
> `getChordsByProgression` only accepts Roman numeral degrees (`"I IV V ii"`), not raw chord
> names (`"CM FM GM"`); the pattern's `x`-count determines how many chords are hit, not
> the length of the progression array; and the `get-progression` tool returns chord names
> for human reference — the **degrees** are what flows into `generate-clip`.
> All three are now corrected in the schema, MCP resources, and this README.

### MCP server — protocol (`mcp:test`)

Tests live in `apps/scribbletune-mcp-server/src/mcp/mcp.protocol.spec.ts`.

The real `ScribbletuneMcpModule` and its `McpStrategy` are booted on a random port and
driven with plain JSON-RPC over Streamable HTTP; only the midi-store client is faked.

| Test | What is verified |
|------|-----------------|
| `initialize` | Server info, tools/resources capabilities, agent `instructions` |
| `tools/list` | Both tools and their required input fields |
| `resources/list` / `resources/read` | All 7 docs, `text/markdown`, markdown table pipes stay escaped |
| `get-progression` | Schema defaults are applied (`count`) |
| `generate-clip` | MIDI buffer (`MThd`) is handed to the store, download URL returned |
| Degrees round trip | `get-progression`'s `progression` output is accepted by `generate-clip` |
| Error surfacing | Service errors reach the agent verbatim (`isError: true`), not masked |
| Argument validation | Zod errors name the offending fields |

### MIDI store — Valkey integration (`store:test`)

Tests live in `apps/scribbletune-midi-store/src/clips/clips.integration.spec.ts`.

A real [Valkey](https://valkey.io/) instance is started via
[Testcontainers](https://testcontainers.com/) (`valkey/valkey:8-alpine`) before the suite
runs and torn down afterwards. Docker must be available on the host.

The suite is split into two describe blocks that share the same container:

**`ClipsService` (6 tests) — storage logic:**
ioredis is injected directly into the service, bypassing the NestJS module system for speed.

| Test | What is verified |
|------|-----------------|
| `save` | Returns a v4 UUID id and a `clips:<id>` key |
| `fetchById` after `save` | Retrieved bytes are byte-for-byte identical to the original |
| `fetchById` unknown id | Throws `NotFoundException` |
| `deleteById` then `fetchById` | Throws `NotFoundException` after deletion |
| Custom TTL | Key TTL in Valkey is within 2 s of the requested value |
| Two independent clips | Both are retrievable without cross-contamination |

**`ClipsController` HTTP (5 tests) — full HTTP stack:**
NestJS testing module with the real `ClipsModule`, `REDIS_CLIENT` overridden with the
shared test connection, [supertest](https://github.com/ladjs/supertest) for HTTP assertions.

| Test | What is verified |
|------|-----------------|
| `POST /clips` | 201 response, `key` matches `clips:*`, `downloadUrl` contains `/clips/`, `ttlSeconds > 0` |
| `GET /clips/:id` | 200, `Content-Type: audio/midi`, body bytes match the uploaded buffer |
| `GET /clips/:unknown` | 404 |
| `DELETE /clips/:id` → `GET` | 204 on delete, then 404 on subsequent fetch |
| `Content-Disposition` | `attachment; filename="clip.mid"` present on download |

Each test runs against a clean store — `redis.flushdb()` is called in `afterEach`.

---

## Roadmap

- [x] `scribbletune-midi-store` — Valkey-backed MIDI storage with HTTP download endpoint and Swagger UI
- [x] Docker Compose setup for full local stack
- [x] Wire generated OpenAPI client into `scribbletune-mcp-server` (replace handcrafted `MidiStoreClient`)
- [ ] Multi-clip session tool — generate bass, chords, and melody in a single call
- [x] Claude Code configuration (see [Connect Claude Code](#connect-claude-code))
- [ ] Example agent system prompts and Claude Desktop configuration
- [ ] Ghost note support — allow intentionally low `amp` values (< 20) for ghost notes and subtle velocity layers, with an explicit `ghostNotes: true` flag to distinguish musical intent from accidental misconfiguration

---

## Credits and acknowledgements

This project would not exist without the work of others.

**[Scribbletune](https://scribbletune.com/)** by [Walmik Deshpande](https://github.com/walmik) is the MIDI generation engine at the heart of this server. Scribbletune is a beautifully designed library that makes programmatic music composition expressive and accessible. Please visit the project, star the repo, and consider contributing.

**[@rekog/mcp-nest](https://github.com/rekog-labs/MCP-Nest)** by the rekog-labs team provides first-class NestJS integration for the Model Context Protocol and made building this server a pleasure.

**[Model Context Protocol](https://modelcontextprotocol.io/)** by Anthropic is the open standard that makes tool-augmented AI agents possible.

---

## Contributing

This project is in active early development and there is plenty of room to grow — in tooling, musical concepts, documentation quality, and agent integration examples.

- Open an issue to suggest features, report bugs, or discuss the direction
- PRs are welcome — please open an issue first for larger changes so we can align before you invest time

---

## License

[MIT](./LICENSE) — © 2026 the scribbletune-mcp-server contributors
