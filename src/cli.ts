import process from 'node:process';
import { parseArgs } from 'node:util';
import { checkForward, formatResult, parseEndpoint, parseTimeout } from './check.ts';

function usage(): string {
  return [
    'Usage: fwdcheck <host:port> [--timeout seconds] [--json]',
    '',
    'Examples:',
    '  fwdcheck localhost:5432 --timeout 2',
    '  fwdcheck 127.0.0.1:22 --json',
  ].join('\n');
}

async function main(argv: string[]): Promise<number> {
  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        timeout: { type: 'string', short: 't' },
        json: { type: 'boolean', short: 'j' },
        help: { type: 'boolean', short: 'h' },
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`fwdcheck: ${message}`);
    return 2;
  }

  const { values, positionals } = parsed;
  if (values.help) {
    console.log(usage());
    return 0;
  }
  if (positionals.length !== 1) {
    console.error(usage());
    return 2;
  }

  try {
    const endpoint = parseEndpoint(positionals[0]);
    const timeoutMs = parseTimeout(values.timeout);
    const result = await checkForward(endpoint, { timeoutMs });
    console.log(formatResult(result, Boolean(values.json)));
    return result.ok ? 0 : 1;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`fwdcheck: ${message}`);
    return 2;
  }
}

const exitCode = await main(process.argv.slice(2));
process.exitCode = exitCode;
