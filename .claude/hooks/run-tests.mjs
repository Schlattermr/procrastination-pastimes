// Stop hook: when backend or frontend files have uncommitted changes, runs the matching checks before
// Claude finishes. A set of changes that already passed isn't tested again.
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const { stop_hook_active: alreadyRetried, cwd } = JSON.parse(readFileSync(0, 'utf8'));
const root = process.env.CLAUDE_PROJECT_DIR || cwd;
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 1e8, stdio: ['ignore', 'pipe', 'ignore'] });
const lines = (text) => text.split('\0').filter(Boolean);

const changed = [
  ...lines(git('diff', 'HEAD', '--name-only', '--no-renames', '-z')),
  ...lines(git('ls-files', '--others', '--exclude-standard', '-z')),
].filter((file) => !/(^|\/)(obj|bin)\//i.test(file));

const run = (label, command, dir = '.') =>
  new Promise((resolve) => {
    const child = spawn(command, { cwd: join(root, dir), shell: true, env: { ...process.env, CI: 'true' } });
    let output = '';
    child.stdout.on('data', (data) => (output += data));
    child.stderr.on('data', (data) => (output += data));
    child.on('close', (code) => resolve({ ok: code === 0, report: `${label} failed:\n${output.trim().slice(-3000)}` }));
  });

const suites = [
  {
    name: 'backend',
    matches: (file) => /^backend\/.*\.(cs|csproj)$/i.test(file) || /^(nuget\.config|Directory\.Build\.props|ProcrastinationPastimes\.sln)$/.test(file),
    check: async () => {
      const tests = await run('Backend tests', 'dotnet test Backend/UnitTests/UnitTests.csproj --nologo -v q');
      // The Compile target catches API build errors without touching files a running API has locked
      return tests.ok ? run('API build', 'dotnet build Backend/BackendAPI/BackendAPI.csproj -t:Compile --nologo -v q') : tests;
    },
  },
  {
    name: 'frontend',
    matches: (file) => /^Frontend\/.*\.(jsx?|css|html|json)$/.test(file),
    check: () => run('Frontend tests', 'npm test -- --run', 'Frontend'),
  },
];

const results = await Promise.all(
  suites.map(async ({ name, matches, check }) => {
    const files = changed.filter(matches);
    if (files.length === 0) return { ok: true };

    const hash = createHash('sha256').update(git('rev-parse', 'HEAD'));
    for (const file of files) {
      const path = join(root, file);
      hash.update(file).update(existsSync(path) ? readFileSync(path) : 'deleted');
    }
    const digest = hash.digest('hex');
    const marker = join(git('rev-parse', '--absolute-git-dir').trim(), `claude-tests-${name}`);
    if (existsSync(marker) && readFileSync(marker, 'utf8') === digest) return { ok: true };

    const result = await check();
    if (result.ok) writeFileSync(marker, digest);
    return result;
  })
);

const failures = results.filter((result) => !result.ok).map((result) => result.report).join('\n\n');
if (failures && alreadyRetried) {
  // Claude already had a chance to fix this; report it rather than loop forever
  console.log(JSON.stringify({ systemMessage: `Checks are still failing.\n${failures}` }));
} else if (failures) {
  console.error(`${failures}\n\nFix this if your changes caused it. Otherwise, tell the user what is failing.`);
  process.exit(2);
}
