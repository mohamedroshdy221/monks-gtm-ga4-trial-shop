/* pages.js - page logic. Each page calls JL.pages.<name>() from its own <script>. */
window.JL = window.JL || {};

/* Remember which list a product was selected from, so view_item / add_to_cart /
   purchase keep item_list_id + item_list_name (explicit list attribution). */
JL.listCtx = {
  set: function (id, ctx) { var m = JSON.parse(sessionStorage.getItem('jl_list_ctx') || '{}'); m[id] = ctx; sessionStorage.setItem('jl_list_ctx', JSON.stringify(m)); },
  get: function (id) { var m = JSON.parse(sessionStorage.getItem('jl_list_ctx') || '{}'); return m[id] || null; }
};

function qs(name) { return new URLSearchParams(location.search).get(name); }
function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

/* Product grid + list tracking (view_item_list on render, select_item on click). */
JL.renderGrid = function (el, products, listId, listName) {
  el.innerHTML = products.map(function (p, i) {
    return '<a class="card" href="product.html?id=' + encodeURIComponent(p.id) + '" data-id="' + p.id + '" data-index="' + i + '">' +
      '<div class="thumb">' + JL.productSVG(p) + '</div>' +
      '<div class="card-body"><div class="muted small">' + esc(p.category) + '</div>' +
      '<div class="card-title">' + esc(p.name) + '</div>' +
      '<div class="price">' + JL.money(p.price) + '</div></div></a>';
  }).join('') || '<p class="muted">No products in this category.</p>';

  if (products.length) JL.dl.viewItemList(listId, listName, products);

  el.querySelectorAll('a.card').forEach(function (a) {
    a.addEventListener('click', function (e) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) { // new tab: track, don't block
        JL.dl.selectItem(listId, listName, JL.getProduct(a.dataset.id), +a.dataset.index);
        return;
      }
      e.preventDefault();
      var p = JL.getProduct(a.dataset.id), idx = +a.dataset.index;
      JL.listCtx.set(p.id, { list_id: listId, list_name: listName, index: idx });
      // Navigate only after GTM processed the event (or after a timeout).
      JL.dl.selectItem(listId, listName, p, idx, function () { location.href = a.href; });
    });
  });
};

