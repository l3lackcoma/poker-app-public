export const ALLOWED_INTERACTIVE_EVENT_TYPES = [
  'EXAMPLE_STARTED',
  'EXAMPLE_COMPLETED',
  'ANSWER_CORRECT',
  'ANSWER_INCORRECT',
  'SCORE_UPDATED',
] as const;

export type AllowedInteractiveEventType =
  (typeof ALLOWED_INTERACTIVE_EVENT_TYPES)[number];

export interface ParsedInteractiveMessage {
  type: AllowedInteractiveEventType;
  exampleId: string;
  payload: Record<string, string | number | boolean>;
  score?: number;
}

export interface InteractiveMessageEventLike {
  source: MessageEventSource | null;
  origin: string;
  data: unknown;
}

const INTERACTIVE_BASE_URL = 'https://poker-academy.invalid';
const MAX_IDENTIFIER_LENGTH = 160;
const MAX_MESSAGE_TEXT_LENGTH = 2_000;
const CONTROL_CHARACTERS = /[\u0000-\u001F\u007F]/;

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isSafeString(value: unknown, maxLength: number): value is string {
  return (
    typeof value === 'string' &&
    value.trim().length > 0 &&
    value.length <= maxLength
  );
}

function isFinitePercentage(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 100
  );
}

function isNonNegativeInteger(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 0
  );
}

function repeatedlyDecode(value: string): string | null {
  let decoded = value;
  try {
    for (let pass = 0; pass < 3; pass += 1) {
      const next = decodeURIComponent(decoded);
      if (next === decoded) break;
      decoded = next;
    }
    return decoded;
  } catch {
    return null;
  }
}

