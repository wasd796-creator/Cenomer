import { createHash } from 'node:crypto';
import { CHAINS, LIMITS } from '../config.js';
import { TTLCache, SingleFlight } from '../cache.js';
import { fetchJson, sleep } from '../http.js';
import { cleanSpaces, extractMeasure, normalizeAddress, normalizeForSearch, roundMoney } from '../normalize.js';
import { EDA_SHOPS } from './eda-shops.js';

const EDA_BASE = 'https://eda.yandex.ru';
const MENU_CONCURRENCY = 14;
// Каталог без запроса: верхние разделы меню и первые товары каждого раздела.
const CATALOG_CATEGORY_LIMIT = 12;
const CATALOG_ITEMS_PER_CATEGORY = 10;
const CATALOG_TREE_CONCURRENCY = 6;

const EDA_HEADERS = {
  Accept: 'application/json',
  'Content-Type': 'application/json',
  Origin: EDA_BASE,
  Referer: `${EDA_BASE}/`,
};

const shopInfoCache = new TTLCache({ ttlMs: LIMITS.edaShopInfoTtlMs, max: 80 });
const shopInfoFlight = new SingleFlight();

// Для городов вне Кемеровской области магазины наших сетей ищутся через FTS Яндекс Еды по слагу бренда.
const BRAND_CHAINS = {
  paterocka: { chain: 'pyaterochka', label: 'Пятёрочка' },
  pyaterochka: { chain: 'pyaterochka', label: 'Пятёрочка' },
  lenta_onlajn: { chain: 'lenta', label: 'Супер Лента' },
  lenta: { chain: 'lenta', label: 'Гипер Лента' },
  cizik: { chain: 'chizhik', label: 'Чижик' },
  magnit_celevaya: { chain: 'magnit', label: 'Магнит' },
  magnit_semejnyj_celevaya: { chain: 'magnit', label: 'Магнит Семейный' },
  monetka_ritejl: { chain: 'monetka', label: 'Монетка' },
  moya_cena: { chain: 'moya_cena', label: 'Моя цена' },
  fix_price: { chain: 'fix_price', label: 'Fix Price' },
  okej_new: { chain: 'okej', label: "О'КЕЙ" },
  okej: { chain: 'okej', label: "О'КЕЙ" },
  galamart: { chain: 'galamart', label: 'Галамарт' },
  perekrestok: { chain: 'perekrestok', label: 'Перекрёсток' },
  vkusvill: { chain: 'vkusvill', label: 'ВкусВилл' },
  vkusvill_giper: { chain: 'vkusvill', label: 'ВкусВилл Гипер' },
  asan_giper: { chain: 'auchan', label: 'Ашан' },
  atak: { chain: 'auchan', label: 'Ашан Супермаркет' },
  diksi_celevaa: { chain: 'diksi', label: 'Дикси' },
  vernyj_obaij: { chain: 'verny', label: 'Верный' },
  metro_giper: { chain: 'metro', label: 'METRO' },
  sambjeri_vldv: { chain: 'sambieri', label: 'Самбери' },
  samberi_gipermarket: { chain: 'sambieri', label: 'Самбери Гипермаркет' },
  azbuka_vkusa: { chain: 'azbuka', label: 'Азбука вкуса' },
  avdaily: { chain: 'azbuka', label: 'Азбука Daily' },
  zizn_mart: { chain: 'zhiznmart', label: 'Жизньмарт' },
  krasnyj_yar: { chain: 'krasnyyar', label: 'Красный Яр' },
  komandor_retail: { chain: 'komandor', label: 'Командор' },
  remi_shop: { chain: 'remi', label: 'Реми' },
  magnolia_new: { chain: 'magnoliya', label: 'Магнолия' },
  bahetle_2_0_shop: { chain: 'bakhetle', label: 'Бахетле' },
};
const DISCOVERY_TERMS = ['молоко', 'продукты'];
const SHOPS_PER_CHAIN = 2;
const MAX_DYNAMIC_SHOPS = 36;
const cityShopsCache = new TTLCache({ ttlMs: LIMITS.edaShopInfoTtlMs, max: 120 });
const cityShopsFlight = new SingleFlight();

