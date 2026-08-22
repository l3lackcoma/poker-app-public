# Storage / Curriculum Import Architecture — Phase 4

Phase 4 adds trusted server-side draft writes, verification, language-specific publication, unpublish, and pointer-based rollback. It does not import the final authored 95-module curriculum and it does not add a CMS.

The default behavior of every Phase 4 command is read-only. A write requires `--commit`, an explicit project, an explicit database, and—when live Firestore is selected—`--allow-live`.

## Credential setup

Phase 4 uses the Firebase Admin SDK only from `server/content-import/` and `scripts/content-phase4-cli.ts`. Nothing under the browser application imports the Admin SDK.

Live access uses Application Default Credentials. Supported approaches include:

```powershell
gcloud auth application-default login
```

or setting `GOOGLE_APPLICATION_CREDENTIALS` to a service-account JSON file stored outside the repository. Service-account and Firebase Admin key filename patterns are ignored by Git. Never place credentials in `src/`, `public/`, a frontend `VITE_*` variable, a content manifest, or a command argument.

`CONTENT_IMPORT_ACTOR` may identify the operator in revision and batch metadata. `CONTENT_IMPORT_ALLOWED_PROJECTS` may contain a comma-separated project allowlist.

## Emulator-first workflow

Start and seed an isolated Firestore Emulator, then pass its host explicitly:

```powershell
npm run content:import -- content/batches/example-batch.json `
  --project phase4-local `
  --database "(default)" `
  --emulator 127.0.0.1:8080
```

That command only validates and plans. To write draft fixtures to the emulator:

```powershell
npm run content:import -- content/batches/example-batch.json `
  --project phase4-local `
  --database "(default)" `
  --emulator 127.0.0.1:8080 `
  --commit
```

If `FIRESTORE_EMULATOR_HOST` is present, it must exactly match the explicit `--emulator` value before any write is authorized. Google/Firebase production hosts are rejected as emulator targets.

## Commands

All commands support `--help`. Unknown flags fail.

### Draft import

```powershell
npm run content:import -- <file-or-batch>
npm run content:import -- <file-or-batch> --project <id> --database <id>
npm run content:import -- <file-or-batch> --project <id> --database <id> --emulator <host:port> --commit
```

Without a target, the first form performs fresh local Phase 3 validation only. With a target it performs fresh validation plus the Phase 3 Firestore plan. Neither form writes without `--commit`.

For each `CREATE` or `UPDATE_DRAFT`, one transaction:

1. Re-reads the module base, translation descriptor, current revision, and next revision number.
2. Rechecks invariant metadata, the planned current revision, `expectedRevision`, and `nextRevisionNumber`.
3. Creates a collision-resistant immutable revision.
4. Creates the base when needed and advances only the language draft pointer.
5. Writes that import item’s operational record.

The published pointer is never changed by draft import. A matching current checksum is `NO_OP`; an all-`NO_OP` run creates no batch or item documents.

Only the selected current draft/published revision participates in no-op detection. If an identical checksum exists only in older history and is not the current pointer, Phase 4 creates a new immutable draft revision rather than silently reusing historical state. After that succeeds, rerunning the same input is a current-checksum `NO_OP`.

### Verification

```powershell
npm run content:verify -- --module beginner-01 --language en `
  --project phase4-local --database "(default)" --emulator 127.0.0.1:8080
```

This reads the descriptor and immutable draft, recomputes the canonical checksum, and reports mismatches. Add `--commit` to persist the verified draft ID/checksum on the descriptor. Successful imports automatically perform and persist this same read-back verification. An unverified draft cannot be published.

### Publication and unpublish

```powershell
npm run content:publish -- --module beginner-01 --language en <target flags>
npm run content:publish -- content/batches/cohort.json <target flags>
npm run content:publish -- --module beginner-01 --language en --unpublish <target flags>
```

The default previews the exact revisions that would become student-visible. Add `--commit` to publish. A valid cohort is published in one transaction (maximum 200 module/language targets), so any invalid or unverified target aborts the cohort.

Publication never mutates revision content. It advances only the selected language descriptor and the base module’s `publishedLanguages` and `publishedCatalog[language]`. Other languages are untouched. Unpublish removes only the selected language’s published pointer and catalog entry; revision history remains.

### Rollback

```powershell
npm run content:rollback -- `
  --module beginner-01 `
  --language en `
  --revision <prior-revision-id> `
  <target flags>
```

The default displays the current and target published revisions. `--commit` atomically repoints the selected language and catalog to the validated prior immutable revision. Rollback never rewrites blocks and never deletes the current or prior revision.

## Live Firestore writes

A live write requires all four intents:

```text
--commit
--project <explicit-project>
--database <explicit-database>
--allow-live
```

The CLI prints a prominent `LIVE FIRESTORE WRITE` block before mutation. Frontend `.env` files are not loaded and frontend Firebase configuration does not authorize a write. Example/demo/fixture/test/placeholder content is rejected for live draft import or cohort publication when identifiable.

# HOW TO AVOID WRITING TO THE WRONG FIREBASE PROJECT

1. Use the Firestore Emulator for all development and fixture verification.
2. Always copy the project ID from the intended Firebase console immediately before a live operation.
3. Always pass `--database` explicitly, including `"(default)"`.
4. Set `CONTENT_IMPORT_ALLOWED_PROJECTS` to the smallest possible allowlist.
5. Read the printed `LIVE FIRESTORE WRITE` block before running the same command with `--commit`.
6. Never alias a production hostname as `--emulator`.
7. Never rely on `VITE_FIREBASE_PROJECT_ID`, `.env`, or browser login state for import authorization.
8. Never use the placeholder `example-batch` against live Firestore; the safety layer rejects it.

## Immutable revisions and IDs

Revision IDs use:

```text
r<revisionNumber>-<12 checksum chars>-<16 random UUID chars>
```

The writer uses Firestore `create`, not `set`, at the revision path. A collision fails the item transaction. Existing revisions are never updated or deleted.

## Import batch records

Committed actionable imports create:

```text
importBatches/{batchId}
importBatches/{batchId}/items/{moduleId_language}
```

The batch records source/batch name, explicit target, emulator/live mode, importer, timestamps, status, plan counts, and checksums. Items record module/language, source file, planned action, resulting revision, checksum, verification status, and safe error details. No credentials are stored.

Each module/language is its own transaction. A larger draft batch may therefore finish `PARTIAL`; this is acceptable because drafts are not student-visible.

## Recovery

### Partial draft batch

Inspect failed item records, resolve validation or concurrency conflicts, regenerate `expectedRevision` from a fresh plan, and rerun the source batch. Verified successful items become `NO_OP`, avoiding duplicate revisions.

### Failed verification

Do not publish. Inspect the descriptor, referenced revision, checksum, and item error. After correcting external state or importing a new draft, rerun `content:verify` without `--commit`, then persist verification with the explicit write flags.

### Concurrency conflict

Regenerate the Phase 3 plan. The writer never treats a stale plan as authorization: it compares the transaction’s current draft pointer and next revision number with the captured plan and rechecks `expectedRevision`.

## Security and progress

Firebase Admin bypasses client rules, so no client-rule weakening was needed. Existing rules still deny student drafts, keep revisions append-only for clients, allow only authenticated published revision reads, and preserve per-UID progress security.

Phase 4 never reads or writes `users/{uid}/progress/{moduleId}` and stable module IDs do not change.
