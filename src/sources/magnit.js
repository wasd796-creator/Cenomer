import { createHash } from 'node:crypto';
import { CHAINS, LIMITS } from '../config.js';
import { TTLCache, SingleFlight } from '../cache.js';
import { fetchJson } from '../http.js';
import { cleanSpaces, extractMeasure, normalizeAddress, roundMoney } from '../normalize.js';

const MAGNIT_BASE = 'https://magnit.ru';
const MAGNIT_HEADERS = {
  Accept: 'application/json',
  'Content-Type': 'application/json',
  'X-Device-Platform': 'Web',
  'X-Client-Name': 'magnit',
  'X-Device-ID': '7c1f4a62-9d3b-4e58-a2f1-6b0c8d9e1f23',
};

// Квадрат вокруг центра города: магазины фильтруются по названию города в адресе.
const GEO_RADIUS = 0.3;
const STORE_PAGE_SIZE = 50;
const STORE_MAX_PAGES = 8;
// shortcut: поиск по каждому магазину — отдельный запрос; в крупных городах магазинов сотни,
// поэтому берём ближайшие к центру (с доставкой в приоритете). При необходимости лимит поднимается.
const MAX_STORES_PER_CITY = 60;
const SEARCH_CONCURRENCY = 10;

// Резервные описания на случай недоступности справочника магазинов (включая Химиков, 19 и 43).
const FALLBACK_STORES = [
  { code: '427560', name: 'Магнит', address: 'Кемерово, проспект Ленина, 75', lat: 55.3443, lon: 86.1165, delivery: true },
  { code: '427588', name: 'Магнит', address: 'Кемерово, улица Попова, 5/1', lat: 55.4018, lon: 86.0147, delivery: true },
  { code: '427548', name: 'Магнит', address: 'Кемерово, бульвар Строителей, 28', lat: 55.3452, lon: 86.1671, delivery: true },
  { code: '084588', name: 'Магнит', address: 'Кемерово, Октябрьский проспект, 56', lat: 55.3518, lon: 86.1534, delivery: true },
  { code: '427463', name: 'Магнит', address: 'Кемерово, проспект Шахтёров, 42А', lat: 55.3947, lon: 86.1124, delivery: true },
  { code: '427467', name: 'Магнит', address: 'Кемерово, улица Леонова, 9', lat: 55.393, lon: 86.0165, delivery: true },
  { code: '883422', name: 'Магнит', address: 'Кемерово, улица Менжинского, 22', lat: 55.4249, lon: 86.1259, delivery: true },
  { code: '684978', name: 'Магнит', address: 'Кемерово, бульвар Строителей, д 67, пом. 195', lat: 55.328, lon: 86.1794, delivery: true },
  { code: '427454', name: 'Магнит', address: 'Кемерово, проспект Химиков, д 19', lat: 55.341965, lon: 86.1737, delivery: true },
  { code: '427401', name: 'Магнит', address: 'Кемерово, проспект Химиков, д 43', lat: 55.345241, lon: 86.184853, delivery: true },
];

const storesCache = new TTLCache({ ttlMs: LIMITS.magnitStoresTtlMs, max: 120 });
const storesFlight = new SingleFlight();

function normalizePart(value) {
  return String(value || '').trim().toLowerCase().replace(/ё/g, 'е');
}

/** Магазин относится к самому городу: одна из частей адреса — название города («г Казань», «Москва г», «Казань»). */
function isCityStore(rawAddress, city) {
  const aliases = city.aliases.map(normalizePart);
  return String(rawAddress || '').split(',').some((part) => {
    const cleaned = normalizePart(part).replace(/^(?:г\.?\s+|город\s+)/, '').replace(/\s+г\.?$/, '').trim();
    return aliases.includes(cleaned);
  });
}

function storeNameFor(store, fallback) {
  const type = store?.storeTypeV2 || fallback?.type;
  if (type === 'ME') return 'Магнит Семейный';
  return 'Магнит';
}