// Данные из последних FTS-ответов: время доставки и web-ссылка на поиск в магазине.
const etaBySlug = new Map();
const linkBySlug = new Map();

// Любой слаг магазина (включая устаревшие алиасы) → каноническое описание из EDA_SHOPS.
const SHOP_BY_SLUG = new Map();
for (const def of EDA_SHOPS) {
  SHOP_BY_SLUG.set(def.slug, def);
  for (const alias of def.aliases || []) SHOP_BY_SLUG.set(alias, def);
}

function imageUrl(url) {
  if (!url || typeof url !== 'string') return null;
  const normalized = url.replace('{w}x{h}', '600x600');
  return /^https?:\/\//.test(normalized) ? normalized : null;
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

async function fetchShopInfo(def) {
  const cacheKey = def.slug;
  const cached = shopInfoCache.get(cacheKey);
  if (cached) return cached;

  return shopInfoFlight.run(cacheKey, async () => {
    const fallback = {
      slug: def.slug,
      name: def.label,
      brandSlug: def.brandSlug,
      city: def.city,
      address: normalizeAddress(def.address) || def.address,
      rating: null,
      lat: def.lat,
      lon: def.lon,
      fromFallback: true,
    };
    try {
      const json = await fetchJson(`${EDA_BASE}/eats/v1/retail-catalog/v1/shop`, {
        method: 'POST',
        headers: EDA_HEADERS,
        body: JSON.stringify({
          slug: def.slug,
          location: { lat: def.lat, lon: def.lon },
          shipping_types: ['delivery'],
          ecombo_subscribed: false,
        }),
        timeout: 10000,
        retries: 1,
        label: `Яндекс Еда (магазин ${def.label})`,
      });
      const shop = json?.found_shop?.shop;
      if (!shop) throw new Error('магазин не найден в ответе');
      const location = shop.address?.location;
      const lat = Number(location?.lat);
      const lon = Number(location?.lon);
      const info = {
        slug: def.slug,
        name: cleanSpaces(shop.name) || def.label,
        brandSlug: shop.brand?.slug || def.brandSlug,
        address: normalizeAddress(shop.address?.short) || fallback.address,
        city: shop.address?.city || def.city,
        rating: shop.rating?.rating ?? null,
        ratingCount: shop.rating?.rating_count || null,
        lat: Number.isFinite(lat) ? lat : def.lat,
        lon: Number.isFinite(lon) ? lon : def.lon,
        fromFallback: false,
      };
      shopInfoCache.set(cacheKey, info);
      return info;
    } catch (error) {
      // Адрес из проверочного запроса лучше, чем отсутствие предложений,
      // но факт сбоя вернём в статусах через menu-запрос.
      fallback.error = error.message;
      return fallback;
    }
  });
}

async function fetchFtsAt(point, term) {
  const json = await fetchJson(`${EDA_BASE}/eats/v1/full-text-search/v1/search`, {
    method: 'POST',
    headers: EDA_HEADERS,
    body: JSON.stringify({ text: term, filters: [], location: { latitude: point.lat, longitude: point.lon } }),
    timeout: 9000,
    retries: 1,
    label: 'Яндекс Еда (полнотекстовый поиск)',
  });
  const placesBlock = (json?.blocks || []).find((block) => block.type === 'places');
  return placesBlock?.payload ? Object.values(placesBlock.payload) : [];
}

/** Полнотекстовый поиск по нескольким точкам города; результаты сводятся к нашим магазинам. */
async function fetchFts(term, city, shopBySlug = SHOP_BY_SLUG) {
  const points = city.ftsPoints;
  const outcomes = await Promise.allSettled(points.map((point) => fetchFtsAt(point, term)));
  const places = new Map();
  const errors = [];

  outcomes.forEach((outcome) => {
    if (outcome.status === 'rejected') {
      errors.push(outcome.reason?.message || 'ошибка запроса');
      return;
    }
    for (const place of outcome.value) {
      if (!place?.slug) continue;
      const def = shopBySlug.get(place.slug);
      if (!def) continue; // другие сети и форматы нам не нужны
      // Ключи — канонические слаги, даже если полнотекстовый поиск вернул алиас.
      if (place.delivery?.text && !etaBySlug.has(def.slug)) etaBySlug.set(def.slug, place.delivery.text);
      if (place.link?.web && !linkBySlug.has(def.slug)) linkBySlug.set(def.slug, place.link.web);
      const existing = places.get(def.slug);
      if (!existing) {
        places.set(def.slug, { ...place, items: [...(place.items || [])] });
        continue;
      }
      const known = new Set(existing.items.map((item) => `${item.public_id || item.id || item.slug || item.title}|${item.decimal_price || item.price}`));
      for (const item of place.items || []) {
        const key = `${item.public_id || item.id || item.slug || item.title}|${item.decimal_price || item.price}`;
        if (!known.has(key)) {
          known.add(key);
          existing.items.push(item);
        }
      }
      if (!existing.link?.web && place.link?.web) existing.link = place.link;
    }
  });

  return { places, errors, pointsCount: points.length };
}

async function fetchMenu(def, shopInfo, term) {
  const json = await fetchJson(`${EDA_BASE}/api/v1/menu/search`, {
    method: 'POST',
    headers: EDA_HEADERS,
    body: JSON.stringify({ place_slug: def.slug, text: term, location: { lat: shopInfo.lat, lon: shopInfo.lon } }),
    timeout: 11000,
    retries: 1,
    label: `Яндекс Еда (поиск в ${def.label})`,
  });
  const products = json?.blocks?.[0]?.payload?.products;
  return Array.isArray(products) ? products : [];
}

/**
 * Простое множественное число для запроса в меню: «напиток» → «напитки»,
 * «продукт» → «продукты». Используется только как запасной вариант, если точная форма пуста.
 */
function pluralGuess(term) {
  const word = cleanSpaces(term).toLowerCase();
  if (!/^[а-яё]+$/.test(word)) return null;
  if (/(?:а|я|о|е|ё|у|ю|э|и|ы|ь|й)$/.test(word)) return null;
  if (/(?:г|к|х|ж|ч|ш|щ)$/.test(word)) return `${word}и`;
  return `${word}ы`;
}

function infoBadges(promoTypes) {
  return (promoTypes || [])
    .filter((type) => type && type.type !== 'price_discount' && type.text && String(type.text).length <= 24)
    .map((type) => cleanSpaces(type.text))
    .slice(0, 2);
}

function productUrl(def, shopInfo, term, item) {
  const brandSlug = shopInfo?.brandSlug || def.brandSlug;
  // Прямая ссылка на товар: поиск в приложении Яндекса открывает главную вместо нужной позиции.
  const productId = item?.public_id || item?.uid || item?.id;
  if (productId && item?.slug) {
    return `${EDA_BASE}/retail/${brandSlug}/product/${encodeURIComponent(item.slug)}/${encodeURIComponent(productId)}?placeSlug=${encodeURIComponent(def.slug)}`;
  }
  if (!cleanSpaces(term)) return `${EDA_BASE}/retail/${brandSlug}?placeSlug=${def.slug}`;
  const ftsLink = linkBySlug.get(def.slug);
  if (ftsLink) return `${EDA_BASE}${ftsLink}`;
  return `${EDA_BASE}/retail/${brandSlug}/search?query=${encodeURIComponent(term)}&placeSlug=${def.slug}`;
}

/** 403 от Яндекс Еды бывает кратковременным (лимит на пачку запросов) — одна повторная попытка. */
async function fetchJsonRetry403(url, options) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await fetchJson(url, options);
    } catch (error) {
      if (error?.httpStatus === 403 && attempt === 0) {
        await sleep(900);
        continue;
      }
      throw error;
    }
  }
}

