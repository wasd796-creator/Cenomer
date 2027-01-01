import {
  APP_NAME,
  CITY_LIST,
  CHAINS,
  CHAIN_LIST,
  DEFAULT_CITY,
  DEFAULT_CITY_ID,
  INITIAL_SOURCES,
  LIMITS,
  POPULAR_QUERIES,
  REGION,
  REGION_LIST,
  getCity,
  getRegion,
} from './config.js';
import { gzipSync, gunzipSync } from 'node:zlib';
import { TTLCache, SingleFlight } from './cache.js';
import { cleanSpaces, groupOffers, normalizeForSearch, offerShopIds, roundMoney } from './normalize.js';
import { getStore } from './storage.js';
import { applyHistory, historySeries, loadHistory, rememberCatalogDay, saveHistory } from './history.js';
import { searchMagnit } from './sources/magnit.js';
import { searchEda } from './sources/eda.js';
import { searchBegemag } from './sources/begemag.js';
import { isCatalogExcluded } from './catalog-filter.js';

const searchCache = new TTLCache({ ttlMs: LIMITS.searchCacheTtlMs, max: LIMITS.searchCacheMax });
const searchFlight = new SingleFlight();

// Общий кэш каталога: холодный инстанс функции Netlify сразу берёт готовый каталог из Netlify Blobs.
const SHARED_CATALOG_STORE = 'cenomer-catalog-cache';
const SHARED_CATALOG_MAX_BYTES = 4.5 * 1024 * 1024;
// Версия ключа: после изменения фильтра каталога старый кэш в Blobs не читается.
const SHARED_CATALOG_VERSION = 'v5';

function sharedCatalogKey(cityId) {
  return `${cityId}:${SHARED_CATALOG_VERSION}`;
}

/** Ответ с ошибками источников кэшируем короче, чтобы временный сбой не залипал на 10 минут. */
function resultTtl(result) {
  return result.errors?.length ? Math.min(LIMITS.searchCacheTtlMs, 60 * 1000) : LIMITS.searchCacheTtlMs;
}

async function readSharedCatalog(cityId) {
  try {
    const bytes = await (await getStore(SHARED_CATALOG_STORE)).getBytes(sharedCatalogKey(cityId));
    if (!bytes || !bytes.length) return null;
    const parsed = JSON.parse(gunzipSync(bytes).toString('utf8'));
    if (!parsed || !Array.isArray(parsed.products) || !parsed.generatedAt) return null;
    const age = Date.now() - Date.parse(parsed.generatedAt);
    if (!Number.isFinite(age) || age < 0 || age > resultTtl(parsed)) return null;
    return parsed;
  } catch (error) {
    console.warn(`[cache] общий кэш каталога недоступен: ${error?.message || error}`);
    return null;
  }
}

async function writeSharedCatalog(cityId, result) {
  try {
    const body = gzipSync(Buffer.from(JSON.stringify(result), 'utf8'));
    if (body.length > SHARED_CATALOG_MAX_BYTES) {
      console.warn(`[cache] каталог ${cityId} не помещается в общий кэш: ${body.length} байт`);
      return;
    }
    await (await getStore(SHARED_CATALOG_STORE)).setBytes(sharedCatalogKey(cityId), new Uint8Array(body));
  } catch (error) {
    console.warn(`[cache] не удалось сохранить общий кэш каталога: ${error?.message || error}`);
  }
}

// Сети, магазины которых приходят через Яндекс Еду (Магнит обновляется отдельно).
const EDA_CHAINS = [
  'pyaterochka', 'lenta', 'chizhik', 'monetka', 'moya_cena', 'fix_price', 'okej', 'galamart',
  'perekrestok', 'vkusvill', 'auchan', 'diksi', 'verny', 'metro', 'sambieri', 'azbuka',
  'zhiznmart', 'krasnyyar', 'komandor', 'remi', 'magnoliya', 'bakhetle',
];

