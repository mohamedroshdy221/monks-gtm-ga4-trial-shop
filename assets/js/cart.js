/* cart.js - cart, coupon and order storage (localStorage). No tracking code here. */
window.JL = window.JL || {};

JL.COUPONS = { WELCOME10: 0.10 }; // demo coupon: 10% off every item
JL.SHIPPING = {
  standard_cairo: { label: 'Standard - Cairo & Giza (3-5 days)', tier: 'Standard Cairo', cost: 60 },
  standard_egypt: { label: 'Standard - Other governorates (5-7 days)', tier: 'Standard Egypt', cost: 90 },
  express_cairo: { label: 'Express - Cairo & Giza (1-2 days)', tier: 'Express Cairo', cost: 120 }
};
JL.PAYMENT = {
  cod: 'Cash on Delivery',
  instapay: 'InstaPay',
  card_demo: 'Card (demo - no card details collected)'
};

JL.store = {
  get: function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  del: function (k) { try { localStorage.removeItem(k); } catch (e) {} }
};

JL.cart = {
  lines: function () { return JL.store.get('jl_cart', []); },
  save: function (lines) { JL.store.set('jl_cart', lines); JL.renderCartCount && JL.renderCartCount(); },
  count: function () { return JL.cart.lines().reduce(function (s, l) { return s + l.qty; }, 0); },
  key: function (id, color) { return id + '|' + color; },

  /* Adds qty and keeps the list the product was first selected from (for item list attribution). */
  add: function (id, color, qty, listCtx) {
    var lines = JL.cart.lines(), k = JL.cart.key(id, color), line = null;
    lines.forEach(function (l) { if (JL.cart.key(l.id, l.color) === k) line = l; });
    if (line) { line.qty += qty; }
    else {
      line = { id: id, color: color, qty: qty,
        list_id: listCtx && listCtx.list_id || '', list_name: listCtx && listCtx.list_name || '', index: listCtx ? listCtx.index : undefined };
      lines.push(line);
    }
    JL.cart.save(lines);
    return line;
  },

  /* Sets an absolute qty; returns {line, delta} so callers know whether it was an add or a remove. */
  setQty: function (id, color, qty) {
    var lines = JL.cart.lines(), k = JL.cart.key(id, color), out = null;
    lines = lines.filter(function (l) {
      if (JL.cart.key(l.id, l.color) !== k) return true;
      out = { line: Object.assign({}, l), delta: qty - l.qty };
      l.qty = qty;
      return qty > 0;
    });
    JL.cart.save(lines);
    return out;
  },

  clear: function () { JL.cart.save([]); JL.store.del('jl_coupon'); },

  coupon: function () { return JL.store.get('jl_coupon', ''); },
  setCoupon: function (code) {
    code = (code || '').trim().toUpperCase();
    if (code && JL.COUPONS[code] === undefined) return false;
    JL.store.set('jl_coupon', code);
    return true;
  },
  unitDiscount: function (price) {
    var rate = JL.COUPONS[JL.cart.coupon()] || 0;
    return Math.round(price * rate * 100) / 100;
  },

  totals: function (shippingKey) {
    var sub = 0, disc = 0;
    JL.cart.lines().forEach(function (l) {
      var p = JL.getProduct(l.id); if (!p) return;
      sub += p.price * l.qty;
      disc += JL.cart.unitDiscount(p.price) * l.qty;
    });
    var ship = shippingKey && JL.SHIPPING[shippingKey] ? JL.SHIPPING[shippingKey].cost : 0;
    var value = Math.round((sub - disc) * 100) / 100;
    return { subtotal: sub, discount: Math.round(disc * 100) / 100, value: value, shipping: ship, total: Math.round((value + ship) * 100) / 100 };
  }
};

/* Unique, human-readable order ID, e.g. JL-20261218-4F7KQ2 */
JL.newOrderId = function () {
  var d = new Date(), pad = function (n) { return (n < 10 ? '0' : '') + n; };
  var rnd = Math.random().toString(36).slice(2, 8).toUpperCase();
  return 'JL-' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '-' + rnd;
};
