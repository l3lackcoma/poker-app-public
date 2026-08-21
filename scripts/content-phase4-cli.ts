import path from 'node:path';
import { moduleTranslationDocumentSchema } from '../src/content/firestoreSchemas';
import { isSupportedLanguage, type LanguageCode } from '../src/content/languages';
import { parseStableModuleId } from '../src/content/model';
import { createImportPlan } from '../src/content/import/planner';
import type { ImportPlan, ImportValidationReport } from '../src/content/import/types';
import { validateImportTarget } from '../src/content/import/validator';
import { createAdminContentConnection } from '../server/content-import/adminApp';
import { createAdminReadStore } from '../server/content-import/adminReadStore';
import { createAdminWriteStore } from '../server/content-import/adminWriteStore';
import {
  parsePhase4Arguments,
  PHASE4_USAGE,
} from '../server/content-import/cliArguments';
import { importDraftBatch } from '../server/content-import/importWorkflow';
import { phase4Paths } from '../server/content-import/paths';
import {
  createCapturingServerPlanningReader,
} from '../server/content-import/planningReader';
import {
  previewPublication,
  publishCohort,
  unpublishModuleLanguage,
} from '../server/content-import/publisher';
import { previewRollback, rollbackPublishedRevision } from '../server/content-import/rollback';
import {
  authorizeWriteTarget,
  formatWriteTarget,
  requireExplicitTarget,
} from '../server/content-import/safety';
import type {
  ExplicitFirebaseTarget,
  ImportIdentity,
  Phase4Operation,
  PublicationTarget,
} from '../server/content-import/types';
import { inspectDraft, verifyDraft } from '../server/content-import/verifier';

function printValidation(report: ImportValidationReport): void {
  console.log(`Validation target: ${report.target}`);
  console.log(
    `Files ${report.summary.files}; valid ${report.summary.valid}; invalid ${report.summary.invalid}; errors ${report.summary.errors}; warnings ${report.summary.warnings}`
  );
  for (const issue of report.issues) {
    if (issue.severity !== 'INFO') {
      console.log(`[${issue.severity}] ${issue.code} | ${issue.file} | ${issue.message}`);
    }
  }
}

function printPlan(plan: ImportPlan): void {
  console.log(
    `Plan: CREATE ${plan.summary.create}; UPDATE_DRAFT ${plan.summary.updateDraft}; NO_OP ${plan.summary.noOp}; CONFLICT ${plan.summary.conflict}; INVALID ${plan.summary.invalid}`
  );
  for (const item of plan.items) {
    console.log(`${item.status} | ${item.moduleId ?? item.file}/${item.language ?? ''} | ${item.message}`);
  }
}

function identity(actor?: string): ImportIdentity {
  const selected = actor ?? process.env.CONTENT_IMPORT_ACTOR ?? 'phase4-cli';
  if (!/^[A-Za-z0-9][A-Za-z0-9@._:-]{2,255}$/.test(selected)) {
    throw new Error('Import actor identity contains unsupported characters');
  }
  return { actor: selected };
}

function language(value: string | undefined): LanguageCode {
  if (!isSupportedLanguage(value)) throw new Error(`Unsupported language: ${value}`);
  return value;
}

function moduleTarget(moduleId: string | undefined, rawLanguage: string | undefined): PublicationTarget {
  if (!moduleId || !parseStableModuleId(moduleId)) {
    throw new Error(`Unsupported stable module ID: ${moduleId}`);
  }
  return { moduleId, language: language(rawLanguage) };
}

function localValidation(targetFile: string): ImportValidationReport {
  const repositoryRoot = process.cwd();
  return validateImportTarget(path.resolve(repositoryRoot, targetFile), {
    contentRoot: path.resolve(repositoryRoot, 'content'),
    publicRoot: path.resolve(repositoryRoot, 'public'),
  });
}

function sourceLabel(report: ImportValidationReport): string {
  return [
    report.target,
    report.batchName,
    ...report.items.flatMap((item) => [
      item.module?.title,
      ...(item.module?.tags ?? []),
    ]),
  ].filter(Boolean).join(' ');
}