async function fetchStoresPage(city, offset) {
  const { lat, lon } = city.center;
  const json = await fetchJson(`${MAGNIT_BASE}/webgate/v1/stores-facade/search/detail`, {
    method: 'POST',
    headers: MAGNIT_HEADERS,
    body: JSON.stringify({
      filters: {
        geo: {
          typeName: 'box',
          leftTopPoint: { latitude: lat + GEO_RADIUS, longitude: lon - GEO_RADIUS },
          rightBottomPoint: { latitude: lat - GEO_RADIUS, longitude: lon + GEO_RADIUS },
        },
        storeTypeListV2: ['MM', 'ME'],
      },
      pagination: { offset, size: STORE_PAGE_SIZE },
      sorting: { sortBy: 'SORT_BY_CITY', sortType: 'SORT_TYPE_ASC' },
    }),
    timeout: 10000,
    retries: 1,
    label: 'Магнит (справочник магазинов)',
  });
  return Array.isArray(json?.data) ? json.data : [];
}

async function loadStoresForCity(city) {
  const cached = storesCache.get(city.id);
  if (cached) return cached;

  return storesFlight.run(city.id, async () => {
    try {
      const byCode = new Map();
      for (let page = 0, offset = 0; page < STORE_MAX_PAGES; page += 1) {
        const data = await fetchStoresPage(city, offset);
        for (const store of data) {
          const code = String(store?.externalId?.storeCode || '');
          if (code) byCode.set(code, store);
        }
        if (data.length < STORE_PAGE_SIZE) break;
        offset += STORE_PAGE_SIZE;
      }

      const stores = [];
      for (const store of byCode.values()) {
        const code = String(store?.externalId?.storeCode || '');
        const type = store.storeTypeV2;
        if (!code || (type !== 'MM' && type !== 'ME')) continue;
        if (!isCityStore(store.address, city)) continue;
        const types = Array.isArray(store.deliveryTypeList) ? store.deliveryTypeList : [];
        const delivery = types.includes('DELIVERY_TYPE_DELIVERY');
        const pickup = types.includes('DELIVERY_TYPE_PICKUP');
        if (!delivery && !pickup) continue;
        stores.push({
          code,
          type,
          name: storeNameFor(store),
          rawAddress: String(store.address || ''),
          address: normalizeAddress(store.address) || '',
          lat: store.coordinates?.latitude ?? null,
          lon: store.coordinates?.longitude ?? null,
          delivery,
          pickup,
          fromFallback: false,
        });
      }
      if (!stores.length) throw new Error('магазины не найдены в справочнике');
      const result = { stores, error: null };
      storesCache.set(city.id, result);
      return result;
    } catch (error) {
      // Резервный список адресов есть только для Кемерова.
      const stores = city.id === 'kemerovo' ? FALLBACK_STORES.map((store) => ({ ...store, rawAddress: store.address, fromFallback: true })) : [];
      return { stores, error: error.message || 'справочник магазинов недоступен' };
    }
  });
}

/** Магазины выбранного города: ближайшие к центру (с доставкой в приоритете), не больше лимита. */
function storesForCity(stores, city) {
  const distance = (store) => (store.lat == null || store.lon == null
    ? Infinity
    : (store.lat - city.center.lat) ** 2 + ((store.lon - city.center.lon) * Math.cos((city.center.lat * Math.PI) / 180)) ** 2);
  return stores
    .slice()
    .sort((a, b) => Number(b.delivery) - Number(a.delivery) || distance(a) - distance(b))
    .slice(0, MAX_STORES_PER_CITY);
}

function measureLabel(name) {
  const measure = extractMeasure(name);
  if (!measure) return null;
  const match = String(name).match(/\d+(?:[.,]\d+)?\s*(?:кг|гр|г|мл|л|шт|уп)(?![а-яa-z])/i);
  return match ? cleanSpaces(match[0]) : null;
}

