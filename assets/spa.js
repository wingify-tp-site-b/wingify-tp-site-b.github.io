/*
 * spa.js: a small client-side router for spa.html.
 *
 * History mode: spa.html?accountId=…&route=products        (pushState / popstate)
 * Hash mode:    spa.html?accountId=…&spaMode=hash#/products (hashchange)
 *
 * A parent window can drive the route when this page is in an iframe:
 *   frame.contentWindow.postMessage({ type: 'tp-spa-navigate', route: 'cart' }, '*')
 * After each route change the page posts { type: 'tp-spa-route', site, route } to its parent.
 */
(function () {
  var S = window.SITE, SITES = window.SITES;
  var qs = new URLSearchParams(location.search);
  var mode = (qs.get('spaMode') === 'hash' || /^#\//.test(location.hash)) ? 'hash' : 'history';

  var PRODUCTS = {
    1: { name: 'Product One', price: 29, desc: 'A dependable everyday pick.' },
    2: { name: 'Product Two', price: 49, desc: 'Our most popular choice.' },
    3: { name: 'Product Three', price: 99, desc: 'For the ones who want more.' }
  };

  var NAV = [
    ['home', 'Home'], ['products', 'Products'], ['product/2', 'Product 2'],
    ['cart', 'Cart'], ['checkout', 'Checkout'], ['other-sites', 'Other sites']
  ];

  function currentRoute() {
    if (mode === 'hash') return location.hash.replace(/^#\/?/, '') || 'home';
    return new URLSearchParams(location.search).get('route') || 'home';
  }

  function hrefFor(route) {
    if (mode === 'hash') return '#/' + route;
    var u = new URL(location.href);
    u.searchParams.set('route', route);
    u.hash = '';
    return u.pathname.split('/').pop() + u.search;
  }

  function navigate(route, opts) {
    opts = opts || {};
    if (route === currentRoute() && !opts.force) return;
    if (mode === 'hash') {
      if (opts.replace) location.replace('#/' + route);
      else location.hash = '/' + route;
      return; // hashchange renders
    }
    var url = hrefFor(route);
    if (opts.replace) history.replaceState({ route: route }, '', url);
    else history.pushState({ route: route }, '', url);
    tpLog('SPA ' + (opts.replace ? 'replaceState' : 'pushState') + ' -> ' + route);
    render();
  }
  window.spaNavigate = navigate;

  // ---------- views ----------
  function cartCount() { return +(window.tpStore.get('tp-cart') || 0); }

  function link(route, text, cls) {
    return '<a href="' + esc(hrefFor(route)) + '" data-route="' + route + '"' + (cls ? ' class="' + cls + '"' : '') + '>' + text + '</a>';
  }

  var views = {
    home: function () {
      return '<h2>SPA home</h2><p>Welcome to the ' + esc(S.name) + ' single-page app.</p>' +
        '<div class="row">' + link('products', 'Browse products', 'btn btn-primary') + link('cart', 'View cart', 'btn') + '</div>';
    },
    products: function () {
      return '<h2>Products</h2><div class="grid">' + Object.keys(PRODUCTS).map(function (id) {
        var p = PRODUCTS[id];
        return '<div class="card"><h3>' + p.name + '</h3><p class="muted">' + p.desc + '</p>' +
          '<div class="row"><span class="price">$' + p.price + '</span>' + link('product/' + id, 'Details', 'btn') + '</div></div>';
      }).join('') + '</div>';
    },
    product: function (id) {
      var p = PRODUCTS[id];
      if (!p) return views.notFound();
      return '<h2>' + p.name + '</h2><p>' + p.desc + '</p><p class="price">$' + p.price + '</p>' +
        '<div class="row"><button type="button" class="primary" data-add="' + esc(p.name) + '">Add to cart</button>' +
        link('products', '← All products', 'btn') + '</div>';
    },
    cart: function () {
      return '<h2>Cart</h2><p>Items in cart: <b>' + cartCount() + '</b></p>' +
        '<div class="row">' + link('checkout', 'Checkout', 'btn btn-primary') +
        '<button type="button" id="spa-clear-cart">Clear cart</button></div>';
    },
    checkout: function () {
      return '<h2>Checkout</h2><form id="spa-checkout" class="stack">' +
        '<label>Name <input type="text" name="name" required></label>' +
        '<label>Email <input type="email" name="email" required></label>' +
        '<button type="submit" class="primary">Place order</button></form>';
    },
    'thank-you': function () {
      return '<h2>Thank you!</h2><p>Order placed. This route was reached with <code>replaceState</code>, so Back skips checkout.</p>' +
        link('home', 'Back to SPA home', 'btn');
    },
    'other-sites': function () {
      var others = Object.keys(SITES).filter(function (k) { return k !== S.id; });
      return '<h2>Other sites</h2>' +
        '<p>Open another site\'s SPA on a given route. Same-tab and new-tab links are full page loads on the other origin.</p>' +
        '<div class="table-wrap"><table><thead><tr><th>Site</th><th>Same tab</th><th>New tab</th></tr></thead><tbody>' +
        others.map(function (k) {
          return ['products', 'product/1', 'cart'].map(function (r) {
            var url = esc(window.siteUrl(k, 'spa.html', mode === 'hash' ? { spaMode: 'hash' } : { route: r }) + (mode === 'hash' ? '#/' + r : ''));
            return '<tr><td>' + esc(SITES[k].name) + ' · /' + r + '</td>' +
              '<td><a href="' + url + '">open</a></td><td><a href="' + url + '" target="_blank">open ↗</a></td></tr>';
          }).join('');
        }).join('') + '</tbody></table></div>' +
        '<h3>Another site\'s SPA inside this SPA</h3>' +
        '<p class="muted">The buttons send <code>postMessage</code> to the iframe, which changes its own route with pushState.</p>' +
        '<div class="row">' +
          '<select id="spa-embed-site">' + others.map(function (k) { return '<option value="' + k + '">' + esc(SITES[k].name) + '</option>'; }).join('') + '</select>' +
          '<button type="button" id="spa-embed-load" class="primary">Load</button>' +
          ['home', 'products', 'product/3', 'cart'].map(function (r) {
            return '<button type="button" data-frame-route="' + r + '">→ ' + r + '</button>';
          }).join('') +
        '</div>' +
        '<p class="frame-label" id="spa-embed-label"></p>' +
        '<iframe id="spa-embed" class="stage" style="height:480px" title="Embedded SPA"></iframe>';
    },
    notFound: function () {
      return '<h2>Not found</h2><p>No route "' + esc(currentRoute()) + '".</p>' + link('home', 'SPA home', 'btn');
    }
  };

  var renderToken = 0;
  function render() {
    var route = currentRoute();
    var parts = route.split('/');
    var view = views[parts[0]] && parts[0] !== 'notFound' ? views[parts[0]] : views.notFound;
    var el = document.getElementById('spa-view');
    var token = ++renderToken;

    document.querySelectorAll('#spa-nav a').forEach(function (a) {
      a.classList.toggle('active', a.dataset.route === route);
    });
    el.innerHTML = '<p class="loading">Loading…</p>';

    // simulate async data, like a real SPA
    setTimeout(function () {
      if (token !== renderToken) return;
      el.innerHTML = view(parts[1]);
      document.title = S.name + ' · SPA · ' + route;
      wireView();
      tpLog('SPA rendered route: ' + route + ' (' + mode + ' mode)');
      if (window.FRAME.inIframe) {
        window.parent.postMessage({ type: 'tp-spa-route', site: S.id, route: route, href: location.href }, '*');
      }
    }, 250);
  }

  function wireView() {
    var add = document.querySelector('[data-add]');
    if (add) add.onclick = function () { addToCart(add.dataset.add); };
    var clear = document.getElementById('spa-clear-cart');
    if (clear) clear.onclick = function () { window.tpStore.set('tp-cart', 0); render(); };
    var co = document.getElementById('spa-checkout');
    if (co) co.onsubmit = function (e) { e.preventDefault(); window.tpStore.set('tp-cart', 0); navigate('thank-you', { replace: true }); };

    var load = document.getElementById('spa-embed-load');
    if (load) {
      var frame = document.getElementById('spa-embed');
      var pick = document.getElementById('spa-embed-site');
      load.onclick = function () {
        frame.src = window.siteUrl(pick.value, 'spa.html', { route: 'home' });
        document.getElementById('spa-embed-label').textContent = frame.src;
      };
      document.querySelectorAll('[data-frame-route]').forEach(function (b) {
        b.onclick = function () {
          if (!frame.src) load.onclick();
          frame.contentWindow.postMessage({ type: 'tp-spa-navigate', route: b.dataset.frameRoute }, '*');
          tpLog('postMessage to embedded SPA: ' + b.dataset.frameRoute);
        };
      });
    }
  }

  // ---------- events ----------
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[data-route]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0 || a.target) return;
    e.preventDefault();
    navigate(a.dataset.route);
  });
  window.addEventListener('popstate', function () { tpLog('popstate'); render(); });
  window.addEventListener('hashchange', function () {
    if (mode === 'hash') { tpLog('hashchange -> ' + currentRoute()); render(); }
  });
  window.addEventListener('message', function (e) {
    var m = e.data;
    if (m && m.type === 'tp-spa-navigate' && typeof m.route === 'string') {
      tpLog('route requested by parent: ' + m.route);
      navigate(m.route);
    } else if (m && m.type === 'tp-spa-route') {
      tpLog('embedded SPA (site ' + String(m.site).toUpperCase() + ') now on ' + m.route);
    }
  });

  function init() {
    document.querySelectorAll('input[name=spaMode]').forEach(function (r) {
      r.checked = r.value === mode;
      r.onchange = function () {
        var route = currentRoute();
        var u = new URL(location.href);
        if (r.value === 'hash') {
          u.searchParams.delete('route'); u.searchParams.set('spaMode', 'hash'); u.hash = '#/' + route;
        } else {
          u.searchParams.delete('spaMode'); u.searchParams.set('route', route); u.hash = '';
        }
        location.href = u.toString();
      };
    });
    document.getElementById('spa-nav').innerHTML = NAV.map(function (n) { return link(n[0], n[1]); }).join('');
    document.getElementById('spa-back').onclick = function () { history.back(); };
    document.getElementById('spa-forward').onclick = function () { history.forward(); };
    document.getElementById('spa-replace').onclick = function () { navigate('home', { replace: true }); };
    document.getElementById('spa-burst').onclick = function () {
      ['products', 'product/1', 'cart'].forEach(function (r, i) {
        setTimeout(function () { navigate(r); }, i * 120);
      });
    };
    if (mode === 'history') history.replaceState({ route: currentRoute() }, '', location.href);
    render();
  }

  // common.js is also deferred and runs first (it is earlier in <head>)
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
