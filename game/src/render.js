// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred, the margin filled
// with the backdrop colour. The beds are the hero: every crop is recognisable
// at every stage, the watering can is in Nara's hand, the seed pouch and the
// harvest basket flank the garden, and the season's calendar runs along the
// bottom. Canvas shapes and text only — no image files, no network.

import { CAMPAIGN, FONT, PALETTE, SOIL, TOOL_NAMES, TOOLS, WATER } from './config.js';
import { CROPS, CROP_ORDER, STAGE_NAMES } from './crops.js';
import { WEATHER_ICONS, WEATHER_NAMES, featuredOfWeek, seasonOf, weekOf } from './calendar.js';
import { plotRect } from './world.js';
import { basketCount, basketLines, basketValue, seedLines } from './market.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_DEBRIEF = 'debrief';
export const SCREEN_FESTIVAL = 'festival';

const FIELD = { width: 1280, height: 720 };
const TOPBAR = { h: 56 };
const LEFT = { x: 8, w: 198 };
const RIGHT = { x: 1074, w: 198 };
const BOTTOM = { y: 648, h: 64 };

/** Clickable zones the loop reads back: seeds, tools, sell, end-day, compost. */
export const ZONES = { seeds: [], tools: [], sell: null, endDay: null, compost: null };

function cachedLabel(prefix) {
  let value = null;
  let text = '';
  return function label(next) {
    if (next !== value) { value = next; text = prefix + next; }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const coinsLabel = cachedLabel('');
  const dayLabel = cachedLabel('');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = size + (weight || '');
    if (!fonts.has(key)) fonts.set(key, `${weight ? 'bold ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  function circle(x, y, r) {
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fill();
  }

  function drawSky(state) {
    const grad = context.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, PALETTE.skyTop);
    grad.addColorStop(0.55, PALETTE.skyMid);
    grad.addColorStop(1, PALETTE.skyBot);
    context.fillStyle = grad;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // The low sun and the hills behind the garden.
    context.fillStyle = '#ffd166';
    circle(1080, 130, 44);
    context.fillStyle = 'rgba(255,209,102,0.35)';
    circle(1080, 130, 62);
    context.fillStyle = '#6b4a7a';
    context.beginPath();
    context.moveTo(0, 300);
    context.quadraticCurveTo(320, 210, 640, 290);
    context.quadraticCurveTo(960, 360, 1280, 260);
    context.lineTo(1280, 720);
    context.lineTo(0, 720);
    context.closePath();
    context.fill();
    // Grass the garden sits on.
    context.fillStyle = PALETTE.grassDark;
    context.fillRect(0, 330, FIELD.width, FIELD.height - 330);
    context.fillStyle = PALETTE.grass;
    context.fillRect(0, 340, FIELD.width, FIELD.height - 340);
  }

  function drawTopbar(state) {
    context.fillStyle = 'rgba(46,33,24,0.88)';
    context.fillRect(0, 0, FIELD.width, TOPBAR.h);
    const day = state.day;
    const season = seasonOf(Math.min(day, CAMPAIGN.days));
    const week = weekOf(Math.min(day, CAMPAIGN.days));
    const weather = state.forecast[Math.min(day, CAMPAIGN.days) - 1];
    const tomorrow = state.forecast[Math.min(day, CAMPAIGN.days)] ?? weather;
    text('🌻 KEBUN NARA', 16, 36, 26, PALETTE.textLight, 'left', true);
    text(dayLabel(`Hari ${Math.min(day, CAMPAIGN.days)} / ${CAMPAIGN.days}`), 250, 36, 22, PALETTE.textLight, 'left', true);
    text(`${season.icon} ${season.name} · Minggu ${week}`, 420, 36, 20, '#ffd166', 'left');
    text(`${WEATHER_ICONS[weather]} ${WEATHER_NAMES[weather]} hari ini · besok ${WEATHER_ICONS[tomorrow]} ${WEATHER_NAMES[tomorrow]}`, 640, 36, 18, PALETTE.textLight, 'left');
    const target = CAMPAIGN.targetCoins;
    const pct = Math.min(1, state.coins / target);
    context.fillStyle = '#1d2b1f';
    roundRect(980, 16, 150, 24, 12);
    context.fill();
    context.fillStyle = PALETTE.gold;
    roundRect(980, 16, 150 * pct, 24, 12);
    context.fill();
    text(coinsLabel(`🪙 ${state.coins}/${target}`), 1142, 36, 18, PALETTE.textLight, 'left', true);
  }

  function drawSeedPanel(state) {
    const x = LEFT.x;
    const y = TOPBAR.h + 8;
    const w = LEFT.w;
    context.fillStyle = 'rgba(255,247,230,0.96)';
    roundRect(x, y, w, 300, 12);
    context.fill();
    text('🌱 BENIH', x + 12, y + 28, 18, PALETTE.text, 'left', true);
    text('klik = beli 1 · Q = ganti', x + 12, y + 48, 12, PALETTE.muted, 'left');
    ZONES.seeds = [];
    const lines = seedLines(state.seeds);
    lines.forEach((line, i) => {
      const ry = y + 72 + i * 38;
      const selected = state.selectedSeed === line.id;
      if (selected) {
        context.fillStyle = '#ffe9a8';
        roundRect(x + 6, ry - 20, w - 12, 34, 8);
        context.fill();
      }
      context.fillStyle = CROPS[line.id].leaf;
      circle(x + 20, ry - 4, 8);
      context.fillStyle = CROPS[line.id].fruit;
      circle(x + 24, ry - 8, 4);
      text(line.name, x + 36, ry + 2, 15, PALETTE.text, 'left', selected);
      text(`x${line.count}`, x + w - 66, ry + 2, 15, line.count > 0 ? PALETTE.text : PALETTE.red, 'right', true);
      text(`${line.price}🪙·${line.days}h`, x + w - 12, ry + 2, 12, PALETTE.muted, 'right');
      ZONES.seeds.push({ id: line.id, x: x + 6, y: ry - 20, w: w - 12, h: 34 });
    });
    // Compost hint under the seeds.
    text('🌿 Pupuk kompos 15🪙', x + 12, y + 292, 13, PALETTE.muted, 'left');
  }

  function drawHarvestPanel(state) {
    const x = RIGHT.x;
    const y = TOPBAR.h + 8;
    const w = RIGHT.w;
    context.fillStyle = 'rgba(255,247,230,0.96)';
    roundRect(x, y, w, 300, 12);
    context.fill();
    text('🧺 PANEN', x + 12, y + 28, 18, PALETTE.text, 'left', true);
    const featured = CROPS[featuredOfWeek(weekOf(Math.min(state.day, CAMPAIGN.days)))];
    text(`⭐ ${featured.short} x2 minggu ini`, x + 12, y + 48, 12, '#b25e00', 'left', true);
    const lines = basketLines(state.harvest, state.day);
    if (lines.length === 0) {
      text('Keranjang masih kosong.', x + 12, y + 80, 14, PALETTE.muted, 'left');
      text('Panen tanaman siap (✦) untuk', x + 12, y + 100, 13, PALETTE.muted, 'left');
      text('mengisinya, lalu jual di sini.', x + 12, y + 118, 13, PALETTE.muted, 'left');
    } else {
      lines.forEach((line, i) => {
        const ry = y + 72 + i * 30;
        context.fillStyle = CROPS[line.id].fruit;
        circle(x + 20, ry - 4, 8);
        text(line.name, x + 36, ry + 2, 15, PALETTE.text, 'left');
        text(`x${line.count}`, x + w - 62, ry + 2, 15, PALETTE.text, 'right', true);
        text(`${line.price}🪙${line.featured ? ' x2' : ''}`, x + w - 12, ry + 2, 12, line.featured ? '#b25e00' : PALETTE.muted, 'right');
      });
    }
    const value = basketValue(state.harvest, state.day);
    const count = basketCount(state.harvest);
    const by = y + 236;
    context.fillStyle = count > 0 ? '#2e7d32' : '#9a8f80';
    roundRect(x + 10, by, w - 20, 44, 10);
    context.fill();
    text(count > 0 ? `JUAL PANEN · +${value}🪙` : 'JUAL PANEN', x + w / 2, by + 29, 17, '#fff', 'center', true);
    ZONES.sell = { x: x + 10, y: by, w: w - 20, h: 44 };
    // Today's tally under the basket.
    const l = state.ledger;
    text(`Hari ini: 🌱${l.planted} 💧${l.watered} 🧺${l.harvested}`, x + 12, y + 296, 12, PALETTE.muted, 'left');
  }

  function drawBottomBar(state) {
    const y = BOTTOM.y;
    context.fillStyle = 'rgba(46,33,24,0.88)';
    context.fillRect(0, y, FIELD.width, BOTTOM.h);
    // Tool belt.
    ZONES.tools = [];
    TOOLS.forEach((tool, i) => {
      const tx = 214 + i * 66;
      const selected = state.selectedTool === tool;
      context.fillStyle = selected ? '#ffd166' : '#5a4632';
      roundRect(tx, y + 10, 58, 44, 10);
      context.fill();
      const icons = { cangkul: '⛏', benih: '🌱', siram: '🚿', panen: '🧺' };
      text(icons[tool], tx + 29, y + 32, 20, selected ? PALETTE.text : '#fff', 'center');
      text(`${i + 1} ${TOOL_NAMES[tool]}`, tx + 29, y + 48, 11, selected ? PALETTE.text : '#d8cbb8', 'center');
      ZONES.tools.push({ id: tool, x: tx, y: y + 10, w: 58, h: 44 });
    });
    // Season calendar: 28 cells, season-tinted, today gold.
    const calX = 492;
    const cellW = 20;
    text('KALENDER MUSIM', calX, y + 22, 12, '#ffd166', 'left', true);
    for (let day = 1; day <= CAMPAIGN.days; day += 1) {
      const cx = calX + (day - 1) * cellW;
      const season = seasonOf(day);
      const isToday = day === Math.min(state.day, CAMPAIGN.days);
      const isDone = day < state.day;
      context.fillStyle = isToday ? '#ffd166' : season.id === 'kemarau' ? '#e8913a' : '#5aa9e6';
      roundRect(cx, y + 28, 18, 26, 5);
      context.fill();
      text(String(day), cx + 9, y + 46, 11, isToday ? PALETTE.text : '#fff', 'center', true);
      if (isDone) {
        context.fillStyle = 'rgba(46,33,24,0.45)';
        roundRect(cx, y + 28, 18, 26, 5);
        context.fill();
      }
    }
    // End-day button.
    const bx = RIGHT.x;
    context.fillStyle = '#7b4b8f';
    roundRect(bx, y + 10, RIGHT.w, 44, 10);
    context.fill();
    text('⏾  TUTUP HARI  (E)', bx + RIGHT.w / 2, y + 39, 17, '#fff', 'center', true);
    ZONES.endDay = { x: bx, y: y + 10, w: RIGHT.w, h: 44 };
  }

  function drawCrop(plot, rect, index) {
    const cx = rect.x + rect.w / 2;
    const base = rect.y + rect.h - 26;
    const crop = CROPS[plot.cropId];
    if (crop === null || crop === undefined) return;
    const stage = plot.withered ? -1 : (plot.growth >= crop.days ? 4 : plot.growth <= 0 ? 0 : plot.growth / crop.days < 0.25 ? 1 : plot.growth / crop.days < 0.6 ? 2 : 3);
    const wiggle = ((index * 37) % 5) - 2;
    if (stage === -1) {
      // Withered: grey, drooping, needs the hoe.
      context.strokeStyle = '#8d8578';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(cx, base);
      context.quadraticCurveTo(cx - 8, base - 14, cx - 16, base - 8);
      context.moveTo(cx, base);
      context.quadraticCurveTo(cx + 6, base - 16, cx + 14, base - 10);
      context.stroke();
      text('✕ layu', cx, base - 22, 13, '#e5534b', 'center', true);
      return;
    }
    if (stage === 0) {
      context.fillStyle = '#e8dcc0';
      circle(cx - 10, base - 4, 3);
      circle(cx + 2, base - 7, 3);
      circle(cx + 12, base - 3, 3);
      return;
    }
    const h = stage === 1 ? 16 : stage === 2 ? 30 : stage === 3 ? 44 : 48;
    // Stem.
    context.strokeStyle = crop.stem;
    context.lineWidth = stage >= 3 ? 5 : 3;
    context.beginPath();
    context.moveTo(cx, base);
    context.quadraticCurveTo(cx + wiggle, base - h / 2, cx, base - h);
    context.stroke();
    // Leaves.
    context.fillStyle = crop.leaf;
    const leafR = stage === 1 ? 7 : stage === 2 ? 11 : 15;
    circle(cx - leafR, base - h * 0.55, leafR * 0.8);
    circle(cx + leafR, base - h * 0.7, leafR * 0.8);
    if (stage >= 2) {
      circle(cx - leafR * 0.7, base - h * 0.3, leafR * 0.7);
      circle(cx + leafR * 0.7, base - h * 0.45, leafR * 0.7);
    }
    if (stage === 3) {
      // Mature: first small fruits.
      context.fillStyle = crop.fruit;
      circle(cx - 8, base - h - 2, 5);
      circle(cx + 9, base - h + 4, 5);
    }
    if (stage === 4) {
      // Ready: big recognisable fruit + gold sparkle + callout.
      if (crop.id === 'matahari') {
        context.fillStyle = crop.fruit;
        circle(cx, base - h - 10, 20);
        context.fillStyle = '#7a4a12';
        circle(cx, base - h - 10, 9);
      } else if (crop.id === 'labu') {
        context.fillStyle = crop.fruit;
        circle(cx - 6, base - 12, 16);
        circle(cx + 8, base - 10, 13);
      } else if (crop.id === 'wortel') {
        context.fillStyle = crop.fruit;
        context.beginPath();
        context.moveTo(cx - 7, base - 16);
        context.lineTo(cx + 7, base - 16);
        context.lineTo(cx, base - 2);
        context.closePath();
        context.fill();
      } else if (crop.id === 'cabai') {
        context.fillStyle = crop.fruit;
        circle(cx - 10, base - h - 4, 6);
        circle(cx + 10, base - h - 8, 6);
        circle(cx, base - h - 14, 6);
      } else {
        context.fillStyle = crop.fruit;
        circle(cx - 11, base - h - 4, 9);
        circle(cx + 10, base - h - 10, 9);
        circle(cx + 2, base - h + 4, 8);
      }
      // Gold ready glow + callout: the fruit and the "!" say ready, no label needed.
      context.fillStyle = 'rgba(255,217,77,0.25)';
      circle(cx, base - h / 2, 34);
      context.fillStyle = PALETTE.gold;
      circle(cx + rect.w / 2 - 14, rect.y + 16, 11);
      text('!', cx + rect.w / 2 - 14, rect.y + 21, 16, PALETTE.text, 'center', true);
    }
  }

  function drawBeds(state) {
    for (let index = 0; index < state.plots.length; index += 1) {
      const plot = state.plots[index];
      const rect = plotRect(index);
      // Bed: wet soil dark, dry soil light.
      context.fillStyle = PALETTE.bedEdge;
      roundRect(rect.x - 3, rect.y - 3, rect.w + 6, rect.h + 6, 10);
      context.fill();
      context.fillStyle = plot.water >= WATER.needToGrow ? PALETTE.soilWet : PALETTE.soil;
      roundRect(rect.x, rect.y, rect.w, rect.h, 8);
      context.fill();
      // Furrows.
      context.strokeStyle = 'rgba(0,0,0,0.18)';
      context.lineWidth = 2;
      for (let f = 1; f <= 3; f += 1) {
        context.beginPath();
        context.moveTo(rect.x + 8, rect.y + (rect.h / 4) * f);
        context.lineTo(rect.x + rect.w - 8, rect.y + (rect.h / 4) * f);
        context.stroke();
      }
      if (!plot.tilled) {
        // Untilled: grass tufts over the bed.
        context.fillStyle = PALETTE.grass;
        for (let t = 0; t < 5; t += 1) {
          const tx = rect.x + 16 + t * ((rect.w - 32) / 4);
          context.beginPath();
          context.moveTo(tx, rect.y + rect.h - 18);
          context.lineTo(tx + 5, rect.y + rect.h - 34);
          context.lineTo(tx + 10, rect.y + rect.h - 18);
          context.closePath();
          context.fill();
        }
        text('belum dicangkul', rect.x + rect.w / 2, rect.y + 20, 12, 'rgba(255,255,255,0.75)', 'center');
      } else {
        drawCrop(plot, rect, index);
        // Water bar + fertility dots at the bed's foot.
        context.fillStyle = 'rgba(0,0,0,0.35)';
        roundRect(rect.x + 10, rect.y + rect.h - 14, rect.w - 20, 7, 3);
        context.fill();
        context.fillStyle = PALETTE.water;
        roundRect(rect.x + 10, rect.y + rect.h - 14, (rect.w - 20) * (plot.water / WATER.max), 7, 3);
        context.fill();
        context.fillStyle = plot.fertility < SOIL.lowBelow ? '#e5534b' : '#8fce6e';
        text(`💧${Math.round(plot.water)} · 🌱${Math.round(plot.fertility)}`, rect.x + rect.w / 2, rect.y + rect.h - 20, 11, '#fff', 'center');
        if (plot.cropId !== null && !plot.withered) {
          const crop = CROPS[plot.cropId];
          const stage = plot.growth >= crop.days ? 4 : plot.growth <= 0 ? 0 : plot.growth / crop.days < 0.25 ? 1 : plot.growth / crop.days < 0.6 ? 2 : 3;
          // Ready beds speak with their fruit and the gold "!" — no label needed.
          if (stage < 4) text(`${crop.short} · ${STAGE_NAMES[stage]}`, rect.x + rect.w / 2, rect.y + 16, 11, 'rgba(255,255,255,0.85)', 'center');
        }
        if (plot.pest) {
          // The caterpillar, munching.
          context.fillStyle = '#7bc96f';
          circle(rect.x + rect.w - 26, rect.y + 30, 9);
          circle(rect.x + rect.w - 14, rect.y + 30, 9);
          context.fillStyle = '#2e2118';
          circle(rect.x + rect.w - 10, rect.y + 27, 2);
          text('🐛 ulat!', rect.x + rect.w / 2, rect.y + rect.h - 34, 12, '#ffe9a8', 'center', true);
        }
      }
    }
  }

  function drawNara(state) {
    const p = state.player;
    const x = p.x;
    const y = p.y;
    const bob = p.moving ? Math.sin(Date.now() / 120) * 2 : 0;
    // Shadow.
    context.fillStyle = 'rgba(0,0,0,0.25)';
    context.beginPath();
    context.ellipse(x, y + 16, 22, 7, 0, 0, Math.PI * 2);
    context.fill();
    // Body: green apron over a cream shirt.
    context.fillStyle = '#f5e6c8';
    roundRect(x - 13, y - 18 + bob, 26, 24, 8);
    context.fill();
    context.fillStyle = '#2e7d32';
    roundRect(x - 11, y - 8 + bob, 22, 14, 6);
    context.fill();
    // Head + straw hat.
    context.fillStyle = '#f2c79b';
    circle(x, y - 28 + bob, 11);
    context.fillStyle = '#e8b64c';
    context.beginPath();
    context.ellipse(x, y - 34 + bob, 20, 6, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#d9a441';
    circle(x, y - 38 + bob, 9);
    // The watering can, in hand whenever Siram is the tool.
    const tool = state.selectedTool;
    if (tool === 'siram') {
      context.fillStyle = '#8d9ba5';
      roundRect(x + 12, y - 16 + bob, 20, 14, 4);
      context.fill();
      context.strokeStyle = '#8d9ba5';
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(x + 30, y - 12 + bob);
      context.lineTo(x + 42, y - 22 + bob);
      context.stroke();
      context.fillStyle = PALETTE.water;
      circle(x + 44, y - 18 + bob, 3);
      circle(x + 40, y - 12 + bob, 2);
      circle(x + 46, y - 10 + bob, 2);
    } else if (tool === 'cangkul') {
      context.strokeStyle = '#8d6e63';
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(x + 12, y - 20 + bob);
      context.lineTo(x + 26, y + 2 + bob);
      context.stroke();
      context.fillStyle = '#b0bec5';
      context.beginPath();
      context.moveTo(x + 26, y + 2 + bob);
      context.lineTo(x + 36, y - 2 + bob);
      context.lineTo(x + 30, y + 8 + bob);
      context.closePath();
      context.fill();
    } else if (tool === 'benih') {
      context.fillStyle = '#c98f4e';
      roundRect(x + 12, y - 12 + bob, 18, 14, 4);
      context.fill();
      context.fillStyle = '#7ed491';
      circle(x + 18, y - 14 + bob, 3);
      circle(x + 24, y - 16 + bob, 3);
    } else {
      context.fillStyle = '#a1887f';
      context.beginPath();
      context.ellipse(x + 20, y - 6 + bob, 12, 8, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#e63946';
      circle(x + 16, y - 10 + bob, 4);
      circle(x + 24, y - 12 + bob, 4);
    }
    text('Nara', x, y + 32, 12, '#fff', 'center', true);
  }

  function drawPanel(title, lines, prompt, accent) {
    const w = 640;
    const h = 150 + lines.length * 30;
    const x = (FIELD.width - w) / 2;
    const y = (FIELD.height - h) / 2;
    context.fillStyle = 'rgba(0,0,0,0.45)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, w, h, 16);
    context.fill();
    context.fillStyle = accent || '#2e7d32';
    roundRect(x, y, w, 10, 5);
    context.fill();
    text(title, FIELD.width / 2, y + 62, 40, PALETTE.text, 'center', true);
    lines.forEach((line, i) => {
      text(line, FIELD.width / 2, y + 106 + i * 30, 19, '#5a4632', 'center');
    });
    text(prompt, FIELD.width / 2, y + h - 30, 20, '#b25e00', 'center', true);
  }

  function drawTitle(state, best) {
    drawBeds(state);
    drawNara(state);
    const lines = [
      'Nenek mewariskan kebun ini padamu — 28 hari menuju Panen Raya.',
      'Cangkul, tanam, siram, panen. Kumpulkan 1.200🪙 sebelum Hari 28.',
      'Tiap minggu satu tanaman dihargai 2x lipat. Hujan menyiram gratis.',
      'WASD / klik: bergerak & berkebun · 1–4: alat · Q: ganti benih',
      'E: tutup hari · Spasi: berkebun di bed terdekat',
    ];
    if (best > 0) lines.push(`Hasil terbaikmu sejauh ini: ${best}🪙`);
    drawPanel('🌻 KEBUN NARA', lines, 'Tekan Spasi atau klik untuk mulai', '#e8913a');
  }

  function drawDebrief(state, ledger) {
    const day = Math.min(state.day - 1, CAMPAIGN.days);
    const weather = state.forecast[Math.min(state.day, CAMPAIGN.days) - 1] ?? 'cerah';
    const lines = [
      `Hari ${day} selesai — 🌱 ditanam ${ledger.planted} · 💧 disiram ${ledger.watered} · 🧺 dipanen ${ledger.harvested}`,
      `💰 Terjual ${ledger.sold} hasil panen, +${ledger.earned}🪙  ·  total koin sekarang ${state.coins}🪙`,
      ledger.withered > 0 ? `🥀 ${ledger.withered} tanaman layu karena kehausan — cangkul bednya untuk membersihkan.` : '🥀 Tidak ada tanaman yang layu hari ini. Bagus!',
      `Besok: ${WEATHER_ICONS[weather]} ${WEATHER_NAMES[weather]} — ${weather === 'hujan' ? 'hujan menyiram semua bed gratis!' : 'ingat menyiram bed yang kering.'}`,
    ];
    drawPanel(`Hari ${day} selesai`, lines, 'Tekan Spasi untuk lanjut ke hari berikutnya', '#7b4b8f');
  }

  function drawFestival(state) {
    const target = CAMPAIGN.targetCoins;
    const won = state.coins >= target;
    const stars = state.coins >= target ? 3 : state.coins >= target * 0.7 ? 2 : state.coins >= target * 0.4 ? 1 : 0;
    const t = state.totals;
    const lines = [
      won ? '🎉 PANEN RAYA BERHASIL! Kebun Nara jadi kebanggaan desa!' : '🌾 Panen Raya tiba — kebunmu belum mencapai target, tapi desa tetap berpesta.',
      `Koin akhir: ${state.coins}🪙 / target ${target}🪙  ·  ${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`,
      `Ditanam ${t.planted} · disiram ${t.watered} · dipanen ${t.harvested} · terjual ${t.sold} (${t.earned}🪙) · layu ${t.withered}`,
      'Terima kasih sudah berkebun — Spasi untuk main lagi.',
    ];
    drawPanel('🎊 PANEN RAYA', lines, won ? 'Kamu menang!' : 'Coba lagi — musim depan pasti lebih hijau', '#e8913a');
  }

  function draw(state, screen, extra) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSky(state);
    if (screen === SCREEN_TITLE) {
      drawTitle(state, extra.best);
      return;
    }
    drawTopbar(state);
    drawSeedPanel(state);
    drawHarvestPanel(state);
    drawBeds(state);
    drawNara(state);
    drawBottomBar(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Jeda', ['Kebunmu menunggu dengan sabar.', 'Tanaman tidak tumbuh saat jeda.'], 'Tekan P untuk lanjut', '#5a4632');
    } else if (screen === SCREEN_DEBRIEF) {
      drawDebrief(state, extra.ledger);
    } else if (screen === SCREEN_FESTIVAL) {
      drawFestival(state);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
