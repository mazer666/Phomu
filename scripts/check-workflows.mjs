#!/usr/bin/env node
/**
 * Quality gate: the GitHub workflows are valid
 * -------------------------------------------------------------------------
 * A workflow with a syntax error does not fail loudly — GitHub registers it
 * under its file path instead of its name and every run dies before the
 * first step. The error is only visible in the web interface, so it is easy
 * to miss.
 *
 * What is checked:
 *   1. every file in .github/workflows/ parses as YAML
 *   2. every workflow has a name, triggers and jobs
 *   3. no job-level `if` uses the `secrets` context — GitHub evaluates the
 *      job condition before the secrets exist, and rejects the file with
 *      "Unrecognized named-value: 'secrets'". The secret has to be read
 *      into the job environment and tested in a step.
 *   4. no job asks for a GitHub-hosted runner — the pipeline runs on the
 *      runners of the project, and a job that names `ubuntu-*`, `macos-*`
 *      or `windows-*` would run on an image that changes under it.
 *
 * Usage:
 *   npm run check:workflows
 *   node scripts/check-workflows.mjs --workflows-dir=<path>
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const yaml = require('js-yaml');

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, '..');
const DEFAULT_WORKFLOW_DIR = path.join(REPO_ROOT, '.github', 'workflows');

/**
 * The labels of the runners that GitHub operates itself.
 *
 * WHY: the pipeline runs on the runners of the project. A job that asks for
 * one of these labels runs on an image that changes under it — `ubuntu-latest`
 * moved to Ubuntu 26 and broke the Playwright installation of the repository
 * once (the comment of the `e2e` job names the incident).
 */
const GITHUB_HOSTED_LABELS = /^(ubuntu|macos|windows)([-.]|$)/i;

/**
 * The same names inside an expression (`${{ matrix.os }}`).
 *
 * WHY: a label that GitHub expands at runtime cannot be read statically, but
 * a hosted runner that is named in the expression is still a hosted runner.
 */
const GITHUB_HOSTED_NAMES = /\b(ubuntu|macos|windows)-/i;

const args = process.argv.slice(2);
const directoryArg = args.find((argument) =>
  argument.startsWith('--workflows-dir=')
);
const WORKFLOW_DIR = directoryArg
  ? path.resolve(directoryArg.slice('--workflows-dir='.length))
  : DEFAULT_WORKFLOW_DIR;

const findings = [];

if (!fs.existsSync(WORKFLOW_DIR)) {
  console.log('No .github/workflows directory — nothing to check.');
  process.exit(0);
}

const files = fs
  .readdirSync(WORKFLOW_DIR)
  .filter((name) => name.endsWith('.yml') || name.endsWith('.yaml'))
  .sort();

/**
 * The path of a workflow file as it is named in a finding.
 *
 * @param {string} file the absolute path of the file
 * @returns {string} the path relative to the repository, or the absolute path
 */
function displayPath(file) {
  const relative = path.relative(REPO_ROOT, file);
  return relative.startsWith('..') ? file : relative;
}

/**
 * The runner labels of a job.
 *
 * @param {unknown} runsOn the value of `runs-on` — a label, a list of labels
 *   or an expression
 * @returns {string[]} the labels
 */
function runnerLabels(runsOn) {
  if (typeof runsOn === 'string') return [runsOn];
  if (Array.isArray(runsOn))
    return runsOn.filter((entry) => typeof entry === 'string');
  return [];
}

/**
 * The values of the matrix of a job.
 *
 * WHY: a job can take its runner out of a matrix — `runs-on: ${{ matrix.os }}`.
 * The values of the matrix are then the labels the job really runs on.
 *
 * @param {unknown} matrix the `strategy.matrix` of the job
 * @returns {string[]} the values
 */
function matrixValues(matrix) {
  const values = [];
  const collect = (node) => {
    if (typeof node === 'string') {
      values.push(node);
      return;
    }
    if (Array.isArray(node)) {
      for (const entry of node) collect(entry);
      return;
    }
    if (node && typeof node === 'object') {
      for (const entry of Object.values(node)) collect(entry);
    }
  };
  collect(matrix);
  return values;
}