function pickImage(item) {
  const gallery = Array.isArray(item.gallery) ? item.gallery : [];
  const urls = gallery
    .map((entry) => (typeof entry === 'string' ? entry : entry?.url))
    .filter((url) => typeof url === 'string' && /^https?:\/\//.test(url));
  const image = urls.find((url) => !/\.(mp4|webm|mov)(\?|$)/i.test(url) && !/video/i.test(url));
  return image || urls[0] || null;
}

function extractItem(item) {
  const priceKop = Number(item.price);
  if (!Number.isFinite(priceKop) || priceKop <= 0) return null;
  if (Number(item.quantity) === 0) return null;
  const price = roundMoney(priceKop / 100);
  const oldKop = Number(item.promotion?.oldPrice);
  const oldPrice = Number.isFinite(oldKop) && oldKop > priceKop ? roundMoney(oldKop / 100) : null;
  const name = cleanSpaces(item.name);
  if (!name) return null;
  const productId = String(item.id || item.productId || item.seoCode || name);
  const seoCode = item.seoCode ? String(item.seoCode) : '';
  return {
    productId,
    seoCode,
    name,
    price,
    oldPrice,
    image: pickImage(item),
    weight: measureLabel(name),
    rating: item.ratings?.rating ?? null,
    badges: (item.badges || []).map((badge) => cleanSpaces(badge?.text)).filter(Boolean).slice(0, 3),
  };
}

async function searchStore(store, term) {
  const json = await fetchJson(`${MAGNIT_BASE}/webgate/v2/goods/search`, {
    method: 'POST',
    headers: MAGNIT_HEADERS,
    body: JSON.stringify({
      term,
      includeAdultGoods: true,
      catalogType: '1',
      storeType: '1',
      storeCode: store.code,
      sort: { order: 'desc', type: 'discount' },
      pagination: { limit: LIMITS.magnitPerStoreLimit, offset: 0 },
    }),
    timeout: 11000,
    retries: 1,
    label: `Магнит (магазин ${store.code})`,
  });
  const rawItems = Array.isArray(json?.items) ? json.items : [];
  const items = [];
  const seen = new Set();
  for (const raw of rawItems) {
    const item = extractItem(raw);
    if (!item) continue;
    const key = `${item.productId}|${item.price}|${item.oldPrice ?? 0}`;
    if (seen.has(key)) continue;
    seen.add(key);
    items.push(item);
  }
  return { items, totalCount: json?.pagination?.totalCount ?? json?.totalCount ?? rawItems.length };
}

async function runPool(items, limit, worker) {
  let cursor = 0;
  const results = new Array(items.length);
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      try {
        results[index] = { ok: true, value: await worker(items[index], index) };
      } catch (error) {
        results[index] = { ok: false, error };
      }
    }
  });
  await Promise.all(runners);
  return results;
}

/**
 * Группирует одинаковые товары по одной цене и условиям получения в один оффер
 * со списком адресов и кодов магазинов (адреса не дублируются).
 */
