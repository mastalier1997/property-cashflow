# Roadmap: mock-up → real tool

Status: the UI works end-to-end against 5 hardcoded mock listings — Listings
comparison screen, paste/extract/edit flow, Result screen with live sliders,
break-even chart, rules-engine flags, hold-period model. "Analyse listing" is a
1.4s `setTimeout` that swaps in canned data; nothing persists across a reload.

This file is now a phased build order, not a flat list. **Do the phases in
order** — each one is a real dependency of the next, not just a priority
ranking (see the "why this order" note under each phase).

---

## Phase 0 — Characterization + shared contracts — ✅ done

Before touching any math: lock in what the UI currently shows, so later
phases can prove they didn't silently change numbers by accident.

- ✅ `calc()`/`hold()`/`rules()`/`chart()` (both sweep directions) snapshotted
  for all 5 mock cases via Vitest snapshot testing —
  `src/lib/underwriting.golden.test.ts`, golden output in
  `src/lib/__snapshots__/underwriting.golden.test.ts.snap` (git-committed,
  human-readable, 25 snapshots). This is the regression baseline for Phase 1
  — a failing snapshot during Phase 1 is expected; diff it against that
  phase's ADR of intentional corrections rather than treating every red line
  as a bug.
- ✅ **Zod schemas for `Facts` and `Assumptions`** — `src/lib/domain/schema.ts`.
  `Facts`/`Assumptions`/`YesNo` are now `z.infer`red types, single source of
  truth; `underwriting.ts` re-exports them so existing imports (e.g.
  `+page.svelte`) are unchanged. Validated in `src/lib/domain/schema.test.ts`
  (all 5 mock cases parse; a few negative cases confirm the schema actually
  rejects bad input, not just accepts good input).
