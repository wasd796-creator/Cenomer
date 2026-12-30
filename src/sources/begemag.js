import { CHAINS, CITIES, LIMITS } from '../config.js';
import { TTLCache, SingleFlight } from '../cache.js';
import { fetchText } from '../http.js';
import {
  cleanSpaces,
  nameTokens,
  normalizeForSearch,
  queryTokens,
  roundMoney,
  tokenMatchesQuery,
} from '../normalize.js';

const BEGEMAG_BASE = 'https://begemag.ru';

const CATEGORIES = [
  { slug: 'banketnoe-menyu', name: 'Банкетное меню' },
  { slug: 'kuritsa', name: 'Курица' },
  { slug: 'vtorye-blyuda', name: 'Вторые блюда' },
  { slug: 'salaty', name: 'Салаты' },
  { slug: 'garniry', name: 'Гарниры' },
  { slug: 'rolly', name: 'Роллы' },
  { slug: 'shaurma', name: 'Шаурма' },
  { slug: 'pitstsa-i-pirogi', name: 'Пицца и пироги' },
  { slug: 'zakuski', name: 'Закуски' },
  { slug: 'bliny', name: 'Блины' },
  { slug: 'buterbrody', name: 'Бутерброды' },
  { slug: 'deserty', name: 'Десерты' },
  { slug: 'sladkaya-vypechka', name: 'Сладкая выпечка' },
  { slug: 'sytnaya-vypechka', name: 'Сытная выпечка' },
  { slug: 'khleb', name: 'Хлеб' },
];

const catalogCache = new TTLCache({ ttlMs: LIMITS.begemagCatalogTtlMs, max: 1 });
const catalogFlight = new SingleFlight();

const BEGEMAG_HEADERS = {
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'ru-RU,ru;q=0.9,en;q=0.7',
};

function decodeHtml(value) {
  return String(value ?? '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;|&apos;/gi, "'")
    .replace(/&laquo;/gi, '«')
    .replace(/&raquo;/gi, '»')
    .replace(/&mdash;/gi, '—')
    .replace(/&ndash;/gi, '–')
    .replace(/&amp;/gi, '&')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, num) => String.fromCodePoint(Number(num)));
}

function stripTags(value) {
  return cleanSpaces(decodeHtml(String(value ?? '').replace(/<[^>]+>/g, ' ')));
}

function parsePrice(value) {
  if (value == null) return null;
  const normalized = String(value)
    .replace(/\s+/g, '')
    .replace(/&nbsp;/g, '')
    .replace(',', '.')
    .replace(/[^\d.]/g, '');
  const num = Number(normalized);
  return Number.isFinite(num) && num > 0 ? roundMoney(num) : null;
}

function absoluteUrl(url) {
  const cleaned = decodeHtml(String(url || '')).replace(/^['"]|['"]$/g, '').trim();
  if (!cleaned) return null;
  if (/^https?:\/\//i.test(cleaned)) return cleaned;
  if (cleaned.startsWith('//')) return `https:${cleaned}`;
  if (cleaned.startsWith('/')) return `${BEGEMAG_BASE}${cleaned}`;
  return `${BEGEMAG_BASE}/${cleaned}`;
}

function measureText(name) {
  const match = String(name).match(/\d+(?:[.,]\d+)?\s*(?:кг|гр|г|мл|л|шт|уп)(?![а-яa-z])/i);
  return match ? cleanSpaces(match[0]) : null;
}

function slugify(value) {
  return normalizeForSearch(value).replace(/[^a-zа-я0-9]+/gi, '-').replace(/^-+|-+$/g, '').slice(0, 60);
}

function parseCategory(html, category) {
  const products = [];
  const starts = [...html.matchAll(/<div id="([^"]+)"[^>]*class="catalog__detail"[^>]*>/g)];
  for (let i = 0; i < starts.length; i += 1) {
    const match = starts[i];
    const anchorId = match[1];
    const start = match.index + match[0].length;
    const end = i + 1 < starts.length ? starts[i + 1].index : html.length;
    const block = html.slice(start, end);

    const titleMatch = block.match(/class="catalog__detail__title"[^>]*>([\s\S]*?)<\/div>/i);
    const name = stripTags(titleMatch?.[1]);
    if (!name) continue;
    const priceMatch = block.match(/data-defaultprice="([^"]+)"/i);
    const price = parsePrice(priceMatch?.[1] ?? block.match(/class="catalog-detail__summary"[^>]*>([^<]+)/i)?.[1]);
    if (!price) continue;
    const itemId = block.match(/data-itemid="([^"]+)"/i)?.[1] || anchorId;
    const oldPriceRaw = parsePrice(block.match(/data-(?:old|defaultold)price="([^"]+)"/i)?.[1]);
    const oldPrice = oldPriceRaw && oldPriceRaw > price ? oldPriceRaw : null;
    const imageMatch = block.match(/catalog__detail__gallery-item[\s\S]{0,700}?background-image:\s*url\(([^)]+)\)/i) || block.match(/background-image:\s*url\(([^)]+)\)/i);
    const weightRaw = stripTags(block.match(/Вес:<\/b>\s*([^<]+)/i)?.[1] || '');
    const weight = weightRaw || measureText(name);
    const categoryName = category.name;
    products.push({
      key: `${category.slug}:${itemId}`,
      sourceKey: 'category',
      name,
      price,
      oldPrice,
      image: absoluteUrl(imageMatch?.[1]),
      weight: weight || null,
      category: categoryName,
      categorySlug: category.slug,
      badges: oldPrice ? ['Скидка'] : [],
      url: `${BEGEMAG_BASE}/catalog/${category.slug}/#${anchorId}`,
    });
  }
  return products;
}