/** Верхние разделы меню магазина (Eda отдаёт их в карусели категорий). */
async function fetchCatalogCategories(def) {
  const json = await fetchJsonRetry403(`${EDA_BASE}/api/v2/menu/goods?auto_translate=false`, {
    method: 'POST',
    headers: EDA_HEADERS,
    body: JSON.stringify({ slug: def.slug, maxDepth: 100 }),
    timeout: 11000,
    retries: 1,
    label: `Яндекс Еда (категории ${def.label})`,
  });
  const categories = Array.isArray(json?.payload?.categories) ? json.payload.categories : [];
  const roots = categories.filter((category) => category.parentId == null);
  const carousel = roots.filter((category) => Array.isArray(category.show_in) && category.show_in.includes('categories_carousel'));
  return (carousel.length ? carousel : roots).slice(0, CATALOG_CATEGORY_LIMIT).map((category) => ({
    id: category.id,
    min_items_count: 1,
    max_items_count: CATALOG_ITEMS_PER_CATEGORY,
  }));
}

/** Товары выбранных разделов меню магазина (для режима каталога). */
async function fetchCatalogItems(def, categories) {
  if (!categories.length) throw new Error('в меню магазина нет разделов каталога');
  const json = await fetchJsonRetry403(`${EDA_BASE}/api/v2/menu/goods/get-categories?auto_translate=false`, {
    method: 'POST',
    headers: EDA_HEADERS,
    body: JSON.stringify({ slug: def.slug, categories }),
    timeout: 15000,
    retries: 1,
    label: `Яндекс Еда (каталог ${def.label})`,
  });
  const items = [];
  for (const category of Array.isArray(json?.categories) ? json.categories : []) {
    for (const item of Array.isArray(category.items) ? category.items : []) items.push(item);
  }
  return items;
}

