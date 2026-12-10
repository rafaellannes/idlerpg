---
name: browser-platform
description: Web Worker protocol, IndexedDB (idb) saves, Web Locks tab lock, real-time tick driver, PWA/service worker and future desktop packaging (Windows/Steam) for Oathbrand. Use before touching src/worker, src/bridge, src/persist, the service worker/manifest, or anything about saving, offline, multi-tab or packaging.
---

# Browser platform (Oathbrand)

## Worker and bridge

- The simulation runs only in `src/worker/sim.worker.ts`. The main thread talks to it through `SimClient`
  (`src/bridge/client.ts`) with typed messages (`UiMessage` / `WorkerMessage` in `src/bridge/snapshots.ts`).
- Every UI→worker command is validated with zod (`commandSchema`, `src/bridge/protocol.ts`) before `game.apply`.
  Add a command = add it to the schema + `Game.applyInner` + a test.
- Worker created with `new Worker(new URL('../worker/sim.worker.ts', import.meta.url), { type: 'module' })`
  (Vite bundles it). Keep worker code DOM-free; `src/sim` must not import Preact, Pixi or DOM APIs.
- Snapshots: `FrameSnapshot` every tick (light, flat arrays), `StateSnapshot` only when `game.rev` changes and
  at most 4/s (1 per 2 s when hidden). Never send per-tick objects per monster.

## Time

- Fixed step 10 ticks/s. Real time enters only through the driver: `performance.now()` deltas (monotonic),
  catch-up capped by `config.maxCatchUpTicks`, negative deltas ignored. Never use `Date.now()` in `src/sim`.
- A hidden tab keeps simulating in the worker (frames 1/s). Measuring that needs a headed Chrome: headless Chromium keeps
  a background page `visible`, so an automated test there proves nothing about RNF-09.
- Offline progress (Phase 2) must use `lastSeen` from the save, cap elapsed time, ignore clocks moving backwards,
  and estimate from the average of recent maps (`character.recentMaps`), never the peak.

## Saves (IndexedDB via `idb`)

- `src/persist/save.ts`: store `saves`, keys `current` and `backup`. Writing moves a *valid* `current` to `backup`
  in the same transaction; an invalid `current` never overwrites a good backup.
- `src/persist/migrations.ts`: `SAVE_VERSION`, `MIGRATIONS[n]` upgrades n→n+1, then zod validation
  (`gameStateSchema`). Changing the persistent shape = bump version + migration + fixture test in `tests/persist`.
- Save every 30 s, when the tab hides, and (debounced) after important commands. Report failures to the UI.
- **A save that does not open is never destroyed.** `pickLoad` separates "no save" from "save that this build cannot
  read" (future version, corrupted). Unreadable copies go to `quarentena-<timestamp>-<copy>` before anything is written
  (`quarantineSaves`), `unsafeToOverwrite` blocks writing over them, the player gets a visible notice with download and
  restore (`restorable`, `restoreFromQuarantine`), and neither the game nor "Apagar save" deletes the quarantine. Before
  this rule, opening an old build after playing a new one wiped both copies within two autosaves (first audit, P8.1).
  Keep it when changing anything in `src/persist`.
- Loading from `backup` because `current` broke is shown to the player too (worker message `saveNotice`, kinds
  `unreadable`, `backupUsed` and `restorable`; UI in `src/ui/hud.tsx`), not only logged.
- Skipping validation on save is allowed only for the game's own copy: `backupToKeep` trusts `current` without zod
  only when its `savedAt` equals the last one this session wrote; any other copy (another build without the lock, the
  disk) is validated, quarantined if unreadable and never becomes the backup (re-audit R4, 2026-12-10). Full validation
  of a full save costs ~3 ms.
- Testing: the decision logic is pure (`pickLoad`, `unsafeToOverwrite`, `restorable`, `backupToKeep`) and has unit tests
  in `tests/persist/save.test.ts`; the IndexedDB path itself needs a real browser
  (`scripts/auditoria/save-downgrade.ts` plays the downgrade end to end). The game also saves on `pagehide`, so a test that
  tampers with the database must close the game page first and edit from another page of the same origin.
- IndexedDB works the same inside Electron/Tauri/WebView2, so the save layer stays portable.

## Multiple tabs

- `src/persist/lock.ts` uses `navigator.locks.request(name, { ifAvailable: true })`, held for the tab's life. The tab
  without the lock shows a warning screen and does not start the worker; today it does not take over by itself when the
  owner closes (the player must reload). If you change that, wait on the lock (`request` without `ifAvailable`) and
  start only when it is granted.
- Without Web Locks: never simulate blindly. The fallback is an ownership claim in `localStorage` with a 5 s heartbeat
  (`claimWithStorage`, `keepClaimAlive`); a live owner means "busy". There is no read-only mode and no
  `BroadcastChannel` yet.

## PWA

- Cache the app shell and hashed assets; the game must start offline after the first load. No CDN fonts or assets:
  everything ships in the bundle (also required for desktop builds).
- Show a non-blocking "update available" notice; never reload mid-session without the player.
- Installing a PWA does not guarantee persistent storage: call `navigator.storage.persist()` and offer save export
  (Phase 2).

## Future desktop (Windows, Steam)

- Keep the app a static bundle with relative paths (`vite.config.ts` `base: './'`), no server dependency, so it can be
  wrapped later (Tauri/Electron). Steam features (achievements, cloud saves) will go behind an adapter interface,
  like `EconomyService`; the sim must not know which platform it runs on.

## References

- Web Workers: https://developer.mozilla.org/docs/Web/API/Web_Workers_API
- IndexedDB / idb: https://developer.mozilla.org/docs/Web/API/IndexedDB_API, https://github.com/jakearchibald/idb
- Web Locks: https://developer.mozilla.org/docs/Web/API/Web_Locks_API
- Service workers: https://developer.mozilla.org/docs/Web/API/Service_Worker_API
- Storage persistence: https://developer.mozilla.org/docs/Web/API/StorageManager/persist
