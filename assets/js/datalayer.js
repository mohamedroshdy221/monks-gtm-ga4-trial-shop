/*
 * datalayer.js - the ONLY file that talks to the dataLayer.
 * Pages call these helpers; GTM reads the pushes. No GA4 code lives on the site:
 * GTM decides what to send where.
 *
 * Conventions (GA4 recommended e-commerce schema):
 *  - Every e-commerce push is preceded by { ecommerce: null } so the previous
 *    ecommerce object never leaks into the next event (dataLayer is merged state).
 *  - Every e-commerce event carries currency + value.
 *  - Prices/values are numbers (not strings), currency is ISO 4217 ('EGP').
 *  - price is the discounted unit price (discount = unit reduction), so
 *    value = sum(price * quantity) = item revenue after discount, excluding
 *    shipping (shipping is sent separately on purchase).
 *  - No PII (names, emails, phones, addresses) is ever pushed.
 */
window.JL = window.JL || {};

JL.dl = (function () {
  window.dataLayer = window.dataLayer || [];

  /* Cart line / product -> GA4 item object */
  function toItem(p, o) {
    o = o || {};
    var item = {
      item_id: p.id,
      item_name: p.name,
      affiliation: JL.AFFILIATION,
      item_brand: JL.BRAND,
      item_category: p.category,
      item_category2: p.category2,
      item_variant: o.color || p.colors[0],
      price: p.price,
      quantity: o.qty || 1
    };
    // GA4 spec: price = DISCOUNTED unit price; discount = unit price reduction.
    var d = o.discount !== undefined ? o.discount : JL.cart.unitDiscount(p.price);
    if (d) { item.discount = d; item.price = Math.round((p.price - d) * 100) / 100; }
    if (JL.cart.coupon() && d) { item.coupon = JL.cart.coupon(); }
    if (o.list_id) { item.item_list_id = o.list_id; }
    if (o.list_name) { item.item_list_name = o.list_name; }
    if (typeof o.index === 'number') { item.index = o.index; }
    return item;
  }

  function itemsValue(items) {
    var v = items.reduce(function (s, i) { return s + i.price * i.quantity; }, 0); // price is already net of discount
    return Math.round(v * 100) / 100;
  }

  /*
   * Push an e-commerce event. opts.callback runs after GTM has processed the
   * event (eventCallback) OR after a timeout - whichever comes first - so a
   * blocked/slow GTM never breaks navigation.
   */
  function ecommerce(event, data, opts) {
    opts = opts || {};
    var payload = { event: event, ecommerce: data };
    if (opts.extra) { Object.keys(opts.extra).forEach(function (k) { payload[k] = opts.extra[k]; }); }
    if (opts.callback) {
      var done = false;
      var finish = function () { if (!done) { done = true; opts.callback(); } };
      payload.eventCallback = finish;
      payload.eventTimeout = 800;
      setTimeout(finish, 1000); // fallback if GTM never loads (ad blocker, no container)
    }
    window.dataLayer.push({ ecommerce: null });
    window.dataLayer.push(payload);
  }

  function event(name, params) {
    var payload = { event: name };
    Object.keys(params || {}).forEach(function (k) { payload[k] = params[k]; });
    window.dataLayer.push(payload);
  }

  function cartItems() {
    return JL.cart.lines().map(function (l) {
      var p = JL.getProduct(l.id);
      return p ? toItem(p, { color: l.color, qty: l.qty, list_id: l.list_id, list_name: l.list_name, index: l.index }) : null;
    }).filter(Boolean);
  }

  function cartPayload(extra) {
    var items = cartItems();
    var data = { currency: JL.CURRENCY, value: itemsValue(items), items: items };
    if (JL.cart.coupon()) { data.coupon = JL.cart.coupon(); }
    Object.keys(extra || {}).forEach(function (k) { data[k] = extra[k]; });
    return data;
  }

  return {
    toItem: toItem,
    itemsValue: itemsValue,
    ecommerce: ecommerce,
    event: event,
    cartItems: cartItems,
    cartPayload: cartPayload,

    viewItemList: function (listId, listName, products) {
      var items = products.map(function (p, i) { return toItem(p, { list_id: listId, list_name: listName, index: i, discount: 0 }); });
      // GA4 spec: no value on list events (a list is impressions, not money). currency kept so item prices convert.
      ecommerce('view_item_list', { item_list_id: listId, item_list_name: listName, currency: JL.CURRENCY, items: items });
    },
    selectItem: function (listId, listName, p, index, callback) {
      var item = toItem(p, { list_id: listId, list_name: listName, index: index, discount: 0 });
      ecommerce('select_item', { item_list_id: listId, item_list_name: listName, currency: JL.CURRENCY, items: [item] }, { callback: callback });
    },
    viewItem: function (p, color, listCtx) {
      var item = toItem(p, Object.assign({ color: color, discount: 0 }, listCtx || {}));
      ecommerce('view_item', { currency: JL.CURRENCY, value: itemsValue([item]), items: [item] });
    },
    addToCart: function (p, color, qty, listCtx) {
      var item = toItem(p, Object.assign({ color: color, qty: qty }, listCtx || {}));
      ecommerce('add_to_cart', { currency: JL.CURRENCY, value: itemsValue([item]), items: [item] });
    },
    removeFromCart: function (p, color, qty, listCtx) {
      var item = toItem(p, Object.assign({ color: color, qty: qty }, listCtx || {}));
      ecommerce('remove_from_cart', { currency: JL.CURRENCY, value: itemsValue([item]), items: [item] });
    },
    viewCart: function () { ecommerce('view_cart', cartPayload()); },
    beginCheckout: function () { ecommerce('begin_checkout', cartPayload()); },
    addShippingInfo: function (tier) { ecommerce('add_shipping_info', cartPayload({ shipping_tier: tier })); },
    addPaymentInfo: function (type) { ecommerce('add_payment_info', cartPayload({ payment_type: type })); },

    /* Purchase is pushed from the thank-you page, once per transaction_id. */
    purchase: function (order) {
      var data = {
        transaction_id: order.transaction_id,
        affiliation: JL.AFFILIATION,
        currency: JL.CURRENCY,
        value: order.value,
        shipping: order.shipping,
        tax: 0, // demo prices are VAT-inclusive
        items: order.items
      };
      if (order.coupon) { data.coupon = order.coupon; }
      // payment_type / shipping_tier also sent as event-level keys (outside ecommerce) for custom dimensions
      ecommerce('purchase', data, { extra: { payment_type: order.payment_type, shipping_tier: order.shipping_tier } });
    }
  };
})();