function normalizeMenuProduct(item, def, shopInfo, term) {
  const oldRaw = Number(item.decimalPrice);
  const promoRaw = item.decimalPromoPrice != null && item.decimalPromoPrice !== '' ? Number(item.decimalPromoPrice) : null;
  const hasPromo = promoRaw != null && Number.isFinite(promoRaw) && promoRaw > 0 && Number.isFinite(oldRaw) && promoRaw < oldRaw;
  const price = roundMoney(hasPromo ? promoRaw : Number(item.price ?? oldRaw));
  if (!Number.isFinite(price) || price <= 0) return null;
  const oldPrice = hasPromo ? roundMoney(oldRaw) : null;
  const name = cleanSpaces(item.name);
  if (!name) return null;
  const weight = cleanSpaces(item.weight) || extractMeasure(name)?.label || null;
  const productId = item.public_id || item.uid || item.sku_id || item.slug || name;
  return {
    name,
    weight: weight || null,
    price,
    oldPrice,
    discount: oldPrice ? Math.round((1 - price / oldPrice) * 100) : 0,
    image: imageUrl(item.picture?.url),
    rating: item.rating?.text || (shopInfo?.rating ? `${shopInfo.rating}` : null),
    badges: infoBadges(item.promoTypes),
    inStock: item.available !== false,
    eta: etaBySlug.get(def.slug) || null,
    url: productUrl(def, shopInfo, term, item),
    productId,
  };
}

function normalizeFtsItem(item, def, shopInfo, term) {
  const priceRaw = Number(item.decimal_price ?? String(item.price || '').replace(/[^\d.,]/g, '').replace(',', '.'));
  if (!Number.isFinite(priceRaw) || priceRaw <= 0) return null;
  const price = roundMoney(priceRaw);
  const oldRaw = item.decimal_old_price != null ? Number(item.decimal_old_price) : null;
  const hasOld = oldRaw != null && Number.isFinite(oldRaw) && oldRaw > price;
  const oldPrice = hasOld ? roundMoney(oldRaw) : null;
  const rawPercent = Number(item.price_discount_value);
  const discount = hasOld
    ? Math.round((1 - price / oldPrice) * 100)
    : Number.isFinite(rawPercent) && rawPercent > 0
      ? Math.round(rawPercent)
      : 0;
  const name = cleanSpaces(item.title);
  if (!name) return null;
  const weight = cleanSpaces(item.weight) || extractMeasure(name)?.label || null;
  const productId = item.public_id || item.id || item.slug || name;
  return {
    name,
    weight: weight || null,
    price,
    oldPrice,
    discount,
    image: imageUrl(item.gallery?.[0]?.url || item.picture?.url),
    rating: item.rating?.text || null,
    badges: [],
    inStock: item.in_stock !== 0,
    eta: etaBySlug.get(def.slug) || null,
    url: productUrl(def, shopInfo, term, item),
    productId,
  };
}

