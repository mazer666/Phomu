/**
 * The build of the MSIX package of the Windows desktop shell.
 * -------------------------------------------------------------------------
 * WHAT IT DOES
 *   It writes `apps/windows/build/phomu-windows.msix` — the package that a
 *   Windows system installs (SHELL-107, REL-118).
 *
 *   The package carries the program, the manifest of the application, the
 *   icons and the catalogue artefact of the release. The catalogue is the
 *   artefact of the project and not a copy of the songs (SHELL-115).
 *
 * WHY THE SCRIPT STOPS WHEN THE TOOL IS MISSING
 *   The package is written by `makeappx.exe` of the Windows SDK, and it is
 *   signed by `signtool.exe` of the same SDK. Both tools run on Windows
 *   only, and they are not installed here. A file that is called `.msix` but
 *   carries no signature cannot be installed on a Windows system — the
 *   script therefore stops with a message that names the tools and the
 *   documented command, and it writes no file.
 *
 * THE SIGNATURE
 *   An MSIX package needs a code-signing certificate of the publisher. The
 *   certificate is not in the repository — it belongs to the owner of the
 *   product, and it is named with the environment variable
 *   `PHOMU_MSIX_CERTIFICATE`; the password of the certificate comes from
 *   `PHOMU_MSIX_CERTIFICATE_PASSWORD`. The script stops with a message
 *   when the certificate is missing: a package without a signature is not
 *   a package.
 *
 * USAGE
 *   node apps/windows/scripts/build-msix.mjs
 *
 * THE OUTPUT
 *   The path of the package, its size in bytes and its SHA-256 checksum —
 *   only when the package was really built and really signed.
 */

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const APP_DIR = path.join(SCRIPT_DIR, '..');
const REPO_ROOT = path.join(APP_DIR, '..', '..');
const BUILD_DIR = path.join(APP_DIR, 'build');
const LAYOUT_DIR = path.join(BUILD_DIR, 'layout');

/** The name of the package. */
export const MSIX_NAME = 'phomu-windows.msix';

/** The path of the package. */
export const MSIX_PATH = path.join(BUILD_DIR, MSIX_NAME);

/** The name of the tool of the Windows SDK that writes the package. */
const PACK_TOOL_NAME = 'makeappx.exe';

/** The name of the tool of the Windows SDK that signs the package. */
const SIGN_TOOL_NAME = 'signtool.exe';

/**
 * The path of the tool of the Windows SDK.
 *
 * WHY the environment variable: the SDK is not on the PATH of every build
 * server, and the path can be given without changing the script.
 *
 * @param {string} name The name of the tool.
 * @returns {string} The path or the name of the tool.
 */
function toolPath(name) {
  return process.env.PHOMU_WINDOWS_SDK
    ? path.join(process.env.PHOMU_WINDOWS_SDK, 'bin', name)
    : name;
}

/**
 * The path of the certificate of the publisher.
 *
 * @returns {string} The path of the certificate.
 */
function certificatePath() {
  return (
    process.env.PHOMU_MSIX_CERTIFICATE || path.join(BUILD_DIR, 'publisher.pfx')
  );
}

/**
 * The arguments of the tool that writes the package.
 *
 * @param {string} directory The directory of the package.
 * @param {string} output The path of the package that is written.
 * @returns {string[]} The arguments of the tool.
 */
function makeappxArguments(directory, output) {
  return ['pack', '/d', directory, '/p', output];
}

/**
 * The arguments of the tool that signs the package.
 *
 * @param {string} package The path of the package.
 * @param {string} certificate The path of the certificate.
 * @returns {string[]} The arguments of the tool.
 */
function signtoolArguments(packagePath, certificate) {
  const password = process.env.PHOMU_MSIX_CERTIFICATE_PASSWORD;
  const toolArguments = ['sign', '/fd', 'SHA256', '/f', certificate];
  if (password) {
    toolArguments.push('/p', password);
  }
  toolArguments.push(packagePath);
  return toolArguments;
}

/**
 * The message that the script prints when the host is no Windows system.
 *
 * @returns {string} The message.
 */