const statusesByCity = new Map();

function statusMapFor(cityId) {
  if (!statusesByCity.has(cityId)) {
    statusesByCity.set(cityId, new Map(INITIAL_SOURCES.map((source) => [source.id, { ...source }])));
  }
  return statusesByCity.get(cityId);
}

function publicSource(source) {
  return { ...source };
}

export function getSources(cityId = DEFAULT_CITY_ID) {
  return [...statusMapFor(cityId).values()].map(publicSource);
}

function setSource(cityId, id, patch) {
  const statuses = statusMapFor(cityId);
  const current = statuses.get(id);
  if (!current) return;
  statuses.set(id, { ...current, ...patch });
}

function pluralRu(n, one, few, many) {
  const abs = Math.abs(n) % 100;
  const last = abs % 10;
  if (abs > 10 && abs < 20) return many;
  if (last > 1 && last < 5) return few;
  if (last === 1) return one;
  return many;
}

/** «в Кемерове», «в Новокузнецке»; для городов без проверенного падежа — «в городе Томск». */
function inCity(city) {
  return city.prepositional ? `в ${city.prepositional}` : `в городе ${city.name}`;
}

function InCity(city) {
  const phrase = inCity(city);
  return phrase[0].toUpperCase() + phrase.slice(1);
}

function errorText(outcome) {
  if (outcome?.status === 'rejected') return outcome.reason?.message || 'источник не ответил';
  return '';
}

/** Число уникальных адресов, в которых действуют предложения (у сгруппированных — весь список addresses). */
function countAddresses(offers) {
  const addresses = new Set();
  for (const offer of offers) {
    const list = Array.isArray(offer.addresses) && offer.addresses.length ? offer.addresses : [offer.address];
    for (const address of list) if (address) addresses.add(address);
  }
  return addresses.size;
}