/** Магазины наших сетей в городе вне Кемеровской области: поиск по брендам через FTS у центра города. */
async function discoverShops(city) {
  const cached = cityShopsCache.get(city.id);
  if (cached) return cached;

  return cityShopsFlight.run(city.id, async () => {
    const points = city.ftsPoints;
    const jobs = points.flatMap((point) => DISCOVERY_TERMS.map(async (term) => {
      try {
        return await fetchFtsAt(point, term);
      } catch {
        return [];
      }
    }));
    const outcomes = await Promise.all(jobs);
    const found = new Map();
    const perChain = {};
    for (const places of outcomes) {
      for (const place of places) {
        if (!place?.slug || found.has(place.slug)) continue;
        const meta = BRAND_CHAINS[place.brand?.slug];
        if (!meta) continue;
        if ((perChain[meta.chain] || 0) >= SHOPS_PER_CHAIN || found.size >= MAX_DYNAMIC_SHOPS) continue;
        perChain[meta.chain] = (perChain[meta.chain] || 0) + 1;
        found.set(place.slug, {
          slug: place.slug,
          chain: meta.chain,
          label: cleanSpaces(place.title) || meta.label,
          brandSlug: place.brand?.slug || meta.chain,
          city: city.name,
          address: '',
          lat: city.center.lat,
          lon: city.center.lon,
          dynamic: true,
        });
      }
    }
    const defs = [...found.values()];
    if (defs.length) cityShopsCache.set(city.id, defs);
    return defs;
  });
}

/**
 * Поиск по всем магазинам-партнёрам Яндекс Еды в выбранном городе.
 * Предложения, совпадающие по сети, названию, цене и условиям, объединяются
 * в один оффер со списком адресов (addresses) и магазинов (shopIds).
 * Возвращает { offers, shopResults, chainCounts, errors, ftsError, noShops }.
 */
