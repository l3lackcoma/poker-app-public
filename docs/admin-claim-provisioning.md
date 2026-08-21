# Firebase administrator claim provisioning

Poker Academy authorizes production administrators only through the Firebase
Auth custom claim `admin: true`. Firestore profile fields, email addresses, and
browser code are not authorization sources. The browser cannot assign or revoke
this claim.

Use this procedure only from a trusted administrator workstation with a
Firebase principal that is allowed to manage Firebase Authentication users.
Never place a service-account key in this repository, `src/`, `public/`, a
`VITE_*` variable, or a browser console.

## Prerequisites

1. Install this repository's dependencies with `npm install`.
2. Select the exact non-production or production Firebase project explicitly.
3. Authenticate the Admin SDK with Application Default Credentials, for example
   with `gcloud auth application-default login`, or set
   `GOOGLE_APPLICATION_CREDENTIALS` to a service-account file stored outside the
   repository.
4. Obtain the target user's Firebase Auth UID from Firebase Authentication. Do
   not select administrators by email address.

## Grant or revoke the claim

The trusted server-only procedure is `server/admin/manageAdminClaim.ts`. Run it
with an explicit action, project ID, and Firebase Auth UID:

```powershell
npm run admin:claim -- grant --project <project-id> --uid <uid>
npm run admin:claim -- revoke --project <project-id> --uid <uid>
```

The procedure uses the Admin SDK only on the trusted workstation, preserves
unrelated custom claims, and revokes refresh tokens after every change. It does
not accept email addresses, infer a project from frontend variables, or print
credentials. The user should sign out and sign in again. After a grant, verify
`admin: true` in a fresh ID token and confirm that a normal user still receives
an admin-route denial. After a revoke, confirm the Admin route and Firestore
admin operations are denied.