function updateStatuses({ magnit, eda, begemag, now, city, catalog }) {
  const cityId = city.id;
  const cityName = city.name;

  // --- Магнит: официальный API + магазины Магнита в Яндекс Еде ---
  const magnitValue = magnit.status === 'fulfilled' ? magnit.value : null;
  const directOkStores = magnitValue ? magnitValue.storeResults.filter((store) => store.ok) : [];
  const directBadStores = magnitValue ? magnitValue.storeResults.filter((store) => !store.ok) : [];
  const directFailed = magnit.status === 'rejected' || directOkStores.length === 0;
  const magnitEdaShops = eda.status === 'fulfilled'
    ? eda.value.shopResults.filter((shop) => shop.chain === 'magnit')
    : [];
  const magnitEdaOkShops = magnitEdaShops.filter((shop) => shop.ok);
  const magnitEdaOk = magnitEdaOkShops.length;
  const magnitEdaOffers = eda.status === 'fulfilled' ? eda.value.chainCounts?.magnit || 0 : 0;
  const magnitEdaAddresses = countAddresses((eda.status === 'fulfilled' ? eda.value.offers : []).filter((offer) => offer.chain === 'magnit'));
  const directOffers = magnitValue?.offers?.length || 0;
  const directAddresses = countAddresses(magnitValue?.offers || []);
  const magnitNoStores = Boolean(magnitValue?.noStores);

  if (magnitNoStores && magnitEdaOk === 0) {
    const directoryFailed = Boolean(magnitValue?.storesError) && cityId !== 'kemerovo';
    const reason = magnit.status === 'rejected' ? errorText(magnit) : (magnitValue?.storesError || '');
    if (directoryFailed || magnit.status === 'rejected') {
      setSource(cityId, 'magnit', {
        status: 'error',
        message: `Магнит недоступен: ${reason || 'нет ответа'}`,
        offers: 0,
        updatedAt: now,
      });
    } else {
      setSource(cityId, 'magnit', {
        status: 'unavailable',
        message: `${InCity(city)} нет магазинов «Магнит» и «Магнит Семейный» в справочнике magnit.ru`,
        offers: 0,
        updatedAt: now,
      });
    }
  } else if (directFailed && magnitEdaOk === 0) {
    const reason = magnit.status === 'rejected' ? errorText(magnit) : magnitValue?.errors?.[0] || 'нет ответа';
    setSource(cityId, 'magnit', {
      status: 'error',
      message: `Магнит недоступен: ${reason}`,
      offers: 0,
      updatedAt: now,
    });
  } else if (directFailed) {
    setSource(cityId, 'magnit', {
      status: 'degraded',
      message: `Официальный API недоступен (${magnit.status === 'rejected' ? errorText(magnit) : 'нет ответа'}); цены доставки через Яндекс Еду: ${magnitEdaOffers} ${pluralRu(magnitEdaOffers, 'предложение', 'предложения', 'предложений')}`,
      offers: magnitEdaOffers,
      updatedAt: now,
    });
  } else {
    const total = directOffers + magnitEdaOffers;
    const details = [
      `официальный API: ${directOffers} ${pluralRu(directOffers, 'предложение', 'предложения', 'предложений')} в ${directAddresses} ${pluralRu(directAddresses, 'адресе', 'адресах', 'адресах')} (${cityName}: ${directOkStores.length} ${pluralRu(directOkStores.length, 'магазин', 'магазина', 'магазинов')})`,
    ];
    if (magnitEdaShops.length) {
      details.push(`Яндекс Еда: ${magnitEdaOffers} ${pluralRu(magnitEdaOffers, 'предложение', 'предложения', 'предложений')} в ${magnitEdaAddresses} ${pluralRu(magnitEdaAddresses, 'адресе', 'адресах', 'адресах')} (${magnitEdaOk} ${pluralRu(magnitEdaOk, 'магазин', 'магазина', 'магазинов')})`);
    }
    if (directBadStores.length > 0) {
      details.push(`не ответили ${directBadStores.length} ${pluralRu(directBadStores.length, 'магазин', 'магазина', 'магазинов')}`);
      setSource(cityId, 'magnit', { status: 'degraded', message: details.join(' · '), offers: total, updatedAt: now });
    } else {
      setSource(cityId, 'magnit', { status: 'ok', message: details.join(' · '), offers: total, updatedAt: now });
    }
  }

  // --- Магазины, которые приходят через Яндекс Еду ---
  const edaValue = eda.status === 'fulfilled' ? eda.value : null;
  for (const chainId of EDA_CHAINS) {
    const chain = CHAINS[chainId];
    const shops = edaValue ? edaValue.shopResults.filter((shop) => shop.chain === chainId) : [];
    const okShops = shops.filter((shop) => shop.ok);
    const badShops = shops.filter((shop) => !shop.ok);
    const offers = edaValue?.chainCounts?.[chainId] || 0;
    const addresses = countAddresses((edaValue?.offers || []).filter((offer) => offer.chain === chainId));
    if (!edaValue) {
      setSource(cityId, chainId, {
        status: 'error',
        message: `Яндекс Еда не ответила: ${errorText(eda)}`,
        offers: 0,
        updatedAt: now,
      });
    } else if (!shops.length) {
      // Магазины сети могут физически работать в городе, но в справочнике Яндекс Еды их нет —
      // честно говорим только о том, что проверили, и не утверждаем, что сети нет в городе.
      setSource(cityId, chainId, {
        status: 'unavailable',
        message: `Магазины «${chain.name}» не найдены в Яндекс Еде (${cityName}) — цены сети в этом городе сейчас не собираются`,
        offers: 0,
        updatedAt: now,
      });
    } else if (okShops.length === 0) {
      // 403 у всех магазинов сети — временное ограничение Яндекса, а не поломка сети.
      const rateLimited = badShops.length > 0 && badShops.every((shop) => /\(403\)/.test(shop.menuError || ''));
      setSource(cityId, chainId, {
        status: rateLimited ? 'unavailable' : 'error',
        message: rateLimited
          ? `Яндекс Еда временно не отдаёт каталог «${chain.name}» (403) — цены сети сейчас недоступны, попробуйте позже`
          : `Нет ответа от магазинов «${chain.name}» в Яндекс Еде: ${badShops.map((shop) => shop.address || shop.name).join('; ') || 'ошибка'}`,
        offers: 0,
        updatedAt: now,
      });
    } else if (badShops.length > 0) {
      setSource(cityId, chainId, {
        status: 'degraded',
        message: `Яндекс Еда: ${offers} ${pluralRu(offers, 'предложение', 'предложения', 'предложений')} в ${addresses} ${pluralRu(addresses, 'адресе', 'адресах', 'адресах')}; ответили ${okShops.length} из ${shops.length} магазинов, не ответили: ${badShops.map((shop) => shop.address || shop.name).join(', ')}`,
        offers,
        updatedAt: now,
      });
    } else {
      setSource(cityId, chainId, {
        status: 'ok',
        message: offers > 0
          ? `Яндекс Еда: ${offers} ${pluralRu(offers, 'предложение', 'предложения', 'предложений')} в ${addresses} ${pluralRu(addresses, 'адресе', 'адресах', 'адресах')} · доставка из ${okShops.length} ${pluralRu(okShops.length, 'магазина', 'магазинов', 'магазинов')} (${cityName})`
          : `Яндекс Еда ответила (${okShops.length} ${pluralRu(okShops.length, 'магазин', 'магазина', 'магазинов')}): ${catalog ? 'в каталоге товаров нет' : 'по этому запросу товаров нет'}`,
        offers,
        updatedAt: now,
      });
    }
  }

  // --- Яндекс Доставка (Яндекс Еда) как отдельный сервис ---
  if (!edaValue) {
    setSource(cityId, 'eda', {
      status: 'error',
      message: `Яндекс Еда не ответила: ${errorText(eda)}`,
      offers: 0,
      updatedAt: now,
    });
  } else {
    const totalShops = edaValue.shopResults.length;
    const okShops = edaValue.shopResults.filter((shop) => shop.ok).length;
    const edaOffers = edaValue.offers.length;
    const failedNames = edaValue.shopResults.filter((shop) => !shop.ok).map((shop) => shop.address || shop.name);
    const edaAddresses = countAddresses(edaValue.offers);
    let message = totalShops === 0
      ? `Магазины-партнёры Яндекс Еды (${cityName}) не найдены в справочнике доставки`
      : `Ответили ${okShops} из ${totalShops} магазинов · ${edaOffers} ${pluralRu(edaOffers, 'предложение', 'предложения', 'предложений')} в ${edaAddresses} ${pluralRu(edaAddresses, 'адресе', 'адресах', 'адресах')}`;
    if (edaValue.ftsError) message += ' · полнотекстовый поиск недоступен';
    setSource(cityId, 'eda', {
      status: totalShops === 0 ? 'unavailable' : okShops === totalShops ? 'ok' : okShops === 0 ? 'error' : 'degraded',
      message: failedNames.length ? `${message} · не ответили: ${failedNames.join(', ')}` : message,
      offers: edaOffers,
      updatedAt: now,
    });
  }

  // --- Бегемаг ---
  if (begemag.status === 'rejected') {
    setSource(cityId, 'begemag', {
      status: 'error',
      message: `Сайт Бегемага недоступен: ${errorText(begemag)}`,
      offers: 0,
      updatedAt: now,
    });
  } else {
    const value = begemag.value;
    const offers = value.offers.length;
    const errors = value.errors || [];
    const loadedOk = !errors.length;
    if (value.noStores) {
      setSource(cityId, 'begemag', {
        status: 'unavailable',
        message: `По данным begemag.ru, ${inCity(city)} нет универсамов «Бегемаг»`,
        offers: 0,
        updatedAt: now,
      });
    } else {
      let message;
      if (loadedOk) {
        message = offers > 0
          ? (catalog
            ? `begemag.ru: ${offers} ${pluralRu(offers, 'предложение', 'предложения', 'предложений')} из ${value.totalInCatalog} ${pluralRu(value.totalInCatalog, 'товар', 'товара', 'товаров')} в онлайн-каталоге`
            : `begemag.ru: ${offers} ${pluralRu(offers, 'предложение', 'предложения', 'предложений')} по запросу · в каталоге ${value.totalInCatalog} ${pluralRu(value.totalInCatalog, 'товар', 'товара', 'товаров')}`)
          : `Каталог загружен (${value.totalInCatalog} ${pluralRu(value.totalInCatalog, 'товар', 'товара', 'товаров')}), ${catalog ? 'товаров нет' : 'по запросу совпадений нет'}`;
      } else if (value.totalInCatalog === 0) {
        message = `Каталог Бегемага не загрузился: ${errors[0]}`;
      } else {
        message = `Каталог загружен частично: ${offers} ${pluralRu(offers, 'предложение', 'предложения', 'предложений')} ${catalog ? 'в каталоге' : 'по запросу'} · ${errors[0]}`;
      }
      setSource(cityId, 'begemag', {
        status: value.totalInCatalog === 0 ? 'error' : loadedOk ? 'ok' : 'degraded',
        message,
        offers,
        updatedAt: now,
      });
    }
  }
}

