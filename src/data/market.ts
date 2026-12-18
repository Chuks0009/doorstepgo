/* =====================================================================
   MARKETPLACE CATALOGUE
   ---------------------------------------------------------------------
   Everyday Nigerian groceries and provisions, priced for Awka markets.
   Prices are guide prices — update them here as market prices move.
   The team confirms the final total before the customer pays.
   ===================================================================== */
import type { MarketOrder, MarketOrderStatus, MarketProduct } from '@/types';

export const marketCategories = [
  { id: 'staples', name: 'Grains & staples', emoji: '🍚', blurb: 'Rice, beans, garri, pasta, swallow' },
  { id: 'tubers', name: 'Yam & tubers', emoji: '🍠', blurb: 'Yam, plantain, potatoes, cocoyam' },
  { id: 'veg', name: 'Vegetables', emoji: '🥬', blurb: 'Tomatoes, pepper, onions, leaves' },
  { id: 'fruits', name: 'Fruits', emoji: '🍍', blurb: 'Fresh fruits from the market' },
  { id: 'protein', name: 'Meat, fish & eggs', emoji: '🍗', blurb: 'Chicken, beef, stockfish, eggs' },
  { id: 'soup', name: 'Soup & spices', emoji: '🌶️', blurb: 'Egusi, ogbono, oils, seasoning' },
  { id: 'beverages', name: 'Beverages', emoji: '☕', blurb: 'Milo, milk, tea, malt, drinks, water' },
  { id: 'provisions', name: 'Provisions & snacks', emoji: '🍪', blurb: 'Noodles, bread, biscuits, spreads' },
  { id: 'household', name: 'Household', emoji: '🧼', blurb: 'Detergent, soap, tissue, cleaning' },
  { id: 'care', name: 'Personal care', emoji: '🪥', blurb: 'Toiletries and personal care' },
] as const;

export type MarketCategoryId = (typeof marketCategories)[number]['id'];

const p = (id: string, category: MarketCategoryId, name: string, unit: string, price: number, emoji: string, tag?: string): MarketProduct => ({ id, category, name, unit, price, emoji, tag });

