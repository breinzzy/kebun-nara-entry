// The game's rules and state, with no drawing and no browser in it: the beds,
// the crops in them, water and soil that carry between days, pests, withering,
// the seed and harvest inventories, the coins, and the 28-day campaign. step()
// moves the gardener; the day only advances when the player ends it, so a day
// ends cleanly with a ledger of what happened. Nothing here allocates after
// createWorld returns.

import { BEDS, CAMPAIGN, PEST, PLAYER, SEASON_BONUS, SOIL, WATER, WITHER_DRY_DAYS } from './config.js';
import { CROPS, sellPrice, stageOf } from './crops.js';
import { featuredOfWeek, makeForecast, seasonOf, weekOf } from './calendar.js';

/**
 * The rooftop in a shallow 3/4 view, like the reference photo: 6 columns x 4
 * rows of raised beds as rectangles on a roof that fills the frame, a real
 * parapet wall at the back, the city beyond it. Bed (col, row) top-left:
 *   x = GRID.x + col * 116, y = GRID.y + row * 78; bed 108x66.
 * plotRect returns the bed's rectangle so clicks and the nearest-bed search
 * keep working on the same numbers the renderer draws.
 */
export const GRID = { x: 296, y: 215, tw: 108, th: 66, sx: 116, sy: 78 };
/** The rooftop's walkable area on the 1280x720 field; render and input share it. */
export const GARDEN = { x: 240, y: 205, w: 800, h: 400 };

/** The centre of bed (col, row) on screen. */
export function bedCentre(col, row) {
  return { x: GRID.x + col * GRID.sx + GRID.tw / 2, y: GRID.y + row * GRID.sy + GRID.th / 2 };
}

/** The plot rectangle for bed `index` (0-23, row-major). */
export function plotRect(index) {
  const col = index % BEDS.cols;
  const row = Math.floor(index / BEDS.cols);
  return { x: GRID.x + col * GRID.sx, y: GRID.y + row * GRID.sy, w: GRID.tw, h: GRID.th };
}

/** Which bed, if any, the point (x, y) falls on (rectangular grid). */
export function plotAt(x, y) {
  const col = Math.floor((x - GRID.x) / GRID.sx);
  const row = Math.floor((y - GRID.y) / GRID.sy);
  if (col < 0 || col >= BEDS.cols || row < 0 || row >= BEDS.rows) return -1;
  if (x - (GRID.x + col * GRID.sx) > GRID.tw) return -1;
  if (y - (GRID.y + row * GRID.sy) > GRID.th) return -1;
  return row * BEDS.cols + col;
}

export const EVENT_PLANT = 1;
export const EVENT_WATER = 2;
export const EVENT_HARVEST = 4;
export const EVENT_COIN = 8;
export const EVENT_WITHER = 16;
export const EVENT_PEST = 32;
export const EVENT_DAY = 64;