function buildStats(offers, products) {
  const chains = [];
  for (const offer of offers) if (!chains.includes(offer.chain)) chains.push(offer.chain);
  return {
    offers: offers.length,
    products: products.length,
    shops: new Set(offers.flatMap((offer) => offerShopIds(offer))).size,
    chains,
    minPrice: products.length ? Math.min(...products.map((product) => product.priceMin)) : null,
    maxDiscount: products.reduce((max, product) => Math.max(max, product.bestDiscount || 0), 0),
  };
}

function buildResult({ query, city, products, offers, errors, generatedAt, allSourcesFailed }) {
  return {
    query,
    city: city.name,
    cityId: city.id,
    generatedAt,
    fromCache: false,
    products,
    stats: buildStats(offers, products),
    sources: getSources(city.id),
    errors,
    allSourcesFailed: Boolean(allSourcesFailed),
  };
}

async function performSearch(query, city) {
  const startedAt = Date.now();
  const historyPromise = loadHistory(city.id).catch(() => null);
  const [magnitOutcome, edaOutcome, begemagOutcome] = await Promise.allSettled([
    searchMagnit(query, city),
    searchEda(query, city),
    searchBegemag(query, city),
  ]);
  const now = new Date().toISOString();
  const errors = [];
  const offers = [];

  if (magnitOutcome.status === 'fulfilled') {
    offers.push(...magnitOutcome.value.offers);
    for (const error of magnitOutcome.value.errors || []) errors.push(`Магнит: ${error}`);
  } else {
    errors.push(`Магнит: ${errorText(magnitOutcome)}`);
  }
  if (edaOutcome.status === 'fulfilled') {
    offers.push(...edaOutcome.value.offers);
    for (const error of (edaOutcome.value.errors || []).filter(Boolean)) errors.push(`Яндекс Еда: ${error}`);
  } else {
    errors.push(`Яндекс Еда: ${errorText(edaOutcome)}`);
  }
  if (begemagOutcome.status === 'fulfilled') {
    offers.push(...begemagOutcome.value.offers);
    for (const error of begemagOutcome.value.errors || []) errors.push(`Бегемаг: ${error}`);
  } else {
    errors.push(`Бегемаг: ${errorText(begemagOutcome)}`);
  }

  // Страховка от точных дублей предложений.
  const uniqueOffers = [...new Map(offers.map((offer) => [offer.id, offer])).values()];
  // Каталог без запроса чистим от непродовольственной мелочёвки; явный поиск («салфетки») её находит.
  const catalog = !query;
  const visibleOffers = catalog ? uniqueOffers.filter((offer) => !isCatalogExcluded(offer.name)) : uniqueOffers;
  const products = groupOffers(visibleOffers);
  const allSourcesFailed = magnitOutcome.status === 'rejected' && edaOutcome.status === 'rejected' && begemagOutcome.status === 'rejected';

  updateStatuses({ magnit: magnitOutcome, eda: edaOutcome, begemag: begemagOutcome, now, city, catalog });

  const history = await historyPromise;
  if (history) {
    applyHistory(products, history, new Date(now));
    if (catalog && rememberCatalogDay(history, products, new Date(now))) {
      await saveHistory(city.id, history);
    }
  }

  if (process.env.DEBUG !== '0') {
    console.log(
      `[search] ${city.name} ${catalog ? 'каталог' : `"${query}"`} → ${products.length} товаров, ${visibleOffers.length} предложений за ${Date.now() - startedAt} мс${errors.length ? `; предупреждений: ${errors.length}` : ''}`,
    );
  }

  return buildResult({
    query,
    city,
    products,
    offers: visibleOffers,
    errors,
    generatedAt: now,
    allSourcesFailed,
  });
}

