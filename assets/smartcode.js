/*
 * ================== WINGIFY SMARTCODE ==================
 * Every page loads this file from <head>:
 *
 *   <script id="smartcode-loader" src="assets/smartcode.js"></script>
 *
 * It writes the SmartCode tag for the URL's accountId and env, as a normal
 * blocking <script> right where the loader sits in <head>:
 *
 *   env=prod  <script src="https://edge.wingify.net/tag/<accountId>.js"></script>
 *   env=test  <script src="https://edge.wingify.net/cloud-run-test/final/<accountId>.js"></script>
 *
 * The SmartCode is skipped (reason in the debug panel) when accountId is
 * missing or not numeric, or env is not prod/test.
 * =======================================================
 */
(function () {
  var P = window.TEST_PARAMS || {};

  var SMARTCODE_URLS = {
    prod: 'https://edge.wingify.net/tag/{accountId}.js',
    test: 'https://edge.wingify.net/cloud-run-test/final/{accountId}.js'
  };

  function skip(reason) {
    console.warn('[smartcode] not loaded: ' + reason);
    window.__SMARTCODE__ = { status: 'skipped', reason: reason };
  }

  if (!P.accountId) return skip('accountId missing');
  if (!/^\d+$/.test(P.accountId)) return skip('accountId "' + P.accountId + '" is not numeric');
  if (!SMARTCODE_URLS[P.env]) return skip('unknown env "' + P.env + '" (expected prod or test)');

  var src = SMARTCODE_URLS[P.env].replace('{accountId}', P.accountId);
  window.__SMARTCODE__ = { status: 'loading', env: P.env, accountId: P.accountId, src: src };

  // Parser-inserted, so it blocks like a plain <script src> in <head>.
  document.write(
    '<script id="wingify-smartcode" type="text/javascript" src="' + src + '"' +
    ' onload="window.__SMARTCODE__.status=\'loaded\'"' +
    ' onerror="window.__SMARTCODE__.status=\'failed\'"><\/script>'
  );
})();
