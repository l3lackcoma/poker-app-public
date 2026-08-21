# Firestore Phase 2 manual verification

This repository does not currently include the Firebase Emulator Suite or
`@firebase/rules-unit-testing`. Before deploying the Phase 2 rules, verify them
against a non-production Firebase project with representative documents at the
exact paths below.

Use four sessions: signed out, an authenticated student, an authenticated user
without the admin claim, and an authenticated user whose ID token contains
`admin: true`.

Verify all of the following:

1. Signed-out reads fail for course bases, course translations, module bases,
   translation descriptors, and revisions.
2. A student can query module bases only with `courseId ==`,
   `access == authenticated`, `lifecycle == active`,
   `publishedLanguages array-contains`, and `order asc`.
3. A student can read a published course translation and cannot read an
   unpublished course translation.
4. A student cannot read
   `modules/{moduleId}/translations/{language}`.
5. A student can read only the revision whose document ID equals the
   descriptor's `publishedRevisionId`; draft and superseded revision reads fail.
6. Changing the descriptor's `publishedRevisionId` revokes the old revision and
   grants the new revision without changing the stable module ID.
7. An admin can read base documents, published/unpublished translations,
   descriptors, and all revisions. Admin creation of a new revision succeeds,
   while update/delete of an existing revision fails because revisions are
   append-only.
8. The admin module-list query includes `lifecycle in [draft, active, archived]`
   so pre-migration base documents containing full `blocks` arrays are not
   fetched by the new catalog path.
9. Existing `/users/{uid}/progress/{moduleId}` owner/admin checks behave exactly
   as before.

Also confirm that the composite module query uses the deployed index and that
Firestore reports no index entry for the `blocks` field in revision documents.
