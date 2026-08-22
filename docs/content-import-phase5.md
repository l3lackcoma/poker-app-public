# Storage Phase 5: Multilingual Admin CMS

The browser Admin CMS edits the Phase 2/4 revision model with the normal Firebase
client SDK. It never imports the Firebase Admin SDK and never writes lesson
`blocks` into `modules/{moduleId}`.

## Document responsibilities

- `modules/{moduleId}` contains language-neutral identity, ordering, duration,
  difficulty, access, lifecycle, and the lightweight published catalog.
- `modules/{moduleId}/translations/{language}` contains draft/published pointers,
  verification metadata, and `hasUnpublishedChanges`.
- `modules/{moduleId}/translations/{language}/revisions/{revisionId}` contains an
  immutable localized lesson revision.

The Admin module list reads only base documents and the descriptor for the
selected language. It does not load revision blocks until one module/language is
opened.

## Browser operations

- Opening an editor prefers `draftRevisionId`, falls back to
  `publishedRevisionId`, and otherwise returns an empty local buffer. It writes
  nothing.
- Save Draft validates the Phase 1 runtime schema, checks the loaded base and
  expected draft revision in a Firestore transaction, creates one immutable
  revision, moves `draftRevisionId`, preserves `publishedRevisionId`, and marks
  the new browser-validated draft as verified.
- Publish revalidates the stored revision and checksum, requires the current
  verified draft, then updates the selected language's descriptor and the base
  `publishedLanguages`/`publishedCatalog` atomically.
- Unpublish removes only the selected language from the publication catalog and
  pointer. No revisions are deleted.
- Preview renders the current React editor buffer and performs no repository
  operation.

Production reads and writes require a real Firebase user whose ID token has the
custom claim `admin: true`; Firestore rules remain authoritative. Demo Admin uses
an isolated in-memory revision store, even if Firebase configuration is present.

## Curriculum-related localStorage audit

- `poker_academy_modules_v1`: retained only for the explicitly enabled student
  demo fixture/cache in `courseRepository.ts`. Production removes this key and
  never reads lesson content from it. The Phase 5 Admin CMS does not use it.
- `poker_academy_course_settings_v1`: demo-only progression settings. Production
  reads and writes `settings/courseProgression` directly and does not fall back
  to localStorage after a Firestore failure.
- `poker_academy_progress_*` and `poker_academy_bookmarks_*`: demo/offline student
  progress and bookmark fallback, outside curriculum content storage.
- `poker_academy_lang_pref`: UI language preference only.
- `poker_academy_current_user`: explicitly enabled demo identity only; production
  removes it.

Unsaved Admin editor content remains React component state only. It is not
placed in localStorage.

The obsolete `storageService.ts`, production browser seed sync/reset actions,
legacy `saveModule`, module-wide `published`/`isPublished` writers, and the
unused full-seed data exporter were removed. Live module reads reject old base
documents containing `blocks`; only the explicitly enabled demo repository may
read the seed module shape. Module creation and destructive deletion were
intentionally not added:
the curriculum has 95 fixed stable identities across Beginner, Advanced, Tournament, Cash, and Live tracks, and
revision history must not be deleted from the browser.
