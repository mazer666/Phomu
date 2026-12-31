#!/usr/bin/env node
/**
 * Quality gate: doc reference check (check:doc-refs)
 * -------------------------------------------------------------------------
 * Closes QA-DOC-002 (docs/qa/QA-09-REMEDIATION-BACKLOG.md Stage 3.2).
 *
 * Verifies that:
 *   1. `project/project.yaml` defines `project.baseline_commit` and it resolves
 *      to a real commit in git.
 *   2. Living Markdown documents (root `*.md` and `docs/**`, excluding
 *      historical snapshots under `docs/qa/` and `specifications/archive/`)
 *      do not reference branches or commit SHAs that do not exist in git.
 *
 * Usage:
 *   node scripts/check-doc-refs.mjs             # verify repository
 *   node scripts/check-doc-refs.mjs --root=DIR  # verify alternate root
 *   node scripts/check-doc-refs.mjs --self-test # run unit & negative tests
 */

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_ROOT = path.resolve(SCRIPT_DIR, '..');

const IGNORED_DIRS = new Set([
  'node_modules',
  '.next',
  'out',
  'coverage',
  '.git',
  'test-results',
  'playwright-report',
]);

/** Historical snapshot directories exempt from live branch/commit checks. */
const EXCLUDED_DOC_PREFIXES = ['docs/qa/', 'specifications/archive/'];

/**
 * Strip fenced code blocks while preserving line numbers so example snippets
 * inside documentation do not trigger false positives.
 *
 * @param {string} content
 * @returns {string[]}
 */
