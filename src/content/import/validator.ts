import { readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import type { ZodIssue } from 'zod';
import { validateImageSource, validateInteractivePath } from '../../security/contentSecurity';
import { isSupportedLanguage } from '../languages';
import { COURSE_IDS } from '../model';
import { moduleImportV1Schema, type ModuleImportV1 } from '../schemas';
import {
  assessApproximateFirestoreRevisionSize,
  compareTranslationAlignment,
} from '../validation';
import { computeLocalizedRevisionChecksum, localizedRevisionChecksumContent } from './checksum';
import {
  importBatchManifestSchema,
  importBatchManifestShapeSchema,
} from './manifest';
import {
  relativePortable,
  resolvePathWithinRoot,
  verifyExistingPathCase,
} from './pathSafety';
import type {
  ImportIssue,
  ImportValidationReport,
  ValidatedImportItem,
} from './types';

export interface ImportValidationOptions {
  contentRoot: string;
  publicRoot: string;
}

interface CanonicalFileIdentity {
  courseId: string;
  moduleId: string;
  language: string;
}

const INVARIANT_FIELDS = [
  'courseId',
  'moduleNumber',
  'order',
  'estimatedMinutes',
  'difficulty',
  'access',
] as const;

function displayFile(contentRoot: string, absolutePath: string): string {
  const relative = relativePortable(contentRoot, absolutePath);
  return relative.startsWith('..') ? absolutePath : `content/${relative}`;
}

function issue(
  severity: ImportIssue['severity'],
  code: string,
  file: string,
  message: string,
  context: Partial<Pick<ImportIssue, 'moduleId' | 'language' | 'blockId'>> = {}
): ImportIssue {
  return { severity, code, file, message, ...context };
}

function canonicalIdentity(contentRoot: string, absolutePath: string): CanonicalFileIdentity | null {
  const segments = relativePortable(contentRoot, absolutePath).split('/');
  if (segments.length !== 3) return null;
  const [courseId, moduleId, fileName] = segments;
  const match = /^([a-z]{2})\.json$/.exec(fileName);
  if (!COURSE_IDS.includes(courseId as (typeof COURSE_IDS)[number]) || !match) return null;
  return { courseId, moduleId, language: match[1] };
}

function parseJsonFile(file: string): { value?: unknown; error?: string } {
  try {
    return { value: JSON.parse(readFileSync(file, 'utf8')) as unknown };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : 'Unknown JSON parsing error',
    };
  }
}

function zodIssueCode(zodIssue: ZodIssue): string {
  if (zodIssue.message.startsWith('Duplicate block ID')) return 'duplicate-block-id';
  if (zodIssue.message.startsWith('Duplicate block order')) return 'duplicate-block-order';
  if (zodIssue.message.startsWith('Duplicate manifest file')) return 'duplicate-manifest-entry';
  if (zodIssue.path[0] === 'language') return 'unsupported-language';
  return 'schema-invalid';
}

function blockIdForZodIssue(value: unknown, zodIssue: ZodIssue): string | undefined {
  if (!value || typeof value !== 'object' || !Array.isArray((value as { blocks?: unknown }).blocks)) {
    return undefined;
  }
  if (zodIssue.path[0] !== 'blocks' || typeof zodIssue.path[1] !== 'number') return undefined;
  const block = (value as { blocks: unknown[] }).blocks[zodIssue.path[1]];
  if (!block || typeof block !== 'object') return undefined;
  const id = (block as { id?: unknown }).id;
  return typeof id === 'string' ? id : undefined;
}