/**
 * Основной поиск по всем источникам выбранного города с кэшированием и объединением одинаковых запросов.
 * Пустой запрос — режим каталога: источники отдают товары без поискового слова.
 */
export async function searchAll(rawQuery, { fresh = false, cityId = DEFAULT_CITY_ID } = {}) {
  const city = getCity(cityId);
  if (!city) {
    const error = new Error('Неизвестный город');
    error.statusCode = 400;
    throw error;
  }
  const query = cleanSpaces(rawQuery).slice(0, LIMITS.maxQueryLength);
  // Префикс q: отделяет поисковые запросы (включая «@catalog») от каталога без запроса.
  const cacheKey = `${city.id}|${query ? `q:${normalizeForSearch(query) || query.toLowerCase()}` : '@catalog'}`;
  if (!fresh) {
    const cached = searchCache.get(cacheKey);
    if (cached) return { ...cached, fromCache: true, cachedAt: cached.generatedAt };
  }

  return searchFlight.run(cacheKey, async () => {
    if (!fresh) {
      const cached = searchCache.get(cacheKey);
      if (cached) return { ...cached, fromCache: true, cachedAt: cached.generatedAt };
      if (!query) {
        const shared = await readSharedCatalog(city.id);
        if (shared) {
          const remaining = resultTtl(shared) - (Date.now() - Date.parse(shared.generatedAt));
          searchCache.set(cacheKey, shared, Math.max(30_000, remaining));
          return { ...shared, fromCache: true, cachedAt: shared.generatedAt };
        }
      }
    }
    const result = await performSearch(query, city);
    if (!result.allSourcesFailed) {
      searchCache.set(cacheKey, result, resultTtl(result));
      if (!query) await writeSharedCatalog(city.id, result);
    }
    return result;
  });
}

