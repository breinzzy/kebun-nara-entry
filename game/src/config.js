// Every tuning number, colour and crop in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below
// depends on the screen size.
//
// KEBUN ATAP NARA: Nara, tukang kebun atap kos di Jakarta, punya 28 hari
// untuk mengisi peti warung sampai 1.200 koin sebelum Panen Raya. Enam tanaman
// bayar di jadwal berbeda, air dan tanah kebawa antar-hari, dan tiap minggu
// musim menghargai satu tanaman dua kali lipat — tanam sekarang, atau tunggu
// minggu bonusnya. Kucing oranye Kopi selalu mengikutinya ke mana-mana.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The campaign: 28 days, 4 weeks, 2 seasons. Day 28 ends at the Panen Raya festival. */
export const CAMPAIGN = {
  days: 28,
  targetCoins: 1200,
  weeks: 4,
  daysPerWeek: 7,
  startCoins: 60,
  startSeeds: { kangkung: 6, wortel: 4, cabai: 3, tomat: 2, matahari: 2, labu: 1 },
};

/** Beds: 6 columns x 4 rows = 24 plots. */
export const BEDS = { cols: 6, rows: 4 };

export const PLAYER = { speed: 340, radius: 20 };

/** Tools, in belt order. 1 Cangkul, 2 Benih, 3 Siram, 4 Panen. */
export const TOOLS = ['cangkul', 'benih', 'siram', 'panen'];
export const TOOL_NAMES = { cangkul: 'Cangkul', benih: 'Benih', siram: 'Siram', panen: 'Panen' };

/** Water: a crop only grows on a day its plot holds water at dusk. */
export const WATER = {
  max: 100,
  needToGrow: 25,
  dryPerDayKemarau: 30,
  dryPerDayHujan: 12,
  waterCanAdds: 60,
  rainSets: 100,
};

/** Soil: every harvest eats fertility; low fertility halves growth. Compost restores it. */
export const SOIL = {
  max: 100,
  start: 80,
  perHarvest: 12,
  lowBelow: 30,
  lowGrowth: 0.5,
  compostRestores: 40,
  compostPrice: 15,
};

/** A pest eats one day of growth if left on the plot at dusk. Click it to shoo it away. */
export const PEST = { dailyChance: 0.09, eatsGrowth: 1 };

/** Two dry days in a row withers a crop; clear it with the hoe. */
export const WITHER_DRY_DAYS = 2;

/** The week's featured crop sells at double price. */
export const SEASON_BONUS = 2;

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'kebun-nara.best';

export const PALETTE = {
  backdrop: '#241a2e',
  skyTop: '#6ea8d8',
  skyMid: '#a8cdea',
  skyBot: '#dceef8',
  soilDark: '#5a3a28',
  soil: '#86603c',
  soilWet: '#5d3a20',
  bedEdge: '#8a5a3b',
  bedWallL: '#a9714b',
  bedWallR: '#6e4429',
  roof: '#c9a87e',
  roofEdge: '#8a5a3b',
  roofLine: 'rgba(90,58,40,0.5)',
  grass: '#5f9e52',
  grassDark: '#4a7d42',
  path: '#c9a86a',
  panel: '#fff7e6',
  panelDark: '#2e2118',
  text: '#2e2118',
  textLight: '#fff7e6',
  muted: '#8a7a68',
  gold: '#f2c94c',
  coin: '#ffd94d',
  red: '#e5534b',
  water: '#4fc3f7',
  ready: '#ffd94d',
  skyline: '#3a2b4d',
  skylineFar: '#4a3560',
  windowLit: '#ffd166',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
