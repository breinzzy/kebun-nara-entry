// Boot and the one loop: input is read every frame, the gardener moves in fixed
// 1/60 s steps, and the renderer paints what is there. The game moves between
// five screens: title, play, paused, the day-end debrief, and the Panen Raya
// festival on day 28.
//
// ?seed=N fixes the weather and the pests. ?shot=start|play|harvest|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { CROP_ORDER } from './crops.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_COIN, EVENT_HARVEST, EVENT_PLANT, EVENT_WATER, EVENT_WITHER, plotAt, plotRect } from './world.js';
import { ACTION_CONFIRM, ACTION_CYCLE_SEED, ACTION_END_DAY, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_DEBRIEF, SCREEN_FESTIVAL, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, ZONES } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

window.addEventListener('error', (event) => {
  window.__error = String(event.message || event.error || 'unknown error');
});

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  // Paint twice, synchronously: a screenshot tool may capture before the next
  // animation frame, and the frame must already be there when it does.
  renderer.draw(world.state, scene.screen, { best: scene.best, ledger: scene.ledger });
  renderer.draw(world.state, scene.screen, { best: scene.best, ledger: scene.ledger });
  window.__shotReady = true;
}

/** The bed nearest the gardener, for the Space key. */
function nearestPlot() {
  const p = world.state.player;
  let bestIndex = -1;
  let bestD = Infinity;
  for (let i = 0; i < world.state.plots.length; i += 1) {
    const rect = plotRect(i);
    const cx = rect.x + rect.w / 2;
    const cy = rect.y + rect.h / 2;
    const d = Math.hypot(cx - p.x, cy - p.y);
    if (d < bestD) { bestD = d; bestIndex = i; }
  }
  return bestIndex;
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let debriefLedger = null;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function playSound(events) {
    if (events & EVENT_PLANT) audio.plant();
    else if (events & EVENT_WATER) audio.water();
    else if (events & EVENT_HARVEST) audio.harvest();
    else if (events & EVENT_COIN) audio.coin();
    else if (events & EVENT_WITHER) audio.wither();
  }

  function startGame() {
    world.reset();
    screen = SCREEN_PLAY;
    announce('Berkebun! Cangkul bednya, tanam benih, siram tiap hari.');
  }

  function endDay() {
    audio.day();
    const result = world.endDay();
    debriefLedger = result.ledger;
    if (result.festival) {
      screen = SCREEN_FESTIVAL;
      if (world.state.coins > best) {
        best = world.state.coins;
        saveBest(best);
      }
      announce(`Panen Raya! Koin akhir ${world.state.coins}.`);
    } else {
      screen = SCREEN_DEBRIEF;
      announce(`Hari ${world.state.day - 1} selesai. Panen ${result.ledger.harvested}, terjual ${result.ledger.sold}.`);
    }
  }

  function handleClick(click) {
    if (click === null) return;
    audio.unlock();
    if (screen === SCREEN_TITLE || screen === SCREEN_FESTIVAL || screen === SCREEN_DEBRIEF) return;
    if (screen !== SCREEN_PLAY) return;
    // Zones first: tools, seeds, sell, end-day.
    for (const zone of ZONES.tools) {
      if (click.x >= zone.x && click.x < zone.x + zone.w && click.y >= zone.y && click.y < zone.y + zone.h) {
        world.state.selectedTool = zone.id;
        return;
      }
    }
    for (const zone of ZONES.seeds) {
      if (click.x >= zone.x && click.x < zone.x + zone.w && click.y >= zone.y && click.y < zone.y + zone.h) {
        world.state.selectedSeed = zone.id;
        world.state.selectedTool = 'benih';
        playSound(world.buySeed(zone.id));
        return;
      }
    }
    if (ZONES.sell && click.x >= ZONES.sell.x && click.x < ZONES.sell.x + ZONES.sell.w && click.y >= ZONES.sell.y && click.y < ZONES.sell.y + ZONES.sell.h) {
      playSound(world.sellHarvest());
      return;
    }
    if (ZONES.endDay && click.x >= ZONES.endDay.x && click.x < ZONES.endDay.x + ZONES.endDay.w && click.y >= ZONES.endDay.y && click.y < ZONES.endDay.y + ZONES.endDay.h) {
      endDay();
      return;
    }
    const index = plotAt(click.x, click.y);
    if (index >= 0) playSound(world.actOnPlot(index));
  }

  function handleActions() {
    const actions = input.takeActions();
    const toolKey = input.takeToolKey();
    if (toolKey !== null) world.state.selectedTool = toolKey;
    if (actions & ACTION_CYCLE_SEED) {
      const order = CROP_ORDER;
      const at = order.indexOf(world.state.selectedSeed);
      world.state.selectedSeed = order[(at + 1) % order.length];
      world.state.selectedTool = 'benih';
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Jeda.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Lanjut berkebun.');
      }
      return;
    }
    if (actions & ACTION_END_DAY && screen === SCREEN_PLAY) {
      endDay();
      return;
    }
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      if (screen === SCREEN_TITLE) startGame();
      else if (screen === SCREEN_DEBRIEF) screen = SCREEN_PLAY;
      else if (screen === SCREEN_FESTIVAL) {
        world.reset();
        screen = SCREEN_TITLE;
      } else if (screen === SCREEN_PLAY) {
        playSound(world.actOnPlot(nearestPlot()));
      }
    }
    handleClick(input.takeClick());
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      const dir = input.direction();
      while (accumulator >= STEP) {
        world.step(STEP, dir.x, dir.y);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, { best, ledger: debriefLedger ?? world.state.ledger });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Jeda.');
    }
  });

  announce('Kebun Nara. Tekan Spasi atau klik untuk mulai.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