/** Метаданные для интерфейса: регионы и города, магазины, подсказки, статусы источников. */
export function getMeta(cityId = DEFAULT_CITY_ID) {
  const city = getCity(cityId) || DEFAULT_CITY;
  const region = getRegion(city.regionId);
  return {
    appName: APP_NAME,
    city: city.name,
    cityId: city.id,
    regionId: city.regionId || null,
    region: region?.name || REGION,
    defaultCityId: DEFAULT_CITY_ID,
    cities: CITY_LIST,
    regions: REGION_LIST.map((item) => ({
      ...item,
      cities: CITY_LIST.filter((entry) => entry.regionId === item.id).map(({ id, name }) => ({ id, name })),
    })),
    popularQueries: POPULAR_QUERIES,
    chains: CHAIN_LIST,
    delivery: (({ soft, ...rest }) => rest)(CHAINS.eda),
    sources: getSources(city.id),
    cacheMinutes: Math.round(LIMITS.searchCacheTtlMs / 60000),
    generatedAt: new Date().toISOString(),
  };
}

function badRequest(message) {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
}

/**
 * История минимальных цен по дням из cenomer-price-history.
 * productId — ряд одного товара; q — минимум по всем товарам, найденным по запросу сейчас.
 */
export async function getPriceHistory({ query = '', productId = '', cityId = DEFAULT_CITY_ID, days = 30 } = {}) {
  const city = getCity(cityId);
  if (!city) throw badRequest('Неизвестный город');
  const windowDays = Math.min(Math.max(Math.round(Number(days)) || 30, 1), 31);
  const history = await loadHistory(city.id);
  const now = new Date();
  if (productId) {
    if (!/^p_[0-9a-f]{6,40}$/.test(productId)) throw badRequest('Некорректный id товара');
    return {
      cityId: city.id,
      city: city.name,
      productId,
      windowDays,
      series: historySeries(history, [productId], { days: windowDays, now }),
    };
  }
  const q = cleanSpaces(query).slice(0, LIMITS.maxQueryLength);
  if (!q) throw badRequest('Укажите q или product');
  const result = await searchAll(q, { cityId: city.id });
  const ids = result.products.map((product) => product.id);
  return {
    cityId: city.id,
    city: city.name,
    query: q,
    windowDays,
    matched: ids.length,
    series: historySeries(history, ids, { days: windowDays, now }),
  };
}

