/**
 * The boot script of the Tizen application.
 *
 * WHAT: it loads the four things the game needs out of the package and hands
 * them to the ten-foot shell:
 *
 *     - the shell (`tenfoot.js`),
 *     - the base (`phomu_core_bg.wasm`),
 *     - the catalogue (`catalogue.json.gz`),
 *     - the translations (`strings.de.json` / `strings.en.json`).
 *
 * WHY EVERYTHING COMES OUT OF THE PACKAGE
 *   A television without an internet connection has to be able to play
 *   (SHELL-116, PERF-107). The script therefore loads every file with a
 *   relative path and never asks a server for anything.
 *
 * WHY THE TEXT COMES FROM THE TRANSLATION
 *   Every visible text of the interface comes from the locales of the
 *   repository (`src/i18n/locales/`), flattened by the build of the shell
 *   into `strings.<language>.json`. This script contains no text of the
 *   interface — not even the message of a failure.
 *
 * WHY THE SHELL IS LOADED BY A SEPARATE LOADER
 *   The contract of the shell is the named export `mountTenFoot`. A shell
 *   that is built as a module is imported; a shell that is built as a classic
 *   script publishes itself on the window. The two shapes need different
 *   loading code, and the web engine of the older televisions (Tizen 5.0)
 *   carries neither `import` statements nor the `import()` expression. The
 *   build therefore writes the loader that fits the shell it packages
 *   (`shell-loader.js`), and this script only waits for it.
 */
(function () {
  'use strict';

  /** The id of the element the shell is mounted in. */
  var CONTAINER_ID = 'phomu-app';

  /** The languages the package carries. */
  var LANGUAGES = ['de', 'en'];

  /**
   * The language of the television.
   *
   * WHY two languages: the product ships German and English, and the
   * television decides which one it uses.
   *
   * @returns {string} `de` or `en`.
   */
  function detectLanguage() {
    var locale = (
      navigator.language ||
      navigator.userLanguage ||
      'en'
    ).toLowerCase();
    return locale.indexOf('de') === 0 ? 'de' : 'en';
  }

  /**
   * The file of the translations of a language.
   *
   * @param {string} language The language of the interface.
   * @returns {string} The name of the file inside the package.
   */
  function stringsFile(language) {
    return 'strings.' + language + '.json';
  }

  /**
   * Reads the bytes of a file of the package.
   *
   * WHY the fallback: the web engine of the older televisions does not
   * always carry `fetch`; the request of the file then goes through the
   * `XMLHttpRequest` of the engine.
   *
   * @param {string} url The path of the file inside the package.
   * @returns {Promise<Uint8Array>} The bytes of the file.
   */
  function readBytes(url) {
    if (typeof fetch === 'function') {
      return fetch(url).then(function (response) {
        if (!response.ok) {
          throw new Error(
            'the file ' + url + ' could not be loaded (' + response.status + ')'
          );
        }
        return response.arrayBuffer().then(function (buffer) {
          return new Uint8Array(buffer);
        });
      });
    }
    return new Promise(function (resolve, reject) {
      var request = new XMLHttpRequest();
      request.open('GET', url, true);
      request.responseType = 'arraybuffer';
      request.onload = function () {
        if (request.status === 200 || request.status === 0) {
          resolve(new Uint8Array(request.response));
        } else {
          reject(
            new Error(
              'the file ' +
                url +
                ' could not be loaded (' +
                request.status +
                ')'
            )
          );
        }
      };
      request.onerror = function () {
        reject(new Error('the file ' + url + ' could not be loaded'));
      };
      request.send();
    });
  }

  /**
   * Reads the translations of a language — and of the other one, when the
   * file of the language is missing.
   *
   * @param {string} language The language of the interface.
   * @returns {Promise<Object>} The translations, by their dotted key.
   */
  function readStrings(language) {
    var order = [language].concat(
      LANGUAGES.filter(function (other) {
        return other !== language;
      })
    );
    return order.reduce(
      function (chain, candidate) {
        return chain.catch(function () {
          return readBytes(stringsFile(candidate)).then(function (bytes) {
            return JSON.parse(new TextDecoder('utf-8').decode(bytes));
          });
        });
      },
      Promise.reject(new Error('no translation was loaded'))
    );
  }

  /**
   * Loads the shell out of the package.
   *
   * WHY the loader is written by the build: the web engine of a Tizen 5.0
   * television knows no module syntax, and a shell that is built as a module
   * needs a different loader than a shell that is built as a classic script.
   * The build writes the loader that fits the shell it packages; this script
   * waits for it and finds the function that mounts the shell.
   *
   * @returns {Promise<Function>} The function that mounts the shell.
   */
  function loadShell() {
    var ready = globalThis.PHOMU_SHELL_READY;
    if (!ready || typeof ready.then !== 'function') {
      return Promise.reject(new Error('the loader of the shell is missing'));
    }
    return ready.then(function (loaded) {
      var candidates = [
        loaded,
        globalThis.PhomuTenFoot,
        globalThis.TenFoot,
        globalThis.PHOMU_TENFOOT,
        globalThis,
      ];
      for (var index = 0; index < candidates.length; index += 1) {
        var candidate = candidates[index];
        if (candidate && typeof candidate.mountTenFoot === 'function') {
          return candidate.mountTenFoot;
        }
      }
      throw new Error('the shell does not publish mountTenFoot');
    });
  }

  /**
   * Shows the message of a failure.
   *
   * WHY a translated message: the interface has no hard-coded text. The key
   * of the failure comes from the translations of the package.
   *
   * @param {string} key The dotted key of the message.
   * @param {Object} strings The translations.
   */
  function showFailure(key, strings) {
    var container = document.getElementById(CONTAINER_ID);
    if (!container) return;
    container.textContent = (strings && strings[key]) || '';
  }

  /**
   * Starts the game.
   *
   * @returns {Promise<void>} The promise of the running game.
   */
  function main() {
    var language = detectLanguage();
    var strings = {};
    var container = document.getElementById(CONTAINER_ID);
    // WHY the language of the document: the screen reader of the television
    // reads the language of the document, and the package knows it only now.
    document.documentElement.lang = language;

    return readStrings(language)
      .then(function (loaded) {
        strings = loaded;
        return Promise.all([loadShell(), readBytes('catalogue.json.gz')]);
      })
      .then(function (loaded) {
        var mount = loaded[0];
        var catalogueBytes = loaded[1];
        var app = mount({
          container: container,
          catalogueBytes: catalogueBytes,
          language: language,
          strings: strings,
          wasmUrl: new URL('phomu_core_bg.wasm', document.baseURI).href,
        });
        globalThis.PHOMU_APP = app;
        return app.start();
      })
      .catch(function () {
        showFailure('errors.generic', strings);
      });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      main();
    });
  } else {
    main();
  }
})();