function parseEkatalog(html) {
  const products = [];
  const starts = [...html.matchAll(/class="main__goodsoftheweek__slider__item"/g)];
  for (let i = 0; i < starts.length; i += 1) {
    const start = starts[i].index;
    const end = i + 1 < starts.length ? starts[i + 1].index : html.length;
    const block = html.slice(start, end);
    const name = stripTags(block.match(/info-type"[^>]*>([\s\S]*?)<\/div>/i)?.[1]);
    if (!name) continue;
    const basePrice = parsePrice(block.match(/info-baseprice"[^>]*>([^<]+)/i)?.[1]);
    const rub = parsePrice(block.match(/info-discountprice-1"[^>]*>([^<]+)/i)?.[1]);
    let kopRaw = block.match(/info-discountprice-2"[^>]*>([^<]+)/i)?.[1];
    const price = rub != null ? roundMoney(rub + (kopRaw ? (parseInt(kopRaw.replace(/[^\d]/g, ''), 10) || 0) / 100 : 0)) : basePrice;
    if (!price) continue;
    const oldPrice = basePrice && basePrice > price ? basePrice : null;
    const imageMatch = block.match(/background-image:\s*url\(([^)]+)\)/i);
    const dateRange = stripTags(block.match(/info-daterange"[^>]*>([\s\S]*?)<\/div>/i)?.[1] || '');
    const badgeDiscount = Number(String(block.match(/badge-discount"[^>]*>([^<]+)/i)?.[1] || '').replace(/[^\d]/g, ''));
    const weight = measureText(name);
    const badges = ['Цена недели'];
    if (oldPrice) badges.unshift('Скидка');
    products.push({
      key: `ekatalog:${slugify(name)}-${Math.round(price * 100)}`,
      sourceKey: 'ekatalog',
      name,
      price,
      oldPrice,
      image: absoluteUrl(imageMatch?.[1]),
      weight: weight || null,
      category: 'Цена недели',
      categorySlug: 'ekatalog',
      badges,
      dateRange: dateRange || null,
      badgeDiscount: Number.isFinite(badgeDiscount) && badgeDiscount > 0 ? badgeDiscount : null,
      url: `${BEGEMAG_BASE}/ekatalog/`,
    });
  }
  return products;
}

function parseAddresses(html) {
  const addresses = [];
  const seen = new Set();
  for (const match of html.matchAll(/data-value="([^"]+)"/g)) {
    const raw = decodeHtml(match[1]);
    const m = raw.match(/^([^.]+)\.\s*(.+)$/);
    if (!m) continue;
    const rawCity = cleanSpaces(m[1]);
    // Ягуновский — бывший посёлок в составе Кемеровского городского округа.
    const city = /^Ягуновский$/i.test(rawCity)
      ? CITIES.find((item) => item.id === 'kemerovo')
      : CITIES.find((item) => item.aliases.some((alias) => alias.toLowerCase() === rawCity.toLowerCase()));
    if (!city) continue; // Яшкино, Кемеровский район и другие населённые пункты вне списка городов
    const formatted = `${city.name}, ${cleanSpaces(m[2])}`;
    if (seen.has(formatted)) continue;
    seen.add(formatted);
    addresses.push({ city: city.name, address: formatted });
  }
  return addresses;
}

async function fetchPage(path) {
  const { text } = await fetchText(`${BEGEMAG_BASE}${path}`, {
    headers: BEGEMAG_HEADERS,
    timeout: 14000,
    retries: 1,
    label: `Бегемаг ${path}`,
  });
  return text;
}

async function loadCatalog() {
  const cached = catalogCache.get('catalog');
  if (cached) return cached;

  return catalogFlight.run('catalog', async () => {
    const errors = [];
    const categoryJobs = CATEGORIES.map(async (category) => {
      try {
        const html = await fetchPage(`/catalog/${category.slug}/`);
        return { category, products: parseCategory(html, category) };
      } catch (error) {
        errors.push(`категория «${category.name}»: ${error.message}`);
        return { category, products: [] };
      }
    });
    const ekatalogJob = (async () => {
      try {
        const html = await fetchPage('/ekatalog/');
        return parseEkatalog(html);
      } catch (error) {
        errors.push(`«Цена недели»: ${error.message}`);
        return [];
      }
    })();
    let addressesFailed = false;
    const shopsJob = (async () => {
      try {
        const html = await fetchPage('/shops/');
        return parseAddresses(html);
      } catch (error) {
        addressesFailed = true;
        errors.push(`адреса магазинов: ${error.message}`);
        return [];
      }
    })();

    const [categoryResults, ekatalogProducts, addresses] = await Promise.all([
      Promise.all(categoryJobs),
      ekatalogJob,
      shopsJob,
    ]);

    const all = [];
    for (const result of categoryResults) all.push(...result.products);

    // Убираем точные дубли регулярного каталога и «Цены недели».
    // Акционная версия с старой ценой имеет приоритет.
    const byNamePrice = new Map();
    for (const product of all) {
      const dedupeKey = `${normalizeForSearch(product.name)}|${product.price}`;
      const existing = byNamePrice.get(dedupeKey);
      if (!existing || (product.oldPrice && !existing.oldPrice)) byNamePrice.set(dedupeKey, product);
    }
    for (const product of ekatalogProducts) {
      const dedupeKey = `${normalizeForSearch(product.name)}|${product.price}`;
      const existing = byNamePrice.get(dedupeKey);
      if (!existing || (product.oldPrice && !existing.oldPrice)) byNamePrice.set(dedupeKey, product);
    }

    const catalog = {
      products: [...byNamePrice.values()],
      addresses,
      addressesFailed,
      errors,
      categoriesOk: categoryResults.filter((result) => result.products.length > 0).length,
      categoriesTotal: CATEGORIES.length,
      ekatalogCount: ekatalogProducts.length,
      loadedAt: new Date().toISOString(),
    };
    // Частичный каталог кэшируем недолго, чтобы при сбое повторить загрузку позже.
    const partial = errors.length > 0;
    return catalogCache.set('catalog', catalog, partial ? 10 * 60 * 1000 : LIMITS.begemagCatalogTtlMs);
  });
}

/**
 * Поиск по онлайн-каталогу Бегемага (готовая еда, выпечка, десерты, «Цена недели»).
 * Возвращает { offers, errors, totalInCatalog, catalog }.
 */
export async function searchBegemag(term, city) {
  const catalog = await loadCatalog();
  const cityAddresses = catalog.addresses.filter((entry) => entry.city === city.name).map((entry) => entry.address);
  if (!cityAddresses.length) {
    // Если адреса не загрузились, нельзя утверждать, что в городе нет магазинов сети.
    const noStores = !catalog.addressesFailed;
    return { offers: [], errors: catalog.errors, totalInCatalog: catalog.products.length, matched: 0, catalog, noStores };
  }
  const stems = [...new Set(queryTokens(term))];
  const catalogMode = !cleanSpaces(term);
  if (!catalogMode && !stems.length) {
    return { offers: [], errors: catalog.errors, totalInCatalog: catalog.products.length, matched: 0, catalog, noStores: false };
  }

  // Без поискового слова отдаём весь онлайн-каталог, с запросом — только совпадения.
  const matches = [];
  for (const product of catalog.products) {
    const bonus = (product.oldPrice ? 0.5 : 0) + (product.sourceKey === 'ekatalog' ? 0.25 : 0);
    if (catalogMode) {
      matches.push({ product, score: bonus });
      continue;
    }
    const nameToks = nameTokens(product.name);
    const categoryToks = queryTokens(product.category);
    const nameMatch = stems.every((stem) => nameToks.some((token) => tokenMatchesQuery(token, stem)));
    const categoryMatch = stems.every((stem) => categoryToks.some((token) => tokenMatchesQuery(token, stem)));
    if (!nameMatch && !categoryMatch) continue;
    matches.push({ product, score: (nameMatch ? 2 : 1) + bonus });
  }
  matches.sort((a, b) => b.score - a.score || a.product.name.localeCompare(b.product.name, 'ru'));

  const chain = CHAINS.begemag;
  const addresses = cityAddresses;
  const offers = (catalogMode ? matches : matches.slice(0, 80)).map(({ product }) => {
    const discount = product.oldPrice
      ? Math.round((1 - product.price / product.oldPrice) * 100)
      : product.badgeDiscount || 0;
    return {
      id: `begemag:${product.key}`,
      sourceId: 'begemag',
      sourceName: 'begemag.ru',
      chain: 'begemag',
      chainName: chain.name,
      shopId: 'begemag',
      shopName: 'Бегемаг',
      address: addresses[0],
      addresses: addresses.slice(),
      addressCount: addresses.length,
      delivery: 'Бегемаг · самовывоз',
      eta: null,
      url: product.url,
      name: product.name,
      price: product.price,
      oldPrice: product.oldPrice,
      discount,
      image: product.image,
      weight: product.weight,
      rating: null,
      badges: product.badges.slice(0, 3),
      category: product.category,
      dateRange: product.dateRange || null,
      inStock: true,
      foundVia: product.sourceKey === 'ekatalog' ? 'promo' : 'catalog',
    };
  });

  return {
    offers,
    errors: catalog.errors,
    totalInCatalog: catalog.products.length,
    matched: matches.length,
    catalog,
    noStores: false,
  };
}