export const marketProducts: MarketProduct[] = [
  /* Grains & staples */
  p('rice-50', 'staples', 'Foreign parboiled rice', '50kg bag', 82000, '🍚', 'Popular'),
  p('rice-10', 'staples', 'Parboiled rice', '10kg bag', 17500, '🍚'),
  p('rice-paint', 'staples', 'Rice', 'Paint bucket', 7500, '🍚'),
  p('ofada', 'staples', 'Local (Abakaliki) rice', 'Paint bucket', 6000, '🍚'),
  p('beans-oloyin', 'staples', 'Beans (Oloyin / honey)', 'Paint bucket', 8500, '🫘'),
  p('beans-brown', 'staples', 'Brown beans', 'Paint bucket', 7000, '🫘'),
  p('garri-white', 'staples', 'White garri', 'Paint bucket', 3500, '🥣', 'Student fave'),
  p('garri-yellow', 'staples', 'Yellow garri (Ijebu)', 'Paint bucket', 4000, '🥣'),
  p('semo', 'staples', 'Semovita', '1kg pack', 1900, '🌾'),
  p('semo-5', 'staples', 'Semovita', '5kg bag', 9000, '🌾'),
  p('poundo', 'staples', 'Poundo yam flour', '1.8kg pack', 5500, '🌾'),
  p('wheat', 'staples', 'Wheat meal', '1kg pack', 2200, '🌾'),
  p('spaghetti', 'staples', 'Spaghetti', '500g pack', 1100, '🍝'),
  p('spaghetti-carton', 'staples', 'Spaghetti', 'Carton (20 packs)', 21000, '🍝'),
  p('macaroni', 'staples', 'Macaroni', '500g pack', 1100, '🍝'),
  p('oats', 'staples', 'Quaker oats', '500g tin', 3800, '🥣'),
  p('custard', 'staples', 'Custard powder', '400g tin', 3200, '🥣'),
  p('akamu', 'staples', 'Akamu / pap', 'Medium wrap', 1000, '🥣'),

  /* Yam & tubers */
  p('yam-medium', 'tubers', 'Yam (Abuja yam)', 'Medium tuber', 3500, '🍠', 'Popular'),
  p('yam-big', 'tubers', 'Yam (Abuja yam)', 'Big tuber', 6000, '🍠'),
  p('yam-5', 'tubers', 'Yam', 'Set of 5 medium', 16500, '🍠'),
  p('plantain-unripe', 'tubers', 'Unripe plantain', 'Bunch of 6–8', 4000, '🍌'),
  p('plantain-ripe', 'tubers', 'Ripe plantain', 'Bunch of 6–8', 4500, '🍌'),
  p('potato-sweet', 'tubers', 'Sweet potatoes', 'Small basket', 3000, '🍠'),
  p('potato-irish', 'tubers', 'Irish potatoes', 'Small basket', 4500, '🥔'),
  p('cocoyam', 'tubers', 'Cocoyam (ede)', 'Small basket', 3000, '🥔'),
  p('cassava', 'tubers', 'Cassava (fresh)', 'Small basket', 2500, '🥔'),

  /* Vegetables */
  p('tomato-paint', 'veg', 'Fresh tomatoes', 'Paint bucket', 6000, '🍅', 'Fresh'),
  p('tomato-small', 'veg', 'Fresh tomatoes', 'Small bowl', 1500, '🍅'),
  p('pepper-rodo', 'veg', 'Scotch bonnet pepper (ose oyibo)', 'Small bowl', 1500, '🌶️'),
  p('pepper-tatashe', 'veg', 'Tatashe / bell pepper', 'Small bowl', 1500, '🫑'),
  p('onion', 'veg', 'Onions', 'Small bowl', 1500, '🧅'),
  p('onion-bag', 'veg', 'Onions', 'Half bag', 18000, '🧅'),
  p('ugu', 'veg', 'Ugu (pumpkin leaves)', 'Bunch', 500, '🥬'),
  p('bitterleaf', 'veg', 'Bitterleaf (washed)', 'Wrap', 700, '🥬'),
  p('okazi', 'veg', 'Okazi / afang leaves (sliced)', 'Wrap', 500, '🌿'),
  p('uziza', 'veg', 'Uziza leaves', 'Bunch', 300, '🌿'),
  p('utazi', 'veg', 'Utazi leaves', 'Bunch', 300, '🌿'),
  p('scent', 'veg', 'Scent leaf (nchanwu)', 'Bunch', 300, '🌿'),
  p('waterleaf', 'veg', 'Waterleaf', 'Bunch', 400, '🥬'),
  p('okra', 'veg', 'Okra', 'Small bowl', 1200, '🥒'),
  p('garden-egg', 'veg', 'Garden egg (anara)', 'Small bowl', 1500, '🍆'),
  p('cabbage', 'veg', 'Cabbage', 'Head', 1500, '🥬'),
  p('carrot', 'veg', 'Carrots', 'Bundle', 1000, '🥕'),
  p('cucumber', 'veg', 'Cucumber', '3 pieces', 1000, '🥒'),
  p('green-beans', 'veg', 'Green beans', 'Bundle', 800, '🫛'),
  p('garlic-ginger', 'veg', 'Garlic & ginger', 'Small pack', 800, '🧄'),

  /* Fruits */
  p('watermelon', 'fruits', 'Watermelon', 'Medium', 3000, '🍉'),
  p('pineapple', 'fruits', 'Pineapple', 'Medium', 1500, '🍍'),
  p('orange', 'fruits', 'Sweet oranges', '10 pieces', 1500, '🍊'),
  p('banana', 'fruits', 'Bananas', 'Bunch', 1500, '🍌'),
  p('avocado', 'fruits', 'Avocado (pear)', '3 pieces', 1500, '🥑'),
  p('pawpaw', 'fruits', 'Pawpaw', 'Medium', 1500, '🍈'),
  p('apple', 'fruits', 'Apples', '4 pieces', 2000, '🍎'),
  p('udara', 'fruits', 'Udara (African star apple)', '10 pieces', 1500, '🟠'),
  p('coconut', 'fruits', 'Coconut', '2 pieces', 1200, '🥥'),
  p('tigernut', 'fruits', 'Tiger nuts (aki Hausa)', 'Cup', 700, '🥜'),

  /* Meat, fish & eggs */
  p('chicken-whole', 'protein', 'Whole chicken (frozen)', '1 bird (~1.5kg)', 9500, '🍗', 'Popular'),
  p('chicken-parts', 'protein', 'Chicken laps', '1kg', 6500, '🍗'),
  p('turkey', 'protein', 'Turkey wings', '1kg', 9000, '🦃'),
  p('beef', 'protein', 'Beef (cow meat)', '1kg', 8000, '🥩'),
  p('goat', 'protein', 'Goat meat', '1kg', 10000, '🥩'),
  p('kpomo', 'protein', 'Kpomo (cow skin)', 'Wrap', 1500, '🥩'),
  p('shaki', 'protein', 'Shaki (tripe)', 'Wrap', 2000, '🥩'),
  p('titus', 'protein', 'Titus / mackerel (frozen)', '1kg', 6000, '🐟'),
  p('croaker', 'protein', 'Croaker fish (frozen)', '1kg', 7500, '🐟'),
  p('catfish', 'protein', 'Fresh catfish', '1kg', 5500, '🐟'),
  p('stockfish', 'protein', 'Stockfish (okporoko)', 'Medium head', 6000, '🐟'),
  p('dry-fish', 'protein', 'Dried fish', 'Medium wrap', 3000, '🐟'),
  p('crayfish', 'protein', 'Ground crayfish', 'Cup', 2000, '🦐'),
  p('eggs-crate', 'protein', 'Eggs', 'Crate (30)', 5800, '🥚', 'Popular'),
  p('eggs-half', 'protein', 'Eggs', 'Half crate (15)', 3000, '🥚'),
  p('snail', 'protein', 'Snails', '5 big', 5000, '🐌'),

  /* Soup & spices */
  p('egusi', 'soup', 'Egusi (ground)', 'Cup', 1500, '🥣'),
  p('ogbono', 'soup', 'Ogbono (ground)', 'Cup', 2000, '🥣'),
  p('palm-oil-1', 'soup', 'Palm oil', '1 litre', 2800, '🛢️'),
  p('palm-oil-4', 'soup', 'Palm oil', '4 litres', 10500, '🛢️'),
  p('veg-oil-1', 'soup', 'Vegetable / groundnut oil', '1 litre', 3200, '🫙'),
  p('veg-oil-3', 'soup', 'Vegetable / groundnut oil', '3 litres', 9000, '🫙'),
  p('maggi', 'soup', 'Seasoning cubes', 'Pack (100 cubes)', 1800, '🧂'),
  p('knorr', 'soup', 'Chicken seasoning cubes', 'Pack (50 cubes)', 1700, '🧂'),
  p('salt', 'soup', 'Table salt', '500g pack', 400, '🧂'),
  p('curry-thyme', 'soup', 'Curry & thyme', 'Pair', 800, '🌿'),
  p('tomato-paste', 'soup', 'Tomato paste', '400g tin', 1500, '🥫'),
  p('tomato-sachet', 'soup', 'Tomato paste sachets', 'Pack of 10', 1600, '🥫'),
  p('ogiri', 'soup', 'Ogiri', 'Pack of 5', 500, '🫙'),
  p('ehuru', 'soup', 'Ehuru (calabash nutmeg)', 'Small pack', 500, '🌰'),
  p('uda', 'soup', 'Uda / uziza seeds', 'Small pack', 500, '🌰'),
  p('ofe-thickener', 'soup', 'Achi / ofor (soup thickener)', 'Cup', 800, '🥣'),
  p('okpei', 'soup', 'Okpei / iru', 'Wrap', 500, '🫘'),
  p('pepper-dry', 'soup', 'Dry pepper (ground)', 'Cup', 800, '🌶️'),
  p('peppersoup-spice', 'soup', 'Pepper soup spice', 'Pack', 700, '🌿'),
  p('groundnut-paste', 'soup', 'Groundnut paste', 'Cup', 1200, '🥜'),

  /* Beverages */
  p('milo-500', 'beverages', 'Milo', '500g refill', 4300, '☕', 'Popular'),
  p('bournvita-500', 'beverages', 'Bournvita', '500g refill', 4000, '☕'),
  p('peak-tin', 'beverages', 'Peak evaporated milk', 'Tin', 750, '🥛'),
  p('peak-powder', 'beverages', 'Peak powdered milk', '400g refill', 5200, '🥛'),
  p('dano', 'beverages', 'Dano full cream milk', '400g refill', 4500, '🥛'),
  p('lipton', 'beverages', 'Lipton tea', '50 bags', 2200, '🍵'),
  p('nescafe', 'beverages', 'Nescafé classic', '50g jar', 2500, '☕'),
  p('golden-morn', 'beverages', 'Golden Morn', '900g pack', 4800, '🥣'),
  p('coke-pack', 'beverages', 'Coca-Cola 50cl', 'Pack of 12', 5400, '🥤'),
  p('fanta-pack', 'beverages', 'Fanta / Sprite 50cl', 'Pack of 12', 5400, '🥤'),
  p('malt', 'beverages', 'Malt drink (can)', 'Pack of 6', 4500, '🥤'),
  p('juice', 'beverages', 'Fruit juice', '1 litre', 2200, '🧃'),
  p('yoghurt', 'beverages', 'Yoghurt', '1 litre', 2800, '🥛'),
  p('water-pack', 'beverages', 'Bottled water 75cl', 'Pack of 12', 2400, '💧', 'Popular'),
  p('pure-water', 'beverages', 'Sachet (pure) water', 'Bag of 20', 400, '💧'),
  p('zobo', 'beverages', 'Zobo drink', '1 litre bottle', 1200, '🍷'),
  p('energy', 'beverages', 'Energy drink', 'Pack of 6', 4200, '⚡'),

  /* Provisions & snacks */
  p('noodles-carton', 'provisions', 'Instant noodles (70g)', 'Carton (40)', 11000, '🍜', 'Student fave'),
  p('noodles-5', 'provisions', 'Instant noodles (70g)', '5 packs', 1500, '🍜'),
  p('bread', 'provisions', 'Sliced bread', 'Big loaf', 1800, '🍞'),
  p('sugar', 'provisions', 'Cube sugar', 'Box', 1200, '🍬'),
  p('sugar-granulated', 'provisions', 'Granulated sugar', '1kg', 1800, '🍬'),
  p('sardine', 'provisions', 'Sardines', 'Tin', 1200, '🐟'),
  p('geisha', 'provisions', 'Mackerel in tomato sauce', 'Tin', 1300, '🐟'),
  p('corned-beef', 'provisions', 'Corned beef', 'Tin', 2800, '🥫'),
  p('baked-beans', 'provisions', 'Baked beans', 'Tin', 1200, '🥫'),
  p('mayo', 'provisions', 'Mayonnaise', '443ml jar', 3500, '🫙'),
  p('butter', 'provisions', 'Butter / margarine', '450g tub', 2800, '🧈'),
  p('peanut-butter', 'provisions', 'Peanut butter', '340g jar', 3000, '🥜'),
  p('biscuits', 'provisions', 'Cabin biscuits', 'Pack', 800, '🍪'),
  p('digestive', 'provisions', 'Digestive biscuits', 'Pack', 1500, '🍪'),
  p('plantain-chips', 'provisions', 'Plantain chips', '5 packs', 1500, '🍌'),
  p('chin-chin', 'provisions', 'Chin chin', 'Medium jar', 2000, '🍘'),
  p('groundnuts', 'provisions', 'Roasted groundnuts', 'Cup', 700, '🥜'),
  p('popcorn', 'provisions', 'Popcorn', '5 packs', 1000, '🍿'),
  p('cornflakes', 'provisions', 'Cornflakes', '500g box', 3500, '🥣'),

  /* Household */
  p('detergent', 'household', 'Washing detergent', '900g pack', 2500, '🧺'),
  p('bar-soap', 'household', 'Bar (laundry) soap', '2 bars', 1000, '🧼'),
  p('dish-liquid', 'household', 'Dishwashing liquid', '500ml', 1300, '🧽'),
  p('tissue', 'household', 'Toilet roll', 'Pack of 10', 3500, '🧻'),
  p('bleach', 'household', 'Bleach', '1 litre', 1500, '🧴'),
  p('insecticide', 'household', 'Insecticide spray', '300ml', 2800, '🪲'),
  p('matches', 'household', 'Matches', 'Pack of 10', 300, '🔥'),
  p('candles', 'household', 'Candles', 'Pack of 6', 1200, '🕯️'),
  p('nylon', 'household', 'Waste bin bags', 'Roll', 1000, '🗑️'),
  p('sponge', 'household', 'Sponge & scrubber', 'Set', 600, '🧽'),
  p('gas-refill', 'household', 'Cooking gas refill', '5kg', 7500, '🔥', 'Refill'),

  /* Personal care */
  p('toothpaste', 'care', 'Toothpaste', 'Big tube', 1500, '🪥'),
  p('toothbrush', 'care', 'Toothbrush', '2 pack', 800, '🪥'),
  p('bathing-soap', 'care', 'Bathing soap', '3 bars', 1500, '🧼'),
  p('body-cream', 'care', 'Body lotion', '400ml', 3500, '🧴'),
  p('deodorant', 'care', 'Roll-on deodorant', '50ml', 2000, '🧴'),
  p('sanitary', 'care', 'Sanitary pads', 'Pack', 1200, '🩷'),
  p('shampoo', 'care', 'Shampoo', '400ml', 2800, '🧴'),
  p('sanitizer', 'care', 'Hand sanitizer', '250ml', 1200, '🧴'),
];

