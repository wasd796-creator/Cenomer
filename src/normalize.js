import { createHash } from 'node:crypto';

const ENDINGS = [
  'иями', 'ями', 'ами', 'ией', 'иях', 'ях', 'ах', 'ов', 'ев', 'ей', 'ой', 'ый', 'ий',
  'ая', 'яя', 'ое', 'ее', 'ые', 'ие', 'ую', 'юю', 'ом', 'ем', 'ам', 'ям', 'ию', 'ия',
  'ии', 'ью', 'ок', 'ы', 'и', 'а', 'я', 'о', 'е', 'у', 'ю', 'ь', 'й',
];

const STOP_TOKENS = new Set(['в', 'у', 'с', 'и', 'на', 'для', 'из', 'по', 'от', 'до', 'со', 'без', 'г', 'гр', 'кг', 'мл', 'л', 'шт', 'уп', '%']);
// «Тетрадь 48л» — это листы, а не литры: не считаем цену за литр для канцелярии.
const SHEETS_CONTEXT = /тетрад|альбом|блокнот|ежедневник|скетч|книжк|листов|лист[аы]?\b/i;

export function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

export function cleanSpaces(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

/**
 * Единый вид адреса магазина: убирает регион и дубли города, раскрывает сокращения
 * («пр-кт» → «проспект», «б-р» → «бульвар», «зд.»/«стр.» → «д»), ставит пробелы после запятых.
 */
export function normalizeAddress(value) {
  let text = cleanSpaces(value);
  text = text
    .replace(/^Россия\s*,\s*/i, '')
    .replace(/^\d{6}\s*,\s*/, '')
    // Регион в начале адреса («Новосибирская обл», «Респ Татарстан», «Краснодарский край») не показываем.
    .replace(/^(?:[^,]+(?:обл\.?|область|край|Респ\.?|Республика|АО|автономный округ)[^,]*),\s*/i, '')
    .replace(/^(?:г\.?\s*|город\s+)([А-ЯЁ][а-яё-]+)\s*,\s*/i, '$1, ')
    .replace(/^([А-ЯЁ][а-яё-]+)\s+г\.?\s*,\s*/i, '$1, ')
    .replace(/^([А-ЯЁ][а-яё-]+)\s*,\s*\1\s*,\s*/i, '$1, ')
    .replace(/просп\.?(?![а-яё])/gi, 'проспект')
    .replace(/пр-кт(?![а-яё])/gi, 'проспект')
    .replace(/б-р(?![а-яё])/gi, 'бульвар')
    .replace(/(^|[\s,])ул\.?\s+/gi, '$1улица ')
    .replace(/(\S)\s+ул\.?(?=\s*,)/gi, '$1 улица')
    .replace(/(^|[\s,])строен\.?\s*(?=\d)/gi, '$1д ')
    .replace(/(^|[\s,])стр\.?\s*(?=\d)/gi, '$1д ')
    .replace(/(^|[\s,])зд\.?\s*(?=\d)/gi, '$1д ')
    .replace(/,\s*помещ\.?\s*/gi, ', пом. ')
    .replace(/,\s*пом\.?\s*(?=\d)/gi, ', пом. ')
    // «Ленина пр-кт, 93» → «проспект Ленина, 93», но прилагательные не переставляем («Осенний бульвар»).
    .replace(/([А-ЯЁ][а-яё-]+)\s+(проспект|бульвар)(?=\s*,)/g, (match, word, kind) => (/[ыио]й$/i.test(word) ? `${word} ${kind}` : `${kind} ${word}`));
  return cleanSpaces(text.replace(/\s*,\s*/g, ', '));
}

/** Приводит строку к нижнему регистру, ё → е, убирает пунктуацию. */
export function normalizeForSearch(value) {
  return cleanSpaces(
    String(value ?? '')
      .toLowerCase()
      .replace(/ё/g, 'е')
      .replace(/[«»"'`]/g, '')
      .replace(/[^a-zа-я0-9.,%]+/gi, ' '),
  );
}

/** Лёгкий стеммер для русских слов: «колбаса»/«колбасный» → «колбас». */
export function stemRu(word) {
  let w = String(word ?? '').toLowerCase().replace(/ё/g, 'е');
  if (w.length <= 3) return w;
  for (const ending of ENDINGS) {
    if (w.length - ending.length >= 3 && w.endsWith(ending)) {
      return w.slice(0, -ending.length);
    }
  }
  return w;
}

/** Токены поискового запроса (без коротких служебных слов). */
export function queryTokens(query) {
  return normalizeForSearch(query)
    .split(' ')
    .filter((token) => token.length >= 2)
    .map((token) => stemRu(token))
    .filter(Boolean);
}

/** Совпадает ли токен товара с основой поискового запроса. */
export function tokenMatchesQuery(token, qStem) {
  if (!token || !qStem) return false;
  if (token.startsWith(qStem)) return true;
  const pStem = stemRu(token);
  return pStem.startsWith(qStem) || (qStem.length >= 4 && qStem.startsWith(pStem) && pStem.length >= 3);
}

/** Все значимые токены названия (числа нормализуются: 2,50 → 2.5). */
export function nameTokens(name) {
  const prepared = String(name ?? '')
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/(\d)[,.](\d)/g, '$1.$2')
    .replace(/%/g, ' % ');
  const raw = prepared.match(/[a-zа-я]+|\d+(?:\.\d+)?/g) || [];
  return raw.map((token) => (/^\d/.test(token) ? String(Number(token)) : token));
}

function shortenTokens(tokens) {
  const result = tokens.filter((token) => !STOP_TOKENS.has(token));
  return result.length ? result : tokens;
}

/** Единица измерения товара: масса / объём / количество. */
export function extractMeasure(text) {
  const source = String(text ?? '').toLowerCase().replace(/ё/g, 'е');
  const re = /(\d+(?:[.,]\d+)?)\s*(кг|гр|г|мл|л|шт|уп|таб|капс)(?![a-zа-я0-9])/gi;
  const found = { mass: null, volume: null, count: null };
  for (const match of source.matchAll(re)) {
    const raw = Number(match[1].replace(',', '.'));
    if (!Number.isFinite(raw) || raw <= 0) continue;
    const unit = match[2].toLowerCase();
    let bucket;
    let value;
    if (unit === 'кг') { bucket = 'mass'; value = raw * 1000; }
    else if (unit === 'г' || unit === 'гр') { bucket = 'mass'; value = raw; }
    else if (unit === 'л') { bucket = 'volume'; value = raw * 1000; }
    else if (unit === 'мл') { bucket = 'volume'; value = raw; }
    else { bucket = 'count'; value = raw; }
    if (found[bucket] == null) found[bucket] = Math.round(value * 1000) / 1000;
  }
  if (found.mass != null) return { kind: 'mass', value: found.mass, key: `m:${found.mass}` };
  if (found.volume != null) return { kind: 'volume', value: found.volume, key: `v:${found.volume}` };
  if (found.count != null) return { kind: 'count', value: found.count, key: `c:${found.count}` };
  return null;
}

/** Жирность в процентах (первое значение, например 2.5 или 4.5). */
export function extractFat(text) {
  const source = String(text ?? '').replace(/,/g, '.');
  const match = source.match(/(\d+(?:\.\d+)?)\s*%/);
  if (!match) return null;
  const value = Number(match[1]);
  return Number.isFinite(value) ? Math.round(value * 100) / 100 : null;
}

function jaccard(a, b) {
  if (!a.size || !b.size) return 0;
  let intersection = 0;
  for (const token of a) if (b.has(token)) intersection += 1;
  return intersection / (a.size + b.size - intersection);
}

function containment(a, b) {
  if (!a.size || !b.size) return 0;
  let intersection = 0;
  for (const token of a) if (b.has(token)) intersection += 1;
  return intersection / Math.min(a.size, b.size);
}

function headToken(tokens) {
  const word = tokens.find((token) => /^[a-zа-я]+$/.test(token) && !STOP_TOKENS.has(token));
  return word || tokens[0] || '';
}

function headsCompatible(a, b) {
  if (!a || !b) return true;
  return a === b || a.startsWith(b) || b.startsWith(a);
}

function measureKeyFor(offer) {
  // Поле weight (если есть) точнее, но в названии тоже может быть объём.
  return extractMeasure(offer.weight) || extractMeasure(offer.name);
}

function prepareBaseGroup(offer) {
  const rawTokens = nameTokens(offer.name);
  const sigTokens = shortenTokens(rawTokens);
  const tokens = new Set(sigTokens);
  const measure = measureKeyFor(offer);
  const fat = extractFat(`${offer.weight || ''} ${offer.name || ''}`);
  const head = headToken(rawTokens);
  return {
    tokens,
    measure,
    fat,
    head: stemRu(head),
    offers: [offer],
    signature: `${[...tokens].sort().join('|')}#${measure?.key || ''}#${fat ?? ''}`,
  };
}

function canMerge(a, b) {
  if (!headsCompatible(a.head, b.head)) return false;
  if (a.measure && b.measure && a.measure.key !== b.measure.key) return false;
  if (a.fat != null && b.fat != null && Math.abs(a.fat - b.fat) > 0.01) return false;
  const j = jaccard(a.tokens, b.tokens);
  if (j >= 0.78) return 0.78 + j;
  const minSize = Math.min(a.tokens.size, b.tokens.size);
  const c = containment(a.tokens, b.tokens);
  if (c >= 0.88 && minSize >= 4 && Math.abs(a.tokens.size - b.tokens.size) <= 1) {
    return 0.6 + c;
  }
  return 0;
}

function productName(clusterOffers, cheapest) {
  const stats = new Map();
  for (const offer of clusterOffers) {
    const key = cleanSpaces(offer.name).toLowerCase();
    const row = stats.get(key) || { count: 0, name: cleanSpaces(offer.name) };
    row.count += 1;
    stats.set(key, row);
  }
  let winner = { count: -1, name: cleanSpaces(cheapest.name) };
  for (const row of stats.values()) {
    if (row.count > winner.count) winner = row;
    else if (row.count === winner.count && cleanSpaces(cheapest.name).toLowerCase() === row.name.toLowerCase()) winner = row;
  }
  return winner.name;
}

/** Идентификаторы всех магазинов, в которых действует предложение (сгруппированные офферы несут shopIds). */
export function offerShopIds(offer) {
  if (Array.isArray(offer?.shopIds) && offer.shopIds.length) return offer.shopIds;
  const id = offer?.shopId || offer?.shopName;
  return id ? [id] : [];
}

function buildProduct(cluster) {
  const offers = cluster.offers.slice().sort((a, b) => {
    if (a.price !== b.price) return a.price - b.price;
    if (b.discount !== a.discount) return b.discount - a.discount;
    return a.shopName.localeCompare(b.shopName, 'ru');
  });
  const best = offers[0];
  // Показываем цену и скидку одного и того же предложения — самого дешёвого.
  // Скидка другого магазина с более высокой ценой не должна попадать в карточку.
  const bestDiscount = best.discount || (best.oldPrice > best.price ? Math.round((1 - best.price / best.oldPrice) * 100) : 0);
  const priceMax = offers.reduce((max, offer) => Math.max(max, offer.price), best.price);
  const chainIds = [];
  for (const offer of offers) if (!chainIds.includes(offer.chain)) chainIds.push(offer.chain);
  const shopIds = new Set();
  for (const offer of offers) for (const id of offerShopIds(offer)) shopIds.add(id);
  const image = offers.find((offer) => offer.image)?.image || null;
  const id = `p_${createHash('sha1').update(cluster.signature).digest('hex').slice(0, 10)}`;
  // Удельная цена считается по весу/объёму самого дешёвого предложения; без распознанной меры — null.
  const bestMeasure = measureKeyFor(best);
  const sheetsNotLitres = bestMeasure?.kind === 'volume' && SHEETS_CONTEXT.test(`${best.name || ''} ${best.weight || ''}`);
  let unit = null;
  if (bestMeasure && !sheetsNotLitres && (bestMeasure.kind === 'mass' || bestMeasure.kind === 'volume')) {
    const pricePerUnit = best.price / (bestMeasure.value / 1000);
    if (Number.isFinite(pricePerUnit) && pricePerUnit > 0) {
      unit = { kind: bestMeasure.kind === 'mass' ? 'kg' : 'l', price: roundMoney(pricePerUnit) };
    }
  }
  return {
    id,
    name: productName(offers, best),
    image,
    weight: offers.find((offer) => offer.weight)?.weight || null,
    unit,
    offers,
    chains: chainIds,
    shopCount: shopIds.size,
    offerCount: offers.length,
    priceMin: best.price,
    priceMax,
    bestDiscount,
    savings: best.oldPrice && best.oldPrice > best.price ? roundMoney(best.oldPrice - best.price) : 0,
  };
}

/**
 * Объединяет предложения магазинов в сопоставимые товары.
 * Сначала точные сигнатуры, затем нечёткое объединение по токенам названия,
 * весу/объёму, жирности и первому слову (категории товара).
 */
export function groupOffers(rawOffers) {
  const valid = rawOffers.filter(
    (offer) => offer && typeof offer.name === 'string' && offer.name.trim() && Number.isFinite(offer.price) && offer.price > 0,
  );
  const baseMap = new Map();
  for (const offer of valid) {
    const base = prepareBaseGroup(offer);
    const existing = baseMap.get(base.signature);
    if (existing) existing.offers.push(offer);
    else baseMap.set(base.signature, base);
  }

  const bases = [...baseMap.values()].sort((a, b) => b.offers.length - a.offers.length || b.tokens.size - a.tokens.size);
  const clusters = [];
  for (const base of bases) {
    let bestCluster = null;
    let bestScore = 0;
    for (const cluster of clusters) {
      const score = canMerge(base, cluster.rep);
      if (score > bestScore) {
        bestScore = score;
        bestCluster = cluster;
      }
    }
    if (bestCluster) {
      bestCluster.offers.push(...base.offers);
    } else {
      clusters.push({ rep: base, signature: base.signature, offers: [...base.offers] });
    }
  }

  return clusters
    .map(buildProduct)
    .sort((a, b) => b.bestDiscount - a.bestDiscount || a.priceMin - b.priceMin || a.name.localeCompare(b.name, 'ru'));
}

/** Склонение существительных: plural(5, 'товар', 'товара', 'товаров') → 'товаров'. */
export function plural(n, one, few, many) {
  const abs = Math.abs(Number(n)) % 100;
  const last = abs % 10;
  if (abs > 10 && abs < 20) return many;
  if (last > 1 && last < 5) return few;
  if (last === 1) return one;
  return many;
}