JL.pages = {
  home: function () {
    JL.renderGrid(document.getElementById('featured'), JL.PRODUCTS.slice(0, 4), 'home_featured', 'Home - Featured');
  },

  shop: function () {
    var cat = qs('category');
    var cats = JL.PRODUCTS.map(function (p) { return p.category; }).filter(function (c, i, a) { return a.indexOf(c) === i; });
    var filters = document.getElementById('filters');
    filters.innerHTML = '<a class="chip' + (!cat ? ' on' : '') + '" href="shop.html">All</a>' + cats.map(function (c) {
      return '<a class="chip' + (c === cat ? ' on' : '') + '" href="shop.html?category=' + encodeURIComponent(c) + '">' + esc(c) + '</a>';
    }).join('');
    var list = cat ? JL.PRODUCTS.filter(function (p) { return p.category === cat; }) : JL.PRODUCTS;
    var listId = cat ? 'category_' + cat.toLowerCase().replace(/[^a-z0-9]+/g, '_') : 'shop_all';
    var listName = cat ? 'Category - ' + cat : 'Shop - All Products';
    document.getElementById('shop-title').textContent = cat || 'All products';
    JL.renderGrid(document.getElementById('grid'), list, listId, listName);
  },

  product: function () {
    var p = JL.getProduct(qs('id'));
    var root = document.getElementById('product');
    if (!p) { root.innerHTML = '<p>Product not found. <a href="shop.html">Back to shop</a></p>'; return; }
    var ctx = JL.listCtx.get(p.id) || {};
    document.title = p.name + ' | Justlyrd Trial Shop';
    root.innerHTML =
      '<div class="pdp">' +
      '  <div class="pdp-img" id="pdp-img">' + JL.productSVG(p) + '</div>' +
      '  <div><div class="muted small">' + esc(p.category) + ' / ' + esc(p.category2) + '</div>' +
      '  <h1>' + esc(p.name) + '</h1><div class="price big">' + JL.money(p.price) + '</div>' +
      '  <p>' + esc(p.desc) + '</p>' +
      '  <label>Colour <select id="color">' + p.colors.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('') + '</select></label>' +
      '  <label>Quantity <input id="qty" type="number" min="1" max="10" value="1"></label>' +
      '  <button class="btn" id="add">Add to cart</button>' +
      '  <p id="added" class="ok" aria-live="polite"></p>' +
      '  <p class="muted small">Made to order in Cairo. Ships in 3-7 days.</p></div>' +
      '</div>';

    JL.dl.viewItem(p, p.colors[0], ctx);

    var colorSel = document.getElementById('color');
    colorSel.addEventListener('change', function () { document.getElementById('pdp-img').innerHTML = JL.productSVG(p, colorSel.value); });

    document.getElementById('add').addEventListener('click', function () {
      var qty = Math.max(1, Math.min(10, parseInt(document.getElementById('qty').value, 10) || 1));
      var line = JL.cart.add(p.id, colorSel.value, qty, ctx);
      JL.dl.addToCart(p, colorSel.value, qty, { list_id: line.list_id, list_name: line.list_name, index: line.index });
      document.getElementById('added').innerHTML = 'Added ' + qty + ' x ' + esc(p.name) + ' (' + esc(colorSel.value) + '). <a href="cart.html">View cart</a>';
    });
  },

  cart: function () {
    var root = document.getElementById('cart');

    function render() {
      var lines = JL.cart.lines();
      if (!lines.length) { root.innerHTML = '<p>Your cart is empty. <a href="shop.html">Continue shopping</a></p>'; return; }
      var t = JL.cart.totals();
      root.innerHTML =
        '<table class="cart-table"><thead><tr><th>Item</th><th>Price</th><th>Qty</th><th>Total</th><th></th></tr></thead><tbody>' +
        lines.map(function (l) {
          var p = JL.getProduct(l.id);
          return '<tr data-id="' + l.id + '" data-color="' + esc(l.color) + '">' +
            '<td><div class="mini">' + JL.productSVG(p, l.color) + '</div><div>' + esc(p.name) + '<div class="muted small">' + esc(l.color) + '</div></div></td>' +
            '<td>' + JL.money(p.price) + '</td>' +
            '<td class="qty"><button class="q" data-d="-1" aria-label="Decrease">-</button><span>' + l.qty + '</span><button class="q" data-d="1" aria-label="Increase">+</button></td>' +
            '<td>' + JL.money(p.price * l.qty) + '</td>' +
            '<td><button class="link rm">Remove</button></td></tr>';
        }).join('') + '</tbody></table>' +
        '<div class="cart-bottom"><form id="coupon-form" class="row"><input id="coupon" placeholder="Coupon (try WELCOME10)" value="' + esc(JL.cart.coupon()) + '"><button class="btn ghost">Apply</button></form>' +
        '<p id="coupon-msg" class="small muted"></p>' +
        '<div class="totals"><div>Subtotal <span>' + JL.money(t.subtotal) + '</span></div>' +
        (t.discount ? '<div>Discount (' + esc(JL.cart.coupon()) + ') <span>- ' + JL.money(t.discount) + '</span></div>' : '') +
        '<div class="strong">Total before shipping <span>' + JL.money(t.value) + '</span></div>' +
        '<a class="btn" id="to-checkout" href="checkout.html">Checkout</a></div></div>';

      root.querySelectorAll('tr[data-id]').forEach(function (tr) {
        var id = tr.dataset.id, color = tr.dataset.color, p = JL.getProduct(id);
        tr.querySelectorAll('button.q').forEach(function (b) {
          b.addEventListener('click', function () {
            var cur = JL.cart.lines().filter(function (l) { return l.id === id && l.color === color; })[0];
            var res = JL.cart.setQty(id, color, Math.max(0, cur.qty + (+b.dataset.d)));
            var ctx = { list_id: res.line.list_id, list_name: res.line.list_name, index: res.line.index };
            if (res.delta > 0) JL.dl.addToCart(p, color, res.delta, ctx);
            else if (res.delta < 0) JL.dl.removeFromCart(p, color, -res.delta, ctx);
            render();
          });
        });
        tr.querySelector('.rm').addEventListener('click', function () {
          var res = JL.cart.setQty(id, color, 0);
          JL.dl.removeFromCart(p, color, -res.delta, { list_id: res.line.list_id, list_name: res.line.list_name, index: res.line.index });
          render();
        });
      });
      document.getElementById('coupon-form').addEventListener('submit', function (e) {
        e.preventDefault();
        var code = document.getElementById('coupon').value;
        if (JL.cart.setCoupon(code)) { render(); document.getElementById('coupon-msg').textContent = code ? 'Coupon applied.' : 'Coupon removed.'; }
        else document.getElementById('coupon-msg').textContent = 'That code is not valid.';
      });
    }

    render();
    if (JL.cart.lines().length) JL.dl.viewCart();
  },

  checkout: function () {
    if (!JL.cart.lines().length) { location.replace('cart.html'); return; }
    JL.dl.beginCheckout();

    var shipKey = null, payKey = null;
    function summary() {
      var t = JL.cart.totals(shipKey);
      document.getElementById('summary').innerHTML =
        JL.cart.lines().map(function (l) { var p = JL.getProduct(l.id); return '<div class="sum-line">' + l.qty + ' x ' + esc(p.name) + ' <span>' + JL.money(p.price * l.qty) + '</span></div>'; }).join('') +
        (t.discount ? '<div class="sum-line">Discount <span>- ' + JL.money(t.discount) + '</span></div>' : '') +
        '<div class="sum-line">Shipping <span>' + (shipKey ? JL.money(t.shipping) : '-') + '</span></div>' +
        '<div class="sum-line strong">Total <span>' + JL.money(t.total) + '</span></div>';
    }
    summary();

    function step(n) {
      document.querySelectorAll('.step').forEach(function (s) { s.classList.toggle('active', +s.dataset.step === n); });
    }

    document.getElementById('shipping-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = e.target;
      if (!f.checkValidity()) { f.reportValidity(); return; }
      shipKey = f.querySelector('input[name=ship]:checked').value;
      // Only the tier name is tracked - never the name, phone or address.
      JL.dl.addShippingInfo(JL.SHIPPING[shipKey].tier);
      summary(); step(2);
    });

    document.getElementById('payment-form').addEventListener('submit', function (e) {
      e.preventDefault();
      payKey = e.target.querySelector('input[name=pay]:checked').value;
      JL.dl.addPaymentInfo(JL.PAYMENT[payKey]);
      step(3);
    });

    document.querySelectorAll('[data-back]').forEach(function (b) { b.addEventListener('click', function () { step(+b.dataset.back); }); });

    document.getElementById('place-order').addEventListener('click', function () {
      var t = JL.cart.totals(shipKey);
      var order = {
        transaction_id: JL.newOrderId(),
        value: t.value,
        shipping: t.shipping,
        total: t.total,
        coupon: JL.cart.coupon(),
        shipping_tier: JL.SHIPPING[shipKey].tier,
        payment_type: JL.PAYMENT[payKey],
        items: JL.dl.cartItems(),
        created: new Date().toISOString()
      };
      JL.store.set('jl_last_order', order);
      JL.cart.clear();
      location.href = 'thank-you.html?order=' + encodeURIComponent(order.transaction_id);
    });
  },

  thankYou: function () {
    var order = JL.store.get('jl_last_order', null);
    var root = document.getElementById('thanks');
    if (!order || order.transaction_id !== qs('order')) {
      root.innerHTML = '<h1>No recent order found</h1><p><a href="shop.html">Back to shop</a></p>';
      return;
    }
    // De-duplication: purchase fires once per transaction_id, even on refresh / back button.
    var tracked = JL.store.get('jl_tracked_orders', []);
    if (tracked.indexOf(order.transaction_id) === -1) {
      JL.dl.purchase(order);
      tracked.push(order.transaction_id);
      JL.store.set('jl_tracked_orders', tracked.slice(-50));
    } else {
      console.info('[tracking] purchase already sent for', order.transaction_id, '- skipped');
    }
    root.innerHTML =
      '<h1>Thank you!</h1><p>Your demo order <strong>' + esc(order.transaction_id) + '</strong> has been placed.</p>' +
      '<div class="summary-box">' + order.items.map(function (i) { return '<div class="sum-line">' + i.quantity + ' x ' + esc(i.item_name) + ' (' + esc(i.item_variant) + ')<span>' + JL.money(i.price * i.quantity) + '</span></div>'; }).join('') +
      (order.coupon ? '<div class="sum-line">Coupon ' + esc(order.coupon) + '</div>' : '') +
      '<div class="sum-line">Shipping (' + esc(order.shipping_tier) + ') <span>' + JL.money(order.shipping) + '</span></div>' +
      '<div class="sum-line strong">Total <span>' + JL.money(order.total) + '</span></div>' +
      '<div class="sum-line muted">Payment: ' + esc(order.payment_type) + '</div></div>' +
      '<p><a class="btn" href="shop.html">Continue shopping</a></p>';
  }
};
