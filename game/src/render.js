// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred, the margin filled
// with the backdrop colour. The rooftop is the hero: 24 raised beds in a shallow
// 3/4 view on a Jakarta rooftop in daylight, a real parapet wall with the city
// beyond it, Nara with her watering can in hand, and Kopi the orange cat at her
// heels. The HUD is icons and numbers: seed pouch and harvest basket flank the
// roof, the season calendar runs along the bottom, almost no sentences anywhere.
// Canvas shapes and text only — no image files, no network.

import { CAMPAIGN, FONT, PALETTE, SOIL, TOOL_NAMES, TOOLS, WATER } from './config.js';
import { CROPS, CROP_ORDER, STAGE_NAMES } from './crops.js';
import { WEATHER_ICONS, WEATHER_NAMES, featuredOfWeek, seasonOf, weekOf } from './calendar.js';
import { bedCentre, plotRect } from './world.js';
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
/** Bed size on screen: one rectangular raised bed, 108x66. */
/** Bed size on screen: one rectangular raised bed, 108x66. */
const TW = 108;
const TH = 66;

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

  function poly(points) {
    context.beginPath();
    context.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i += 1) context.lineTo(points[i][0], points[i][1]);
    context.closePath();
  }

  function diamond(cx, cy, w, h) {
    poly([[cx, cy - h / 2], [cx + w / 2, cy], [cx, cy + h / 2], [cx - w / 2, cy]]);
  }

  /** Daylight sky, the city beyond a real parapet wall, and the roof floor. */
  function drawSky(state) {
    const grad = context.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, PALETTE.skyTop);
    grad.addColorStop(0.55, PALETTE.skyMid);
    grad.addColorStop(1, PALETTE.skyBot);
    context.fillStyle = grad;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Sun with a halo, top-right, and a few clouds.
    context.fillStyle = 'rgba(255,209,102,0.35)';
    circle(1150, 92, 56);
    context.fillStyle = '#ffd166';
    circle(1150, 92, 38);
    context.fillStyle = 'rgba(255,255,255,0.85)';
    context.beginPath();
    context.ellipse(220, 84, 46, 14, 0, 0, Math.PI * 2);
    context.ellipse(258, 76, 34, 12, 0, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.ellipse(880, 70, 40, 12, 0, 0, Math.PI * 2);
    context.ellipse(912, 62, 28, 10, 0, 0, Math.PI * 2);
    context.fill();
    // The city beyond the parapet: pitched-roof houses with doors, trees
    // between them, and a flat rooftop with a water tank.
    const houses = [[180, 96, 90, 54, '#c98d5f'], [300, 84, 110, 66, '#b5764f'], [430, 100, 80, 50, '#d9a05f'], [860, 92, 100, 58, '#c98d5f'], [990, 84, 110, 66, '#b5764f'], [1120, 100, 80, 50, '#d9a05f']];
    for (const [hx, hy, hw, hh, color] of houses) {
      context.fillStyle = color;
      context.fillRect(hx, hy, hw, hh);
      context.fillStyle = '#8a5a3b';
      poly([[hx - 6, hy], [hx + hw / 2, hy - 26], [hx + hw + 6, hy]]);
      context.fill();
      context.fillStyle = '#5a3a28';
      context.fillRect(hx + hw / 2 - 8, hy + hh - 26, 16, 26);
    }
    for (const [tx, ty] of [[150, 130], [270, 120], [410, 136], [830, 126], [960, 118], [1090, 134], [1210, 128]]) {
      context.fillStyle = '#5a4632';
      context.fillRect(tx - 2, ty - 12, 4, 16);
      context.fillStyle = PALETTE.grass;
      circle(tx, ty - 20, 14);
      circle(tx - 10, ty - 12, 10);
      circle(tx + 10, ty - 12, 10);
    }
    context.fillStyle = '#9a7a5c';
    context.fillRect(760, 118, 90, 32);
    context.fillStyle = '#e8e0d0';
    context.fillRect(760, 118, 90, 6);
    context.fillStyle = '#7fb3c8';
    roundRect(788, 96, 34, 22, 5);
    context.fill();
    // The parapet wall: a real wall with height — light cap, face with joints.
    context.fillStyle = '#efe9db';
    context.fillRect(0, 150, FIELD.width, 10);
    context.fillStyle = '#ddd5c5';
    context.fillRect(0, 160, FIELD.width, 55);
    context.strokeStyle = 'rgba(90,58,40,0.25)';
    context.lineWidth = 2;
    for (let jx = 80; jx < FIELD.width; jx += 160) {
      context.beginPath();
      context.moveTo(jx, 160);
      context.lineTo(jx, 215);
      context.stroke();
    }
    // Roof floor: warm concrete from the wall to the bottom bar.
    context.fillStyle = PALETTE.roof;
    context.fillRect(0, 215, FIELD.width, BOTTOM.y - 215);
    context.strokeStyle = PALETTE.roofLine;
    context.lineWidth = 2;
    context.beginPath();
    for (let jx = 160; jx < FIELD.width; jx += 160) {
      context.moveTo(jx, 215);
      context.lineTo(jx, BOTTOM.y);
    }
    context.moveTo(0, 380);
    context.lineTo(FIELD.width, 380);
    context.stroke();
    // Wooden deck in front of the beds.
    context.fillStyle = '#a67c52';
    context.fillRect(470, 525, 340, 110);
    context.strokeStyle = 'rgba(90,58,40,0.45)';
    context.lineWidth = 2;
    for (let py = 541; py < 635; py += 16) {
      context.beginPath();
      context.moveTo(470, py);
      context.lineTo(810, py);
      context.stroke();
    }
    // Stone pavers up the left side to the beds, like the photo's path.
    context.fillStyle = '#ddd5c5';
    for (const py of [440, 480, 520, 560]) context.fillRect(180, py, 48, 32);
    // Wooden bench, front view, bottom-left of the beds.
    context.fillStyle = '#5a3a28';
    context.fillRect(238, 500, 5, 44);
    context.fillRect(302, 500, 5, 44);
    context.fillStyle = '#a9714b';
    context.fillRect(230, 498, 84, 8);
    context.fillRect(230, 520, 84, 8);
    // Potted plants around the floor.
    for (const [px, py] of [[400, 570], [880, 570], [1060, 480], [250, 420]]) {
      context.fillStyle = '#3a2b22';
      circle(px, py, 11);
      context.fillStyle = PALETTE.grass;
      circle(px - 5, py - 6, 6);
      circle(px + 4, py - 8, 7);
      circle(px + 6, py - 2, 5);
    }
    // Water tank on legs against the parapet, back-left.
    context.fillStyle = '#5a4632';
    context.fillRect(300, 200, 6, 15);
    context.fillRect(360, 200, 6, 15);
    context.fillStyle = '#7fb3c8';
    roundRect(294, 160, 78, 40, 8);
    context.fill();
    context.fillStyle = '#9fd0e0';
    roundRect(294, 160, 78, 12, 6);
    context.fill();
    // Clothesline against the parapet, back-right.
    context.strokeStyle = '#2e2118';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(908, 165);
    context.lineTo(908, 215);
    context.moveTo(1004, 165);
    context.lineTo(1004, 215);
    context.moveTo(908, 172);
    context.lineTo(1004, 172);
    context.stroke();
    const shirts = [[918, '#e63946'], [950, '#f2c94c'], [982, '#4fc3f7']];
    for (const [sx, color] of shirts) {
      context.fillStyle = color;
      context.fillRect(sx, 172, 20, 22);
    }
  }

  /** Nara's portrait: straw hat, face, smile — the HUD's anchor. */
  function drawPortrait(x, y, r) {
    context.fillStyle = '#f2c79b';
    circle(x, y + 2, r * 0.62);
    context.fillStyle = '#e8b64c';
    context.beginPath();
    context.ellipse(x, y - r * 0.28, r * 1.05, r * 0.32, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#d9a441';
    circle(x, y - r * 0.42, r * 0.5);
    context.fillStyle = '#2e2118';
    circle(x - r * 0.24, y + r * 0.02, r * 0.07);
    circle(x + r * 0.24, y + r * 0.02, r * 0.07);
    context.strokeStyle = '#2e2118';
    context.lineWidth = 2;
    context.beginPath();
    context.arc(x, y + r * 0.16, r * 0.26, 0.15 * Math.PI, 0.85 * Math.PI);
    context.stroke();
  }

  /** Small drawn weather icon: sun, cloud, or rain cloud (no emoji font needed). */
  function drawWeatherIcon(kind, x, y) {
    if (kind === 'cerah' || kind === 'kemarau') {
      context.fillStyle = '#ffd166';
      circle(x, y, 9);
      context.strokeStyle = '#ffd166';
      context.lineWidth = 2;
      for (let a = 0; a < 8; a += 1) {
        const ang = (a / 8) * Math.PI * 2;
        context.beginPath();
        context.moveTo(x + Math.cos(ang) * 12, y + Math.sin(ang) * 12);
        context.lineTo(x + Math.cos(ang) * 15, y + Math.sin(ang) * 15);
        context.stroke();
      }
      return;
    }
    context.fillStyle = '#cfd8dc';
    circle(x - 6, y + 2, 6);
    circle(x + 1, y - 2, 7);
    circle(x + 7, y + 2, 6);
    if (kind === 'hujan') {
      context.fillStyle = PALETTE.water;
      circle(x - 6, y + 10, 2);
      circle(x + 1, y + 12, 2);
      circle(x + 7, y + 10, 2);
    }
  }

  function drawTopbar(state) {
    context.fillStyle = 'rgba(46,33,24,0.88)';
    context.fillRect(0, 0, FIELD.width, TOPBAR.h);
    drawPortrait(30, 28, 19);
    text('KEBUN ATAP NARA', 58, 36, 22, PALETTE.textLight, 'left', true);
    const day = Math.min(state.day, CAMPAIGN.days);
    const season = seasonOf(day);
    const week = weekOf(day);
    const weather = state.forecast[day - 1];
    const tomorrow = state.forecast[day] ?? weather;
    drawWeatherIcon('cerah', 296, 28);
    text(dayLabel(`${day}/${CAMPAIGN.days}`), 312, 36, 20, PALETTE.textLight, 'left', true);
    drawWeatherIcon(season.id, 408, 28);
    text(`M${week}`, 426, 36, 20, '#ffd166', 'left', true);
    drawWeatherIcon(weather, 486, 28);
    text('→', 500, 36, 16, PALETTE.textLight, 'left');
    drawWeatherIcon(tomorrow, 522, 28);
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
    text('🌱', x + 14, y + 30, 20, PALETTE.text, 'left', true);
    text('BENIH', x + 42, y + 29, 17, PALETTE.text, 'left', true);
    ZONES.seeds = [];
    const lines = seedLines(state.seeds);
    lines.forEach((line, i) => {
      const ry = y + 62 + i * 38;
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
      text(`🪙${line.price}·${line.days}h`, x + w - 12, ry + 2, 12, PALETTE.muted, 'right');
      ZONES.seeds.push({ id: line.id, x: x + 6, y: ry - 20, w: w - 12, h: 34 });
    });
    text('🌿 15🪙', x + 12, y + 292, 13, PALETTE.muted, 'left');
    text('Q ↻', x + w - 12, y + 292, 13, PALETTE.muted, 'right', true);
  }

  function drawHarvestPanel(state) {
    const x = RIGHT.x;
    const y = TOPBAR.h + 8;
    const w = RIGHT.w;
    context.fillStyle = 'rgba(255,247,230,0.96)';
    roundRect(x, y, w, 300, 12);
    context.fill();
    text('🧺', x + 14, y + 30, 20, PALETTE.text, 'left', true);
    text('PANEN', x + 42, y + 29, 17, PALETTE.text, 'left', true);
    const featured = CROPS[featuredOfWeek(weekOf(Math.min(state.day, CAMPAIGN.days)))];
    text(`⭐ ${featured.short} ×2`, x + 12, y + 52, 13, '#b25e00', 'left', true);
    const lines = basketLines(state.harvest, state.day);
    if (lines.length === 0) {
      context.fillStyle = PALETTE.muted;
      context.beginPath();
      context.ellipse(x + w / 2, y + 110, 46, 26, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#c9a86a';
      context.beginPath();
      context.ellipse(x + w / 2, y + 106, 46, 20, 0, 0, Math.PI * 2);
      context.fill();
    } else {
      lines.forEach((line, i) => {
        const ry = y + 76 + i * 30;
        context.fillStyle = CROPS[line.id].fruit;
        circle(x + 20, ry - 4, 8);
        text(line.name, x + 36, ry + 2, 15, PALETTE.text, 'left');
        text(`x${line.count}`, x + w - 62, ry + 2, 15, PALETTE.text, 'right', true);
        text(`🪙${line.price}${line.featured ? ' ×2' : ''}`, x + w - 12, ry + 2, 12, line.featured ? '#b25e00' : PALETTE.muted, 'right');
      });
    }
    const value = basketValue(state.harvest, state.day);
    const count = basketCount(state.harvest);
    const by = y + 236;
    context.fillStyle = count > 0 ? '#2e7d32' : '#9a8f80';
    roundRect(x + 10, by, w - 20, 44, 10);
    context.fill();
    text(count > 0 ? `🧺 +${value}🪙` : '🧺', x + w / 2, by + 29, 17, '#fff', 'center', true);
    ZONES.sell = { x: x + 10, y: by, w: w - 20, h: 44 };
    const l = state.ledger;
    text(`🌱${l.planted} 💧${l.watered} 🧺${l.harvested}`, x + 12, y + 296, 12, PALETTE.muted, 'left');
  }

  function drawBottomBar(state) {
    const y = BOTTOM.y;
    context.fillStyle = 'rgba(46,33,24,0.88)';
    context.fillRect(0, y, FIELD.width, BOTTOM.h);
    // Tool belt: icons + keycap numbers, no names.
    ZONES.tools = [];
    const icons = { cangkul: '⛏', benih: '🌱', siram: '🚿', panen: '🧺' };
    TOOLS.forEach((tool, i) => {
      const tx = 214 + i * 66;
      const selected = state.selectedTool === tool;
      context.fillStyle = selected ? '#ffd166' : '#5a4632';
      roundRect(tx, y + 10, 58, 44, 10);
      context.fill();
      text(icons[tool], tx + 29, y + 32, 20, selected ? PALETTE.text : '#fff', 'center');
      context.fillStyle = selected ? PALETTE.text : '#d8cbb8';
      circle(tx + 50, y + 18, 8);
      text(String(i + 1), tx + 50, y + 22, 11, selected ? '#fff' : '#2e2118', 'center', true);
      ZONES.tools.push({ id: tool, x: tx, y: y + 10, w: 58, h: 44 });
    });
    // Season calendar: 28 numbered cells, season-tinted, today gold.
    const calX = 492;
    const cellW = 20;
    text('📅', calX - 26, y + 44, 16, '#ffd166', 'left');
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
    // End-day button: moon + E keycap.
    const bx = RIGHT.x;
    context.fillStyle = '#7b4b8f';
    roundRect(bx, y + 10, RIGHT.w, 44, 10);
    context.fill();
    text('⏾', bx + 76, y + 39, 20, '#fff', 'center');
    context.fillStyle = '#fff';
    circle(bx + RIGHT.w - 22, y + 20, 9);
    text('E', bx + RIGHT.w - 22, y + 24, 11, '#7b4b8f', 'center', true);
    ZONES.endDay = { x: bx, y: y + 10, w: RIGHT.w, h: 44 };
  }

  function drawCrop(plot, cx, cy, index) {
    const crop = CROPS[plot.cropId];
    if (crop === null || crop === undefined) return;
    const stage = plot.withered ? -1 : (plot.growth >= crop.days ? 4 : plot.growth <= 0 ? 0 : plot.growth / crop.days < 0.25 ? 1 : plot.growth / crop.days < 0.6 ? 2 : 3);
    const base = cy + 20;
    const wiggle = ((index * 37) % 5) - 2;
    if (stage === -1) {
      context.strokeStyle = '#8d8578';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(cx, base);
      context.quadraticCurveTo(cx - 8, base - 14, cx - 16, base - 8);
      context.moveTo(cx, base);
      context.quadraticCurveTo(cx + 6, base - 16, cx + 14, base - 10);
      context.stroke();
      return;
    }
    if (stage === 0) {
      context.fillStyle = '#e8dcc0';
      circle(cx - 10, base - 4, 3);
      circle(cx + 2, base - 7, 3);
      circle(cx + 12, base - 3, 3);
      return;
    }
    // Shadow on the soil.
    context.fillStyle = 'rgba(0,0,0,0.22)';
    context.beginPath();
    context.ellipse(cx, base + 2, 16, 5, 0, 0, Math.PI * 2);
    context.fill();
    const h = stage === 1 ? 16 : stage === 2 ? 30 : stage === 3 ? 44 : 48;
    context.strokeStyle = crop.stem;
    context.lineWidth = stage >= 3 ? 5 : 3;
    context.beginPath();
    context.moveTo(cx, base);
    context.quadraticCurveTo(cx + wiggle, base - h / 2, cx, base - h);
    context.stroke();
    context.fillStyle = crop.leaf;
    const leafR = stage === 1 ? 7 : stage === 2 ? 11 : 15;
    circle(cx - leafR, base - h * 0.55, leafR * 0.8);
    circle(cx + leafR, base - h * 0.7, leafR * 0.8);
    if (stage >= 2) {
      circle(cx - leafR * 0.7, base - h * 0.3, leafR * 0.7);
      circle(cx + leafR * 0.7, base - h * 0.45, leafR * 0.7);
    }
    if (stage === 3) {
      context.fillStyle = crop.fruit;
      circle(cx - 8, base - h - 2, 5);
      circle(cx + 9, base - h + 4, 5);
    }
    if (stage === 4) {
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
      context.fillStyle = 'rgba(255,217,77,0.18)';
      circle(cx, base - h / 2, 28);
      context.fillStyle = PALETTE.gold;
      circle(cx + 32, cy - 36, 10);
      text('!', cx + 32, cy - 31, 15, PALETTE.text, 'center', true);
    }
  }

  /** One raised bed: rectangular box, soil, crop standing upright. */
  function drawBed(state, index) {
    const plot = state.plots[index];
    const col = index % 6;
    const row = Math.floor(index / 6);
    const { x: cx, y: cy } = bedCentre(col, row);
    const x = cx - TW / 2;
    const y = cy - TH / 2;
    const WALL = 10;
    // Front wall (bottom strip) and right wall.
    context.fillStyle = PALETTE.bedWallR;
    context.fillRect(x, y + TH - WALL, TW, WALL);
    context.fillStyle = PALETTE.bedWallL;
    context.fillRect(x + TW - 6, y, 6, TH - WALL);
    // Top face: wet soil dark, dry soil light, untilled grassy.
    context.fillStyle = !plot.tilled ? PALETTE.grass : plot.water >= WATER.needToGrow ? PALETTE.soilWet : PALETTE.soil;
    context.fillRect(x, y, TW, TH - WALL);
    context.strokeStyle = 'rgba(0,0,0,0.25)';
    context.lineWidth = 1;
    context.strokeRect(x + 0.5, y + 0.5, TW - 1, TH - WALL - 1);
    if (!plot.tilled) {
      context.fillStyle = PALETTE.grassDark;
      for (let t = 0; t < 3; t += 1) {
        const tx = cx - 24 + t * 24;
        context.beginPath();
        context.moveTo(tx, cy + 8);
        context.lineTo(tx + 5, cy - 8);
        context.lineTo(tx + 10, cy + 8);
        context.closePath();
        context.fill();
      }
      return;
    }
    // Furrows: two horizontals on the top face.
    context.strokeStyle = 'rgba(0,0,0,0.18)';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(x + 12, cy - 10);
    context.lineTo(x + TW - 12, cy - 10);
    context.moveTo(x + 12, cy + 6);
    context.lineTo(x + TW - 12, cy + 6);
    context.stroke();
    drawCrop(plot, cx, cy, index);
    // Water bar above the front wall.
    context.fillStyle = 'rgba(0,0,0,0.35)';
    roundRect(cx - 18, y + TH - 16, 36, 5, 2);
    context.fill();
    context.fillStyle = PALETTE.water;
    roundRect(cx - 18, y + TH - 16, 36 * (plot.water / WATER.max), 5, 2);
    context.fill();
    // Fertility dot near the top-right corner.
    context.fillStyle = plot.fertility < SOIL.lowBelow ? '#e5534b' : '#8fce6e';
    circle(x + TW - 10, y + 8, 4);
    if (plot.pest) {
      context.fillStyle = '#7bc96f';
      circle(cx - 24, cy + 2, 8);
      circle(cx - 12, cy + 2, 8);
      context.fillStyle = '#2e2118';
      circle(cx - 8, cy - 1, 2);
    }
  }

  /** All 24 beds, back row first so nearer beds overlap farther ones. */
  function drawBeds(state) {
    for (let i = 0; i < state.plots.length; i += 1) drawBed(state, i);
  }

  /** Nara, bigger and full of character: straw hat, green apron, tool in hand. */
  function drawNara(state) {
    const p = state.player;
    const x = p.x;
    const y = p.y;
    const bob = p.moving ? Math.sin(Date.now() / 120) * 2 : 0;
    context.fillStyle = 'rgba(0,0,0,0.25)';
    context.beginPath();
    context.ellipse(x, y + 4, 24, 7, 0, 0, Math.PI * 2);
    context.fill();
    // Legs.
    context.fillStyle = '#5a4632';
    roundRect(x - 12, y - 18 + bob, 9, 18, 4);
    context.fill();
    roundRect(x + 3, y - 18 + bob, 9, 18, 4);
    context.fill();
    // Body: cream shirt, green apron.
    context.fillStyle = '#f5e6c8';
    roundRect(x - 15, y - 46 + bob, 30, 30, 9);
    context.fill();
    context.fillStyle = '#2e7d32';
    roundRect(x - 13, y - 34 + bob, 26, 18, 7);
    context.fill();
    context.fillStyle = '#f2c94c';
    circle(x, y - 30 + bob, 3);
    // Head + straw hat.
    context.fillStyle = '#f2c79b';
    circle(x, y - 58 + bob, 13);
    context.fillStyle = '#3a2b1d';
    circle(x - 5, y - 60 + bob, 2);
    circle(x + 5, y - 60 + bob, 2);
    context.strokeStyle = '#3a2b1d';
    context.lineWidth = 2;
    context.beginPath();
    context.arc(x, y - 54 + bob, 5, 0.15 * Math.PI, 0.85 * Math.PI);
    context.stroke();
    context.fillStyle = '#e8b64c';
    context.beginPath();
    context.ellipse(x, y - 66 + bob, 23, 7, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#d9a441';
    circle(x, y - 70 + bob, 10);
    context.fillStyle = '#e63946';
    roundRect(x - 10, y - 74 + bob, 20, 4, 2);
    context.fill();
    // Tool in hand.
    const tool = state.selectedTool;
    if (tool === 'siram') {
      context.fillStyle = '#8d9ba5';
      roundRect(x + 14, y - 40 + bob, 22, 16, 4);
      context.fill();
      context.strokeStyle = '#8d9ba5';
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(x + 34, y - 36 + bob);
      context.lineTo(x + 48, y - 48 + bob);
      context.stroke();
      context.fillStyle = PALETTE.water;
      circle(x + 50, y - 44 + bob, 3);
      circle(x + 46, y - 36 + bob, 2);
      circle(x + 52, y - 34 + bob, 2);
    } else if (tool === 'cangkul') {
      context.strokeStyle = '#8d6e63';
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(x + 14, y - 44 + bob);
      context.lineTo(x + 30, y - 16 + bob);
      context.stroke();
      context.fillStyle = '#b0bec5';
      context.beginPath();
      context.moveTo(x + 30, y - 16 + bob);
      context.lineTo(x + 42, y - 20 + bob);
      context.lineTo(x + 36, y - 10 + bob);
      context.closePath();
      context.fill();
    } else if (tool === 'benih') {
      context.fillStyle = '#c98f4e';
      roundRect(x + 14, y - 38 + bob, 20, 16, 4);
      context.fill();
      context.fillStyle = '#7ed491';
      circle(x + 20, y - 40 + bob, 3);
      circle(x + 27, y - 42 + bob, 3);
    } else {
      context.fillStyle = '#a1887f';
      context.beginPath();
      context.ellipse(x + 24, y - 30 + bob, 13, 9, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#e63946';
      circle(x + 19, y - 34 + bob, 4);
      circle(x + 28, y - 36 + bob, 4);
    }
  }

  /** Kopi, the orange tabby, sitting a step behind Nara. */
  function drawKopi(state) {
    const p = state.player;
    const x = p.x + 56;
    const y = p.y + 16;
    const bob = p.moving ? Math.sin(Date.now() / 120 + 1) * 1.5 : 0;
    context.fillStyle = 'rgba(0,0,0,0.22)';
    context.beginPath();
    context.ellipse(x, y + 2, 18, 5, 0, 0, Math.PI * 2);
    context.fill();
    // Tail, curled.
    context.strokeStyle = '#e8853d';
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(x - 14, y - 4 + bob);
    context.quadraticCurveTo(x - 30, y - 6 + bob, x - 26, y - 20 + bob);
    context.stroke();
    // Body.
    context.fillStyle = '#f48c06';
    context.beginPath();
    context.ellipse(x, y - 8 + bob, 16, 11, 0, 0, Math.PI * 2);
    context.fill();
    // Stripes.
    context.strokeStyle = '#d96f00';
    context.lineWidth = 2;
    for (const sx of [-8, -2, 4]) {
      context.beginPath();
      context.moveTo(x + sx, y - 18 + bob);
      context.lineTo(x + sx, y - 6 + bob);
      context.stroke();
    }
    // Head + ears.
    context.fillStyle = '#f48c06';
    circle(x + 12, y - 20 + bob, 10);
    poly([[x + 4, y - 28 + bob], [x + 8, y - 36 + bob], [x + 12, y - 28 + bob]]);
    context.fill();
    poly([[x + 12, y - 28 + bob], [x + 16, y - 36 + bob], [x + 20, y - 28 + bob]]);
    context.fill();
    context.fillStyle = '#2e2118';
    circle(x + 9, y - 22 + bob, 1.6);
    circle(x + 15, y - 22 + bob, 1.6);
  }

  function drawPanel(title, lines, prompt, accent) {
    const w = 640;
    const h = 130 + lines.length * 30;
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
    text(prompt, FIELD.width / 2, y + h - 28, 20, '#b25e00', 'center', true);
  }

  function drawTitle(state, best) {
    drawBeds(state);
    drawNara(state);
    drawKopi(state);
    const lines = [
      '🌇 28 hari · 1.200🪙 · Panen Raya',
      'WASD + klik · 1–4 alat · Q benih · E tutup hari',
    ];
    if (best > 0) lines.push(`★ ${best}🪙`);
    drawPanel('🌇 KEBUN ATAP NARA', lines, '▶ Spasi / klik', '#e8913a');
  }

  function drawDebrief(state, ledger) {
    const day = Math.min(state.day - 1, CAMPAIGN.days);
    const weather = state.forecast[Math.min(state.day, CAMPAIGN.days) - 1] ?? 'cerah';
    const lines = [
      `🌱 ${ledger.planted}  💧 ${ledger.watered}  🧺 ${ledger.harvested}  💰 +${ledger.earned}🪙`,
      ledger.withered > 0 ? `🥀 ${ledger.withered} layu` : '🥀 0 layu',
      `${WEATHER_ICONS[weather]} ${WEATHER_NAMES[weather]} besok`,
    ];
    drawPanel(`Hari ${day} ✓`, lines, '▶ Spasi', '#7b4b8f');
  }

  function drawFestival(state) {
    const target = CAMPAIGN.targetCoins;
    const won = state.coins >= target;
    const stars = state.coins >= target ? 3 : state.coins >= target * 0.7 ? 2 : state.coins >= target * 0.4 ? 1 : 0;
    const t = state.totals;
    const lines = [
      `${state.coins}🪙 / ${target}🪙  ·  ${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`,
      `🌱 ${t.planted}  💧 ${t.watered}  🧺 ${t.harvested}  💰 ${t.earned}🪙  🥀 ${t.withered}`,
    ];
    drawPanel('🎊 PANEN RAYA', lines, won ? '★ Menang!' : '▶ Main lagi', '#e8913a');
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
    drawKopi(state);
    drawBottomBar(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('⏸', ['Kebunmu menunggu.'], '▶ P', '#5a4632');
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
