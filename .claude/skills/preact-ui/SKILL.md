---
name: preact-ui
description: Preact 11 + @preact/signals for the Oathbrand UI (src/ui). Use before writing or fixing any Preact component, hook, signal, JSX type or UI test in this project, and when wiring UI to the simulation worker (SimClient, snapshots, commands).
---

# Preact 11 + Signals (Oathbrand UI)

Versions here: `preact` 11.x, `@preact/signals` 2.11.4+, TypeScript 7 (`jsx: react-jsx`, `jsxImportSource: preact`).
No `preact/compat` in this project.

## Project rules (non-negotiable)

- The UI never mutates game state and never computes game rules. A click sends a typed command:
  `client.send({ type: 'equip', itemId })` (`src/bridge/client.ts`). DPS, life, comparisons and costs come
  ready in `StateSnapshot` (`src/bridge/snapshots.ts`). If a number is missing, add it to `src/sim/snapshot.ts`.
- Two data paths: `client.state` (signal, heavy, changes when `rev` changes) for panels;
  `client.hud` / `client.onFrame` (10/s) for HUD and the Pixi arena. Never re-render panels per frame.
- All text through `t()` from `src/i18n` (PT-BR first). No hardcoded strings, no game names from other games.
- Commands that return `needsConfirm` must show a confirmation and resend with `confirm: true`.
- A text key built at runtime (``t(`enchName.${stat}`)``) needs a test that every possible key exists in `pt-BR.json`;
  otherwise the player sees the raw key (21 Encantado names shipped that way before the first audit).
- Look and layout rules for screens (kit components only, no native `<select>`/range/checkbox/radio, fonts, frames,
  44 px touch targets, `.retrato` up to 900 px, hints inside the viewport, toasts off the arena, error boundary per
  window) are in the `game-ui` skill: load it together with this one for any visible change.

## Preact 11 changes that bite (vs Preact 10 / React habits)

- **No automatic `px`**: `style={{ height: 500 }}` renders nothing. Write units: `style={{ height: '500px' }}`.
- **`ref` is a normal prop** on function components (forwarded by default); no `forwardRef` needed.
- **`useRef` needs an initial value**; type nullable refs explicitly: `useRef<HTMLDivElement | null>(null)`.
- **`JSX` namespace is minimal**: import helper types from `preact`
  (`import type { ComponentChildren, TargetedEvent, HTMLAttributes } from 'preact'`), not `JSX.*Attributes`.
- **`defaultProps` is gone from core**: use default parameters.
- **`render(vnode, parent)`** only; the 3rd `replaceNode` argument was removed.
- **`useEffect` cleanup on unmount runs after paint**; tests asserting right after unmount must flush first.
  Use `useLayoutEffect` when cleanup must be synchronous.
- Hook deps use `Object.is`.
- Upgrade guide: https://preactjs.com/guide/v11/upgrade-guide/

## Signals essentials

- Read `.value` inside the component/computed to subscribe; reads skipped by an early return are not tracked.
- Signals are not deep: never mutate `sig.value.items.push(x)`; assign a new object/array.
- `computed()` stays pure (no writes). Side effects in `effect()` and always dispose manual effects.
- Group related writes with `batch()`. Use `.peek()` only for reads that must not subscribe.
- Prefer passing the signal (`{sig}`) into JSX text for fine-grained text updates without re-rendering the parent.
- Module-level signals must be reset between tests.

## UI testing

- Vitest + `@testing-library/preact` with `happy-dom` (set `// @vitest-environment happy-dom` per file).
- Assert visible text/roles (`getByRole`, `getByText`), not internals. Feed components a fixed `StateSnapshot`
  fixture and a fake client that records sent commands.
- End-to-end flows run in the browser with `?test=1` (fixed seed, frozen time, `window.__TEST__`).

## References

- Signals: https://preactjs.com/guide/v10/signals/ and https://github.com/preactjs/signals
- TypeScript with Preact: https://preactjs.com/guide/v10/typescript
