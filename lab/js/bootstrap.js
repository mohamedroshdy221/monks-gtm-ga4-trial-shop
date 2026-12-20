/*
 * tracking-bootstrap.js
 * Loaded SYNCHRONOUSLY in <head> on every page, before anything else.
 * Order matters:
 *   1. Create the dataLayer + gtag() shim
 *   2. Set Consent Mode v2 defaults (everything non-essential = denied)
 *   3. Re-apply a stored consent choice (returning visitor), if any
 *   4. Push page-level context (page_type, site_env) BEFORE GTM loads,
 *      so it is available to the very first tags (Container Loaded / Initialization)
 *   5. Load the GTM container
 */
(function () {
  'use strict';

  // ---- CONFIG: the only place the container ID lives ----
  var GTM_ID = 'GTM-TP8VXSGV'; // <-- replace with the NEW demo container ID

  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };

  // 2. Consent Mode v2 defaults: deny all non-essential storage until the user chooses.
  window.gtag('consent', 'default', {
    ad_storage: 'granted',
    ad_user_data: 'granted',
    ad_personalization: 'granted',
    analytics_storage: 'granted',
    functionality_storage: 'granted',
    security_storage: 'granted',
    wait_for_update: 500
  });

  // 3. Returning visitor: re-apply their saved choice immediately.
  var saved = null;
  try { saved = JSON.parse(localStorage.getItem('jl_consent') || 'null'); } catch (e) { saved = null; }
  if (saved && saved.analytics && saved.ads) {
    window.gtag('consent', 'update', {
      analytics_storage: saved.analytics,
      ad_storage: saved.ads,
      ad_user_data: saved.ads,
      ad_personalization: saved.ads
    });
  }

  // 4. Page context, available to every tag on this page.
  var html = document.documentElement;
  window.dataLayer.push({
    page_type: 'lab_' + (html.getAttribute('data-page-type') || 'other'),
    site_env: /github\.io$/.test(location.hostname) ? 'production' : 'development',
    consent_analytics: saved ? saved.analytics : 'not_set',
    consent_ads: saved ? saved.ads : 'not_set'
  });

  // Legacy snippet kept from the old site
  (function () {
    var g = document.createElement('script');
    g.async = true;
    g.src = 'https://www.googletagmanager.com/gtag/js?id=G-TZRRXRBHFM';
    document.head.appendChild(g);
    window.gtag('js', new Date());
    window.gtag('config', 'G-TZRRXRBHFM');
  })();

  // 5. Standard GTM loader (same logic as Google's snippet).
  if (!GTM_ID || GTM_ID === 'GTM-XXXXXXX') {
    console.warn('[tracking] GTM_ID not set; dataLayer still works for testing.');
    return;
  }
  (function (w, d, s, l, i) {
    w[l] = w[l] || [];
    w[l].push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
    var f = d.getElementsByTagName(s)[0], j = d.createElement(s), dl = l !== 'dataLayer' ? '&l=' + l : '';
    j.async = true;
    j.src = 'https://www.googletagmanager.com/gtm.js?id=' + i + dl;
    f.parentNode.insertBefore(j, f);
  })(window, document, 'script', 'dataLayer', GTM_ID);
})();
