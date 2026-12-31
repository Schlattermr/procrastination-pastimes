// PreToolUse hook: keeps hardcoded credentials out of this repo. It checks Claude's file edits, and before a
// commit it checks every uncommitted change, since files can also be written by shell commands.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { isAbsolute, join, relative } from 'node:path';

const block = (message) => {
  console.error(message);
  process.exit(2); // Only this exit code blocks; any other failure would let the edit through
};

// Placeholders such as <password>, ***, ${VAR} and {0} are fine
const isConnectionString = (line) =>
  /(?:server|data source|user id|uid|database|initial catalog)\s*=/i.test(line) &&
  /(?:password|pwd)\s*=\s*(?![<*${"'\s;])[^;"'\s]+/i.test(line);
// The autocomplete values new-password and current-password are labels for the browser, not passwords
const LITERAL = /(?:password|passwd|pwd|secret|api_?key|access_?token)["']?\s*[:=]\s*(["'])(?!(?:new|current)-password\1)(?![<*${])[^"'\s]{4,}\1/i;
// Formats that are always credentials: private keys, and GitHub, AWS, Anthropic, Slack, Google and npm tokens
const KNOWN_TOKEN =
  /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----|\b(?:gh[pousr]_[A-Za-z0-9]{36}|github_pat_\w{50}|AKIA[A-Z0-9]{16}|sk-ant-[\w-]{20}|xox[abprs]-[\w-]{10}|AIza[\w-]{35}|npm_[A-Za-z0-9]{36})/;

const hasCredential = (file, text) => {
  const isTest = /(^|\/)UnitTests\/|\.test\.jsx?$/i.test(file); // tests may use made-up passwords
  return KNOWN_TOKEN.test(text) || text.split('\n').some(isConnectionString) || (!isTest && LITERAL.test(text));
};

const ADVICE =
  'Use .NET user secrets or an environment variable (see README), or a <placeholder> in docs. ' +
  'If this is a false positive, tell the user instead of working around it.';

// Files with uncommitted changes that would add a credential
const uncommittedCredentials = (root) => {
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 1e8, stdio: ['ignore', 'pipe', 'ignore'] });
  const list = (...args) => git(...args, '-z').split('\0').filter((file) => file && !/(^|\/)(obj|bin)\//i.test(file));
  const added = (file) =>
    git('diff', 'HEAD', '--no-ext-diff', '-U0', '--', file).split('\n').filter((line) => /^\+(?!\+\+ )/.test(line)).map((line) => line.slice(1)).join('\n');
  return [
    ...list('diff', 'HEAD', '--name-only', '--no-renames', '--diff-filter=d').filter((file) => hasCredential(file, added(file))),
    ...list('ls-files', '--others', '--exclude-standard').filter((file) => hasCredential(file, readFileSync(join(root, file), 'utf8'))),
  ];
};

try {
  const { tool_input: input, cwd } = JSON.parse(readFileSync(0, 'utf8'));
  const root = process.env.CLAUDE_PROJECT_DIR || cwd;

  if (typeof input.command === 'string') {
    if (/\bgit\b[^|;&\n]*\bcommit\b/.test(input.command)) {
      if (hasCredential('', input.command)) block(`Blocked: this command looks like it contains a credential. ${ADVICE}`);
      const files = uncommittedCredentials(root);
      if (files.length) block(`Blocked: these uncommitted changes look like they hardcode a credential: ${files.join(', ')}. ${ADVICE}`);
    }
  } else {
    const file = relative(root, input.file_path ?? input.notebook_path ?? '').replace(/\\/g, '/');
    const inRepo = !file.startsWith('..') && !isAbsolute(file);
    if (inRepo && hasCredential(file, input.content ?? input.new_string ?? input.new_source ?? '')) {
      block(`Blocked: this edit to ${file} looks like it hardcodes a credential. ${ADVICE}`);
    }
  }
} catch (error) {
  block(`Blocked: the credential check failed to run (${error.message}). Tell the user; don't work around it.`);
}
