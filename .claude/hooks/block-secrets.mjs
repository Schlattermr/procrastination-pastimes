// PreToolUse hook: blocks edits that would put a hardcoded credential in this repo.
import { readFileSync } from 'node:fs';
import { isAbsolute, relative } from 'node:path';

const { tool_input: input = {}, cwd } = JSON.parse(readFileSync(0, 'utf8'));
const file = relative(process.env.CLAUDE_PROJECT_DIR || cwd, input.file_path ?? '').replace(/\\/g, '/');
if (file.startsWith('..') || isAbsolute(file)) process.exit(0); // outside the repo

const text = input.content ?? input.new_string ?? '';

// Placeholders such as <password>, ***, ${VAR} and {0} are fine
const hasConnectionString = text.split('\n').some(
  (line) =>
    /(?:server|data source|user id|uid|database|initial catalog)\s*=/i.test(line) &&
    /(?:password|pwd)\s*=\s*(?![<*${"'\s;])[^;"'\s]+/i.test(line)
);
const literal = /(?:password|passwd|pwd|secret|api_?key|access_?token)["']?\s*[:=]\s*(["'])(?![<*${])[^"'\s]{4,}\1/i;
const isTest = /(^|\/)UnitTests\/|\.test\.jsx?$/i.test(file); // tests may use made-up passwords

if (hasConnectionString || (!isTest && literal.test(text))) {
  console.error(
    `Blocked: this edit to ${file} looks like it hardcodes a credential. ` +
      'Use .NET user secrets or an environment variable (see README), or a <placeholder> in docs. ' +
      'If this is a false positive, tell the user instead of working around it.'
  );
  process.exit(2);
}