export const findProduct = (id?: string) => marketProducts.find((x) => x.id === id);

/* ---------- Delivery & order lifecycle ---------- */

/** Delivery fee by Awka area id (see config/locations.ts). Anything else uses the default. */
export const marketDeliveryFees: Record<string, number> = { ifite: 800, unizik: 800, 'temp-site': 1000 };
export let MARKET_DEFAULT_DELIVERY_FEE = 1500;
export const marketDeliveryFee = (areaId?: string) => (areaId ? marketDeliveryFees[areaId] ?? MARKET_DEFAULT_DELIVERY_FEE : MARKET_DEFAULT_DELIVERY_FEE);
export let MARKET_MIN_ORDER = 2000;
/** Used by the admin price editor (services/priceSettings.ts). ES module bindings update everywhere they are imported. */
export function setMarketLimits(next: { defaultFee?: number; minOrder?: number }) {
  if (next.defaultFee !== undefined) MARKET_DEFAULT_DELIVERY_FEE = next.defaultFee;
  if (next.minOrder !== undefined) MARKET_MIN_ORDER = next.minOrder;
}

export const deliveryWindows = ['As soon as possible', 'Today, morning (8am – 12pm)', 'Today, afternoon (12pm – 4pm)', 'Today, evening (4pm – 8pm)', 'Tomorrow, morning', 'Tomorrow, afternoon', 'Tomorrow, evening'];

