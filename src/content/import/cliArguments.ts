export type ContentCliCommand = 'validate' | 'plan';

export interface ContentCliArguments {
  command: ContentCliCommand;
  target: string;
  json: boolean;
  help: boolean;
}

export const CONTENT_CLI_USAGE = `Curriculum Phase 3 read-only tools

Usage:
  npm run content:validate -- <content-file-or-batch> [--json]
  npm run content:plan -- <content-file-or-batch> [--json]

Targets must resolve beneath the repository content/ directory.
There is intentionally no commit or write option.`;

export function parseContentCliArguments(argv: string[]): ContentCliArguments {
  if (argv.includes('--help') || argv.includes('-h')) {
    if (argv.some((argument) => !['--help', '-h', 'validate', 'plan'].includes(argument))) {
      throw new Error('Help cannot be combined with a target or other options');
    }
    const possibleCommand = argv.find((argument) => argument === 'validate' || argument === 'plan');
    return {
      command: (possibleCommand as ContentCliCommand | undefined) ?? 'validate',
      target: '',
      json: false,
      help: true,
    };
  }

  const [command, ...args] = argv;
  if (command !== 'validate' && command !== 'plan') {
    throw new Error(`Unknown command ${JSON.stringify(command)}\n\n${CONTENT_CLI_USAGE}`);
  }

  let target: string | undefined;
  let json = false;
  for (const argument of args) {
    if (argument === '--json') {
      if (json) throw new Error('Duplicate --json argument');
      json = true;
    } else if (argument.startsWith('-')) {
      throw new Error(`Unknown argument ${argument}. This CLI has no write or commit option.`);
    } else if (target) {
      throw new Error(`Unexpected second target ${argument}`);
    } else {
      target = argument;
    }
  }
  if (!target) throw new Error(`A content file or batch target is required\n\n${CONTENT_CLI_USAGE}`);
  return { command, target, json, help: false };
}