- ✅ Vitest wired up (`npm run test` / `npm run test:watch`,
  `vite.config.ts`'s `test.include`).
- **Decision recorded**: Phase 2 will use **server-side SQLite**, not
  localStorage — confirmed 2026-09-08. The original plan.md's "no database in
  v1" is superseded for this reason: the deploy target is a Docker container
  on a home server, and localStorage alone would mean the server itself
  persists nothing and no two browsers/devices would share saved listings.

**Why first**: every later phase either needs the golden baseline to diff
against, or needs the schema as a shared type — building it after the fact
means redoing work in three places instead of one.

---

## Phase 1 — Tested domain engine

Build `src/lib/domain/{types,constants,acquisition,financing,operating,tax,
breakeven,exit}.ts` per the original plan: named-constant Nebenkosten rates
with source comments, integer-cents money, bisection-based
`breakEvenPrice`/`breakEvenRent` (replacing the current closed-form formula,
which is only exact because the mock's cost model happens to be linear in
price/rent — bisection is the actually-correct method once any term isn't).
Unit tests against 5 German-listing-text fixtures with `expected.json`
goldens (the plan.md fixtures, not the mock cases).

Swap `underwriting.ts`'s `calc`/`hold` call sites over to the new engine
behind an **unchanged function signature**, then diff the output against the
Phase 0 goldens.

**This diff will show real deltas — write an ADR (`docs/domain-adr.md` or
similar) documenting each one as intentional, so it doesn't read as a bug**:
- Land share for AfA: current mock uses `price × 0.8` (20% land). The correct
  Austrian default (Grundanteilverordnung) for a municipality Vienna's size
  is 40% land, not 20% — this is a genuine correction, not drift.
- ImmoESt on exit: `hold()` currently has **no capital-gains tax** on sale —
  `sell = value × 0.036` is the only exit cost modelled. Real Austrian
  ImmoESt (30% on the Veräußerungsgewinn) belongs in the exit model and will
  move `netOut`/`total` materially.
- Tax base: current `tax` uses month-1 interest as a stand-in for a year;
  an annualized engine will differ from that proxy.

**Performance note**: `chart()` currently calls `calc()` ~65×/render for the
sweep. A heavier domain engine plus per-point bisection needs memoization
here, or the chart will visibly lag on interaction.

**Why before Phase 2/3**: the domain engine's function signatures are what
persistence (Phase 2) stores and what LLM extraction (Phase 3) feeds — get
the shape right once, not three times.

---

## Phase 2 — Open collection + real persistence

**Do this before real LLM extraction (Phase 3), not after.** Extraction that
successfully parses a listing needs somewhere to land; if the app is still a
closed 5-slot union when that lands, the ingest path gets built twice.

- Replace the `Kase` union (`'meidling' | 'favoriten' | ...`, a closed set of
  5) with an open `id: string` scheme, keyed by a content hash of the
  **original pasted listing text at extraction time** — not the live
  editable text, which moves. Decide explicitly what happens on re-paste of
  the same listing (dedupe to the existing id vs. create a new revision) and
  write that decision down.
- **Decided (Phase 0, 2026-09-08): server-side SQLite, not localStorage.**
  Supersedes plan.md's original "no database in v1" — the deploy target is a
  Docker container on a home server, and localStorage alone would mean the
  server persists nothing and no two browsers/devices share saved listings.
  Use a lightweight embedded store (`better-sqlite3` or similar). JSON
  export/import stays anyway, as a portability escape hatch independent of
  the storage backend.
- Route to `/listing/[id]` with a load function that guards the "not found"
  case — today `cur = $derived(data[kase])` is dereferenced unguarded
  everywhere downstream (`c`, `h`, `flags`, `ch`, `factGroups`, ...) because
  the 5 cases always exist; an open collection can be empty or reference a
  deleted id, and every one of those call sites needs to handle it.
- `orig` (the "vs. listed" slider baseline) is currently a `structuredClone`
  taken once at module init. It must become a **persisted per-listing
  as-extracted snapshot** instead, or the slider deltas reset to nothing on
  reload.
- `checked` (the "verify these claims" checkbox state) is currently a global
  `Record<string, boolean>` keyed by `kase + i`. It works today because
  there are only 5 fixed cases; namespace it properly per listing id so it
  doesn't leak or collide once ids are open-ended.
- **Listings screen — do the semantic upgrade now, not later.** It's
  currently a CSS grid of `<button>` cells, not a real `<table>`. Retrofitting
  `<table>`/`<th scope="col">`/`aria-sort`/a horizontal-scroll region onto 50
  dynamic, deletable rows is strictly harder than doing it now on 5 static
  ones — and the current div-button row pattern will otherwise get
  copy-pasted into whatever comes next. Include with this: delete support
  (no bare `confirm()`; a unique `aria-label` per delete action naming the
  listing; either an undo-in-the-status-region pattern or a focus-trapped
  confirm dialog that returns focus to a stable neighbour, not the removed
  node); an announced, focus-targeted empty state (a real `<h2>` + a primary
  "paste your first listing" action, not just muted placeholder text) for
  when the collection is empty; and prefer pagination/"load more" over
  virtualization if the list grows large — virtualizing breaks
  `aria-rowcount`/`aria-setsize` truthfulness and in-page find (Ctrl+F).

**Why before Phase 3**: see above — extraction needs an open collection to
write into.

---

## Phase 3 — Real LLM extraction

Replace the fake `setTimeout` with the real pipeline from plan.md §3.

- **Server route**: `src/routes/api/extract/+server.ts` (a POST endpoint),
  **not a SvelteKit form action** — `analyse()` already owns a client-side
  phase state machine and persistence is client-side (or Phase 2's SQLite,
  reached via its own API), so form-action progressive enhancement buys
  nothing here. Keys via `$env/static/private`, never exposed client-side.
- **Provider abstraction**: Gemini primary (temperature 0, JSON schema mode,
  system prompt forbidding estimation), Groq fallback. Each provider returns
  a discriminated `Result<Facts, ExtractionError>` — **never throws**. Zod
  validation (the Phase 0 schema) happens *inside* the adapter, so a
  validation failure is itself a fallback trigger, not a separate code path.
  Retry once with the validation error appended to the prompt, then fall
  back to the other provider, then surface manual entry.
- **Cache**: SHA-256 of listing text **plus prompt version plus schema
  version** as the key (not text hash alone) — otherwise a prompt tweak
  silently serves a stale cached extraction.
- **No streaming** for the structured extraction call — schema/JSON mode
  needs the whole object at once. Streaming is only relevant for the
  optional Phase 5 write-up.
- **Extracting-screen UX — real latency and real failure modes now, not a
  fixed animation**: mount one persistent `role="status"` (polite) live
  region *before* the async call starts (never mount the region and its
  text in the same tick, or the first announcement is lost). Announce
  transitions, not progress ticks: "Extracting fields from listing" →
  (only if the fallback actually adds >~3s) "Primary extractor unavailable,
  retrying with backup" → the terminal outcome. Add a heartbeat only past
  ~10s of waiting ("Still working, about 20 seconds so far") so screen-reader
  users can tell slow from hung. Move focus only on terminal states: success
  → focus the extracted-fields heading; failure → `role="alert"` plus focus
  to the error container with a real Retry button. Keep a visible, keyboard-
  reachable Cancel available throughout — an unbounded wait with no exit is
  a trap in practice even though it's not a formal focus trap.
- **Manual-entry fallback form** (appears when both providers fail or
  validation never succeeds) — the highest-risk new UI surface: prefill
  whatever *did* parse rather than blanking the form, and visibly mark those
  fields as machine-extracted vs. still-missing (never color alone). Real
  `<label>` per field, `aria-describedby` naming the failure reason, an error
  summary with in-page links on submit. The form must not just silently
  appear below the fold — announce it in the same status region and move
  focus to it.
- Retire the `// ponytail: any-cast field setters` shortcut in `+page.svelte`
  once fields are Zod-typed — a malformed field should be impossible to
  write into `Facts`/`Assumptions` past this point.

**Why after Phase 2**: extraction output needs a real place to be saved
(open collection), and needs the Zod contract (Phase 0) to validate against.

---

## Phase 4 — Rules engine expansion

Additive, lower risk, safe to slip if time is short. Expand the current
rules set toward the ~20 named Austrian-property-law rules from the original
plan (MRG/Mietrechtsgesetz applicability, Doppelmakler, Grundverkehr,
Liebhaberei risk, etc.), each with its own test. The engine's shape (pure
predicate functions over `Facts`/`Assumptions`/`CalcResult`) doesn't change —
this phase only adds rules to the existing array.

---

## Phase 5 — Write-up call + deploy

- Optional figures-only LLM write-up call (plan.md §5) — gated behind a
  button, forbidden from doing arithmetic, receives only computed numbers +
  fired flags as JSON. This is the one place streaming (SSE) makes sense.
- Switch `svelte.config.js` from the default `adapter-auto` to
  `adapter-node` — trivial config change, but do it once there's a real
  server route (Phase 3's `/api/extract`, and Phase 2's SQLite access if
  that's the persistence choice) worth containerizing.
- Docker image + docker-compose for the home-server deploy.
- **No-auth-on-a-home-server flag**: the extraction route proxies a paid LLM
  API key. Even for a single-user tool, an unauthenticated route reachable
  on the home network (or beyond, if port-forwarded) is an open key proxy.
  At minimum, bind to localhost/LAN-only by default and document that
  exposing it further needs its own auth — doesn't need to block Phase 3,
  but shouldn't ship to "reachable from the internet" without it.

---

## Carried-over items (not phase-blocking, pick up opportunistically)

- **Design-system decision — resolved**: keep the Nocturne CSS
  (`src/lib/styles/nocturne.css`, `app.css`), not Tailwind. Already matches
  the approved design; Tailwind buys nothing without a component-library
  reuse case.
- **Accessibility debt not yet folded into a phase above**:
  - No debounced `aria-live` region summarizing headline figures (cash flow,
    yield) while dragging a Result-screen slider — screen-reader users get
    no announcement on change. (Distinct from Phase 3's extraction-status
    region — this is the live-recompute sliders.)
  - Severity flags (blocker/warning/note/positive) rely on a text prefix +
    color, no icon/shape — acceptable per WCAG since text carries it, but
    worth revisiting if the flags list gets visually denser.
  - Pick-field and switch-field groups in the extracted-fields form use bare
    `<span>` instead of `<fieldset>/<legend>` — revisit if that form grows.
  - Slider thumb touch target (24px min, WCAG 2.5.8) not verified on mobile
    viewports.
- **Not tested on mobile / narrow viewports**: only checked at 1440px and
  ~500px in passing. The chart's fixed 760×316 viewBox and the sticky
  header's flex layout haven't been checked below ~700px.
- **`market: {lo, hi}` (the chart's market-rent band) is mock data per case
  with no real source.** Real comparables are an unplanned data dependency —
  out of scope until there's an actual source (manual entry? a rent-index
  API?) to wire it to. Flagging so it doesn't get assumed "already real."
- **`provider.timing`** is currently a prose string ("answered in 3.1 s, 14
  of 21 fields") for display. Once Phase 3 lands, structure this into real
  fields (duration, fieldsFilled/fieldsTotal) rather than formatting prose
  server-side.
- If Phase 1's domain engine ever needs golden-testing *actual* LLM output
  (not just the deterministic math): assert **schema conformance and
  cached-fixture replay**, not exact field-value equality — LLM output isn't
  guaranteed byte-identical run to run even at temperature 0.
