/**
 * Canonical application and curriculum language registry.
 *
 * UI language controls and content schemas consume this same registry so a new
 * language can be added without changing module identity.
 */
export const LANGUAGE_REGISTRY = [
  { code: 'en', label: 'English', flag: '🇬🇧', direction: 'ltr' },
  { code: 'de', label: 'Deutsch', flag: '🇩🇪', direction: 'ltr' },
  { code: 'es', label: 'Español', flag: '🇪🇸', direction: 'ltr' },
  { code: 'fr', label: 'Français', flag: '🇫🇷', direction: 'ltr' },
  { code: 'fa', label: 'فارسی', flag: '🇮🇷', direction: 'rtl' },
] as const;

export type LanguageCode = (typeof LANGUAGE_REGISTRY)[number]['code'];
export type LanguageDefinition = (typeof LANGUAGE_REGISTRY)[number];
export type LanguageDirection = LanguageDefinition['direction'];

export const DEFAULT_LANGUAGE: LanguageCode = 'en';

export const SUPPORTED_LANGUAGE_CODES = LANGUAGE_REGISTRY.map(
  ({ code }) => code
) as LanguageCode[];

const SUPPORTED_LANGUAGE_SET: ReadonlySet<string> = new Set(SUPPORTED_LANGUAGE_CODES);

export function isSupportedLanguage(value: unknown): value is LanguageCode {
  return typeof value === 'string' && SUPPORTED_LANGUAGE_SET.has(value);
}

export function getLanguageDefinition(language: LanguageCode): LanguageDefinition {
  const definition = LANGUAGE_REGISTRY.find(({ code }) => code === language);
  if (!definition) {
    throw new Error(`Unsupported language: ${language}`);
  }
  return definition;
}