function decodeUrlPath(urlPath: string): string | null {
  let decoded = urlPath;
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

function validateLocalAsset(
  source: string,
  kind: 'image' | 'interactive',
  file: string,
  module: ModuleImportV1,
  blockId: string,
  options: ImportValidationOptions,
  issues: ImportIssue[]
): void {
  const validated =
    kind === 'image' ? validateImageSource(source) : validateInteractivePath(source);
  if (!validated) {
    issues.push(
      issue('ERROR', `${kind}-path-invalid`, file, `Unsafe or malformed ${kind} path: ${source}`, {
        moduleId: module.id,
        language: module.language,
        blockId,
      })
    );
    return;
  }

  if (kind === 'image' && !validated.startsWith('/')) return;

  let pathname: string;
  try {
    pathname = new URL(validated, 'https://curriculum.invalid').pathname;
  } catch {
    issues.push(
      issue('ERROR', `${kind}-path-invalid`, file, `Malformed ${kind} path: ${source}`, {
        moduleId: module.id,
        language: module.language,
        blockId,
      })
    );
    return;
  }
  const decodedPath = decodeUrlPath(pathname);
  if (!decodedPath) {
    issues.push(
      issue('ERROR', `${kind}-path-invalid`, file, `Malformed encoded ${kind} path: ${source}`, {
        moduleId: module.id,
        language: module.language,
        blockId,
      })
    );
    return;
  }

  const resolved = resolvePathWithinRoot(
    options.publicRoot,
    decodedPath.replace(/^\/+/, ''),
    options.publicRoot
  );
  if (!resolved.ok) {
    issues.push(
      issue('ERROR', `${kind}-path-invalid`, file, resolved.message ?? `Invalid ${kind} path`, {
        moduleId: module.id,
        language: module.language,
        blockId,
      })
    );
    return;
  }
  const checked = verifyExistingPathCase(options.publicRoot, resolved.absolutePath);
  if (!checked.ok) {
    issues.push(
      issue(
        'ERROR',
        checked.code === 'path-case-mismatch'
          ? `${kind}-path-case-mismatch`
          : `${kind}-asset-missing`,
        file,
        checked.message ?? `${kind} asset does not exist`,
        { moduleId: module.id, language: module.language, blockId }
      )
    );
    return;
  }
  try {
    if (!statSync(checked.absolutePath).isFile()) {
      issues.push(
        issue('ERROR', `${kind}-asset-not-file`, file, `${kind} asset must be a file: ${source}`, {
          moduleId: module.id,
          language: module.language,
          blockId,
        })
      );
    }
  } catch {
    issues.push(
      issue('ERROR', `${kind}-asset-missing`, file, `${kind} asset does not exist: ${source}`, {
        moduleId: module.id,
        language: module.language,
        blockId,
      })
    );
  }
}

function validateModuleFile(
  absolutePath: string,
  options: ImportValidationOptions,
  issues: ImportIssue[]
): ValidatedImportItem {
  const file = displayFile(options.contentRoot, absolutePath);
  const checked = verifyExistingPathCase(options.contentRoot, absolutePath);
  if (!checked.ok) {
    issues.push(issue('ERROR', checked.code ?? 'path-invalid', file, checked.message ?? 'Invalid path'));
    return { file, valid: false };
  }

  const identity = canonicalIdentity(options.contentRoot, absolutePath);
  if (!identity) {
    issues.push(
      issue(
        'ERROR',
        'noncanonical-module-path',
        file,
        'Module file must use content/<courseId>/<stableModuleId>/<language>.json'
      )
    );
    return { file, valid: false };
  }
  if (!isSupportedLanguage(identity.language)) {
    issues.push(
      issue('ERROR', 'unsupported-language', file, `Unsupported path language: ${identity.language}`)
    );
    return { file, valid: false };
  }

  const parsed = parseJsonFile(absolutePath);
  if (parsed.error) {
    issues.push(issue('ERROR', 'json-malformed', file, parsed.error));
    return { file, valid: false };
  }

  const result = moduleImportV1Schema.safeParse(parsed.value);
  if (!result.success) {
    for (const zodIssue of result.error.issues) {
      issues.push(
        issue('ERROR', zodIssueCode(zodIssue), file, zodIssue.message, {
          moduleId:
            parsed.value && typeof parsed.value === 'object' &&
            typeof (parsed.value as { id?: unknown }).id === 'string'
              ? (parsed.value as { id: string }).id
              : undefined,
          language: identity.language,
          blockId: blockIdForZodIssue(parsed.value, zodIssue),
        })
      );
    }
    return { file, valid: false };
  }

  const module = result.data;
  const context = { moduleId: module.id, language: module.language };
  if (identity.courseId !== module.courseId) {
    issues.push(
      issue('ERROR', 'path-course-mismatch', file, `Path course ${identity.courseId} does not match ${module.courseId}`, context)
    );
  }
  if (identity.moduleId !== module.id) {
    issues.push(
      issue('ERROR', 'path-module-mismatch', file, `Path module ${identity.moduleId} does not match ${module.id}`, context)
    );
  }
  if (identity.language !== module.language) {
    issues.push(
      issue('ERROR', 'path-language-mismatch', file, `Path language ${identity.language} does not match ${module.language}`, context)
    );
  }

  for (const block of module.blocks) {
    if (block.type === 'image') {
      validateLocalAsset(block.src, 'image', file, module, block.id, options, issues);
    } else if (block.type === 'infographic' && block.src) {
      validateLocalAsset(block.src, 'image', file, module, block.id, options, issues);
    } else if (block.type === 'interactive-example') {
      validateLocalAsset(block.htmlPath, 'interactive', file, module, block.id, options, issues);
    }
  }

  const revisionContent = localizedRevisionChecksumContent(module);
  const size = assessApproximateFirestoreRevisionSize(revisionContent);
  issues.push(
    issue(
      size.severity === 'error' ? 'ERROR' : size.severity === 'warning' ? 'WARNING' : 'INFO',
      size.severity === 'error'
        ? 'revision-size-error'
        : size.severity === 'warning'
          ? 'revision-size-warning'
          : 'revision-size-ok',
      file,
      `${size.message} (${size.kibibytes.toFixed(1)} KiB)`,
      context
    )
  );

  return {
    file,
    module,
    checksum: computeLocalizedRevisionChecksum(module),
    approximateBytes: size.bytes,
    valid: true,
  };
}

function addBatchChecks(items: ValidatedImportItem[], issues: ImportIssue[]): void {
  const completeItems = items.filter(
    (item): item is ValidatedImportItem & { module: ModuleImportV1 } => Boolean(item.module)
  );
  const translations = new Map<string, typeof completeItems>();
  const moduleRepresentatives = new Map<string, (typeof completeItems)[number]>();
  const courseOrders = new Map<string, (typeof completeItems)[number]>();
  const moduleLanguages = new Map<string, (typeof completeItems)[number]>();

  for (const item of completeItems) {
    const module = item.module;
    const moduleLanguage = `${module.id}:${module.language}`;
    const duplicateLanguage = moduleLanguages.get(moduleLanguage);
    if (duplicateLanguage) {
      const message = `Duplicate module/language ${moduleLanguage} also appears in ${duplicateLanguage.file}`;
      issues.push(issue('ERROR', 'duplicate-module-language', item.file, message, { moduleId: module.id, language: module.language }));
      issues.push(issue('ERROR', 'duplicate-module-language', duplicateLanguage.file, message, { moduleId: module.id, language: module.language }));
    } else {
      moduleLanguages.set(moduleLanguage, item);
    }

    const sameModule = translations.get(module.id) ?? [];
    sameModule.push(item);
    translations.set(module.id, sameModule);

    const representative = moduleRepresentatives.get(module.id);
    if (representative) {
      for (const field of INVARIANT_FIELDS) {
        if (representative.module[field] !== module[field]) {
          const message = `Invariant ${field} conflicts across translations of ${module.id}`;
          issues.push(issue('ERROR', 'translation-invariant-conflict', representative.file, message, { moduleId: module.id, language: representative.module.language }));
          issues.push(issue('ERROR', 'translation-invariant-conflict', item.file, message, { moduleId: module.id, language: module.language }));
        }
      }
    } else {
      moduleRepresentatives.set(module.id, item);
    }
  }

  for (const item of moduleRepresentatives.values()) {
    const key = `${item.module.courseId}:${item.module.order}`;
    const existing = courseOrders.get(key);
    if (existing && existing.module.id !== item.module.id) {
      const message = `Course/order ${key} is used by both ${existing.module.id} and ${item.module.id}`;
      issues.push(issue('ERROR', 'duplicate-course-order', existing.file, message, { moduleId: existing.module.id, language: existing.module.language }));
      issues.push(issue('ERROR', 'duplicate-course-order', item.file, message, { moduleId: item.module.id, language: item.module.language }));
    } else {
      courseOrders.set(key, item);
    }
  }

  for (const [moduleId, moduleTranslations] of translations) {
    if (moduleTranslations.length < 2) continue;
    const source = moduleTranslations.find((item) => item.module.language === 'en') ?? moduleTranslations[0];
    for (const translation of moduleTranslations) {
      if (translation === source) continue;
      for (const warning of compareTranslationAlignment(source.module, translation.module)) {
        issues.push(
          issue(warning.severity === 'error' ? 'ERROR' : 'WARNING', `translation-${warning.code}`, translation.file, warning.message, {
            moduleId,
            language: translation.module.language,
            blockId: warning.blockId,
          })
        );
      }
    }
  }
}

function summarize(target: string, batchName: string | undefined, items: ValidatedImportItem[], issues: ImportIssue[]): ImportValidationReport {
  for (const item of items) {
    item.valid = Boolean(item.module) && !issues.some(
      (candidate) => candidate.severity === 'ERROR' && candidate.file === item.file
    );
  }
  const errors = issues.filter((candidate) => candidate.severity === 'ERROR').length;
  const warnings = issues.filter((candidate) => candidate.severity === 'WARNING').length;
  return {
    target,
    batchName,
    items,
    issues,
    summary: {
      files: items.length,
      valid: items.filter((item) => item.valid).length,
      invalid: items.filter((item) => !item.valid).length,
      errors,
      warnings,
    },
  };
}

export function validateImportTarget(
  targetPath: string,
  options: ImportValidationOptions
): ImportValidationReport {
  const contentRoot = path.resolve(options.contentRoot);
  const publicRoot = path.resolve(options.publicRoot);
  const normalizedOptions = { contentRoot, publicRoot };
  const issues: ImportIssue[] = [];
  const targetResolved = resolvePathWithinRoot(contentRoot, targetPath, process.cwd());
  const target = displayFile(contentRoot, targetResolved.absolutePath);
  if (!targetResolved.ok) {
    issues.push(issue('ERROR', targetResolved.code ?? 'path-invalid', target, targetResolved.message ?? 'Invalid target path'));
    return summarize(target, undefined, [], issues);
  }

  const checked = verifyExistingPathCase(contentRoot, targetResolved.absolutePath);
  if (!checked.ok) {
    issues.push(issue('ERROR', checked.code ?? 'path-invalid', target, checked.message ?? 'Invalid target path'));
    return summarize(target, undefined, [], issues);
  }

  const relativeTarget = relativePortable(contentRoot, checked.absolutePath);
  const isManifest = relativeTarget.startsWith('batches/');
  if (!isManifest) {
    const items = [validateModuleFile(checked.absolutePath, normalizedOptions, issues)];
    addBatchChecks(items, issues);
    return summarize(target, undefined, items, issues);
  }

  const parsed = parseJsonFile(checked.absolutePath);
  if (parsed.error) {
    issues.push(issue('ERROR', 'json-malformed', target, parsed.error));
    return summarize(target, undefined, [], issues);
  }
  const manifestResult = importBatchManifestSchema.safeParse(parsed.value);
  if (!manifestResult.success) {
    for (const zodIssue of manifestResult.error.issues) {
      issues.push(issue('ERROR', zodIssueCode(zodIssue), target, zodIssue.message));
    }
    const shapeResult = importBatchManifestShapeSchema.safeParse(parsed.value);
    if (!shapeResult.success) return summarize(target, undefined, [], issues);

    const partialItems = shapeResult.data.files.map((manifestFile) => {
      const resolved = resolvePathWithinRoot(
        contentRoot,
        manifestFile,
        path.dirname(checked.absolutePath)
      );
      if (!resolved.ok) {
        const file = displayFile(contentRoot, resolved.absolutePath);
        issues.push(
          issue(
            'ERROR',
            resolved.code ?? 'path-invalid',
            file,
            resolved.message ?? 'Invalid manifest path'
          )
        );
        return { file, valid: false };
      }
      return validateModuleFile(resolved.absolutePath, normalizedOptions, issues);
    });
    addBatchChecks(partialItems, issues);
    return summarize(target, shapeResult.data.batchName, partialItems, issues);
  }

  const items: ValidatedImportItem[] = [];
  for (const manifestFile of manifestResult.data.files) {
    const resolved = resolvePathWithinRoot(contentRoot, manifestFile, path.dirname(checked.absolutePath));
    if (!resolved.ok) {
      const file = displayFile(contentRoot, resolved.absolutePath);
      issues.push(issue('ERROR', resolved.code ?? 'path-invalid', file, resolved.message ?? 'Invalid manifest path'));
      items.push({ file, valid: false });
      continue;
    }
    items.push(validateModuleFile(resolved.absolutePath, normalizedOptions, issues));
  }
  addBatchChecks(items, issues);
  return summarize(target, manifestResult.data.batchName, items, issues);
}
