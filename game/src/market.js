// The market: what the harvest basket is worth today, and the week's prices.
// Selling always uses the week's featured crop at double price, so the basket's
// value changes with the calendar — harvest on the right week pays double.

import { CROP_ORDER, CROPS, sellPrice } from './crops.js';
import { featuredOfWeek, weekOf } from './calendar.js';

/** How many vegetables sit in the harvest basket. */
export function basketCount(harvest) {
  return CROP_ORDER.reduce((sum, id) => sum + (harvest[id] ?? 0), 0);
}

/** What the whole basket sells for today, at the week's prices. */
export function basketValue(harvest, day) {
  const featured = featuredOfWeek(weekOf(day));
  return CROP_ORDER.reduce((sum, id) => sum + (harvest[id] ?? 0) * sellPrice(CROPS[id], featured), 0);
}

/** One line per crop in the basket, for the inventory panel. */
export function basketLines(harvest, day) {
  const featured = featuredOfWeek(weekOf(day));
  return CROP_ORDER.filter((id) => (harvest[id] ?? 0) > 0).map((id) => ({
    id, name: CROPS[id].short, count: harvest[id], price: sellPrice(CROPS[id], featured),
    featured: id === featured,
  }));
}

/** One line per seed in the pouch, for the inventory panel. */
export function seedLines(seeds) {
  return CROP_ORDER.map((id) => ({
    id, name: CROPS[id].short, count: seeds[id] ?? 0, price: CROPS[id].seedPrice, days: CROPS[id].days,
  }));
}