function hasUnsafeLocalPath(value: string): boolean {
  const rawPath = value.split(/[?#]/, 1)[0];
  const decodedPath = repeatedlyDecode(rawPath);
  if (decodedPath === null) return true;
  if (decodedPath.includes('\\') || decodedPath.includes('//')) return true;

  return decodedPath
    .split('/')
    .some((segment) => segment === '.' || segment === '..');
}

/**
 * Accepts only local absolute paths beneath /interactive/. Query strings and
 * hashes remain allowed, but cannot change the validated local pathname.
 */
export function validateInteractivePath(value: unknown): string | null {
  if (typeof value !== 'string' || value.length === 0 || value !== value.trim()) {
    return null;
  }
  if (!value.startsWith('/interactive/') || value.startsWith('//')) return null;
  const decodedValue = repeatedlyDecode(value);
  if (
    decodedValue === null ||
    CONTROL_CHARACTERS.test(decodedValue) ||
    hasUnsafeLocalPath(value)
  ) {
    return null;
  }

  try {
    const parsed = new URL(value, INTERACTIVE_BASE_URL);
    const decodedPath = repeatedlyDecode(parsed.pathname);
    if (
      parsed.origin !== INTERACTIVE_BASE_URL ||
      parsed.username ||
      parsed.password ||
      decodedPath === null ||
      !parsed.pathname.startsWith('/interactive/') ||
      !decodedPath.startsWith('/interactive/') ||
      CONTROL_CHARACTERS.test(decodedPath) ||
      decodedPath.includes('\\') ||
      decodedPath.includes('//')
    ) {
      return null;
    }

    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return null;
  }
}

/**
 * Allows local absolute asset paths and credential-free HTTPS URLs. Firebase
 * Storage download URLs are HTTPS and therefore remain supported.
 */
export function validateImageSource(value: unknown): string | null {
  if (typeof value !== 'string' || value.length === 0 || value !== value.trim()) {
    return null;
  }
  const decodedValue = repeatedlyDecode(value);
  if (
    decodedValue === null ||
    CONTROL_CHARACTERS.test(decodedValue) ||
    value.startsWith('//')
  ) {
    return null;
  }

  if (value.startsWith('/')) {
    if (hasUnsafeLocalPath(value)) return null;
    try {
      const parsed = new URL(value, INTERACTIVE_BASE_URL);
      if (parsed.origin !== INTERACTIVE_BASE_URL) return null;
      return `${parsed.pathname}${parsed.search}${parsed.hash}`;
    } catch {
      return null;
    }
  }

  try {
    const parsed = new URL(value);
    if (
      parsed.protocol !== 'https:' ||
      !parsed.hostname ||
      parsed.username ||
      parsed.password
    ) {
      return null;
    }
    return parsed.href;
  } catch {
    return null;
  }
}

function parseStartedPayload(payload: unknown): Record<string, string | number> | null {
  if (!isPlainRecord(payload)) return null;
  const normalized: Record<string, string | number> = {};

  if ('module' in payload) {
    if (!isSafeString(payload.module, MAX_IDENTIFIER_LENGTH)) return null;
    normalized.module = payload.module;
  }
  if ('scenarioIndex' in payload) {
    if (!isNonNegativeInteger(payload.scenarioIndex)) return null;
    normalized.scenarioIndex = payload.scenarioIndex;
  }
  return normalized;
}

function parseAnswerPayload(payload: unknown): Record<string, string | number> | null {
  if (!isPlainRecord(payload)) return null;
  const normalized: Record<string, string | number> = {};

  if ('action' in payload) {
    if (!isSafeString(payload.action, MAX_IDENTIFIER_LENGTH)) return null;
    normalized.action = payload.action;
  }
  if ('choice' in payload) {
    if (!isSafeString(payload.choice, MAX_IDENTIFIER_LENGTH)) return null;
    normalized.choice = payload.choice;
  }
  if (!normalized.action && !normalized.choice) return null;

  if ('scenarioIndex' in payload) {
    if (!isNonNegativeInteger(payload.scenarioIndex)) return null;
    normalized.scenarioIndex = payload.scenarioIndex;
  }
  for (const field of ['hand', 'rationale'] as const) {
    if (field in payload) {
      if (!isSafeString(payload[field], MAX_MESSAGE_TEXT_LENGTH)) return null;
      normalized[field] = payload[field];
    }
  }
  return normalized;
}

function parseScorePayload(payload: unknown): Record<string, number> | null {
  if (!isPlainRecord(payload)) return null;
  if (
    !isFinitePercentage(payload.percentage) ||
    !isNonNegativeInteger(payload.correctCount) ||
    !isNonNegativeInteger(payload.totalAttempts) ||
    payload.correctCount > payload.totalAttempts
  ) {
    return null;
  }
  return {
    percentage: payload.percentage,
    correctCount: payload.correctCount,
    totalAttempts: payload.totalAttempts,
  };
}

function parseCompletedPayload(
  payload: unknown
): { payload: Record<string, number | boolean>; score?: number } | null {
  if (!isPlainRecord(payload)) return null;
  const normalized: Record<string, number | boolean> = {};
  let score: number | undefined;

  if ('totalScore' in payload) {
    if (!isFinitePercentage(payload.totalScore)) return null;
    normalized.totalScore = payload.totalScore;
    score = payload.totalScore;
  }
  if ('score' in payload) {
    if (!isFinitePercentage(payload.score)) return null;
    normalized.score = payload.score;
    score = payload.score;
  }
  if ('completed' in payload) {
    if (payload.completed !== true) return null;
    normalized.completed = true;
  }
  if (score === undefined && normalized.completed !== true) return null;

  return { payload: normalized, score };
}

export function parseInteractiveMessage(data: unknown): ParsedInteractiveMessage | null {
  if (!isPlainRecord(data)) return null;
  if (data.source !== 'poker-interactive-example') return null;
  if (!isSafeString(data.exampleId, MAX_IDENTIFIER_LENGTH)) return null;
  if (
    typeof data.type !== 'string' ||
    !ALLOWED_INTERACTIVE_EVENT_TYPES.includes(data.type as AllowedInteractiveEventType)
  ) {
    return null;
  }

  const base = {
    type: data.type as AllowedInteractiveEventType,
    exampleId: data.exampleId,
  };

  switch (base.type) {
    case 'EXAMPLE_STARTED': {
      const payload = parseStartedPayload(data.payload);
      return payload ? { ...base, payload } : null;
    }
    case 'ANSWER_CORRECT':
    case 'ANSWER_INCORRECT': {
      const payload = parseAnswerPayload(data.payload);
      return payload ? { ...base, payload } : null;
    }
    case 'SCORE_UPDATED': {
      const payload = parseScorePayload(data.payload);
      return payload ? { ...base, payload, score: payload.percentage } : null;
    }
    case 'EXAMPLE_COMPLETED': {
      const completed = parseCompletedPayload(data.payload);
      return completed ? { ...base, ...completed } : null;
    }
  }
}

/**
 * With sandbox="allow-scripts" and no allow-same-origin, a valid exercise has
 * an opaque origin serialized as "null". The WindowProxy check binds a message
 * to this exact iframe, so sibling iframes cannot spoof one another.
 */
export function parseTrustedInteractiveEvent(
  event: InteractiveMessageEventLike,
  expectedSource: MessageEventSource | null
): ParsedInteractiveMessage | null {
  if (!expectedSource || event.source !== expectedSource || event.origin !== 'null') {
    return null;
  }
  return parseInteractiveMessage(event.data);
}
