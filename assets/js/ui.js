/* ui.js - shared header/footer, consent banner, newsletter form, dataLayer debug panel. */
window.JL = window.JL || {};

JL.renderCartCount = function () {
  var el = document.getElementById('cart-count');
  if (el) el.textContent = JL.cart.count();
};

JL.renderChrome = function () {
  var header = document.getElementById('site-header');
  if (header) {
    header.innerHTML =
      '<div class="demo-strip">Trial shop for a GA4 + GTM implementation demo. No real orders or payments.</div>' +
      '<nav class="nav wrap">' +
      '  <a class="logo" href="index.html">justlyrd<span>.</span></a>' +
      '  <div class="nav-links">' +
      '    <a href="shop.html">Shop</a>' +
      '    <a href="shop.html?category=Home%20Decor">Home Decor</a>' +
      '    <a href="shop.html?category=Gift%20Sets">Gifts</a>' +
      '    <a class="cart-link" href="cart.html">Cart (<span id="cart-count">0</span>)</a>' +
      '  </div>' +
      '</nav>';
  }
  var footer = document.getElementById('site-footer');
  if (footer) {
    footer.innerHTML =
      '<div class="wrap footer-grid">' +
      '  <div><div class="logo">justlyrd<span>.</span></div><p class="muted">Where form meets character. Made to order in Cairo.</p></div>' +
      '  <form id="newsletter-form" class="newsletter" novalidate>' +
      '    <label for="nl-email">Get new designs first</label>' +
      '    <div class="row"><input id="nl-email" type="email" placeholder="you@example.com" required>' +
      '    <button class="btn" type="submit">Subscribe</button></div>' +
      '    <p id="nl-msg" class="muted small" aria-live="polite"></p>' +
      '  </form>' +
      '  <div class="small"><a href="privacy.html">Privacy &amp; cookies</a><br><a href="#" id="open-consent">Cookie settings</a><br>' +
      '  <a href="https://github.com/mohamedroshdy221/monks-gtm-ga4-trial-shop">Source on GitHub</a></div>' +
      '</div>';
    bindNewsletter();
    document.getElementById('open-consent').addEventListener('click', function (e) { e.preventDefault(); JL.showConsent(true); });
  }
  JL.renderCartCount();
};

function bindNewsletter() {
  var form = document.getElementById('newsletter-form');
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var email = document.getElementById('nl-email').value.trim();
    var msg = document.getElementById('nl-msg');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { msg.textContent = 'Please enter a valid email.'; return; }
    // Fires only on a VALID submit. The email itself is never pushed (no PII in GA4).
    JL.dl.event('sign_up', { method: 'newsletter', form_location: 'footer' });
    msg.textContent = 'Thanks! (Demo: nothing was stored or sent.)';
    form.reset();
  });
}

/* ---------- Consent banner (Consent Mode v2) ---------- */
JL.applyConsent = function (analytics, ads) {
  var choice = { analytics: analytics, ads: ads, ts: new Date().toISOString() };
  JL.store.set('jl_consent', choice);
  window.gtag('consent', 'update', {
    analytics_storage: analytics,
    ad_storage: ads,
    ad_user_data: ads,
    ad_personalization: ads
  });
  // Custom event so GTM can (re)fire tags that need consent, and so the choice is visible in Preview.
  JL.dl.event('consent_update', { consent_analytics: analytics, consent_ads: ads });
  JL.hideConsent();
};

JL.showConsent = function (force) {
  if (!force && JL.store.get('jl_consent', null)) return;
  var el = document.getElementById('consent-banner');
  if (!el) {
    el = document.createElement('div');
    el.id = 'consent-banner';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', 'Cookie consent');
    el.innerHTML =
      '<div class="consent-inner">' +
      '  <p><strong>Cookies on this demo shop.</strong> We use analytics cookies to understand how the shop is used, and advertising cookies to measure campaigns. You can change this any time.</p>' +
      '  <div class="consent-options">' +
      '    <label><input type="checkbox" checked disabled> Necessary</label>' +
      '    <label><input type="checkbox" id="c-analytics"> Analytics</label>' +
      '    <label><input type="checkbox" id="c-ads"> Advertising</label>' +
      '  </div>' +
      '  <div class="consent-actions">' +
      '    <button class="btn ghost" id="c-reject">Reject all</button>' +
      '    <button class="btn ghost" id="c-save">Save choices</button>' +
      '    <button class="btn" id="c-accept">Accept all</button>' +
      '  </div>' +
      '</div>';
    document.body.appendChild(el);
    document.getElementById('c-accept').onclick = function () { JL.applyConsent('granted', 'granted'); };
    document.getElementById('c-reject').onclick = function () { JL.applyConsent('denied', 'denied'); };
    document.getElementById('c-save').onclick = function () {
      JL.applyConsent(document.getElementById('c-analytics').checked ? 'granted' : 'denied',
                      document.getElementById('c-ads').checked ? 'granted' : 'denied');
    };
  }
  var saved = JL.store.get('jl_consent', null);
  document.getElementById('c-analytics').checked = !!(saved && saved.analytics === 'granted');
  document.getElementById('c-ads').checked = !!(saved && saved.ads === 'granted');
  el.style.display = 'block';
};
JL.hideConsent = function () { var el = document.getElementById('consent-banner'); if (el) el.style.display = 'none'; };

/* ---------- dataLayer debug panel: add ?dl_debug=1 to any URL (off with ?dl_debug=0) ---------- */
JL.debugPanel = function () {
  var q = new URLSearchParams(location.search);
  if (q.has('dl_debug')) sessionStorage.setItem('jl_dl_debug', q.get('dl_debug'));
  if (sessionStorage.getItem('jl_dl_debug') !== '1') return;
  var panel = document.createElement('div');
  panel.id = 'dl-debug';
  panel.innerHTML = '<div class="dl-head">dataLayer <button id="dl-close" aria-label="Close">x</button></div><div id="dl-body"></div>';
  document.body.appendChild(panel);
  document.getElementById('dl-close').onclick = function () { sessionStorage.setItem('jl_dl_debug', '0'); panel.remove(); };
  var seen = 0;
  function label(entry) {
    if (entry && entry.length !== undefined && typeof entry !== 'string' && entry[0]) return 'gtag(' + entry[0] + ', ' + entry[1] + ')';
    return entry && entry.event ? entry.event : (entry && entry.ecommerce === null ? 'ecommerce: null (clear)' : 'state');
  }
  setInterval(function () {
    var dl = window.dataLayer || [];
    for (; seen < dl.length; seen++) {
      var e = dl[seen];
      if (e && e.event && /^gtm\./.test(e.event)) continue;
      var row = document.createElement('details');
      var body;
      try {
        var copy = (e && e.length !== undefined && typeof e !== 'string') ? Array.prototype.slice.call(e) : e;
        body = JSON.stringify(copy, function (k, v) { return typeof v === 'function' ? '[fn]' : v; }, 2);
      } catch (err) { body = String(e); }
      row.innerHTML = '<summary>' + seen + ' - ' + label(e) + '</summary><pre></pre>';
      row.querySelector('pre').textContent = body;
      document.getElementById('dl-body').prepend(row);
    }
  }, 400);
};

document.addEventListener('DOMContentLoaded', function () {
  JL.renderChrome();
  JL.showConsent(false);
  JL.debugPanel();
});