/**
 * The hosted runner that a job asks for, if it asks for one.
 *
 * @param {unknown} job the job
 * @returns {string|null} the offending label or expression
 */
function hostedRunner(job) {
  const candidates = [
    ...runnerLabels(job?.['runs-on']),
    ...matrixValues(job?.strategy?.matrix),
  ];

  for (const candidate of candidates) {
    const value = candidate.trim();
    if (value.includes('${{')) {
      // The label is built at runtime: a hosted runner that is named inside
      // the expression is still a hosted runner.
      if (GITHUB_HOSTED_NAMES.test(value)) return value;
      continue;
    }
    if (GITHUB_HOSTED_LABELS.test(value)) return value;
  }
  return null;
}

/**
 * The expressions that may not appear in a job-level condition.
 *
 * WHY: GitHub builds the context of a job before it asks whether the job
 * may run. `secrets` is filled at that point, so a job-level condition
 * cannot read it — and the workflow file is rejected as invalid.
 */
const FORBIDDEN_IN_JOB_IF = ['secrets'];

for (const name of files) {
  const relative = displayPath(path.join(WORKFLOW_DIR, name));
  const source = fs.readFileSync(path.join(WORKFLOW_DIR, name), 'utf8');

  let document;
  try {
    document = yaml.load(source);
  } catch (error) {
    findings.push({
      file: relative,
      what: 'not valid YAML',
      detail: error.message,
    });
    continue;
  }

  if (!document || typeof document !== 'object') {
    findings.push({
      file: relative,
      what: 'empty or not a mapping',
      detail: '',
    });
    continue;
  }

  // "on" is parsed as the boolean true by the YAML 1.1 rules that some
  // parsers apply; both spellings have to be accepted.
  const triggers = document.on ?? document.true;
  if (!triggers) {
    findings.push({
      file: relative,
      what: 'no trigger',
      detail: 'expected an "on" key',
    });
  }
  if (!document.name) {
    findings.push({
      file: relative,
      what: 'no name',
      detail: 'GitHub shows the file path instead of a readable name',
    });
  }
  if (!document.jobs || Object.keys(document.jobs).length === 0) {
    findings.push({
      file: relative,
      what: 'no job',
      detail: 'expected a "jobs" key',
    });
    continue;
  }

  for (const [jobName, job] of Object.entries(document.jobs)) {
    const hosted = hostedRunner(job);
    if (hosted) {
      findings.push({
        file: relative,
        what: `the job "${jobName}" asks for the GitHub-hosted runner "${hosted}"`,
        detail:
          'The pipeline runs on the runners of the project. ' +
          'Use the label "self-hosted" — a hosted image changes under the ' +
          'pipeline without anyone noticing.',
      });
    }

    const condition = typeof job?.if === 'string' ? job.if : '';
    if (!condition) continue;
    for (const forbidden of FORBIDDEN_IN_JOB_IF) {
      const pattern = new RegExp(`\\b${forbidden}\\b`);
      if (pattern.test(condition)) {
        findings.push({
          file: relative,
          what: `the job "${jobName}" reads "${forbidden}" in its condition`,
          detail:
            `GitHub rejects the file with "Unrecognized named-value: '${forbidden}'". ` +
            'Read the secret into the job environment and test it in a step.',
        });
      }
    }
  }
}

console.log('Phomu quality gate: GitHub workflows');
console.log(`Workflows checked: ${files.length}`);

if (findings.length === 0) {
  console.log('✅ Every workflow is valid.');
  process.exit(0);
}

console.error(`\n❌ ${findings.length} problem(s):`);
for (const finding of findings) {
  console.error(
    `   ${finding.file} — ${finding.what}${finding.detail ? `: ${finding.detail}` : ''}`
  );
}
process.exit(1);
