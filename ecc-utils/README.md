# Malines ECC Utils

Local-first business viability simulator. The AI model **estimates inputs**; a
deterministic calculator **computes every final number**. The renderer never
receives an API key.

- **Product name:** Malines ECC Utils
- **Version:** 0.1.0
- **Platform:** Electron desktop app, packaged as `.rpm`
- **UI:** Arabic RTL, Cairo font, Malines dark identity (`#c0392b` red,
  `#d4af37` gold)
- **Default provider:** Ollama local (`qwen2.5:14b`)
- **Optional provider:** any OpenAI-compatible `/v1/chat/completions` API

## What it does

1. Accepts a natural-language request and a context JSON file.
2. Validates and previews the context (JSON/JSONC, Arabic-Indic digits, dates,
   currency, required fields, unknown fields, prompt-injection scan).
3. Calls the configured LLM once per year and repairs invalid JSON up to the
   configured number of attempts.
4. Sends only the model's estimates to the deterministic calculator.
5. Shows KPI cards, interactive tables, risks, assumptions, cash flow, warnings
   and a year-over-year comparison.
6. Supports year 2–10 with two modes:
   - **No change:** the prior estimate is carried forward without an LLM call,
     with opening balances from the prior year and an empty change analysis.
   - **Change:** the LLM recalculates the estimate from the prior result and the
     requested change; the calculator recomputes all totals.
7. Exports the full scenario as JSON, the visible result as CSV, or a
   print/PDF report containing all report tables.

## Requirements

- Node.js 20+ (developed with the version required by Vite 8 / Electron 25)
- npm
- For local AI: [Ollama](https://ollama.com/) running at
  `http://localhost:11434`
- For RPM packaging: `rpmbuild` (or use the helper path described below)

## Install and run

```bash
cd ecc-utils
npm install
npm run dev        # Vite + Electron with hot reload
```

Production-style run from the built files:

```bash
npm run build
npm start
```

## Configuration

Open **الإعدادات** in the app.

| Setting | Default |
|---|---|
| Provider | `ollama` |
| Ollama URL | `http://localhost:11434` |
| Ollama model | `qwen2.5:14b` |
| API base URL | `https://api.openai.com/v1` |
| API model | `gpt-4.1-mini` |
| Temperature | `0.2` |
| Seed | `42` |
| Timeout | `120000` ms |
| Max repair attempts | `2` |
| Max output tokens | `6000` |

If `qwen2.5:14b` is not installed:

```bash
ollama pull qwen2.5:14b
```

For a smaller test machine, choose an installed model such as
`llama3.2:latest` in settings.

Environment overrides are supported for CI/testing:
`AI_PROVIDER`, `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL`, `OLLAMA_BASE_URL`,
`OLLAMA_MODEL`, `AI_TEMPERATURE`, `AI_SEED`, `AI_TIMEOUT_MS`,
`AI_MAX_REPAIR_ATTEMPTS`, `AI_MAX_OUTPUT_TOKENS`.

## Data and security

- Settings, scenarios and the audit log are stored in Electron `userData`:
  - Linux: `~/.config/Malines ECC Utils/`
  - `settings.json` (mode `0600`)
  - `scenarios.json` (mode `0600`)
  - `audit.log` (JSONL, mode `0600`, no keys/prompts/raw output)
- API keys live only in the main process. The preload bridge returns
  `has_api_key`, never the key itself.
- The renderer runs with `contextIsolation: true` and `nodeIntegration: false`.
- External links open in the system browser; arbitrary `http(s)` only.
- Context JSON is treated as untrusted data. Known fields are whitelisted before
  being placed in a prompt, and suspicious strings are flagged.
- No cloud call is made when the provider is Ollama. When using an API provider,
  the request and context are sent to that provider by design.

## Scripts

```bash
npm run typecheck   # renderer + main TypeScript checks
npm run build       # typecheck, main build, renderer build
npm run test:calc   # deterministic calculator regression checks
npm run dist        # build and package an RPM
```

## Packaging (RPM)

The project uses `electron-builder` with:

```json
"electronDist": "node_modules/electron/dist"
```

Build:

```bash
npm run dist
```

Output:

```text
release/malines-ecc-utils-0.1.0.x86_64.rpm
```

If the host lacks RPM tooling, the same command can be run with a temporary
`rpmbuild` on `PATH` (and `libcrypt` compatibility when needed).

## Test data

See [`test-data/README.md`](test-data/README.md). The Kiy Motors sample is
intentionally under-capitalized and is used by `npm run test:calc`.

## Known limitations / deliberate MVP choices

- Scenarios are stored as JSON files, not SQLite. This keeps the first release
  simple and easy to inspect; the storage layer is isolated in
  `electron/storage.ts`.
- CSV is provided; a native `.xlsx` writer is not included. The CSV opens in
  Excel/LibreOffice.
- PDF is produced through the system print dialog and the print stylesheet, not
  a separate PDF library.
- Loan principal amortization is not modeled without a loan term. The loan
  balance is carried forward and an informational warning is shown.
- The calculator normalizes monthly cash-flow weights so the 12 monthly inflows
  sum to annual revenue.
- The model's optimistic scenario may still be loss-making. In that case the
  probability of loss can be ~100%; this is reported explicitly with
  `W_OPTIMISTIC_STILL_LOSS` rather than hidden.
- A request cannot be cancelled mid-flight in 0.1.0; concurrent analyses are
  blocked with `E_BUSY`.

## Project layout

```text
ecc-utils/
  electron/          Electron main process, preload, LLM, storage, orchestrator
  shared/            Types, Zod schemas, prompts, deterministic calculator
  src/               React renderer (Arabic RTL UI)
  scripts/           Regression checks
  test-data/         Sample request/context and test notes
  build/             Packaging icons
  src/assets/        App logo
```

## Disclaimer

The output is an estimate for planning only. It is not financial, legal or tax
advice. Validate assumptions and local regulations before committing capital.
