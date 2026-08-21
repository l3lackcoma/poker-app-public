import {
  applicationDefault,
  deleteApp,
  initializeApp,
} from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

type ClaimAction = 'grant' | 'revoke';

interface AdminClaimRequest {
  action: ClaimAction;
  projectId: string;
  uid: string;
}

const PROJECT_ID = /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/;

const USAGE = `Usage:
  npm run admin:claim -- grant --project <firebase-project-id> --uid <firebase-auth-uid>
  npm run admin:claim -- revoke --project <firebase-project-id> --uid <firebase-auth-uid>`;

function parseArguments(args: string[]): AdminClaimRequest | null {
  if (args.length === 0 || args[0] === '--help' || args[0] === '-h') return null;
  const action = args[0];
  if (action !== 'grant' && action !== 'revoke') {
    throw new Error('The first argument must be grant or revoke.');
  }

  let projectId: string | undefined;
  let uid: string | undefined;
  for (let index = 1; index < args.length; index += 2) {
    const flag = args[index];
    const value = args[index + 1];
    if (!value) throw new Error(`${flag ?? 'Argument'} requires a value.`);
    if (flag === '--project') {
      if (projectId) throw new Error('Duplicate --project argument.');
      projectId = value;
    } else if (flag === '--uid') {
      if (uid) throw new Error('Duplicate --uid argument.');
      uid = value;
    } else {
      throw new Error(`Unknown argument ${flag}.`);
    }
  }

  if (!projectId || !PROJECT_ID.test(projectId)) {
    throw new Error('Pass the exact Firebase project ID with --project.');
  }
  if (
    !uid ||
    uid.length > 128 ||
    uid !== uid.trim() ||
    /[\u0000-\u001F\u007F]/.test(uid)
  ) {
    throw new Error('Pass the exact Firebase Auth UID with --uid.');
  }
  return { action, projectId, uid };
}

async function main(): Promise<void> {
  const request = parseArguments(process.argv.slice(2));
  if (!request) {
    console.log(USAGE);
    return;
  }

  const app = initializeApp({
    projectId: request.projectId,
    credential: applicationDefault(),
  });
  try {
    const auth = getAuth(app);
    const user = await auth.getUser(request.uid);
    const { admin: _oldAdmin, ...otherClaims } = user.customClaims ?? {};
    const claims = request.action === 'grant'
      ? { ...otherClaims, admin: true }
      : otherClaims;

    await auth.setCustomUserClaims(request.uid, claims);
    await auth.revokeRefreshTokens(request.uid);
    console.log(
      `${request.action} completed for UID ${request.uid} in project ${request.projectId}.`
    );
  } finally {
    await deleteApp(app);
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
