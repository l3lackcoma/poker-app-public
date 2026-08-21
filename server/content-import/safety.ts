import type {
  ExplicitFirebaseTarget,
  WriteAuthorizationRequest,
} from './types';
import { Phase4OperationError } from './types';

const PROJECT_ID = /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/;
const DATABASE_ID = /^(?:\(default\)|[a-z][a-z0-9-]{2,61}[a-z0-9])$/;
const DEMO_SOURCE = /(?:^|[\W_-])(demo|example|placeholder|fixture|test)(?:$|[\W_-])/i;

export function normalizeEmulatorHost(value: string): string {
  const trimmed = value.trim();
  const match = /^(\[[0-9a-f:]+\]|[^/:\s]+):(\d+)$/.exec(trimmed);
  if (!match) {
    throw new Phase4OperationError(
      'invalid-emulator-host',
      'Emulator must be an explicit host:port without a protocol'
    );
  }
  const host = match[1].toLowerCase().replace(/\.$/, '');
  const port = Number(match[2]);
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Phase4OperationError('invalid-emulator-host', 'Emulator port is invalid');
  }
  if (/googleapis\.com$|firebaseio\.com$/i.test(host)) {
    throw new Phase4OperationError(
      'production-host-as-emulator',
      'A production Google/Firebase host cannot be selected as an emulator'
    );
  }
  return `${host}:${port}`;
}

export function requireExplicitTarget(
  projectId: string | undefined,
  databaseId: string | undefined,
  emulatorHost?: string
): ExplicitFirebaseTarget {
  if (!projectId) {
    throw new Phase4OperationError('missing-project', 'An explicit --project is required');
  }
  if (!databaseId) {
    throw new Phase4OperationError('missing-database', 'An explicit --database is required');
  }
  if (!PROJECT_ID.test(projectId)) {
    throw new Phase4OperationError('invalid-project', `Unsupported Firebase project ID: ${projectId}`);
  }
  if (!DATABASE_ID.test(databaseId)) {
    throw new Phase4OperationError(
      'invalid-database',
      `Unsupported Firestore database ID: ${databaseId}`
    );
  }
  const normalizedEmulator = emulatorHost ? normalizeEmulatorHost(emulatorHost) : undefined;
  return {
    projectId,
    databaseId,
    mode: normalizedEmulator ? 'emulator' : 'live',
    emulatorHost: normalizedEmulator,
  };
}

export function authorizeWriteTarget(
  request: WriteAuthorizationRequest
): ExplicitFirebaseTarget {
  if (!request.commit) {
    throw new Phase4OperationError(
      'commit-required',
      'Write authorization requires the explicit --commit flag'
    );
  }
  const target = requireExplicitTarget(
    request.projectId,
    request.databaseId,
    request.emulatorHost
  );

  if (request.configuredEmulatorHost) {
    const configured = normalizeEmulatorHost(request.configuredEmulatorHost);
    if (!target.emulatorHost || target.emulatorHost !== configured) {
      throw new Phase4OperationError(
        'emulator-target-mismatch',
        `FIRESTORE_EMULATOR_HOST is ${configured}; pass the same explicit --emulator value`
      );
    }
  }

  const allowlist = request.allowedProjects
    ?.split(',')
    .map((project) => project.trim())
    .filter(Boolean);
  if (allowlist?.length && !allowlist.includes(target.projectId)) {
    throw new Phase4OperationError(
      'project-not-allowlisted',
      `Project ${target.projectId} is not in CONTENT_IMPORT_ALLOWED_PROJECTS`
    );
  }

  if (target.mode === 'live') {
    if (!request.allowLive) {
      throw new Phase4OperationError(
        'live-confirmation-required',
        'Live Firestore writes require the additional --allow-live flag'
      );
    }
    if (request.sourceLabel && DEMO_SOURCE.test(request.sourceLabel)) {
      throw new Phase4OperationError(
        'demo-source-live-denied',
        `Demo/test/placeholder source cannot target live Firestore: ${request.sourceLabel}`
      );
    }
  }

  return target;
}

export function formatWriteTarget(
  target: ExplicitFirebaseTarget,
  operation: string
): string {
  const heading = target.mode === 'live' ? 'LIVE FIRESTORE WRITE' : 'WRITE TARGET';
  return [
    heading,
    '',
    `Firebase project: ${target.projectId}`,
    `Firestore database: ${target.databaseId}`,
    `Emulator: ${target.mode === 'emulator' ? 'YES' : 'NO'}`,
    '',
    `Operation: ${operation}`,
    '',
    'This operation WILL modify Firestore.',
  ].join('\n');
}
