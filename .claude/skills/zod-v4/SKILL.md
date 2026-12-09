---
name: zod-v4
description: Zod 4 usage in Oathbrand (data schemas, save schema, command protocol). Use before editing src/data/schemas.ts, src/sim/state.ts, src/bridge/protocol.ts or adding any zod schema.
---

# Zod 4 (Oathbrand)

Installed: `zod` 4.x, imported as `import { z } from 'zod'`.

## Where schemas live

- `src/data/schemas.ts`: every balance JSON in `src/data/*.json` (loaded and validated in `src/sim/data.ts`,
  which also checks cross-references the schema cannot see).
- `src/sim/state.ts`: the persistent save shape. Types are inferred from it (`z.infer`): it is the single source.
- `src/bridge/protocol.ts`: UI→worker commands (`z.discriminatedUnion('type', [...])`).

## Zod 4 points that differ from v3 habits

- `z.record(keySchema, valueSchema)` takes two arguments. With an enum key it is **exhaustive** (all keys required);
  use `z.partialRecord(enumSchema, value)` for optional keys.
- Errors: read `result.error.message` / `result.error.issues`; prefer `safeParse` at boundaries (data load, save load,
  worker commands) and turn failures into readable messages.
- Objects strip unknown keys by default. That is fine for data files; for saves, add a migration instead of relying
  on unknown keys being kept.
- Prefer `.int()`, `.min()`, `.max()` constraints over manual checks so invalid data fails at load time.

## Rules

- Never `any`. Never cast around a schema: if the shape changed, change the schema (and add a save migration when
  it is the save).
- Balance numbers live in JSON, not in code; a new number = new field in JSON + schema.

## Reference

- Official LLM-oriented docs: https://zod.dev/llms.txt (fetch when unsure about an API).
