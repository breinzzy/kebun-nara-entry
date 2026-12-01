// The six crops: what they cost, how long they take, what they sell for, and how
// they look at every stage. A fast crop pays little and often; a slow one pays
// much but ties up the bed for a week — the choice between them is the game.

export const CROPS = {
  kangkung: {
    id: 'kangkung', name: 'Kangkung', short: 'Kangkung', days: 2, seedPrice: 4, sellPrice: 9,
    leaf: '#3fae5a', stem: '#2e7d46', fruit: '#7ed491',
    blurb: '2 hari · panen cepat, untung tipis',
  },
  wortel: {
    id: 'wortel', name: 'Wortel', short: 'Wortel', days: 3, seedPrice: 6, sellPrice: 15,
    leaf: '#57b368', stem: '#3d8b4f', fruit: '#ff8c42',
    blurb: '3 hari · akar oranye di bawah daun',
  },
  cabai: {
    id: 'cabai', name: 'Cabai', short: 'Cabai', days: 4, seedPrice: 10, sellPrice: 26,
    leaf: '#2f9e44', stem: '#276b33', fruit: '#e03131',
    blurb: '4 hari · pedas, harga menanjak',
  },
  tomat: {
    id: 'tomat', name: 'Tomat', short: 'Tomat', days: 5, seedPrice: 12, sellPrice: 32,
    leaf: '#37925a', stem: '#2b6e44', fruit: '#e63946',
    blurb: '5 hari · butuh air rajin-rajin',
  },
  matahari: {
    id: 'matahari', name: 'Bunga Matahari', short: 'Matahari', days: 6, seedPrice: 14, sellPrice: 40,
    leaf: '#2f9e44', stem: '#2b7a3d', fruit: '#ffd60a',
    blurb: '6 hari · mekar paling tinggi di Kemarau',
  },
  labu: {
    id: 'labu', name: 'Labu', short: 'Labu', days: 7, seedPrice: 18, sellPrice: 55,
    leaf: '#3d9950', stem: '#2f7a3e', fruit: '#f48c06',
    blurb: '7 hari · raksasa minggu ini, untung besar',
  },
};

export const CROP_ORDER = ['kangkung', 'wortel', 'cabai', 'tomat', 'matahari', 'labu'];

/** Growth stages: 0 seed, 1 sprout, 2 young, 3 mature, 4 ready to harvest. */
export const STAGE_NAMES = ['Benih', 'Tunas', 'Tumbuh', 'Dewasa', 'Siap panen'];

/** Which stage a crop shows for `growth` watered days out of `days` needed. */
export function stageOf(crop, growth) {
  if (growth <= 0) return 0;
  if (growth >= crop.days) return 4;
  const frac = growth / crop.days;
  if (frac < 0.25) return 1;
  if (frac < 0.6) return 2;
  return 3;
}

/** Sale price, doubled when the crop is the week's featured one. */
export function sellPrice(crop, featuredId) {
  return crop.sellPrice * (crop.id === featuredId ? 2 : 1);
}
