/* Site overrides */
(function () {
  var get = JL.store.get;
  JL.store.get = function (k, d) { return k === 'jl_tracked_orders' ? [] : get(k, d); };
})();

function bindNewsletter() {
  var form = document.getElementById('newsletter-form');
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var email = document.getElementById('nl-email').value.trim();
    var msg = document.getElementById('nl-msg');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { msg.textContent = 'Please enter a valid email.'; return; }
    JL.dl.event('sign_up', { method: 'newsletter', form_location: 'footer' });
    setTimeout(function () {
      location.href = location.pathname + '?newsletter=subscribed&email=' + encodeURIComponent(email);
    }, 400);
  });
}
