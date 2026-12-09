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
- Offline progress (Phase 2) must use `lastSeen` from the save, cap elapsed time, ignore clocks moving backwards,
  and estimate from the average of recent maps (`character.recentMaps`), never the peak.

## Saves (IndexedDB via `idb`)

- `src/persist/save.ts`: store `saves`, keys `current` and `backup`. Writing moves a *valid* `current` to `backup`
  in the same transaction; an invalid `current` never overwrites a good backup.
- `src/persist/migrations.ts`: `SAVE_VERSION`, `MIGRATIONS[n]` upgrades n→n+1, then zod validation
  (`gameStateSchema`). Changing the persistent shape = bump version + migration + fixture test in `tests/persist`.
- Save every 30 s, when the tab hides, and (debounced) after important commands. Report failures to the UI.
- IndexedDB works the same inside Electron/Tauri/WebView2, so the save layer stays portable.

## Multiple tabs

- `src/persist/lock.ts` uses `navigator.locks.request(name, { ifAvailable: true })`, held for the tab's life.
- Without Web Locks: never simulate blindly. Fall back to a heartbeat in `localStorage` + `BroadcastChannel`;
  if another live tab owns the save, open read-only with a warning.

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
