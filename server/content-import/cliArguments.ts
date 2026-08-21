export type Phase4Command = 'import' | 'verify' | 'publish' | 'rollback';

export interface Phase4CliArguments {
  command: Phase4Command;
  targetFile?: string;
  moduleId?: string;
  language?: string;
  revisionId?: string;
  projectId?: string;
  databaseId?: string;
  emulatorHost?: string;
  actor?: string;
  commit: boolean;
  allowLive: boolean;
  unpublish: boolean;
  json: boolean;
  help: boolean;
}

export const PHASE4_USAGE = `Phase 4 safe curriculum writer

Commands:
  npm run content:import -- <file-or-batch> [target flags] [--commit]
  npm run content:verify -- --module <id> --language <code> [target flags] [--commit]
  npm run content:publish -- [<batch>|--module <id> --language <code>] [target flags] [--commit]
  npm run content:rollback -- --module <id> --language <code> --revision <id> [target flags] [--commit]

Target flags:
  --project <firebase-project-id>
  --database <firestore-database-id>
  --emulator <host:port>       Explicit emulator target
  --allow-live                 Additional live-write authorization

Every command is read-only without --commit.`;

const VALUE_FLAGS = new Map([
  ['--module', 'moduleId'],
  ['--language', 'language'],
  ['--revision', 'revisionId'],
  ['--project', 'projectId'],
  ['--database', 'databaseId'],
  ['--emulator', 'emulatorHost'],
  ['--actor', 'actor'],
] as const);

export function parsePhase4Arguments(argv: string[]): Phase4CliArguments {
  const [rawCommand, ...rest] = argv;
  if (!['import', 'verify', 'publish', 'rollback'].includes(rawCommand ?? '')) {
    throw new Error(`Unknown Phase 4 command ${JSON.stringify(rawCommand)}\n\n${PHASE4_USAGE}`);
  }
  const command = rawCommand as Phase4Command;
  if (rest.includes('--help') || rest.includes('-h')) {
    if (rest.some((argument) => !['--help', '-h'].includes(argument))) {
      throw new Error('Help cannot be combined with targets or other flags');
    }
    return {
      command,
      commit: false,
      allowLive: false,
      unpublish: false,
      json: false,
      help: true,
    };
  }

  const parsed: Phase4CliArguments = {
    command,
    commit: false,
    allowLive: false,
    unpublish: false,
    json: false,
    help: false,
  };
  for (let index = 0; index < rest.length; index += 1) {
    const argument = rest[index];
    if (argument === '--commit') parsed.commit = true;
    else if (argument === '--allow-live') parsed.allowLive = true;
    else if (argument === '--unpublish') parsed.unpublish = true;
    else if (argument === '--json') parsed.json = true;
    else if (VALUE_FLAGS.has(argument as never)) {
      const key = VALUE_FLAGS.get(argument as never);
      const value = rest[index + 1];
      if (!key || !value || value.startsWith('--')) {
        throw new Error(`${argument} requires a value`);
      }
      if (parsed[key]) throw new Error(`Duplicate ${argument}`);
      parsed[key] = value;
      index += 1;
    } else if (argument.startsWith('-')) {
      throw new Error(`Unknown argument ${argument}`);
    } else if (parsed.targetFile) {
      throw new Error(`Unexpected second file target ${argument}`);
    } else {
      parsed.targetFile = argument;
    }
  }

  if (command === 'import' && !parsed.targetFile) {
    throw new Error('content:import requires one file or batch target');
  }
  if ((command === 'verify' || command === 'rollback') && parsed.targetFile) {
    throw new Error(`${command} does not accept a content file target`);
  }
  if (command !== 'publish' && parsed.unpublish) {
    throw new Error('--unpublish is valid only with content:publish');
  }
  if (command === 'rollback' && !parsed.revisionId) {
    throw new Error('content:rollback requires --revision');
  }
  if (command !== 'rollback' && parsed.revisionId) {
    throw new Error('--revision is valid only with content:rollback');
  }
  if (command === 'publish' && parsed.targetFile && (parsed.moduleId || parsed.language)) {
    throw new Error('Publish accepts either a batch file or module/language, not both');
  }
  if (command === 'publish' && parsed.unpublish && parsed.targetFile) {
    throw new Error('Batch unpublish is not supported; select one module/language');
  }
  if (command !== 'import' && !parsed.targetFile && (!parsed.moduleId || !parsed.language)) {
    throw new Error(`${command} requires --module and --language`);
  }
  if (Boolean(parsed.moduleId) !== Boolean(parsed.language)) {
    throw new Error('--module and --language must be provided together');
  }
  return parsed;
}

