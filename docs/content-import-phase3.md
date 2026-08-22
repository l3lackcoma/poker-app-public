# Storage / Curriculum Import Architecture — Phase 3

> **PHASE 3 IS READ-ONLY.** It validates local authoring files and can compare them with existing Firestore state to produce a dry-run plan. It cannot create, update, delete, publish, roll back, or commit curriculum data.

## Authoring layout

Each JSON file contains exactly one module translation using the Phase 1 `moduleImportV1Schema`:

```text
content/
  beginner/
    beginner-01/
      en.json
  advanced/
    advanced-01/
      en.json
  batches/
    example-batch.json
```

The path is part of the identity. A module file must be exactly:

```text
content/<courseId>/<stableModuleId>/<language>.json
```

The path course, module ID, and language must match the JSON body. Supported stable IDs are course-local and follow the approved 95-module catalog: `beginner-01`–`beginner-30`, `advanced-01`–`advanced-40`, `tournament-01`–`tournament-10`, `cash-01`–`cash-08`, and `live-01`–`live-07`. The UI maps these stable IDs to global curriculum numbers 1–95 without changing progress identity. Supported language codes come from the existing canonical language registry.

Batch manifests are strict and contain file references only:

```json
{
  "schemaVersion": 1,
  "batchName": "example-batch",
  "files": ["../beginner/beginner-01/en.json"]
}
```

Empty batches, inline module objects, unknown fields, duplicate entries, missing files, paths outside `content/`, and wrong-case paths are errors.

## Local validation

```powershell
npm run content:validate -- content/beginner/beginner-01/en.json
npm run content:validate -- content/batches/example-batch.json
npm run content:validate -- content/batches/example-batch.json --json
```

Local validation does not initialize Firebase and needs no Firebase configuration. It performs:

- safe content-root resolution and exact path-casing checks;
- JSON and strict Phase 1 Zod validation;
- path/body identity validation;
- duplicate module/language, stable-ID invariant, and course/order checks;
- duplicate block ID/order checks;
- cross-language invariant checks and non-blocking block-alignment warnings;
- local image/infographic and interactive-file existence and exact-casing checks;
- the existing URL security policy for local assets and external HTTPS images;
- an approximate localized revision size warning at 700 KiB and error at 900 KiB;
- a deterministic localized-revision checksum.

Standalone interactive HTML is read only as a filesystem entry. The validator never loads or executes it. Credential-free external HTTPS images, including Firebase Storage HTTPS URLs, pass URL validation without a network request.

Issues use `ERROR`, `WARNING`, `NO-OP`, or `INFO` severity and include a stable issue code plus file/module/language/block context when available. Validation exits nonzero when any error exists.

## Deterministic checksum

The SHA-256 input is a recursively key-sorted JSON representation of these localized revision fields:

- `schemaVersion`
- `language`
- `slug`
- `title`
- `description`
- `tags` (normalized to deterministic tag order)
- `blocks` (normalized by explicit block `order`)

Formatting and object-key order do not affect the checksum. Import concurrency metadata (`expectedRevision`), publication intent, language-neutral base metadata, timestamps, importer identity, batch IDs, and generated revision IDs are excluded. A content change to a localized revision field changes the checksum.

## Read-only Firestore planning

```powershell
npm run content:plan -- content/batches/example-batch.json
npm run content:plan -- content/batches/example-batch.json --json
```

Planning always runs local validation first. It reads only the relevant module base, language descriptor, and referenced draft/published revisions. The planner imports Firestore `getDoc`; it has no writer, transaction, batch, Admin SDK, or commit flag.

Configuration uses the existing values:

- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_API_KEY` for live reads
- optional `VITE_FIREBASE_DATABASE_ID` (`(default)` when absent)
- optional `FIRESTORE_EMULATOR_HOST=host:port`

The plan prints the project ID, database ID, and `emulator` or `live` mode, but never prints API keys or credentials. Emulator reads use an emulator-only mock user with `admin: true`, matching the existing administrator claim. Live reads use the normal client SDK and therefore remain subject to deployed Firestore rules; without an authorized client context, admin-only descriptor reads fail safely and produce no plan.

The read-only comparison statuses are:

- `CREATE` — no current translation exists and `expectedRevision` is `null`;
- `UPDATE_DRAFT` — content changed and `expectedRevision` matches the current draft revision ID, or the published revision ID when no draft exists;
- `NO_OP` — the localized checksum already matches the selected current revision, so no overwrite is needed;
- `CONFLICT` — stale/unexpected `expectedRevision` or conflicting language-neutral base metadata;
- `INVALID` — local validation or a required state read failed.

For a brand-new module or translation, `expectedRevision` must be `null`. For changed existing content it is an optimistic-concurrency token. A stale file is never planned as an update. An unchanged checksum is a safe `NO_OP`, even if its old token is stale, because Phase 3 performs no write.

Every planner path ends with the exact message:

```text
NO DATA WAS WRITTEN
```

## Explicitly deferred

Phase 3 contains no Firestore writer, revision creation, translation descriptor update, module base mutation, `importBatches` write, publishing, rollback, Admin editor integration, or `--commit` option. Those operations belong to a separately approved Phase 4 and are intentionally absent here.