/** The happy path, in order. `cancelled` is handled separately. */
export const marketStages: { key: Exclude<MarketOrderStatus, 'cancelled'>; label: string; customer: string; admin: string }[] = [
  { key: 'placed', label: 'Order placed', customer: 'We’ve received your list. Our team is checking prices and availability.', admin: 'Order placed' },
  { key: 'confirmed', label: 'Confirmed — awaiting payment', customer: 'Your order is confirmed. Pay the total shown and we’ll start shopping.', admin: 'Confirm order' },
  { key: 'paid', label: 'Payment received', customer: 'Payment received, thank you! Your order is next in line.', admin: 'Mark as paid' },
  { key: 'packing', label: 'Shopping & packing', customer: 'We’re at the market buying and packing your items.', admin: 'Start shopping' },
  { key: 'out_for_delivery', label: 'Out for delivery', customer: 'Your rider is on the way to your address.', admin: 'Send out for delivery' },
  { key: 'delivered', label: 'Delivered', customer: 'Delivered to your doorstep. Enjoy!', admin: 'Mark delivered' },
];

export const marketStageIndex = (s: MarketOrderStatus) => marketStages.findIndex((x) => x.key === s);

export const lastEvent = (o: MarketOrder) => o.history[o.history.length - 1];
export const marketStatusLabel = (s: MarketOrderStatus) => (s === 'cancelled' ? 'Cancelled' : marketStages.find((x) => x.key === s)?.label ?? s);

/** Soft tile colour per aisle. */
export const aisleTone: Record<string, string> = {
  staples: 'from-amber-50 to-amber-100/70',
  tubers: 'from-orange-50 to-orange-100/70',
  veg: 'from-green-50 to-green-100/70',
  fruits: 'from-yellow-50 to-yellow-100/70',
  protein: 'from-rose-50 to-rose-100/70',
  soup: 'from-red-50 to-orange-100/70',
  beverages: 'from-sky-50 to-sky-100/70',
  provisions: 'from-violet-50 to-violet-100/70',
  household: 'from-teal-50 to-teal-100/70',
  care: 'from-pink-50 to-pink-100/70',
};