export function createWorld(random) {
  const plots = [];
  for (let index = 0; index < BEDS.cols * BEDS.rows; index += 1) {
    plots.push({ tilled: false, cropId: null, growth: 0, water: 0, fertility: SOIL.start, dryDays: 0, pest: false, withered: false });
  }
  const seeds = { ...CAMPAIGN.startSeeds };
  const harvest = { kangkung: 0, wortel: 0, cabai: 0, tomat: 0, matahari: 0, labu: 0 };
  const player = { x: GARDEN.x + GARDEN.w / 2, y: GARDEN.y + GARDEN.h - 40, moving: false };
  const state = {
    plots, seeds, harvest, player,
    coins: CAMPAIGN.startCoins,
    day: 1,
    forecast: makeForecast(random),
    selectedTool: 'siram',
    selectedSeed: 'kangkung',
    festival: false,
    ledger: freshLedger(),
    totals: { planted: 0, watered: 0, harvested: 0, earned: 0, sold: 0, withered: 0 },
  };

  function freshLedger() {
    return { planted: 0, watered: 0, harvested: 0, sold: 0, earned: 0, withered: 0, pests: 0 };
  }

  function reset() {
    for (const plot of plots) {
      plot.tilled = false; plot.cropId = null; plot.growth = 0; plot.water = 0;
      plot.fertility = SOIL.start; plot.dryDays = 0; plot.pest = false; plot.withered = false;
    }
    Object.assign(seeds, CAMPAIGN.startSeeds);
    for (const id of Object.keys(harvest)) harvest[id] = 0;
    state.coins = CAMPAIGN.startCoins;
    state.day = 1;
    state.forecast = makeForecast(random);
    state.selectedTool = 'siram';
    state.selectedSeed = 'kangkung';
    state.festival = false;
    state.ledger = freshLedger();
    state.totals = { planted: 0, watered: 0, harvested: 0, earned: 0, sold: 0, withered: 0 };
    player.x = GARDEN.x + GARDEN.w / 2;
    player.y = GARDEN.y + GARDEN.h - 40;
  }

  function cropOf(plot) {
    return plot.cropId === null ? null : CROPS[plot.cropId];
  }

  function isReady(plot) {
    const crop = cropOf(plot);
    return crop !== null && !plot.withered && plot.growth >= crop.days;
  }

  function tillPlot(index) {
    const plot = plots[index];
    if (plot.tilled && !plot.withered) return 0;
    plot.tilled = true;
    plot.withered = false;
    plot.cropId = null;
    plot.growth = 0;
    plot.dryDays = 0;
    plot.pest = false;
    if (plot.water < 20) plot.water = 20;
    return EVENT_PLANT;
  }

  function plantPlot(index) {
    const plot = plots[index];
    const seedId = state.selectedSeed;
    if (!plot.tilled || plot.cropId !== null || plot.withered) return 0;
    if ((seeds[seedId] ?? 0) <= 0) return 0;
    seeds[seedId] -= 1;
    plot.cropId = seedId;
    plot.growth = 0;
    plot.dryDays = 0;
    state.ledger.planted += 1;
    state.totals.planted += 1;
    return EVENT_PLANT;
  }

  function waterPlot(index) {
    const plot = plots[index];
    if (!plot.tilled) return 0;
    if (plot.water >= WATER.max) return 0;
    plot.water = Math.min(WATER.max, plot.water + WATER.waterCanAdds);
    state.ledger.watered += 1;
    state.totals.watered += 1;
    return EVENT_WATER;
  }

  function harvestPlot(index) {
    const plot = plots[index];
    if (!isReady(plot)) return 0;
    harvest[plot.cropId] += 1;
    plot.fertility = Math.max(0, plot.fertility - SOIL.perHarvest);
    plot.cropId = null;
    plot.growth = 0;
    plot.dryDays = 0;
    state.ledger.harvested += 1;
    state.totals.harvested += 1;
    return EVENT_HARVEST;
  }

  function compostPlot(index) {
    const plot = plots[index];
    if (!plot.tilled || state.coins < SOIL.compostPrice) return 0;
    if (plot.fertility >= SOIL.max) return 0;
    state.coins -= SOIL.compostPrice;
    plot.fertility = Math.min(SOIL.max, plot.fertility + SOIL.compostRestores);
    return EVENT_COIN;
  }

  function shooPest(index) {
    const plot = plots[index];
    if (!plot.pest) return 0;
    plot.pest = false;
    return EVENT_PLANT;
  }

  /** Use the selected tool on a bed: pest first, then the tool's own job. */
  function actOnPlot(index) {
    if (index < 0 || index >= plots.length) return 0;
    const plot = plots[index];
    if (plot.pest && state.selectedTool !== 'panen') return shooPest(index);
    if (state.selectedTool === 'cangkul') {
      // Hoe on a healthy tilled bed spreads compost instead of re-tilling.
      if (plot.tilled && !plot.withered) return compostPlot(index);
      return tillPlot(index);
    }
    if (state.selectedTool === 'benih') return plantPlot(index);
    if (state.selectedTool === 'siram') return waterPlot(index);
    if (state.selectedTool === 'panen') return harvestPlot(index);
    return 0;
  }

  /** Sell the whole harvest basket at the week's prices; returns coins earned. */
  function sellHarvest() {
    const featured = featuredOfWeek(weekOf(state.day));
    let earned = 0;
    let sold = 0;
    for (const id of Object.keys(harvest)) {
      const count = harvest[id];
      if (count === 0) continue;
      earned += count * sellPrice(CROPS[id], featured);
      sold += count;
      harvest[id] = 0;
    }
    if (sold === 0) return 0;
    state.coins += earned;
    state.ledger.sold += sold;
    state.ledger.earned += earned;
    state.totals.sold += sold;
    state.totals.earned += earned;
    return EVENT_COIN;
  }

  function buySeed(id) {
    const crop = CROPS[id];
    if (state.coins < crop.seedPrice) return 0;
    state.coins -= crop.seedPrice;
    seeds[id] = (seeds[id] ?? 0) + 1;
    return EVENT_COIN;
  }

  /**
   * End the day: rain waters the beds, watered crops grow, dry crops wilt, pests
   * eat, soil dries. Returns the day's ledger and whether the festival arrived.
   */
  function endDay() {
    const season = seasonOf(state.day);
    const raining = state.forecast[state.day - 1] === 'hujan';
    let events = EVENT_DAY;
    for (const plot of plots) {
      if (!plot.tilled) continue;
      if (raining) plot.water = WATER.rainSets;
      const crop = cropOf(plot);
      if (crop !== null && !plot.withered) {
        if (plot.pest) {
          plot.growth = Math.max(0, plot.growth - PEST.eatsGrowth);
          plot.pest = false;
          state.ledger.pests += 1;
          events |= EVENT_PEST;
        }
        if (plot.water >= WATER.needToGrow) {
          plot.growth += plot.fertility < SOIL.lowBelow ? SOIL.lowGrowth : 1;
          plot.dryDays = 0;
        } else {
          plot.dryDays += 1;
          if (plot.dryDays >= WITHER_DRY_DAYS) {
            plot.withered = true;
            state.ledger.withered += 1;
            state.totals.withered += 1;
            events |= EVENT_WITHER;
          }
        }
      }
      plot.water = Math.max(0, plot.water - season.dryPerDay);
      if (crop !== null && !plot.withered && !plot.pest && random() < PEST.dailyChance) plot.pest = true;
    }
    const ledger = state.ledger;
    state.day += 1;
    state.ledger = freshLedger();
    if (state.day > CAMPAIGN.days) state.festival = true;
    return { ledger, festival: state.festival, events };
  }

  /** Move the gardener one fixed step toward the held direction, inside the garden paths. */
  function step(dt, dx, dy) {
    const len = Math.hypot(dx, dy);
    player.moving = len > 0;
    if (len === 0) return;
    const nx = player.x + (dx / len) * PLAYER.speed * dt;
    const ny = player.y + (dy / len) * PLAYER.speed * dt;
    player.x = Math.min(GARDEN.x + GARDEN.w - 10, Math.max(GARDEN.x, nx));
    player.y = Math.min(GARDEN.y + GARDEN.h - 12, Math.max(GARDEN.y - 6, ny));
  }

  function stageOfPlot(plot) {
    const crop = cropOf(plot);
    if (crop === null) return -1;
    return stageOf(crop, plot.growth);
  }

  reset();
  return {
    state, reset, step, actOnPlot, tillPlot, plantPlot, waterPlot, harvestPlot,
    compostPlot, shooPest, sellHarvest, buySeed, endDay, isReady, cropOf, stageOfPlot,
  };
}