function writeAuthorization(
  operation: Phase4Operation,
  args: ReturnType<typeof parsePhase4Arguments>,
  label?: string
): ExplicitFirebaseTarget {
  return authorizeWriteTarget({
    operation,
    commit: args.commit,
    projectId: args.projectId,
    databaseId: args.databaseId,
    emulatorHost: args.emulatorHost,
    configuredEmulatorHost: process.env.FIRESTORE_EMULATOR_HOST,
    allowLive: args.allowLive,
    allowedProjects: process.env.CONTENT_IMPORT_ALLOWED_PROJECTS,
    sourceLabel: label,
  });
}

async function runImport(args: ReturnType<typeof parsePhase4Arguments>): Promise<void> {
  const report = localValidation(args.targetFile!);
  printValidation(report);
  if (report.summary.errors > 0) {
    process.exitCode = 1;
    console.error('NO DATA WAS WRITTEN');
    return;
  }

  if (!args.projectId || !args.databaseId) {
    if (args.commit) writeAuthorization('IMPORT DRAFTS', args, sourceLabel(report));
    console.log('Local dry run complete. Add explicit --project and --database to inspect Firestore.');
    console.error('NO DATA WAS WRITTEN');
    return;
  }

  const readTarget = requireExplicitTarget(
    args.projectId,
    args.databaseId,
    args.emulatorHost
  );
  const connection = createAdminContentConnection(readTarget);
  try {
    const readStore = createAdminReadStore(connection.firestore);
    const capturing = createCapturingServerPlanningReader(readStore);
    const plan = await createImportPlan(report, capturing.source, {
      projectId: readTarget.projectId,
      databaseId: readTarget.databaseId,
      mode: readTarget.mode,
    });
    printPlan(plan);
    if (!args.commit) {
      console.error('NO DATA WAS WRITTEN');
      return;
    }

    const authorized = writeAuthorization('IMPORT DRAFTS', args, sourceLabel(report));
    console.log(formatWriteTarget(authorized, 'IMPORT DRAFTS'));
    if (plan.summary.errors || plan.summary.conflict || plan.summary.invalid) {
      throw new Error('Plan is not committable');
    }
    const result = await importDraftBatch(
      createAdminWriteStore(connection.firestore),
      {
        validation: report,
        plan,
        planningSnapshots: capturing.snapshots,
        target: authorized,
        identity: identity(args.actor),
      }
    );
    console.log(
      `Import batch ${result.batchId}: ${result.status}; verified ${result.verified}; failed ${result.failed}; no-op ${result.noOp}`
    );
    if (result.failed > 0) process.exitCode = 1;
  } finally {
    await connection.close();
  }
}

async function runVerify(args: ReturnType<typeof parsePhase4Arguments>): Promise<void> {
  const target = moduleTarget(args.moduleId, args.language);
  const readTarget = requireExplicitTarget(args.projectId, args.databaseId, args.emulatorHost);
  const connection = createAdminContentConnection(readTarget);
  try {
    const readStore = createAdminReadStore(connection.firestore);
    const inspected = await inspectDraft(readStore, {
      ...target,
      identity: identity(args.actor),
      persist: false,
    });
    console.log(JSON.stringify(inspected, null, 2));
    if (!inspected.valid) {
      process.exitCode = 1;
      console.error('NO DATA WAS WRITTEN');
      return;
    }
    if (!args.commit) {
      console.error('NO DATA WAS WRITTEN');
      return;
    }
    const authorized = writeAuthorization('VERIFY DRAFT', args, `${target.moduleId}/${target.language}`);
    console.log(formatWriteTarget(authorized, 'VERIFY DRAFT'));
    const verified = await verifyDraft(createAdminWriteStore(connection.firestore), {
      ...target,
      identity: identity(args.actor),
      persist: true,
      expectedRevisionId: inspected.revisionId ?? undefined,
      expectedChecksum: inspected.checksum ?? undefined,
    });
    console.log(JSON.stringify(verified, null, 2));
    if (!verified.valid || !verified.persisted) process.exitCode = 1;
  } finally {
    await connection.close();
  }
}

function publicationTargets(args: ReturnType<typeof parsePhase4Arguments>): {
  targets: PublicationTarget[];
  report?: ImportValidationReport;
} {
  if (!args.targetFile) return { targets: [moduleTarget(args.moduleId, args.language)] };
  const report = localValidation(args.targetFile);
  printValidation(report);
  if (report.summary.errors > 0) throw new Error('Publication batch validation failed');
  return {
    report,
    targets: report.items.map((item) => {
      if (!item.module) throw new Error(`Invalid publication item ${item.file}`);
      return { moduleId: item.module.id, language: item.module.language };
    }),
  };
}

