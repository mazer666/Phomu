/**
 * The build of the AppImage of the Linux desktop shell.
 * -------------------------------------------------------------------------
 * WHAT IT DOES
 *   It writes `apps/linux/build/phomu-linux-x86_64.AppImage` — the package
 *   that a Linux system installs with one click (SHELL-105, REL-116).
 *
 *   The package carries the program, the desktop entry, the icon and the
 *   catalogue artefact of the release. The catalogue is the artefact of the
 *   project and not a copy of the songs (SHELL-115).
 *
 * WHY THE SCRIPT STOPS WHEN THE TOOL IS MISSING
 *   The AppImage is written by `appimagetool` of the AppImageKit — and the
 *   tool needs a Linux host, because it mounts the squashfs image it builds.
 *   The tool is not installed here, and a file that is called `.AppImage`
 *   but carries no image would be a broken promise. The script therefore
 *   stops with a message that names the tool and the documented command, and
 *   it writes no file.
 *
 * THE CONTRACT OF THE TOOL
 *   The script calls the tool with the arguments of `appimagetoolArguments()`:
 *
 *       appimagetool --no-appstream <AppDir> <output.AppImage>
 *
 *   The path of the tool comes from the environment variable
 *   `PHOMU_APPIMAGETOOL` and falls back to `appimagetool` in the PATH.
 *
 * USAGE
 *   node apps/linux/scripts/build-appimage.mjs
 *
 * THE OUTPUT
 *   The path of the package, its size in bytes and its SHA-256 checksum —
 *   only when the package was really built.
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
const APPIMAGE_DIR = path.join(BUILD_DIR, 'AppDir');

/** The name of the package. */
export const APPIMAGE_NAME = 'phomu-linux-x86_64.AppImage';

/** The path of the package. */
export const APPIMAGE_PATH = path.join(BUILD_DIR, APPIMAGE_NAME);

/** The name of the tool of the AppImageKit. */
const TOOL_NAME = 'appimagetool';

/**
 * The path of the tool of the AppImageKit.
 *
 * WHY the environment variable: the tool is not part of every build server,
 * and the path can be given without changing the script.
 *
 * @returns {string} The path or the name of the tool.
 */
function toolPath() {
  return process.env.PHOMU_APPIMAGETOOL || TOOL_NAME;
}

/**
 * The arguments of the tool.
 *
 * WHY they live here: the arguments of the tool differ between the versions
 * of the AppImageKit. The place where they are written down is this one.
 *
 * @param {string} directory The directory of the application.
 * @param {string} output The path of the package that is written.
 * @returns {string[]} The arguments of the tool.
 */
function appimagetoolArguments(directory, output) {
  return ['--no-appstream', directory, output];
}

/**
 * The message that the script prints when the host is no Linux system.
 *
 * @returns {string} The message.
 */
function wrongHostMessage() {
  return [
    '',
    'The AppImage of the Linux shell cannot be built here.',
    '',
    `The host of this build is "${process.platform}", and the tool "${TOOL_NAME}"`,
    'mounts the image it builds — it needs a Linux host.',
    '',
    'What to do:',
    '  1. Build the package on a Linux system (a container with a Linux',
    '     image is enough),',
    '  2. Install the AppImageKit or name its tool:',
    `       export PHOMU_APPIMAGETOOL=/path/to/${TOOL_NAME}`,
    '  3. Build the package again:',
    `       node ${path.relative(REPO_ROOT, path.join(SCRIPT_DIR, 'build-appimage.mjs'))}`,
    '',
    'No package was written.',
    '',
  ].join('\n');
}

/**
 * The message that the script prints when the tool is missing.
 *
 * @returns {string} The message.
 */
function missingToolMessage() {
  return [
    '',
    'The AppImage of the Linux shell cannot be built here.',
    '',
    `The tool "${TOOL_NAME}" of the AppImageKit is not on the PATH.`,
    'It is part of the AppImageKit and it needs a Linux host, because it',
    'mounts the image it builds.',
    '',
    'What to do:',
    '  1. Install the AppImageKit on a Linux system,',
    '  2. Or name the tool:',
    `       export PHOMU_APPIMAGETOOL=/path/to/${TOOL_NAME}`,
    '  3. Build the package again:',
    `       node ${path.relative(REPO_ROOT, path.join(SCRIPT_DIR, 'build-appimage.mjs'))}`,
    '',
    'No package was written.',
    '',
  ].join('\n');
}

/**
 * Whether the tool is on the PATH.
 *
 * @returns {boolean} True when the tool can be called.
 */