export async function searchEda(term, city) {
  const staticShops = EDA_SHOPS.filter((def) => def.city === city.name);
  const dynamic = !staticShops.length;
  const shops = dynamic ? await discoverShops(city) : staticShops;
  if (!shops.length) {
    return { offers: [], shopResults: [], chainCounts: {}, errors: [], ftsError: null, noShops: true };
  }
  // Для динамически найденных магазинов сопоставляем ответы FTS только с ними.
  const shopBySlug = dynamic
    ? new Map(shops.flatMap((def) => [[def.slug, def], ...(def.aliases || []).map((alias) => [alias, def])]))
    : SHOP_BY_SLUG;
  const catalogMode = !cleanSpaces(term);
  // Информацию о магазинах запрашиваем пулом, а не сотней одновременных запросов:
  // иначе Яндекс Еда отвечает 403 на последующие запросы разделов каталога.
  const [fts, shopInfoOutcomes] = await Promise.all([
    catalogMode ? Promise.resolve({ places: new Map(), errors: [], pointsCount: 0 }) : fetchFts(term, city, shopBySlug),
    runPool(shops, MENU_CONCURRENCY, (def) => fetchShopInfo(def)),
  ]);
  const shopInfos = shopInfoOutcomes.map((outcome) => outcome.value);

  // Каталог без запроса: разделы меню запрашиваем один раз на сеть, товары — из каждого магазина.
  const chainTrees = new Map();
  if (catalogMode) {
    const chainDefs = new Map();
    for (const def of shops) if (!chainDefs.has(def.chain)) chainDefs.set(def.chain, def);
    const defs = [...chainDefs.values()];
    const outcomes = await runPool(defs, CATALOG_TREE_CONCURRENCY, (def) => fetchCatalogCategories(def));
    defs.forEach((def, index) => {
      const outcome = outcomes[index];
      const status = outcome.error?.httpStatus || null;
      chainTrees.set(def.chain, outcome.ok
        ? { categories: outcome.value, error: null, status: null }
        : { categories: [], error: status === 403 ? 'разделы каталога временно недоступны (403)' : outcome.error?.message || 'ошибка запроса', status });
    });
  }

  // 1-й проход: поиск в меню каждого магазина (или загрузка разделов каталога).
  const menuPasses = await runPool(shops, MENU_CONCURRENCY, async (def, index) => {
    try {
      if (catalogMode) {
        const tree = chainTrees.get(def.chain);
        if (!tree?.categories.length) return { items: [], error: tree?.error || 'разделы каталога не найдены' };
        return { items: await fetchCatalogItems(def, tree.categories), error: null };
      }
      const items = await fetchMenu(def, shopInfos[index], term);
      return { items, error: null };
    } catch (error) {
      return { items: [], error: error?.message || 'ошибка запроса' };
    }
  });

  // Если точная форма слова нашлась хотя бы в одном магазине, для магазинов с пустым
  // результатом пробуем множественное число («напиток» → «напитки»).
  const plural = pluralGuess(term);
  const anyMenuHits = menuPasses.some((pass) => pass.ok && pass.value.items.length > 0);
  if (plural && anyMenuHits) {
    const emptyIndexes = [];
    menuPasses.forEach((pass, index) => {
      if (pass.ok && pass.value.items.length === 0) emptyIndexes.push(index);
    });
    if (emptyIndexes.length) {
      const extras = await runPool(emptyIndexes, MENU_CONCURRENCY, (index) => fetchMenu(shops[index], shopInfos[index], plural));
      emptyIndexes.forEach((shopIndex, k) => {
        if (extras[k].ok && extras[k].value.length) menuPasses[shopIndex].value.items = extras[k].value;
      });
    }
  }

  const groups = new Map();
  const shopResults = [];
  const errors = [];
  const reportedErrorChains = new Set();

  shops.forEach((def, index) => {
    const shopInfo = shopInfos[index];
    const pass = menuPasses[index];
    const menuItems = pass.ok ? pass.value.items : [];
    const menuError = pass.ok ? pass.value.error || null : pass.error?.message || 'ошибка запроса';
    const ftsPlace = fts.places.get(def.slug) || null;

    const items = [];
    const seen = new Set();
    const itemLimit = catalogMode ? CATALOG_CATEGORY_LIMIT * CATALOG_ITEMS_PER_CATEGORY : LIMITS.edaMenuLimit;
    for (const raw of menuItems.slice(0, itemLimit)) {
      const item = normalizeMenuProduct(raw, def, shopInfo, term);
      if (!item || !item.inStock) continue;
      const key = `${item.name.toLowerCase()}|${item.price}`;
      if (seen.has(key)) continue;
      seen.add(key);
      items.push({ ...item, foundVia: 'menu' });
    }
    // Полнотекстовый поиск точнее для общих запросов («напиток», «продукты»),
    // поэтому его товары добавляем к меню магазина, если их ещё нет.
    for (const raw of ftsPlace?.items || []) {
      const item = normalizeFtsItem(raw, def, shopInfo, term);
      if (!item || !item.inStock) continue;
      const key = `${item.name.toLowerCase()}|${item.price}`;
      if (seen.has(key)) continue;
      seen.add(key);
      items.push({ ...item, foundVia: 'fts' });
    }

    const ok = !menuError || items.length > 0;
    // В общий список ошибок — одна строка на сеть, а не на каждый магазин (адреса есть в статусе сети).
    if (!ok && !reportedErrorChains.has(def.chain)) {
      reportedErrorChains.add(def.chain);
      errors.push(`${def.label}: ${menuError}`);
    }
    shopResults.push({
      slug: def.slug,
      chain: def.chain,
      name: def.label,
      address: shopInfo.address,
      ok,
      menuOk: !menuError,
      menuError,
      count: items.length,
      infoFromFallback: Boolean(shopInfo.fromFallback),
    });

    const shopId = `eda:${def.slug}`;
    for (const item of items) {
      const key = [def.chain, def.label, normalizeForSearch(item.name), item.price, item.oldPrice ?? 0, item.weight || ''].join('|');
      let group = groups.get(key);
      if (!group) {
        group = {
          key,
          chain: def.chain,
          shopName: def.label,
          name: item.name,
          weight: item.weight,
          price: item.price,
          oldPrice: item.oldPrice,
          discount: item.discount || 0,
          image: null,
          rating: null,
          badges: [],
          eta: null,
          addresses: new Set(),
          coords: new Map(),
          shops: new Map(),
          viaMenu: false,
          viaFts: false,
        };
        groups.set(key, group);
      }
      group.addresses.add(shopInfo.address);
      if (Number.isFinite(shopInfo.lat) && Number.isFinite(shopInfo.lon)) group.coords.set(shopInfo.address, { lat: shopInfo.lat, lon: shopInfo.lon });
      if (!group.shops.has(def.slug)) group.shops.set(def.slug, { shopId, url: item.url, eta: item.eta });
      if (!group.image && item.image) group.image = item.image;
      if (!group.rating && item.rating) group.rating = item.rating;
      if (!group.eta && item.eta) group.eta = item.eta;
      for (const badge of item.badges || []) {
        if (group.badges.length < 2 && !group.badges.includes(badge)) group.badges.push(badge);
      }
      if (!group.oldPrice && item.discount > group.discount) group.discount = item.discount;
      if (item.foundVia === 'fts') group.viaFts = true;
      else group.viaMenu = true;
    }
  });

  const offers = [];
  const chainCounts = {};
  for (const group of groups.values()) {
    const addresses = [...group.addresses].filter(Boolean).sort((a, b) => a.localeCompare(b, 'ru'));
    const shops = [...group.shops.values()];
    const shopIds = shops.map((shop) => shop.shopId);
    const discount = group.oldPrice ? Math.round((1 - group.price / group.oldPrice) * 100) : Math.round(group.discount || 0);
    offers.push({
      id: `eda:${createHash('sha1').update(group.key).digest('hex').slice(0, 12)}`,
      sourceId: 'eda',
      sourceName: 'Яндекс Еда',
      chain: group.chain,
      chainName: CHAINS[group.chain]?.name || group.chain,
      shopId: shopIds[0],
      shopIds,
      shopName: group.shopName,
      address: addresses[0],
      addresses,
      addressCount: addresses.length,
      points: addresses.map((address) => ({ address, ...(group.coords.get(address) || {}) })).filter((point) => Number.isFinite(point.lat) && Number.isFinite(point.lon)),
      delivery: 'Яндекс Еда',
      eta: group.eta || null,
      url: shops[0].url,
      name: group.name,
      price: group.price,
      oldPrice: group.oldPrice,
      discount,
      image: group.image,
      weight: group.weight || null,
      rating: group.rating || null,
      badges: group.badges,
      inStock: true,
      foundVia: group.viaMenu ? 'menu' : 'fts',
    });
    chainCounts[group.chain] = (chainCounts[group.chain] || 0) + 1;
  }
  offers.sort((a, b) => a.price - b.price || a.name.localeCompare(b.name, 'ru'));

  // Если часть полнотекстовых запросов не ответила, это не критично, но сохраняем для диагностики.
  const ftsError = fts.errors.length ? `${fts.errors.length} из ${fts.pointsCount} точек: ${fts.errors[0]}` : null;
  if (ftsError) errors.push(`полнотекстовый поиск: ${ftsError}`);

  return { offers, shopResults, chainCounts, errors, ftsError, noShops: false };
}