async function runPublish(args: ReturnType<typeof parsePhase4Arguments>): Promise<void> {
  const selected = publicationTargets(args);
  const readTarget = requireExplicitTarget(args.projectId, args.databaseId, args.emulatorHost);
  const connection = createAdminContentConnection(readTarget);
  try {
    const readStore = createAdminReadStore(connection.firestore);
    if (args.unpublish) {
      const target = selected.targets[0];
      const descriptor = await readStore.getDocument(
        phase4Paths.descriptor(target.moduleId, target.language)
      );
      if (!descriptor.exists) throw new Error('Unpublish descriptor is missing');
      const parsed = moduleTranslationDocumentSchema.parse(descriptor.data);
      console.log(`Will unpublish ${target.moduleId}/${target.language} from ${parsed.publishedRevisionId}`);
      if (!args.commit) {
        console.error('NO DATA WAS WRITTEN');
        return;
      }
      const authorized = writeAuthorization('UNPUBLISH', args, `${target.moduleId}/${target.language}`);
      console.log(formatWriteTarget(authorized, 'UNPUBLISH'));
      const result = await unpublishModuleLanguage(
        createAdminWriteStore(connection.firestore),
        target,
        identity(args.actor)
      );
      console.log(JSON.stringify(result, null, 2));
      return;
    }

    const previews = [];
    for (const target of selected.targets) previews.push(await previewPublication(readStore, target));
    console.log('Modules that will become student-visible:');
    for (const preview of previews) {
      console.log(`${preview.moduleId}/${preview.language} -> ${preview.revisionId} (${preview.title})`);
    }
    if (!args.commit) {
      console.error('NO DATA WAS WRITTEN');
      return;
    }
    const authorized = writeAuthorization(
      'PUBLISH',
      args,
      selected.report ? sourceLabel(selected.report) : `${selected.targets[0].moduleId}/${selected.targets[0].language}`
    );
    console.log(formatWriteTarget(authorized, 'PUBLISH'));
    const results = await publishCohort(
      createAdminWriteStore(connection.firestore),
      selected.targets,
      identity(args.actor)
    );
    console.log(JSON.stringify(results, null, 2));
  } finally {
    await connection.close();
  }
}

async function runRollback(args: ReturnType<typeof parsePhase4Arguments>): Promise<void> {
  const target = moduleTarget(args.moduleId, args.language);
  const readTarget = requireExplicitTarget(args.projectId, args.databaseId, args.emulatorHost);
  const connection = createAdminContentConnection(readTarget);
  try {
    const preview = await previewRollback(createAdminReadStore(connection.firestore), {
      ...target,
      revisionId: args.revisionId!,
    });
    console.log(
      `Rollback ${target.moduleId}/${target.language}: ${preview.currentRevisionId} -> ${preview.targetRevisionId} (${preview.targetTitle})`
    );
    if (!args.commit) {
      console.error('NO DATA WAS WRITTEN');
      return;
    }
    const authorized = writeAuthorization('ROLLBACK', args, `${target.moduleId}/${target.language}`);
    console.log(formatWriteTarget(authorized, 'ROLLBACK'));
    const result = await rollbackPublishedRevision(
      createAdminWriteStore(connection.firestore),
      { ...target, revisionId: args.revisionId!, identity: identity(args.actor) }
    );
    console.log(JSON.stringify(result, null, 2));
  } finally {
    await connection.close();
  }
}

async function main(): Promise<void> {
  let args: ReturnType<typeof parsePhase4Arguments>;
  try {
    args = parsePhase4Arguments(process.argv.slice(2));
    if (args.help) {
      console.log(PHASE4_USAGE);
      return;
    }
    if (args.command === 'import') await runImport(args);
    else if (args.command === 'verify') await runVerify(args);
    else if (args.command === 'publish') await runPublish(args);
    else await runRollback(args);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    if (!process.exitCode) process.exitCode = 1;
    if (!process.argv.includes('--commit')) console.error('NO DATA WAS WRITTEN');
  }
}

void main();

