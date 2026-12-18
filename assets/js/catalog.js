/* catalog.js - demo product catalogue (Justlyrd-style made-to-order products, EGP). */
window.JL = window.JL || {};

JL.CURRENCY = 'EGP';
JL.BRAND = 'Justlyrd';
JL.AFFILIATION = 'Justlyrd Trial Shop';

JL.PRODUCTS = [
  { id: 'JL-HD-001', name: 'Rivora Jewelry Tray', category: 'Home Decor', category2: 'Trays', price: 400, colors: ['Cream', 'Sage', 'Terracotta'], shape: 'tray',
    desc: 'A softly curved tray for rings, earrings and everyday keepsakes.' },
  { id: 'JL-HD-002', name: 'ORBEA Vase', category: 'Home Decor', category2: 'Vases', price: 500, colors: ['Ocean Blue', 'Cream', 'Plum'], shape: 'vase',
    desc: 'A sculptural spiral vase for dried flowers or as a standalone piece.' },
  { id: 'JL-HD-003', name: 'Lumina Trio Candle Holder (Set of 3)', category: 'Home Decor', category2: 'Candle Holders', price: 780, colors: ['Cream', 'Forest Green', 'Coral'], shape: 'candles',
    desc: 'Three stepped holders that look good together or apart.' },
  { id: 'JL-HD-004', name: 'Aura Incense Holder', category: 'Home Decor', category2: 'Incense Holders', price: 380, colors: ['Sand', 'Lilac', 'Charcoal'], shape: 'incense',
    desc: 'A wave-shaped holder that catches falling ash.' },
  { id: 'JL-BA-001', name: 'Push-Grip Towel Holder (3 pieces)', category: 'Bathroom', category2: 'Towel Holders', price: 210, colors: ['White', 'Sky Blue', 'Mint'], shape: 'grip',
    desc: 'Push a towel in and it stays, with no hooks and no drilling.' },
  { id: 'JL-AC-001', name: 'Twist Keychain', category: 'Accessories', category2: 'Keychains', price: 120, colors: ['Orange', 'Purple', 'Teal'], shape: 'key',
    desc: 'A light, tactile keychain in a twisted ribbon shape.' },
  { id: 'JL-KT-001', name: 'Paint Your Solar System Kit + Watercolour', category: 'Kids & Toys', category2: 'Montessori', price: 300, colors: ['Natural'], shape: 'planets',
    desc: 'Eight planets to paint and hang, with watercolours included.' },
  { id: 'JL-GS-001', name: 'Calm Corner Gift Set', category: 'Gift Sets', category2: 'Bundles', price: 1050, colors: ['Cream Mix', 'Bold Mix'], shape: 'gift',
    desc: 'Aura Incense Holder, Rivora Tray and a candle holder in a gift box.' }
];

JL.COLOR_HEX = {
  'Cream': '#efe6d2', 'Sage': '#a9bfa0', 'Terracotta': '#c96e4b', 'Ocean Blue': '#3b6fa8', 'Plum': '#7a4a7e',
  'Forest Green': '#3f6b4c', 'Coral': '#e98467', 'Sand': '#d9c49a', 'Lilac': '#b9a6d6', 'Charcoal': '#444a50',
  'White': '#f5f5f2', 'Sky Blue': '#8ec5e8', 'Mint': '#a8dcc4', 'Orange': '#f08a2c', 'Purple': '#7b5bb5',
  'Teal': '#2a9d93', 'Natural': '#e3cfa8', 'Cream Mix': '#efe6d2', 'Bold Mix': '#e0603d'
};

JL.getProduct = function (id) {
  for (var i = 0; i < JL.PRODUCTS.length; i++) if (JL.PRODUCTS[i].id === id) return JL.PRODUCTS[i];
  return null;
};

/* Simple SVG "product photo" so the demo needs no image files. */
JL.productSVG = function (p, color) {
  var c = JL.COLOR_HEX[color || p.colors[0]] || '#ccc';
  var s = {
    tray: '<ellipse cx="100" cy="115" rx="70" ry="28" fill="' + c + '"/><ellipse cx="100" cy="108" rx="58" ry="20" fill="#fff" opacity=".35"/>',
    vase: '<path d="M80 40 h40 c-8 25 30 40 20 80 c-6 25 -60 25 -66 0 c-10 -40 28 -55 6 -80z" fill="' + c + '"/>',
    candles: '<rect x="45" y="80" width="28" height="60" rx="6" fill="' + c + '"/><rect x="86" y="60" width="28" height="80" rx="6" fill="' + c + '"/><rect x="127" y="95" width="28" height="45" rx="6" fill="' + c + '"/>',
    incense: '<path d="M30 125 q35 -30 70 0 t70 0 v12 h-140z" fill="' + c + '"/><line x1="100" y1="120" x2="125" y2="45" stroke="#6b5b45" stroke-width="3"/>',
    grip: '<circle cx="60" cy="100" r="22" fill="' + c + '"/><circle cx="100" cy="100" r="22" fill="' + c + '"/><circle cx="140" cy="100" r="22" fill="' + c + '"/>',
    key: '<circle cx="80" cy="70" r="18" fill="none" stroke="#999" stroke-width="5"/><path d="M90 85 q30 10 20 30 t20 30" stroke="' + c + '" stroke-width="16" fill="none" stroke-linecap="round"/>',
    planets: '<circle cx="55" cy="95" r="22" fill="#e9b44c"/><circle cx="105" cy="80" r="15" fill="#3b6fa8"/><circle cx="145" cy="105" r="18" fill="#c96e4b"/><circle cx="95" cy="125" r="9" fill="' + c + '"/>',
    gift: '<rect x="50" y="70" width="100" height="70" rx="6" fill="' + c + '"/><rect x="94" y="70" width="12" height="70" fill="#fff" opacity=".7"/><path d="M100 70 q-25 -30 -30 -5 M100 70 q25 -30 30 -5" stroke="#fff" stroke-width="6" fill="none"/>'
  }[p.shape] || '';
  return '<svg viewBox="0 0 200 170" role="img" aria-label="' + p.name + '"><rect width="200" height="170" fill="#faf7f1"/>' + s + '</svg>';
};

JL.money = function (n) {
  return 'LE ' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};