export function stripCodeFences(content) {
  const lines = content.split(/\r?\n/);
  const result = [];
  let fence = null;

  for (const line of lines) {
    const match = line.match(/^\s{0,3}(`{3,}|~{3,})/);
    if (match) {
      if (fence === null) {
        fence = match[1][0];
        result.push('');
        continue;
      }
      if (match[1][0] === fence) {
        fence = null;
        result.push('');
        continue;
      }
    }
    result.push(fence === null ? line : '');
  }
  return result;
}

/**
 * Collect living Markdown files under `rootDir` (root `*.md` and `docs/**`,
 * excluding historical snapshots).
 *
 * @param {string} rootDir
 * @returns {string[]} relative POSIX paths
 */
export function collectLivingMarkdownFiles(rootDir) {
  const out = [];

  const walk = (dir, depth) => {
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      const rel = path.relative(rootDir, full).split(path.sep).join('/');
      if (entry.isDirectory()) {
        if (IGNORED_DIRS.has(entry.name) || depth === 0) continue;
        if (EXCLUDED_DOC_PREFIXES.some((prefix) => `${rel}/`.startsWith(prefix))) {
          continue;
        }
        walk(full, depth - 1);
      } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.md')) {
        if (EXCLUDED_DOC_PREFIXES.some((prefix) => rel.startsWith(prefix))) {
          continue;
        }
        out.push(rel);
      }
    }
  };

  walk(rootDir, 0);
  walk(path.join(rootDir, 'docs'), Infinity);
  return out.sort();
}

/**
 * Extract branch and commit references from a single line of text.
 *
 * @param {string} line
 * @returns {{ branches: string[], commits: string[] }}
 */
export function extractRefsFromLine(line) {
  const branches = [];
  const commits = [];

  const backtickBranchRe = /\bbranch\s+`([a-zA-Z0-9._/-]+)`/gi;
  for (const m of line.matchAll(backtickBranchRe)) {
    branches.push(m[1]);
  }

  const slashBranchRe = /\bbranch\s+([a-zA-Z0-9._-]+\/[a-zA-Z0-9._/-]+)/gi;
  for (const m of line.matchAll(slashBranchRe)) {
    branches.push(m[1]);
  }

  const commitRe = /\b(?:commit|sha)\s+`?([0-9a-f]{7,40})`?\b/gi;
  for (const m of line.matchAll(commitRe)) {
    commits.push(m[1]);
  }

  return { branches, commits };
}

/**
 * Check whether a branch exists locally or under `origin/`.
 *
 * @param {string} rootDir
 * @param {string} branchName
 * @returns {boolean}
 */
function gitBranchExists(rootDir, branchName) {
  for (const ref of [`refs/heads/${branchName}`, `refs/remotes/origin/${branchName}`]) {
    const res = spawnSync('git', ['show-ref', '--verify', '--quiet', ref], {
      cwd: rootDir,
      encoding: 'utf8',
    });
    if (res.status === 0) return true;
  }
  return false;
}

/**
 * Check whether a commit SHA resolves to a commit object in git.
 *
 * @param {string} rootDir
 * @param {string} sha
 * @returns {boolean}
 */
function gitCommitExists(rootDir, sha) {
  const res = spawnSync('git', ['cat-file', '-e', `${sha}^{commit}`], {
    cwd: rootDir,
    encoding: 'utf8',
  });
  return res.status === 0;
}

/**
 * Extract `project.baseline_commit` from `project/project.yaml`.
 *
 * @param {string} yamlContent
 * @returns {string | null}
 */
export function parseBaselineCommit(yamlContent) {
  const match = yamlContent.match(/^\s*baseline_commit:\s*['"]?([0-9a-f]{7,40})['"]?\s*$/m);
  return match ? match[1] : null;
}

/**
 * Run the doc-refs verification against `rootDir`.
 *
 * @param {string} rootDir
 * @returns {{ filesChecked: number, branchRefsChecked: number, commitRefsChecked: number, findings: Array<{ file: string, line: number, kind: string, ref: string, reason: string }> }}
 */
export function checkDocRefs(rootDir) {
  const findings = [];
  const branchCache = new Map();
  const commitCache = new Map();

  const checkBranch = (name) => {
    if (!branchCache.has(name)) {
      branchCache.set(name, gitBranchExists(rootDir, name));
    }
    return branchCache.get(name);
  };

  const checkCommit = (sha) => {
    if (!commitCache.has(sha)) {
      commitCache.set(sha, gitCommitExists(rootDir, sha));
    }
    return commitCache.get(sha);
  };

  // 1. Verify project/project.yaml baseline_commit and any comment refs.
  const projectYamlRel = 'project/project.yaml';
  const projectYamlPath = path.join(rootDir, projectYamlRel);
  if (!fs.existsSync(projectYamlPath)) {
    findings.push({
      file: projectYamlRel,
      line: 1,
      kind: 'baseline_commit',
      ref: 'project.baseline_commit',
      reason: 'project/project.yaml not found',
    });
  } else {
    const yamlContent = fs.readFileSync(projectYamlPath, 'utf8');
    const baselineCommit = parseBaselineCommit(yamlContent);
    if (!baselineCommit) {
      findings.push({
        file: projectYamlRel,
        line: 1,
        kind: 'baseline_commit',
        ref: 'project.baseline_commit',
        reason: 'project.baseline_commit is missing or not a valid 7-40 hex SHA',
      });
    } else if (!checkCommit(baselineCommit)) {
      findings.push({
        file: projectYamlRel,
        line: 1,
        kind: 'baseline_commit',
        ref: baselineCommit,
        reason: `baseline_commit ${baselineCommit} does not resolve in git`,
      });
    }

    yamlContent.split(/\r?\n/).forEach((line, idx) => {
      const { branches, commits } = extractRefsFromLine(line);
      for (const b of branches) {
        if (!checkBranch(b)) {
          findings.push({
            file: projectYamlRel,
            line: idx + 1,
            kind: 'branch',
            ref: b,
            reason: `branch "${b}" does not exist in git`,
          });
        }
      }
      for (const c of commits) {
        if (!checkCommit(c)) {
          findings.push({
            file: projectYamlRel,
            line: idx + 1,
            kind: 'commit',
            ref: c,
            reason: `commit "${c}" does not resolve in git`,
          });
        }
      }
    });
  }

  // 2. Scan all living Markdown documents.
  const files = collectLivingMarkdownFiles(rootDir);
  for (const relFile of files) {
    const content = fs.readFileSync(path.join(rootDir, relFile), 'utf8');
    const lines = stripCodeFences(content);
    lines.forEach((line, idx) => {
      const { branches, commits } = extractRefsFromLine(line);
      for (const b of branches) {
        if (!checkBranch(b)) {
          findings.push({
            file: relFile,
            line: idx + 1,
            kind: 'branch',
            ref: b,
            reason: `branch "${b}" does not exist in git`,
          });
        }
      }
      for (const c of commits) {
        if (!checkCommit(c)) {
          findings.push({
            file: relFile,
            line: idx + 1,
            kind: 'commit',
            ref: c,
            reason: `commit "${c}" does not resolve in git`,
          });
        }
      }
    });
  }

  return {
    filesChecked: files.length + (fs.existsSync(projectYamlPath) ? 1 : 0),
    branchRefsChecked: branchCache.size,
    commitRefsChecked: commitCache.size,
    findings,
  };
}

/**
 * Self-test suite (positive + negative tests in an isolated temp git repo).
 */
function runSelfTest() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'phomu-doc-refs-test-'));
  try {
    const git = (args) => {
      const res = spawnSync('git', args, { cwd: tmpDir, encoding: 'utf8' });
      if (res.status !== 0) {
        throw new Error(`git ${args.join(' ')} failed: ${res.stderr}`);
      }
      return res.stdout.trim();
    };

    git(['init', '-b', 'main']);
    git(['config', 'user.email', 'test@example.com']);
    git(['config', 'user.name', 'Test User']);
    fs.writeFileSync(path.join(tmpDir, 'README.md'), '# Test\n');
    git(['add', 'README.md']);
    git(['commit', '-m', 'init']);
    const headSha = git(['rev-parse', 'HEAD']);
    const shortSha = headSha.slice(0, 7);

    // 1. Positive case: valid baseline_commit, valid branch `main`, valid commit,
    //    plus fenced code block & excluded historical dirs with bogus refs.
    fs.mkdirSync(path.join(tmpDir, 'project'), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, 'docs', 'qa'), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, 'specifications', 'archive'), { recursive: true });
    fs.writeFileSync(
      path.join(tmpDir, 'project', 'project.yaml'),
      `project:\n  baseline_commit: '${headSha}'\n`
    );
    fs.writeFileSync(
      path.join(tmpDir, 'README.md'),
      [
        `Baseline on branch \`main\`, commit \`${shortSha}\`.`,
        '```bash',
        'git checkout deadbeef && echo "branch `nonexistent/branch`"',
        '```',
      ].join('\n')
    );
    fs.writeFileSync(
      path.join(tmpDir, 'docs', 'qa', 'QA-08.md'),
      'Historical report mentioning branch `deleted/branch` and commit `deadbeef`.\n'
    );
    fs.writeFileSync(
      path.join(tmpDir, 'specifications', 'archive', 'OLD.md'),
      'Archived file mentioning branch `deleted/branch` and commit `deadbeef`.\n'
    );

    const passRes = checkDocRefs(tmpDir);
    assert.equal(passRes.findings.length, 0, 'valid repo must pass with 0 findings');

    // 2. Negative test: stale branch reference in living doc.
    fs.writeFileSync(
      path.join(tmpDir, 'ROADMAP.md'),
      'Measured on branch `feature/stale-branch`.\n'
    );
    const badBranchRes = checkDocRefs(tmpDir);
    assert.equal(badBranchRes.findings.length, 1);
    assert.equal(badBranchRes.findings[0].kind, 'branch');
    assert.equal(badBranchRes.findings[0].ref, 'feature/stale-branch');
    fs.unlinkSync(path.join(tmpDir, 'ROADMAP.md'));

    // 3. Negative test: stale commit SHA in living doc.
    fs.writeFileSync(
      path.join(tmpDir, 'SECURITY.md'),
      'Applies to commit `deadbeef`.\n'
    );
    const badCommitRes = checkDocRefs(tmpDir);
    assert.equal(badCommitRes.findings.length, 1);
    assert.equal(badCommitRes.findings[0].kind, 'commit');
    assert.equal(badCommitRes.findings[0].ref, 'deadbeef');
    fs.unlinkSync(path.join(tmpDir, 'SECURITY.md'));

    // 4. Negative test: bogus baseline_commit in project/project.yaml.
    fs.writeFileSync(
      path.join(tmpDir, 'project', 'project.yaml'),
      "project:\n  baseline_commit: 'deadbeef'\n"
    );
    const badBaselineRes = checkDocRefs(tmpDir);
    assert.equal(badBaselineRes.findings.length, 1);
    assert.equal(badBaselineRes.findings[0].kind, 'baseline_commit');

    // 5. Negative test: missing baseline_commit in project/project.yaml.
    fs.writeFileSync(path.join(tmpDir, 'project', 'project.yaml'), "project:\n  name: 'Phomu'\n");
    const missingBaselineRes = checkDocRefs(tmpDir);
    assert.equal(missingBaselineRes.findings.length, 1);
    assert.equal(missingBaselineRes.findings[0].kind, 'baseline_commit');

    console.log('✅ check-doc-refs self-test passed (5/5 assertions).');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes('--self-test')) {
    runSelfTest();
    return;
  }

  const rootArg = args.find((a) => a.startsWith('--root='));
  const rootDir = path.resolve(rootArg ? rootArg.slice('--root='.length) : DEFAULT_ROOT);

  const res = checkDocRefs(rootDir);
  if (res.findings.length > 0) {
    console.error(`❌ check-doc-refs failed with ${res.findings.length} finding(s):`);
    for (const f of res.findings) {
      console.error(`  ${f.file}:${f.line} [${f.kind}] ${f.reason}`);
    }
    process.exit(1);
  }

  console.log(
    `✅ check-doc-refs: ${res.filesChecked} files checked, ` +
      `${res.branchRefsChecked} unique branch ref(s), ` +
      `${res.commitRefsChecked} unique commit ref(s), 0 stale references.`
  );
}

const isMain =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  main();
}
