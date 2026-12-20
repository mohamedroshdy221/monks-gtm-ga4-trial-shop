# monks-gtm-ga4-trial-shop

A small static e-commerce site (Justlyrd-style made-to-order home decor, EGP) built to demonstrate a **GA4 implementation through Google Tag Manager**: a clean GA4 e-commerce data layer, Consent Mode v2 and a GTM container that maps it to GA4.

**Live site:** https://mohamedroshdy221.github.io/monks-gtm-ga4-trial-shop/
Add `?dl_debug=1` to any URL to open an on-page dataLayer inspector (`?dl_debug=0` to turn it off).

> Demo only: no real orders, payments or personal data. Checkout details stay in the browser.

## Pages

| Page | `page_type` | Key events |
|---|---|---|
| `index.html` | `home` | `view_item_list` (Home - Featured), `select_item` |
| `shop.html` (`?category=`) | `product_listing` | `view_item_list`, `select_item` |
| `product.html?id=` | `product` | `view_item`, `add_to_cart` |
| `cart.html` | `cart` | `view_cart`, `add_to_cart` / `remove_from_cart` (qty +/-), coupon |
| `checkout.html` | `checkout` | `begin_checkout`, `add_shipping_info`, `add_payment_info` |
| `thank-you.html` | `purchase_confirmation` | `purchase` (once per `transaction_id`) |
| footer (all pages) | - | `sign_up` (newsletter, valid submit only) |
| consent banner | - | `consent_update` |

## How tracking is wired

1. **`assets/js/tracking-bootstrap.js`** is the first script in `<head>` on every page. It
   - creates `dataLayer` and the `gtag()` shim,
   - sets **Consent Mode v2 defaults** (`analytics_storage`, `ad_storage`, `ad_user_data`, `ad_personalization` = `denied`),
   - re-applies a returning visitor's saved choice,
   - pushes page context (`page_type`, `site_env`, `consent_*`) **before** GTM loads,
   - loads the GTM container (the `GTM_ID` lives only here).
2. **`assets/js/datalayer.js`** is the only file that writes events. Pages call helpers such as `JL.dl.addToCart(...)`. There is no GA4 code on the site: GTM owns all vendor tags.
3. **`assets/js/ui.js`** holds the consent banner (`gtag('consent','update', ...)` + `consent_update` event), the newsletter form and the debug panel.

## Data layer conventions

- GA4 recommended event names and parameters, **no custom e-commerce events**.
- `dataLayer.push({ ecommerce: null })` before every e-commerce push, so the previous `ecommerce` object never merges into the next event.
- `currency: 'EGP'` on every e-commerce event, and `value` on every event where money changes hands (not on list impressions, per GA4 spec).
- `price` is the **discounted unit price** and `discount` is the unit reduction (GA4 spec), so `value = sum(price * quantity)`: item revenue after discount, **excluding shipping**. Shipping is sent separately on `purchase`.
- Numbers are numbers (not strings). `tax: 0` because demo prices are VAT-inclusive.
- `item_list_id` / `item_list_name` / `index` are carried from `select_item` through `view_item`, `add_to_cart` and `purchase` (stored per product), so list performance is attributable.
- `select_item` delays navigation until GTM confirms (`eventCallback`) or 800-1000 ms pass, so the event is not lost on page unload and a blocked GTM never breaks the link.
- **Purchase de-duplication:** the order is stored at "Place order"; the thank-you page pushes `purchase` only if that `transaction_id` has not been sent before (refresh or back-button safe). GA4 also de-duplicates by `transaction_id` as a second layer.
- **No PII:** names, phones, addresses and emails are never pushed. Only `shipping_tier`, `payment_type` and `method` are tracked.

### Item object

```js
{
  item_id: 'JL-HD-002',            // SKU
  item_name: 'ORBEA Vase',
  affiliation: 'Justlyrd Trial Shop',
  item_brand: 'Justlyrd',
  item_category: 'Home Decor',
  item_category2: 'Vases',
  item_variant: 'Plum',            // colour
  price: 450,                      // discounted unit price
  discount: 50,                    // unit discount (only when a coupon applies)
  coupon: 'WELCOME10',             // only when a coupon applies
  quantity: 2,
  item_list_id: 'home_featured',
  item_list_name: 'Home - Featured',
  index: 1
}
```

### Purchase example

```js
dataLayer.push({ ecommerce: null });
dataLayer.push({
  event: 'purchase',
  ecommerce: {
    transaction_id: 'JL-20261218-DKLK9G',
    affiliation: 'Justlyrd Trial Shop',
    currency: 'EGP',
    value: 1260,        // items after discount, excl. shipping
    shipping: 120,
    tax: 0,
    coupon: 'WELCOME10',
    items: [ /* item objects */ ]
  },
  payment_type: 'InstaPay',      // also event-level, for custom dimensions
  shipping_tier: 'Express Cairo'
});
```

## Test data

- Coupon `WELCOME10` gives 10% off every item.
- Shipping: Standard Cairo (LE 60), Standard Egypt (LE 90), Express Cairo (LE 120).
- Payment: Cash on Delivery, InstaPay, Card (demo, no card fields).

## Synthetic traffic

`tools/traffic_bot.py` plays realistic shopper journeys (bounce, browse, cart and checkout abandonment, purchase, newsletter) through the live site with Playwright, so data flows through the real GTM container into GA4. Each session is a new browser context (new user), with a UTM-tagged landing page, a random device and a mix of consent choices. Run instructions are at the top of the file.
