import { roundMoney } from './normalize.js';
import { getStore } from './storage.js';

// История минимальных цен товаров: один снимок каталога в день на город.
// Хранится в Netlify Blobs (прод) или в ~/.cenomer (локальный сервер).
const STORE_NAME = 'cenomer-price-history';
const MAX_DAYS = 31;
const COMPARE_MIN_DAYS = 6;
const MEMORY_TTL_MS = 5 * 60 * 1000;
const memory = new Map();
const flights = new Map();

export function dayKey(date) {
  return new Date(date).toISOString().slice(0, 10);
}

function diffDays(fromKey, toKey) {
  return Math.round((Date.parse(`${toKey}T00:00:00Z`) - Date.parse(`${fromKey}T00:00:00Z`)) / 86400000);
}

function emptyHistory() {
  return { days: {} };
}

function sanitize(raw) {
  if (!raw || typeof raw !== 'object' || !raw.days || typeof raw.days !== 'object') return emptyHistory();
  const days = {};
  for (const [key, prices] of Object.entries(raw.days)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key) || !prices || typeof prices !== 'object') continue;
    const clean = {};
    for (const [id, price] of Object.entries(prices)) {
      const value = Number(price);
      if (typeof id === 'string' && id && Number.isFinite(value) && value > 0) clean[id] = roundMoney(value);
    }
    if (Object.keys(clean).length) days[key] = clean;
  }
  return { days };
}

function prune(history) {
  const keys = Object.keys(history.days).sort();
  for (const key of keys.slice(0, Math.max(0, keys.length - MAX_DAYS))) delete history.days[key];
}

export async function loadHistory(cityId) {
  const cached = memory.get(cityId);
  if (cached && Date.now() - cached.loadedAt < MEMORY_TTL_MS) return cached.history;
  if (flights.has(cityId)) return flights.get(cityId);
  const flight = (async () => {
    let history = emptyHistory();
    try {
      const text = await (await getStore(STORE_NAME)).getText(cityId);
      if (text) history = sanitize(JSON.parse(text));
    } catch (error) {
      console.warn(`[history] не удалось загрузить историю ${cityId}: ${error?.message || error}`);
      // Ошибку кэшируем ненадолго, чтобы следующий запрос попробовал снова.
      memory.set(cityId, { history, loadedAt: Date.now() - MEMORY_TTL_MS + 30_000 });
      return history;
    }
    memory.set(cityId, { history, loadedAt: Date.now() });
    return history;
  })().finally(() => flights.delete(cityId));
  flights.set(cityId, flight);
  return flight;
}

export async function saveHistory(cityId, history) {
  prune(history);
  memory.set(cityId, { history, loadedAt: Date.now() });
  try {
    await (await getStore(STORE_NAME)).setText(cityId, JSON.stringify(history));
    return true;
  } catch (error) {
    console.warn(`[history] не удалось сохранить историю ${cityId}: ${error?.message || error}`);
    return false;
  }
}

/** Добавляет к товарам сравнение с ценой неделю назад, если снимок уже накоплен. */
export function applyHistory(products, history, now = new Date()) {
  if (!history?.days) return 0;
  const today = dayKey(now);
  let targetKey = null;
  for (const key of Object.keys(history.days).sort()) {
    if (diffDays(key, today) >= COMPARE_MIN_DAYS) targetKey = key;
  }
  if (!targetKey) return 0;
  const days = diffDays(targetKey, today);
  if (days > MAX_DAYS + 1) return 0;
  const thenPrices = history.days[targetKey];
  let count = 0;
  for (const product of products) {
    const then = thenPrices[product.id];
    if (!Number.isFinite(then) || then <= 0) continue;
    const changePct = Math.round(((product.priceMin - then) / then) * 100);
    if (Math.abs(changePct) < 1) continue;
    product.history = { days, then: roundMoney(then), changePct };
    count += 1;
  }
  return count;
}

/**
 * Ряд минимальных цен по дням для набора id товаров: [{ date, price, count }].
 * Дни без единого совпадения пропускаются — дыры в истории не дорисовываются.
 */
export function historySeries(history, ids, { days = MAX_DAYS, now = new Date() } = {}) {
  const today = dayKey(now);
  const wanted = new Set(ids);
  const keys = Object.keys(history?.days || {})
    .filter((key) => {
      const age = diffDays(key, today);
      return age >= 0 && age < days;
    })
    .sort();
  const series = [];
  for (const date of keys) {
    let price = null;
    let count = 0;
    for (const [id, value] of Object.entries(history.days[date])) {
      if (!wanted.has(id)) continue;
      count += 1;
      if (price === null || value < price) price = value;
    }
    if (price !== null) series.push({ date, price: roundMoney(price), count });
  }
  return series;
}

/** Запоминает цены сегодняшнего каталога — не чаще одного раза в день. */
export function rememberCatalogDay(history, products, now = new Date()) {
  if (!products.length) return false;
  const today = dayKey(now);
  if (history.days[today]) return false;
  const prices = {};
  for (const product of products) {
    if (Number.isFinite(product.priceMin) && product.priceMin > 0) prices[product.id] = roundMoney(product.priceMin);
  }
  if (!Object.keys(prices).length) return false;
  history.days[today] = prices;
  prune(history);
  return true;
}
