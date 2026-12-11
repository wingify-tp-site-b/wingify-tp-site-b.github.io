/*
 * params.js: loaded synchronously in <head>, BEFORE the SmartCode.
 *
 * Reads the test query params from the URL:
 *   accountId=<accountId>   (required)
 *   env=<prod|test>         (default prod)
 *
 * Exposes:
 *   window.TEST_PARAMS             -> { accountId, env, raw, keys }
 *   window.withParams(url, extra)  -> url with the test params (and optional extra params) added
 *
 * Params are taken from the URL only (no storage fallback) so a navigation
 * that drops them is visible straight away instead of being masked.
 */
(function () {
  var KEYS = ['accountId', 'env'];
  var qs = new URLSearchParams(location.search);
  var raw = {};

  KEYS.forEach(function (k) {
    var v = qs.get(k);
    if (v !== null && v !== '') raw[k] = v;
  });

  var env = (raw.env || 'prod').toLowerCase();
  if (env !== 'prod' && env !== 'test') {
    console.warn('[test-site] unknown env "' + env + '", expected prod or test');
  }

  window.TEST_PARAMS = {
    accountId: raw.accountId || null,
    env: env,
    raw: raw,
    keys: KEYS
  };

  // Add the current test params to a URL. Params already on the URL win,
  // so a link can deliberately override one (e.g. env=test).
  window.withParams = function (url, extra) {
    var u;
    try { u = new URL(url, location.href); } catch (e) { return url; }
    if (!/^https?:$/.test(u.protocol)) return url;
    KEYS.forEach(function (k) {
      if (raw[k] !== undefined && !u.searchParams.has(k)) u.searchParams.set(k, raw[k]);
    });
    if (extra) {
      Object.keys(extra).forEach(function (k) {
        if (extra[k] === null || extra[k] === undefined) u.searchParams.delete(k);
        else u.searchParams.set(k, extra[k]);
      });
    }
    return u.toString();
  };
})();