function wrongHostMessage() {
  return [
    '',
    'The MSIX package of the Windows shell cannot be built here.',
    '',
    `The host of this build is "${process.platform}", and the tools`,
    `"${PACK_TOOL_NAME}" and "${SIGN_TOOL_NAME}" of the Windows SDK run on`,
    'Windows only.',
    '',
    'What to do:',
    '  1. Build the package on a Windows system with the Windows SDK',
    '     installed,',
    '  2. Or name the directory of the SDK:',
    '       export PHOMU_WINDOWS_SDK=C:\\Program Files (x86)\\Windows Kits\\10\\bin',
    '  3. Name the certificate of the publisher:',
    '       export PHOMU_MSIX_CERTIFICATE=D:\\certs\\publisher.pfx',
    '  4. Build the package again:',
    `       node ${path.relative(REPO_ROOT, path.join(SCRIPT_DIR, 'build-msix.mjs'))}`,
    '',
    'No package was written.',
    '',
  ].join('\n');
}

/**
 * The message that the script prints when a tool is missing.
 *
 * @param {string} name The name of the missing tool.
 * @returns {string} The message.
 */
function missingToolMessage(name) {
  return [
    '',
    'The MSIX package of the Windows shell cannot be built here.',
    '',
    `The tool "${name}" of the Windows SDK is not on the PATH.`,
    'It is part of the Windows SDK and it runs on Windows only.',
    '',
    'What to do:',
    '  1. Install the Windows SDK on a Windows system,',
    '  2. Or name the directory of the SDK:',
    '       export PHOMU_WINDOWS_SDK=C:\\Program Files (x86)\\Windows Kits\\10\\bin',
    '  3. Build the package again:',
    `       node ${path.relative(REPO_ROOT, path.join(SCRIPT_DIR, 'build-msix.mjs'))}`,
    '',
    'No package was written.',
    '',
  ].join('\n');
}

/**
 * The message that the script prints when the certificate is missing.
 *
 * @param {string} certificate The path of the certificate.
 * @returns {string} The message.
 */
function missingCertificateMessage(certificate) {
  return [
    '',
    'The MSIX package of the Windows shell cannot be signed here.',
    '',
    `The certificate of the publisher is missing: ${certificate}`,
    'An MSIX package is signed with a code-signing certificate of the',
    'publisher — the certificate belongs to the owner of the product and it',
    'is not part of the repository.',
    '',
    'What to do:',
    '  1. Have the certificate of the publisher at hand,',
    '  2. Name it:',
    '       export PHOMU_MSIX_CERTIFICATE=D:\\certs\\publisher.pfx',
    '  3. Name the password of the certificate:',
    '       export PHOMU_MSIX_CERTIFICATE_PASSWORD=...',
    '  4. Build the package again:',
    `       node ${path.relative(REPO_ROOT, path.join(SCRIPT_DIR, 'build-msix.mjs'))}`,
    '',
    'No package was written.',
    '',
  ].join('\n');
}

/**
 * Whether a tool can be called.
 *
 * @param {string} name The name of the tool.
 * @returns {boolean} True when the tool can be called.
 */
function toolIsAvailable(name) {
  const result = spawnSync(toolPath(name), ['/?'], { encoding: 'utf8' });
  // WHY the error and not the exit code: a tool that is not on the PATH
  // fails with "ENOENT", and a tool that is on the PATH but answers "/?"
  // with a non-zero code is present all the same.
  return result.error === undefined;
}

/**
 * Builds the program of the shell in the release mode.
 *
 * @returns {void}
 */
function buildProgram() {
  const result = spawnSync(
    'cargo',
    ['build', '--release', '-p', 'phomu-windows'],
    { cwd: REPO_ROOT, stdio: 'inherit' }
  );
  if (result.status !== 0) {
    process.stderr.write(
      '\nThe program of the shell was not built — no package was written.\n'
    );
    process.exit(1);
  }
}

/**
 * Fills the directory of the package with the files of the package.
 *
 * @returns {void}
 */
