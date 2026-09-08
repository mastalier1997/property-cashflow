# Open TODOs

Status: the UI is built as a working prototype against mock data, matching the
`Underwriting.dc.html` Claude Design canvas. It runs (`npm run dev`) and is fully
interactive — case switching, editable fields, live sliders, break-even chart, rules
engine, hold-period model. Nothing below blocks using it to look at the design; it
blocks turning it into the real tool described in `plan.md`.

## 1. Domain engine is not the tested one from plan.md

`src/lib/underwriting.ts` is a direct TypeScript port of the mockup's inline JS
(`calc`/`hold`/`rules`/`chart`). It is **not** the tested, modular domain engine
`plan.md` Phase 1 specifies:

- No `src/lib/domain/{types,constants,acquisition,financing,operating,tax,breakeven,exit}.ts`
  split — it's one file with flat math, matching the mockup 1:1.
- No unit tests, no golden fixtures (`fixtures/*.txt` + `expected.json` from plan.md
  don't exist yet).
- Flat-rate Nebenkosten/Vertragserrichtung constants are inlined, not in a
  `constants.ts` with source comments.
- `bePrice`/`beRent` are solved with a closed-form formula (works because the mock's
  cost model is linear in price/rent); plan.md's bisection solver
  (`breakEvenPrice`/`breakEvenRent`, €20k–500k bracket, €100 tolerance) is not built.
  The closed form breaks once Nebenkosten stop being a flat percentage of price.
- No integer-cents money representation (architect review flagged float precision as
  a risk — currently plain floats throughout, same as the mockup).
- AfA / building-share (80% vs 60% Vienna split), and non-resident loss carryforward
  (vs. the mock's flat "zero benefit if not resident" for losses) are simplified.

**Action**: build `src/lib/domain/*` per plan.md §1, with fixtures and tests, then
swap `underwriting.ts`'s call sites over to it. Treat the current file as the UI's
throwaway data-shape reference, not the target engine.

## 2. No LLM extraction (Phase 3)

"Analyse listing" is a 1.4s `setTimeout` that swaps to canned mock data — there is no
Gemini/Groq call, no Zod schema, no provider abstraction, no cache. Phase 3/3.1–3.5
of plan.md is entirely unbuilt. The paste textarea and "Extracting…" screen are wired
for it but do nothing with the pasted text yet.

## 3. Field editing is untyped

`setF`/`setA` in `+page.svelte` cast through `any` (see the `// ponytail:` comment at
their definition). Fine for a mockup with two fixed cases; once real extraction lands,
this should go through the Zod schema so a malformed field can't silently corrupt
`Facts`/`Assumptions`.

## 4. No persistence (Phase 6)

The comparison table itself now exists — a "Listings" screen (sortable by any column,
un-analysed listings sink to the bottom) ported from a design update, covering 5 mock
cases. But it's still in-memory mock data, not real saved analyses: no localStorage,
no JSON export/import, and pasting a 6th listing has nowhere to go (`KASE_ORDER` is a
fixed 5-entry array in `underwriting.ts`, not an open collection). Turning this into
real persistence means keying saved analyses by a hash of the listing text and
replacing `KASE_ORDER`/`Kase` (a closed union) with an open `id: string` scheme.

## 5. No write-up call (Phase 5)

Not started — lowest priority per plan.md.

## 6. Design-system decision needed

The UI currently uses the Nocturne design canvas's own hand-rolled CSS
(`src/lib/styles/nocturne.css`, `app.css`) and inline styles, copied verbatim from
`Underwriting.dc.html` for visual fidelity. `plan.md` specified Tailwind. Pick one:
keep Nocturne's CSS (matches the approved design pixel-for-pixel, no Tailwind
dependency) or port to Tailwind (matches the original plan, more churn, and the
current design has no Tailwind equivalent authored). **Recommendation: keep
Nocturne** — it's already done, already matches the design, and Tailwind buys nothing
here since there's no component library reuse case yet.

## 7. Accessibility follow-ups (from the a11y-architect review)

Partially addressed (label/for-id association on text fields, `role="img"` +
`aria-label` on the chart, a `<details>` data-table fallback for the chart). Not yet
done:

- No debounced `aria-live` region summarizing headline figures on slider drag —
  screen-reader users get no announcement when cash flow changes.
- Severity flags rely on a text prefix + color but no icon/shape; fine per WCAG since
  text carries it, but worth revisiting if flags become denser.
- Pick-field and switch-field groups use `<span>` instead of `<fieldset>/<legend>`
  grouping — acceptable for now, revisit if the extracted-fields form grows.
- The new Listings screen is a CSS grid of `<button>`-per-cell, not a real `<table>`
  with `<th scope="col">`/`aria-sort` as the a11y review recommended, and doesn't wrap
  in an `overflow-x` scroll region for narrow viewports — matches the design canvas
  exactly, but the semantic-table upgrade is still open.
- Slider thumb touch target (24px min, WCAG 2.5.8) not verified on mobile viewports.

## 8. Not tested on mobile / narrow viewports

Only checked at 1440px and ~500px in passing. The multi-column grids
(`repeat(auto-fit, minmax(...))`) should reflow, but the chart's fixed 760×316 viewBox
and the sticky header's `flex` layout haven't been checked below ~700px.

## 9. `adapter-node` / Docker deploy

Still on the default `adapter-auto`. Switching to `adapter-node` (plan.md's deploy
target) is a one-line config change, deferred until there's a server-side route
(the LLM extraction endpoint) worth deploying.
