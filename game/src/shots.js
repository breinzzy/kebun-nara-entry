// The screenshot scenes behind ?shot=start|play|harvest|end. Each one plays the
// real rules forward from a fresh world for a fixed number of days, steered by a
// scripted gardener (till every bed, plant the week's plan, water everything,
// harvest what's ready, sell the basket, end the day), so the frame is what a
// real game looks like and the same seed always gives the same frame. Crops are
// planted on staggered days, so the cover shows beds at every stage at once:
// sprouts, young plants, mature plants and ready harvests side by side.

import { CAMPAIGN } from './config.js';
import { CROP_ORDER } from './crops.js';
import { GARDEN } from './world.js';
import { SCREEN_DEBRIEF, SCREEN_FESTIVAL, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const SEED = 7;

/** Morning shopping: top the pouch up to 4 of each crop while coins allow. */
function buySeeds(world) {
  const state = world.state;
  const plan = ['kangkung', 'wortel', 'cabai', 'tomat', 'matahari', 'labu'];
  for (const id of plan) {
    if (state.coins > 40 && (state.seeds[id] ?? 0) < 4) world.buySeed(id);
  }
}

/** Plant `count` empty beds with `cropId`, in bed order. */
function plantSome(world, cropId, count) {
  const state = world.state;
  let left = count;
  for (let i = 0; i < state.plots.length && left > 0; i += 1) {
    const plot = state.plots[i];
    if (plot.tilled && plot.cropId === null && !plot.withered) {
      state.selectedSeed = cropId;
      if (world.plantPlot(i)) left -= 1;
    }
  }
}

/** One full day of scripted gardening. `plan` is the day's planting list. */
function gardenDay(world, plan, keepHarvest) {
  const state = world.state;
  buySeeds(world);
  state.selectedTool = 'cangkul';
  for (let i = 0; i < state.plots.length; i += 1) world.tillPlot(i);
  state.selectedTool = 'benih';
  for (const [cropId, count] of plan) plantSome(world, cropId, count);
  state.selectedTool = 'siram';
  for (let i = 0; i < state.plots.length; i += 1) world.waterPlot(i);
  if (!keepHarvest) {
    state.selectedTool = 'panen';
    for (let i = 0; i < state.plots.length; i += 1) world.harvestPlot(i);
    world.sellHarvest();
  }
  state.selectedTool = 'siram';
  return world.endDay();
}

/** The week's planting plan, staggered so stages spread across the beds. */
function planForDay(day) {
  if (day === 1) return [['kangkung', 4], ['wortel', 4]];
  if (day === 2) return [['cabai', 4], ['tomat', 2]];
  if (day === 3) return [['matahari', 3], ['labu', 2]];
  if (day === 4) return [['kangkung', 4]];
  if (day === 5) return [['labu', 4], ['wortel', 2]];
  if (day === 6) return [['matahari', 4]];
  if (day === 7) return [['tomat', 4]];
  if (day === 8) return [['cabai', 4]];
  if (day === 9) return [['wortel', 4], ['kangkung', 2]];
  if (day === 10) return [['kangkung', 4]];
  if (day === 11) return [['tomat', 2], ['cabai', 2]];
  if (day === 12) return [['labu', 2]];
  if (day <= 16) return [['kangkung', 3], ['wortel', 3]];
  if (day <= 20) return [['tomat', 3], ['cabai', 3]];
  if (day <= 24) return [['labu', 3], ['matahari', 3]];
  return [['kangkung', 4], ['wortel', 2]];
}

/** Harvest `count` ready beds into the basket without selling, so the shot shows a full harvest inventory. */
function harvestSome(world, count) {
  const state = world.state;
  let left = count;
  state.selectedTool = 'panen';
  for (let i = 0; i < state.plots.length && left > 0; i += 1) {
    if (world.harvestPlot(i)) left -= 1;
  }
  state.selectedTool = 'siram';
}

/** Put Nara in the garden's middle path, watering can in hand. */
function placeNara(world, x, y) {
  world.state.player.x = x ?? GARDEN.x + GARDEN.w / 2;
  world.state.player.y = y ?? GARDEN.y + GARDEN.h - 40;
  world.state.selectedTool = 'siram';
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the
 * ledger to show. Names: start (title), play (cover), harvest, end (festival).
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'end') {
    for (let day = 1; day <= CAMPAIGN.days; day += 1) gardenDay(world, planForDay(day), false);
    placeNara(world);
    return { screen: SCREEN_FESTIVAL, best: world.state.coins, ledger: world.state.ledger };
  }
  if (name === 'harvest') {
    for (let day = 1; day <= 18; day += 1) gardenDay(world, planForDay(day), false);
    // Day 19 morning: water everything, sow fast crops on the empty beds,
    // leave the ripe beds standing.
    gardenDay(world, [['kangkung', 2]], true);
    world.state.day = 19;
    plantSome(world, 'kangkung', 4);
    plantSome(world, 'wortel', 2);
    harvestSome(world, 5);
    placeNara(world);
    return { screen: SCREEN_PLAY, best: world.state.coins, ledger: world.state.ledger };
  }
  if (name === 'play') {
    for (let day = 1; day <= 11; day += 1) gardenDay(world, planForDay(day), false);
    // Day 12 morning: sow fast crops on the empty beds, water, don't harvest
    // yet — every stage on show.
    const state = world.state;
    state.selectedTool = 'benih';
    plantSome(world, 'kangkung', 3);
    plantSome(world, 'wortel', 2);
    state.selectedTool = 'siram';
    for (let i = 0; i < state.plots.length; i += 1) world.waterPlot(i);
    harvestSome(world, 4);
    placeNara(world);
    return { screen: SCREEN_PLAY, best: world.state.coins, ledger: world.state.ledger };
  }
  // start: two days in, a young garden behind the title panel.
  gardenDay(world, planForDay(1), false);
  gardenDay(world, planForDay(2), false);
  placeNara(world);
  return { screen: SCREEN_TITLE, best: 0, ledger: world.state.ledger };
}