function toolIsAvailable() {
  const result = spawnSync(toolPath(), ['--version'], { encoding: 'utf8' });
  // WHY the error and not the exit code: a tool that is not on the PATH
  // fails with "ENOENT", and a tool that is on the PATH but answers
  // "--version" with a non-zero code is present all the same.
  return result.error === undefined;
}

/**
 * Whether the host can build an AppImage.
 *
 * @returns {boolean} True when the host is a Linux system.
 */
function hostIsLinux() {
  return process.platform === 'linux';
}

/**
 * Builds the program of the shell in the release mode.
 *
 * @returns {void}
 */
function buildProgram() {
  const result = spawnSync(
    'cargo',
    ['build', '--release', '-p', 'phomu-linux'],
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
 * Fills the directory of the application with the files of the package.
 *
 * @returns {void}
 */
function assembleApplicationDirectory() {
  fs.rmSync(APPIMAGE_DIR, { recursive: true, force: true });
  fs.mkdirSync(path.join(APPIMAGE_DIR, 'usr', 'bin'), { recursive: true });
  fs.mkdirSync(path.join(APPIMAGE_DIR, 'usr', 'share', 'applications'), {
    recursive: true,
  });
  fs.mkdirSync(path.join(APPIMAGE_DIR, 'usr', 'share', 'icons', 'phomu'), {
    recursive: true,
  });

  const program = path.join(REPO_ROOT, 'target', 'release', 'phomu-linux');
  if (!fs.existsSync(program)) {
    process.stderr.write(`\nThe program of the shell is missing: ${program}\n`);
    process.exit(1);
  }
  fs.copyFileSync(
    program,
    path.join(APPIMAGE_DIR, 'usr', 'bin', 'phomu-linux')
  );
  fs.chmodSync(path.join(APPIMAGE_DIR, 'usr', 'bin', 'phomu-linux'), 0o755);

  fs.copyFileSync(
    path.join(APP_DIR, 'packaging', 'phomu.desktop'),
    path.join(APPIMAGE_DIR, 'usr', 'share', 'applications', 'phomu.desktop')
  );
  fs.copyFileSync(
    path.join(APP_DIR, 'packaging', 'AppRun'),
    path.join(APPIMAGE_DIR, 'AppRun')
  );
  fs.chmodSync(path.join(APPIMAGE_DIR, 'AppRun'), 0o755);
  fs.copyFileSync(
    path.join(REPO_ROOT, 'Phomu.png'),
    path.join(APPIMAGE_DIR, 'usr', 'share', 'icons', 'phomu', 'phomu.png')
  );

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
    fs.copyFileSync(source, path.join(APPIMAGE_DIR, 'usr', 'bin', name));
  }
}

/**
 * Builds the package of the Linux shell.
 *
 * @returns {{path: string, size: number, sha256: string}} The result.
 */
export function buildAppImage() {
  if (!hostIsLinux()) {
    process.stderr.write(wrongHostMessage());
    process.exit(1);
  }
  if (!toolIsAvailable()) {
    process.stderr.write(missingToolMessage());
    process.exit(1);
  }

  buildProgram();
  fs.mkdirSync(BUILD_DIR, { recursive: true });
  assembleApplicationDirectory();

  const temporary = path.join(BUILD_DIR, `${APPIMAGE_NAME}.partial`);
  const result = spawnSync(
    toolPath(),
    appimagetoolArguments(APPIMAGE_DIR, temporary),
    { cwd: REPO_ROOT, stdio: 'inherit' }
  );
  if (result.status !== 0 || !fs.existsSync(temporary)) {
    fs.rmSync(temporary, { force: true });
    process.stderr.write(
      `\nThe tool failed — no package was written. The command was:\n` +
        `  ${toolPath()} ${appimagetoolArguments(APPIMAGE_DIR, temporary).join(' ')}\n`
    );
    process.exit(1);
  }

  fs.renameSync(temporary, APPIMAGE_PATH);
  const bytes = fs.readFileSync(APPIMAGE_PATH);
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  console.log('');
  console.log('AppImage of the Linux shell');
  console.log('='.repeat(72));
  console.log(`file:   ${path.relative(REPO_ROOT, APPIMAGE_PATH)}`);
  console.log(`size:   ${bytes.length} bytes`);
  console.log(`sha256: ${sha256}`);
  return { path: APPIMAGE_PATH, size: bytes.length, sha256 };
}

const invokedDirectly =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (invokedDirectly) {
  try {
    buildAppImage();
  } catch (error) {
    console.error(
      `the build of the AppImage of the Linux shell failed: ${error.message}`
    );
    process.exit(1);
  }
}
