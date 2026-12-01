// The season's calendar: 28 days in 4 weeks. Weeks 1–2 are Kemarau (dry: water
// drains fast, sunflowers shine); weeks 3–4 are Hujan (rain waters the beds for
// free, pumpkins and tomatoes shine). Each week names one featured crop that
// sells at double price, so the calendar — not just the clock — decides what
// to plant. Weather is drawn from the seeded random, so a seed replays the
// same 28 days.

import { CAMPAIGN } from './config.js';
import { CROP_ORDER } from './crops.js';

export const SEASONS = {
  kemarau: { id: 'kemarau', name: 'Kemarau', icon: '☀', dryPerDay: 30 },
  hujan: { id: 'hujan', name: 'Hujan', icon: '🌧', dryPerDay: 12 },
};

/** Week 1-2 Kemarau, week 3-4 Hujan. */
export function seasonOf(day) {
  return day <= 14 ? SEASONS.kemarau : SEASONS.hujan;
}

export function weekOf(day) {
  return Math.min(CAMPAIGN.weeks, 1 + Math.floor((day - 1) / CAMPAIGN.daysPerWeek));
}

/** The week's featured crop, rotating so every crop gets a bonus week. */
export function featuredOfWeek(week) {
  const rotation = ['labu', 'matahari', 'tomat', 'cabai'];
  return rotation[(week - 1) % rotation.length];
}

/**
 * The 28-day forecast, drawn once per game from the seeded random: each day is
 * cerah (sunny), hujan (rain waters every bed), or mendung (cloudy). Rain is
 * common in Hujan weeks, rare in Kemarau weeks.
 */
export function makeForecast(random) {
  const days = [];
  for (let day = 1; day <= CAMPAIGN.days; day += 1) {
    const season = seasonOf(day);
    const roll = random();
    let weather;
    if (season.id === 'kemarau') weather = roll < 0.72 ? 'cerah' : roll < 0.9 ? 'mendung' : 'hujan';
    else weather = roll < 0.34 ? 'cerah' : roll < 0.62 ? 'mendung' : 'hujan';
    days.push(weather);
  }
  return days;
}

export const WEATHER_NAMES = { cerah: 'Cerah', mendung: 'Mendung', hujan: 'Hujan' };
export const WEATHER_ICONS = { cerah: '☀', mendung: '☁', hujan: '🌧' };

/** The crop the season rewards, for the calendar's hint line. */
export function seasonHint(day) {
  const season = seasonOf(day);
  const featured = CROP_ORDER.find((id) => id === featuredOfWeek(weekOf(day)));
  if (season.id === 'kemarau') return `Kemarau: air cepat kering — ${featured} lagi mahal minggu ini`;
  return `Hujan: hujan menyiram gratis — ${featured} lagi mahal minggu ini`;
}