function groupOffers(storeItems) {
  const groups = new Map();
  for (const { store, items } of storeItems) {
    for (const item of items) {
      const key = [item.productId, item.price, item.oldPrice ?? 0, store.delivery ? 'd' : 'p', store.name].join('|');
      let group = groups.get(key);
      if (!group) {
        group = {
          key,
          productId: item.productId,
          seoCode: item.seoCode,
          name: item.name,
          price: item.price,
          oldPrice: item.oldPrice,
          storeName: store.name,
          delivery: store.delivery,
          weight: null,
          image: null,
          rating: null,
          badges: [],
          addresses: new Set(),
          coords: new Map(),
          codes: [],
        };
        groups.set(key, group);
      }
      group.addresses.add(store.address);
      if (Number.isFinite(store.lat) && Number.isFinite(store.lon)) group.coords.set(store.address, { lat: store.lat, lon: store.lon });
      if (!group.codes.includes(store.code)) group.codes.push(store.code);
      if (!group.weight && item.weight) group.weight = item.weight;
      if (!group.image && item.image) group.image = item.image;
      if (group.rating == null && item.rating != null) group.rating = item.rating;
      for (const badge of item.badges) {
        if (group.badges.length < 3 && !group.badges.includes(badge)) group.badges.push(badge);
      }
    }
  }

  const offers = [];
  for (const group of groups.values()) {
    const addresses = [...group.addresses].sort((a, b) => a.localeCompare(b, 'ru'));
    const shopIds = group.codes.map((code) => `magnit:${code}`);
    const discount = group.oldPrice ? Math.round((1 - group.price / group.oldPrice) * 100) : 0;
    offers.push({
      id: `magnit:${createHash('sha1').update(group.key).digest('hex').slice(0, 12)}`,
      sourceId: 'magnit',
      sourceName: 'magnit.ru',
      chain: 'magnit',
      chainName: CHAINS.magnit.name,
      shopId: shopIds[0],
      shopIds,
      shopName: group.storeName,
      address: addresses[0],
      addresses,
      addressCount: addresses.length,
      points: addresses.map((address) => ({ address, ...(group.coords.get(address) || {}) })).filter((point) => Number.isFinite(point.lat) && Number.isFinite(point.lon)),
      delivery: group.delivery ? 'Магнит · доставка' : 'Магнит · самовывоз',
      eta: null,
      // Без seoCode часть карточек /product/<id> отдаёт 404 — ведём на полный адрес /product/<id>-<seoCode>.
      url: /^\d+$/.test(group.productId)
        ? `${MAGNIT_BASE}/product/${group.productId}${group.seoCode ? `-${encodeURIComponent(group.seoCode)}` : ''}`
        : `${MAGNIT_BASE}/search?term=${encodeURIComponent(group.name)}`,
      name: group.name,
      price: group.price,
      oldPrice: group.oldPrice,
      discount,
      image: group.image,
      weight: group.weight,
      rating: group.rating,
      badges: group.badges,
      inStock: true,
      foundVia: 'search',
    });
  }
  offers.sort((a, b) => a.price - b.price || a.name.localeCompare(b.name, 'ru'));
  return offers;
}

/**
 * Поиск по официальному API Магнита во всех магазинах «Магнит» и «Магнит Семейный» выбранного города.
 * Возвращает { offers, storeResults, errors, storesError, noStores }.
 */
export async function searchMagnit(term, city) {
  const { stores: allStores, error: storesError } = await loadStoresForCity(city);
  const activeStores = storesForCity(allStores, city);
  if (!activeStores.length) {
    return { offers: [], storeResults: [], errors: storesError ? [`справочник магазинов: ${storesError}`] : [], storesError: storesError || null, noStores: true };
  }
  const results = await runPool(activeStores, SEARCH_CONCURRENCY, (store) => searchStore(store, term));

  const storeItems = [];
  const storeResults = [];
  const errors = [];
  results.forEach((result, index) => {
    const store = activeStores[index];
    if (result.ok) {
      storeItems.push({ store, items: result.value.items });
      storeResults.push({ code: store.code, address: store.address, ok: true, count: result.value.items.length });
    } else {
      const error = result.error?.message || 'ошибка запроса';
      storeResults.push({ code: store.code, address: store.address, ok: false, error, count: 0 });
      errors.push(`${store.address}: ${error}`);
    }
  });

  if (results.length > 0 && storeResults.every((store) => !store.ok)) {
    throw new Error(`официальный API Магнита недоступен (${errors[0] || 'нет ответа'})`);
  }
  if (storesError) errors.unshift(`справочник магазинов: ${storesError}`);

  const offers = groupOffers(storeItems);
  return { offers, storeResults, errors, storesError: storesError || null, noStores: false };
}
