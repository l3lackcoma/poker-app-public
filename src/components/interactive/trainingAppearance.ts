export const TRAINING_APPEARANCE_STORAGE_KEY = 'poker-academy:training-appearance:v1';

export const TRAINING_APPEARANCE_VALUES = {
  cardFace: ['jumbo', 'classic', 'minimal'],
  cardBack: ['academy', 'diamond', 'royal', 'minimal'],
  cardScale: ['compact', 'standard', 'large'],
  feltTheme: ['emerald', 'midnight', 'charcoal', 'burgundy', 'royal'],
  orientation: ['hero-bottom', 'fixed'],
} as const;

type ValueOf<T extends readonly string[]> = T[number];

export interface TrainingAppearancePreferences {
  cardFace: ValueOf<typeof TRAINING_APPEARANCE_VALUES.cardFace>;
  cardBack: ValueOf<typeof TRAINING_APPEARANCE_VALUES.cardBack>;
  cardScale: ValueOf<typeof TRAINING_APPEARANCE_VALUES.cardScale>;
  fourColorDeck: boolean;
  feltTheme: ValueOf<typeof TRAINING_APPEARANCE_VALUES.feltTheme>;
  orientation: ValueOf<typeof TRAINING_APPEARANCE_VALUES.orientation>;
  reducedMotion: boolean;
}

export const DEFAULT_TRAINING_APPEARANCE: TrainingAppearancePreferences = {
  cardFace: 'jumbo',
  cardBack: 'academy',
  cardScale: 'standard',
  fourColorDeck: false,
  feltTheme: 'emerald',
  orientation: 'hero-bottom',
  reducedMotion: false,
};

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function enumValue<T extends readonly string[]>(
  value: unknown,
  allowed: T,
  fallback: ValueOf<T>
): ValueOf<T> {
  return typeof value === 'string' && allowed.includes(value as ValueOf<T>)
    ? (value as ValueOf<T>)
    : fallback;
}

export function sanitizeTrainingAppearance(value: unknown): TrainingAppearancePreferences {
  if (!isPlainRecord(value)) return { ...DEFAULT_TRAINING_APPEARANCE };

  return {
    cardFace: enumValue(
      value.cardFace,
      TRAINING_APPEARANCE_VALUES.cardFace,
      DEFAULT_TRAINING_APPEARANCE.cardFace
    ),
    cardBack: enumValue(
      value.cardBack,
      TRAINING_APPEARANCE_VALUES.cardBack,
      DEFAULT_TRAINING_APPEARANCE.cardBack
    ),
    cardScale: enumValue(
      value.cardScale,
      TRAINING_APPEARANCE_VALUES.cardScale,
      DEFAULT_TRAINING_APPEARANCE.cardScale
    ),
    fourColorDeck:
      typeof value.fourColorDeck === 'boolean'
        ? value.fourColorDeck
        : DEFAULT_TRAINING_APPEARANCE.fourColorDeck,
    feltTheme: enumValue(
      value.feltTheme,
      TRAINING_APPEARANCE_VALUES.feltTheme,
      DEFAULT_TRAINING_APPEARANCE.feltTheme
    ),
    orientation: enumValue(
      value.orientation,
      TRAINING_APPEARANCE_VALUES.orientation,
      DEFAULT_TRAINING_APPEARANCE.orientation
    ),
    reducedMotion:
      typeof value.reducedMotion === 'boolean'
        ? value.reducedMotion
        : DEFAULT_TRAINING_APPEARANCE.reducedMotion,
  };
}

export function loadTrainingAppearance(): TrainingAppearancePreferences {
  if (typeof window === 'undefined') return { ...DEFAULT_TRAINING_APPEARANCE };
  try {
    const raw = window.localStorage.getItem(TRAINING_APPEARANCE_STORAGE_KEY);
    return raw ? sanitizeTrainingAppearance(JSON.parse(raw)) : { ...DEFAULT_TRAINING_APPEARANCE };
  } catch {
    return { ...DEFAULT_TRAINING_APPEARANCE };
  }
}

export function saveTrainingAppearance(preferences: TrainingAppearancePreferences): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      TRAINING_APPEARANCE_STORAGE_KEY,
      JSON.stringify(sanitizeTrainingAppearance(preferences))
    );
  } catch {
    // Storage can be unavailable in privacy modes. Appearance remains session-local.
  }
}

export function parseTrustedTrainingAppearanceEvent(
  event: Pick<MessageEvent, 'source' | 'origin' | 'data'>,
  expectedSource: MessageEventSource | null
): TrainingAppearancePreferences | null {
  if (!expectedSource || event.source !== expectedSource || event.origin !== 'null') return null;
  if (!isPlainRecord(event.data)) return null;
  if (
    event.data.source !== 'poker-interactive-example' ||
    event.data.type !== 'APPEARANCE_UPDATED'
  ) {
    return null;
  }
  if (!isPlainRecord(event.data.preferences)) return null;

  // Strictly reject unknown preference keys so this non-authoritative channel
  // cannot silently grow into an identity/progress transport.
  const allowedKeys = new Set([
    'cardFace',
    'cardBack',
    'cardScale',
    'fourColorDeck',
    'feltTheme',
    'orientation',
    'reducedMotion',
  ]);
  if (Object.keys(event.data.preferences).some((key) => !allowedKeys.has(key))) return null;

  return sanitizeTrainingAppearance(event.data.preferences);
}
