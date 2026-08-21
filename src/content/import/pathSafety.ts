import { readdirSync, realpathSync, statSync } from 'node:fs';
import path from 'node:path';

export interface SafePathResult {
  ok: boolean;
  absolutePath: string;
  code?: 'path-outside-root' | 'path-case-mismatch' | 'path-missing' | 'path-malformed';
  message?: string;
}

export function isPathWithinRoot(root: string, candidate: string): boolean {
  const relative = path.relative(path.resolve(root), path.resolve(candidate));
  return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative));
}

export function resolvePathWithinRoot(
  root: string,
  candidate: string,
  relativeTo = root
): SafePathResult {
  const rootPath = path.resolve(root);
  if (
    typeof candidate !== 'string' ||
    candidate.length === 0 ||
    candidate.includes('\0')
  ) {
    return {
      ok: false,
      absolutePath: rootPath,
      code: 'path-malformed',
      message: 'Path is empty or malformed',
    };
  }

  const absolutePath = path.resolve(relativeTo, candidate);
  if (!isPathWithinRoot(rootPath, absolutePath)) {
    return {
      ok: false,
      absolutePath,
      code: 'path-outside-root',
      message: `Path escapes the allowed root ${rootPath}`,
    };
  }
  return { ok: true, absolutePath };
}

/**
 * Walks every segment using directory listings. This catches wrong-case paths
 * even on case-insensitive Windows filesystems and behaves the same on Linux.
 */
export function verifyExistingPathCase(root: string, candidate: string): SafePathResult {
  const rootPath = path.resolve(root);
  const candidatePath = path.resolve(candidate);
  if (!isPathWithinRoot(rootPath, candidatePath)) {
    return {
      ok: false,
      absolutePath: candidatePath,
      code: 'path-outside-root',
      message: `Path escapes the allowed root ${rootPath}`,
    };
  }

  const relative = path.relative(rootPath, candidatePath);
  if (!relative) return { ok: true, absolutePath: candidatePath };

  let current = rootPath;
  for (const segment of relative.split(path.sep)) {
    let entries: string[];
    try {
      entries = readdirSync(current);
    } catch {
      return {
        ok: false,
        absolutePath: candidatePath,
        code: 'path-missing',
        message: `Path does not exist: ${candidatePath}`,
      };
    }

    if (entries.includes(segment)) {
      current = path.join(current, segment);
      continue;
    }

    const caseInsensitiveMatch = entries.find(
      (entry) => entry.toLocaleLowerCase() === segment.toLocaleLowerCase()
    );
    if (caseInsensitiveMatch) {
      return {
        ok: false,
        absolutePath: candidatePath,
        code: 'path-case-mismatch',
        message: `Path case mismatch: requested "${segment}", actual "${caseInsensitiveMatch}"`,
      };
    }

    return {
      ok: false,
      absolutePath: candidatePath,
      code: 'path-missing',
      message: `Path does not exist: ${candidatePath}`,
    };
  }

  try {
    statSync(current);
    const realRoot = realpathSync(rootPath);
    const realCandidate = realpathSync(current);
    if (!isPathWithinRoot(realRoot, realCandidate)) {
      return {
        ok: false,
        absolutePath: candidatePath,
        code: 'path-outside-root',
        message: `Resolved path escapes the allowed root ${rootPath}`,
      };
    }
    return { ok: true, absolutePath: current };
  } catch {
    return {
      ok: false,
      absolutePath: candidatePath,
      code: 'path-missing',
      message: `Path does not exist: ${candidatePath}`,
    };
  }
}

export function relativePortable(root: string, candidate: string): string {
  return path.relative(path.resolve(root), path.resolve(candidate)).replaceAll(path.sep, '/');
}