function assembleLayoutDirectory() {
  fs.rmSync(LAYOUT_DIR, { recursive: true, force: true });
  fs.mkdirSync(path.join(LAYOUT_DIR, 'Assets'), { recursive: true });

  const program = path.join(
    REPO_ROOT,
    'target',
    'release',
    'phomu-windows.exe'
  );
  if (!fs.existsSync(program)) {
    process.stderr.write(`\nThe program of the shell is missing: ${program}\n`);
    process.exit(1);
  }
  fs.copyFileSync(program, path.join(LAYOUT_DIR, 'Phomu.exe'));

  fs.copyFileSync(
    path.join(APP_DIR, 'packaging', 'AppxManifest.xml'),
    path.join(LAYOUT_DIR, 'AppxManifest.xml')
  );

  // WHY the icons are scaled from one file: the manifest of the package
  // names four sizes, and the artwork of the release is one file.
  const logo = path.join(REPO_ROOT, 'Phomu.png');
  if (!fs.existsSync(logo)) {
    process.stderr.write(`\nThe icon of the product is missing: ${logo}\n`);
    process.exit(1);
  }
  for (const name of [
    'Square44x44Logo.png',
    'Square150x150Logo.png',
    'StoreLogo.png',
    'Wide310x150Logo.png',
  ]) {
    fs.copyFileSync(logo, path.join(LAYOUT_DIR, 'Assets', name));
  }

  // WHY the catalogue travels with the package: a fresh installation has to
  // reach the lobby without a network (SHELL-116).
  for (const name of ['catalogue.json.gz', 'catalogue.manifest.json']) {
    const source = path.join(REPO_ROOT, 'public', 'data', name);
    if (!fs.existsSync(source)) {
      process.stderr.write(
        [
          '',
          `The catalogue artefact is missing: ${source}`,
          'The artefact is produced by one command of the project:',
          '  npm run build:catalogue',
          '',
        ].join('\n')
      );
      process.exit(1);
    }
    fs.copyFileSync(source, path.join(LAYOUT_DIR, name));
  }
}

/**
 * Builds the package of the Windows shell.
 *
 * @returns {{path: string, size: number, sha256: string}} The result.
 */
export function buildMsix() {
  if (process.platform !== 'win32') {
    process.stderr.write(wrongHostMessage());
    process.exit(1);
  }
  if (!toolIsAvailable(PACK_TOOL_NAME)) {
    process.stderr.write(missingToolMessage(PACK_TOOL_NAME));
    process.exit(1);
  }
  if (!toolIsAvailable(SIGN_TOOL_NAME)) {
    process.stderr.write(missingToolMessage(SIGN_TOOL_NAME));
    process.exit(1);
  }
  const certificate = certificatePath();
  if (!fs.existsSync(certificate)) {
    process.stderr.write(missingCertificateMessage(certificate));
    process.exit(1);
  }

  buildProgram();
  fs.mkdirSync(BUILD_DIR, { recursive: true });
  assembleLayoutDirectory();

  const temporary = path.join(BUILD_DIR, `${MSIX_NAME}.partial`);
  const pack = spawnSync(
    toolPath(PACK_TOOL_NAME),
    makeappxArguments(LAYOUT_DIR, temporary),
    { cwd: REPO_ROOT, stdio: 'inherit' }
  );
  if (pack.status !== 0 || !fs.existsSync(temporary)) {
    fs.rmSync(temporary, { force: true });
    process.stderr.write(
      `\nThe tool failed — no package was written. The command was:\n` +
        `  ${toolPath(PACK_TOOL_NAME)} ${makeappxArguments(LAYOUT_DIR, temporary).join(' ')}\n`
    );
    process.exit(1);
  }

  const sign = spawnSync(
    toolPath(SIGN_TOOL_NAME),
    signtoolArguments(temporary, certificate),
    { cwd: REPO_ROOT, stdio: 'inherit' }
  );
  if (sign.status !== 0) {
    fs.rmSync(temporary, { force: true });
    process.stderr.write(
      `\nThe signature failed — no package was written. The command was:\n` +
        `  ${toolPath(SIGN_TOOL_NAME)} ${signtoolArguments(temporary, certificate).join(' ')}\n`
    );
    process.exit(1);
  }

  fs.renameSync(temporary, MSIX_PATH);
  const bytes = fs.readFileSync(MSIX_PATH);
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  console.log('');
  console.log('MSIX package of the Windows shell');
  console.log('='.repeat(72));
  console.log(`file:   ${path.relative(REPO_ROOT, MSIX_PATH)}`);
  console.log(`size:   ${bytes.length} bytes`);
  console.log(`sha256: ${sha256}`);
  return { path: MSIX_PATH, size: bytes.length, sha256 };
}

const invokedDirectly =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (invokedDirectly) {
  try {
    buildMsix();
  } catch (error) {
    console.error(
      `the build of the MSIX package of the Windows shell failed: ${error.message}`
    );
    process.exit(1);
  }
}
