import path from 'node:path';
import { config as loadEnvironment } from 'dotenv';
import {
  CONTENT_CLI_USAGE,
  parseContentCliArguments,
  type ContentCliArguments,
} from '../src/content/import/cliArguments';
import type { FirestorePlanningReaderHandle } from '../src/content/import/firestorePlanningReader';
import { createImportPlan } from '../src/content/import/planner';
import type {
  ImportIssue,
  ImportPlan,
  ImportValidationReport,
} from '../src/content/import/types';
import { validateImportTarget } from '../src/content/import/validator';

function formatIssue(candidate: ImportIssue): string {
  const context = [
    candidate.file,
    candidate.moduleId,
    candidate.language,
    candidate.blockId,
  ].filter(Boolean).join(' | ');
  return `[${candidate.severity}] ${candidate.code} | ${context} | ${candidate.message}`;
}

function printValidation(report: ImportValidationReport): void {
  console.log(`Target: ${report.target}`);
  if (report.batchName) console.log(`Batch: ${report.batchName}`);
  for (const item of report.items) {
    const identity = item.module
      ? `${item.module.id}/${item.module.language}`
      : item.file;
    console.log(
      `${item.valid ? 'VALID' : 'INVALID'} | ${identity} | bytes=${item.approximateBytes ?? 'n/a'} | checksum=${item.checksum ?? 'n/a'}`
    );
  }
  for (const candidate of report.issues) console.log(formatIssue(candidate));
  console.log(
    `Validation: ${report.summary.files} file(s), ${report.summary.valid} valid, ${report.summary.invalid} invalid, ${report.summary.errors} error(s), ${report.summary.warnings} warning(s)`
  );
}

function printPlan(plan: ImportPlan): void {
  console.log(`Target: ${plan.target}`);
  if (plan.batchName) console.log(`Batch: ${plan.batchName}`);
  console.log(
    `Firestore: project=${plan.environment.projectId} database=${plan.environment.databaseId} mode=${plan.environment.mode}`
  );
  for (const item of plan.items) {
    const identity = [item.moduleId, item.language].filter(Boolean).join('/');
    console.log(`${item.status} | ${identity || item.file} | ${item.message}`);
  }
  for (const candidate of plan.issues) console.log(formatIssue(candidate));
  console.log(
    `Plan: ${plan.summary.total} total; CREATE ${plan.summary.create}; UPDATE_DRAFT ${plan.summary.updateDraft}; NO_OP ${plan.summary.noOp}; CONFLICT ${plan.summary.conflict}; INVALID ${plan.summary.invalid}`
  );
  console.log(`Issues: ${plan.summary.errors} error(s); ${plan.summary.warnings} warning(s)`);
}

async function main(): Promise<void> {
  let parsed: ContentCliArguments;
  try {
    parsed = parseContentCliArguments(process.argv.slice(2));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 2;
    return;
  }
  if (parsed.help) {
    console.log(CONTENT_CLI_USAGE);
    return;
  }

  const repositoryRoot = process.cwd();
  const report = validateImportTarget(path.resolve(repositoryRoot, parsed.target), {
    contentRoot: path.resolve(repositoryRoot, 'content'),
    publicRoot: path.resolve(repositoryRoot, 'public'),
  });

  if (parsed.command === 'validate') {
    if (parsed.json) console.log(JSON.stringify(report, null, 2));
    else printValidation(report);
    if (report.summary.errors > 0) process.exitCode = 1;
    return;
  }

  if (report.summary.errors > 0) {
    if (parsed.json) console.log(JSON.stringify(report, null, 2));
    else printValidation(report);
    console.error('NO DATA WAS WRITTEN');
    process.exitCode = 1;
    return;
  }

  loadEnvironment({ path: path.resolve(repositoryRoot, '.env.local'), quiet: true });
  loadEnvironment({ path: path.resolve(repositoryRoot, '.env'), quiet: true });
  let reader: FirestorePlanningReaderHandle | undefined;
  try {
    const { createFirestorePlanningReader } = await import(
      '../src/content/import/firestorePlanningReader'
    );
    reader = await createFirestorePlanningReader(process.env);
    const plan = await createImportPlan(report, reader.source, reader.environment);
    if (parsed.json) console.log(JSON.stringify(plan, null, 2));
    else printPlan(plan);
    if (plan.summary.conflict > 0 || plan.summary.invalid > 0) process.exitCode = 1;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (parsed.json) {
      console.log(
        JSON.stringify(
          {
            target: report.target,
            validation: report.summary,
            planningError: message,
            noDataWasWritten: true,
          },
          null,
          2
        )
      );
    } else {
      console.error(`Planning unavailable: ${message}`);
    }
    process.exitCode = 1;
  } finally {
    try {
      if (reader) await reader.close();
    } catch (error) {
      console.error(
        `Planning cleanup warning: ${error instanceof Error ? error.message : String(error)}`
      );
      process.exitCode = 1;
    } finally {
      console.error('NO DATA WAS WRITTEN');
    }
  }
}

void main();