/** Сравнение цен двух городов по одинаковым товарам (совпадает id товара). */
export async function compareCities(rawQuery, cityAId = DEFAULT_CITY_ID, cityBId = 'moskva', { search = searchAll } = {}) {
  const cityA = getCity(cityAId);
  const cityB = getCity(cityBId);
  if (!cityA || !cityB) throw badRequest('Неизвестный город');
  const query = cleanSpaces(rawQuery).slice(0, LIMITS.maxQueryLength);
  if (!query) throw badRequest('Укажите q — что сравниваем');
  const [resultA, resultB] = await Promise.all([
    search(query, { cityId: cityA.id }),
    search(query, { cityId: cityB.id }),
  ]);
  const byIdB = new Map(resultB.products.map((product) => [product.id, product]));
  const rows = [];
  for (const productA of resultA.products) {
    const productB = byIdB.get(productA.id);
    if (!productB || !(productA.priceMin > 0) || !(productB.priceMin > 0)) continue;
    const diff = roundMoney(productB.priceMin - productA.priceMin);
    rows.push({
      id: productA.id,
      name: productA.name,
      weight: productA.weight || productB.weight || '',
      priceA: roundMoney(productA.priceMin),
      priceB: roundMoney(productB.priceMin),
      diff,
      diffPct: Math.round((diff / productA.priceMin) * 100),
      cheaper: diff < 0 ? 'b' : diff > 0 ? 'a' : 'same',
    });
  }
  rows.sort((a, b) => Math.abs(b.diffPct) - Math.abs(a.diffPct) || a.name.localeCompare(b.name, 'ru'));
  return {
    query,
    cityA: { id: cityA.id, name: cityA.name },
    cityB: { id: cityB.id, name: cityB.name },
    generatedAt: new Date().toISOString(),
    found: { a: resultA.products.length, b: resultB.products.length },
    matched: rows.length,
    rows,
    errors: [...resultA.errors.map((e) => `${cityA.name}: ${e}`), ...resultB.errors.map((e) => `${cityB.name}: ${e}`)],
  };
}

/** Сброс кэша поиска (используется при ручном обновлении, если понадобится). */
export function clearSearchCache() {
  searchCache.clear();
}

export { roundMoney };
