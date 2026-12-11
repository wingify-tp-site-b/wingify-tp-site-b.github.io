/*
 * iframe.js: presets, builder and nesting for iframe.html.
 *
 * Nesting: iframe.html?chain=b,c&leaf=about.html
 *   -> embeds site B's iframe.html?chain=c&leaf=about.html
 *   -> which embeds site C's about.html
 * SPA route messages ({type:'tp-spa-navigate'}) are passed down the chain,
 * and route updates ({type:'tp-spa-route'}) are passed back up.
 */
(function () {
  var S = window.SITE, SITES = window.SITES;
  var ids = Object.keys(SITES);
  var others = ids.filter(function (k) { return k !== S.id; });
  var o1 = others[0], o2 = others[1];

  function name(k) { return SITES[k].name; }

  // URL that loads `levels` (site ids, outermost first) with `leaf` at the bottom.
  function buildSrc(levels, leaf) {
    var extra = leaf === 'spa.html' ? { route: 'home' } : null;
    if (levels.length === 1) return window.siteUrl(levels[0], leaf, extra);
    return window.siteUrl(levels[0], 'iframe.html', { chain: levels.slice(1).join(','), leaf: leaf });
  }

  function describe(levels, leaf) {
    return ['This page (' + S.id.toUpperCase() + ')'].concat(levels.map(function (k) {
      return name(k) + ' (' + k.toUpperCase() + ')';
    })).join(' → ') + ' : ' + leaf;
  }

  // ---------- chain mode: this page is one level of a nested chain ----------
  var qs = new URLSearchParams(location.search);
  var chain = (qs.get('chain') || '').split(',').filter(function (k) { return SITES[k]; });
  var leafParam = qs.get('leaf') || 'index.html';
  var chainFrame = document.getElementById('chain-frame');

  if (chain.length) {
    document.documentElement.classList.add('chain-host');
    var src = buildSrc(chain, leafParam);
    document.getElementById('chain-section').hidden = false;
    document.getElementById('chain-info').textContent =
      'Frame host on ' + name(S.id) + ', still to load: ' + describe(chain, leafParam).split(' → ').slice(1).join(' → ') + '  |  ' + src;
    chainFrame.src = src;
  }

  window.addEventListener('message', function (e) {
    var m = e.data;
    if (!m || typeof m !== 'object') return;
    if (m.type === 'tp-spa-navigate' && chain.length && e.source === window.parent) {
      chainFrame.contentWindow.postMessage(m, '*'); // pass down
    }
    if (m.type === 'tp-spa-route') {
      tpLog('SPA in frame (site ' + String(m.site).toUpperCase() + ') now on ' + m.route);
      if (window.FRAME.inIframe) window.parent.postMessage(m, '*'); // pass up
    }
  });

  if (chain.length) return; // a chain host shows only its frame

  // ---------- stage ----------
  var stage = document.getElementById('stage');
  function load(levels, leaf) {
    stage.src = buildSrc(levels, leaf);
    document.getElementById('stage-label').textContent = describe(levels, leaf) + '  |  ' + stage.src;
    document.getElementById('stage-standalone').href =
      window.withParams(location.pathname.split('/').pop() || 'iframe.html', { chain: levels.join(','), leaf: leaf });
    document.getElementById('spa-controls').hidden = leaf !== 'spa.html';
    tpLog('frame -> ' + describe(levels, leaf));
    stage.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  document.querySelectorAll('#spa-controls [data-route]').forEach(function (b) {
    b.onclick = function () {
      stage.contentWindow.postMessage({ type: 'tp-spa-navigate', route: b.dataset.route }, '*');
      tpLog('postMessage tp-spa-navigate: ' + b.dataset.route);
    };
  });

  // ---------- presets ----------
  var presets = [
    { t: 'Cross-site iframe', d: name(o1) + ' home inside this page.', l: [o1], leaf: 'index.html' },
    { t: 'Cross-site iframe (form page)', d: name(o2) + ' contact page inside this page.', l: [o2], leaf: 'contact.html' },
    { t: 'Same-origin iframe', d: 'This site\'s About page in a frame.', l: [S.id], leaf: 'about.html' },
    { t: 'Iframe in iframe', d: name(o1) + ' → ' + name(o2) + '.', l: [o1, o2], leaf: 'index.html' },
    { t: 'Three levels, back to this site', d: name(o1) + ' → ' + name(o2) + ' → ' + name(S.id) + '. The innermost frame is same-origin with the top but not with its parent.', l: [o1, o2, S.id], leaf: 'about.html' },
    { t: 'Same-origin, then cross-site', d: name(S.id) + ' → ' + name(o1) + '.', l: [S.id, o1], leaf: 'index.html' },
    { t: 'SPA in an iframe', d: name(o1) + ' SPA; change its route from here with postMessage.', l: [o1], leaf: 'spa.html' },
    { t: 'SPA in a nested iframe', d: name(o1) + ' → ' + name(o2) + ' SPA; route messages pass through the middle frame.', l: [o1, o2], leaf: 'spa.html' }
  ];
  document.getElementById('presets').innerHTML = presets.map(function (p, i) {
    return '<div class="card"><h3>' + esc(p.t) + '</h3><p class="muted">' + esc(p.d) + '</p>' +
      '<button type="button" class="primary" data-preset="' + i + '">Load</button></div>';
  }).join('');
  document.getElementById('presets').addEventListener('click', function (e) {
    var b = e.target.closest('[data-preset]');
    if (b) { var p = presets[+b.dataset.preset]; load(p.l, p.leaf); }
  });

  // ---------- builder ----------
  var f = document.getElementById('builder');
  f.leaf.innerHTML = window.PAGES.filter(function (p) { return p.file !== 'iframe.html'; }).map(function (p) {
    return '<option value="' + p.file + '">' + p.label + '</option>';
  }).join('');
  function renderLevels() {
    var n = +f.count.value, box = document.getElementById('levels'), prev = [];
    box.querySelectorAll('select').forEach(function (s) { prev.push(s.value); });
    var html = '';
    for (var i = 0; i < n; i++) {
      var def = prev[i] || others[i % others.length];
      html += '<label>Level ' + (i + 1) + (i === 0 ? ' (inside this page)' : '') + ' <select data-level>' +
        ids.map(function (k) {
          return '<option value="' + k + '"' + (k === def ? ' selected' : '') + '>' + esc(name(k)) + ' (' + k.toUpperCase() + ')</option>';
        }).join('') + '</select></label>';
    }
    box.innerHTML = html;
  }
  f.count.onchange = renderLevels;
  renderLevels();
  f.onsubmit = function (e) {
    e.preventDefault();
    var levels = [].map.call(f.querySelectorAll('[data-level]'), function (s) { return s.value; });
    load(levels, f.leaf.value);
  };

  // auto-load a setup when opened as iframe.html?load=<preset number>
  var auto = qs.get('load');
  if (auto && presets[+auto]) load(presets[+auto].l, presets[+auto].leaf);
})();
