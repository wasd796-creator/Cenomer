import { REGIONS, CITY_SEED } from './cities-data.js';

export const APP_NAME = 'Ценомер';
export const REGION = 'Россия';
export const DEFAULT_CITY_ID = 'kemerovo';
export const KEMEROVO_REGION_ID = 'kemerovskaya-oblast-kuzbass';

/**
 * Города Кемеровской области с проверенными id, предложным падежом и точками FTS.
 * Остальные города России добавляются ниже из справочника src/cities-data.js.
 */
const KEMEROVO_CITIES = [
  {
    id: 'kemerovo', name: 'Кемерово', prepositional: 'Кемерове', aliases: ['Кемерово', 'Кемерово г'], center: { lat: 55.3547, lon: 86.0873 },
    ftsPoints: [
      { lat: 55.3941835, lon: 86.075927 },
      { lat: 55.342, lon: 86.1737 },
      { lat: 55.3443, lon: 86.1165 },
      { lat: 55.3947, lon: 86.1124 },
      { lat: 55.29, lon: 86.05 },
      { lat: 55.34, lon: 86.0 },
    ],
  },
  { id: 'novokuznetsk', name: 'Новокузнецк', prepositional: 'Новокузнецке', aliases: ['Новокузнецк'], center: { lat: 53.7557, lon: 87.1099 }, ftsSpread: 0.06 },
  { id: 'belovo', name: 'Белово', prepositional: 'Белове', aliases: ['Белово'], center: { lat: 54.4221, lon: 86.3037 }, ftsSpread: 0.04 },
  { id: 'leninsk-kuznetsky', name: 'Ленинск-Кузнецкий', prepositional: 'Ленинске-Кузнецком', aliases: ['Ленинск-Кузнецкий'], center: { lat: 54.6567, lon: 86.1737 }, ftsSpread: 0.04 },
  { id: 'kiselevsk', name: 'Киселёвск', prepositional: 'Киселёвске', aliases: ['Киселёвск', 'Киселевск'], center: { lat: 53.995, lon: 86.661 }, ftsSpread: 0.035 },
  { id: 'prokopyevsk', name: 'Прокопьевск', prepositional: 'Прокопьевске', aliases: ['Прокопьевск'], center: { lat: 53.9058, lon: 86.7192 }, ftsSpread: 0.04 },
  { id: 'mezhdurechensk', name: 'Междуреченск', prepositional: 'Междуреченске', aliases: ['Междуреченск'], center: { lat: 53.694, lon: 88.0603 }, ftsSpread: 0.035 },
  { id: 'anzhero-sudzhensk', name: 'Анжеро-Судженск', prepositional: 'Анжеро-Судженске', aliases: ['Анжеро-Судженск'], center: { lat: 56.081, lon: 86.0285 }, ftsSpread: 0.04 },
  { id: 'berezovsky', name: 'Берёзовский', prepositional: 'Берёзовском', aliases: ['Берёзовский', 'Березовский'], center: { lat: 55.6, lon: 86.25 }, ftsSpread: 0.03 },
  { id: 'myski', name: 'Мыски', prepositional: 'Мысках', aliases: ['Мыски'], center: { lat: 53.709, lon: 87.801 }, ftsSpread: 0.03 },
  { id: 'osinniki', name: 'Осинники', prepositional: 'Осинниках', aliases: ['Осинники'], center: { lat: 53.623, lon: 87.36 }, ftsSpread: 0.03 },
  { id: 'yurga', name: 'Юрга', prepositional: 'Юрге', aliases: ['Юрга'], center: { lat: 55.723, lon: 84.886 }, ftsSpread: 0.04 },
  { id: 'topki', name: 'Топки', prepositional: 'Топках', aliases: ['Топки'], center: { lat: 55.276, lon: 85.615 }, ftsSpread: 0.03 },
  { id: 'polysaevo', name: 'Полысаево', prepositional: 'Полысаеве', aliases: ['Полысаево'], center: { lat: 54.602, lon: 86.28 }, ftsSpread: 0.025 },
  { id: 'kaltan', name: 'Калтан', prepositional: 'Калтане', aliases: ['Калтан'], center: { lat: 53.524, lon: 87.276 }, ftsSpread: 0.025 },
  { id: 'tashtagol', name: 'Таштагол', prepositional: 'Таштаголе', aliases: ['Таштагол'], center: { lat: 52.765, lon: 87.89 }, ftsSpread: 0.025 },
  { id: 'mariinsk', name: 'Мариинск', prepositional: 'Мариинске', aliases: ['Мариинск'], center: { lat: 56.214, lon: 87.747 }, ftsSpread: 0.03 },
  { id: 'guryevsk', name: 'Гурьевск', prepositional: 'Гурьевске', aliases: ['Гурьевск'], center: { lat: 54.284, lon: 85.934 }, ftsSpread: 0.025 },
  { id: 'tayga', name: 'Тайга', prepositional: 'Тайге', aliases: ['Тайга'], center: { lat: 56.062, lon: 85.621 }, ftsSpread: 0.025 },
  { id: 'promyshlennaya', name: 'Промышленная', prepositional: 'Промышленной', aliases: ['Промышленная'], center: { lat: 54.91, lon: 86.19 }, ftsSpread: 0.02 },
  { id: 'krasnobrodsky', name: 'Краснобродский', prepositional: 'Краснобродском', aliases: ['Краснобродский'], center: { lat: 54.16, lon: 86.44 }, ftsSpread: 0.02 },
  { id: 'salair', name: 'Салаир', prepositional: 'Салаире', aliases: ['Салаир'], center: { lat: 54.2352, lon: 85.8031 }, ftsSpread: 0.025 },
].map((city) => ({
  ...city,
  regionId: KEMEROVO_REGION_ID,
  ftsPoints: city.ftsPoints || buildFtsPoints(city.center, city.ftsSpread || 0.035),
}));

function buildFtsPoints(center, d) {
  return [center, { lat: center.lat + d, lon: center.lon }, { lat: center.lat - d, lon: center.lon }, { lat: center.lat, lon: center.lon + d }, { lat: center.lat, lon: center.lon - d }];
}

/** Варианты написания для адресов магазинов: с «ё» и с «е». */
function aliasesFor(name) {
  const aliases = new Set([name]);
  if (name.includes('ё')) aliases.add(name.replace(/ё/g, 'е'));
  if (name.includes('е')) aliases.add(name.replace(/е/g, 'ё'));
  return [...aliases];
}

export const CITIES = [
  ...KEMEROVO_CITIES,
  ...CITY_SEED.map((city) => {
    const center = { lat: city.lat, lon: city.lon };
    return { ...city, center, aliases: aliasesFor(city.name), prepositional: null, ftsPoints: buildFtsPoints(center, 0.035) };
  }),
];

export const DEFAULT_CITY = CITIES[0];
export const CITY = DEFAULT_CITY.name;
export const CITY_LIST = CITIES.map(({ id, name, regionId }) => ({ id, name, regionId }));
export const REGION_LIST = REGIONS.map((region) => ({ ...region }));

export function getCity(cityId) {
  return CITIES.find((city) => city.id === cityId) || null;
}

export function getRegion(regionId) {
  return REGIONS.find((region) => region.id === regionId) || null;
}

export const PORT = Number(process.env.PORT) || 3210;
// 127.0.0.1 — только локально; для хостинга задайте HOST=0.0.0.0 (или запускайте через Docker).
export const HOST = process.env.HOST || '127.0.0.1';

export const POPULAR_QUERIES = [
  'молоко',
  'колбаса',
  'напиток',
  'хлеб',
  'сыр',
  'яйца',
  'творог',
  'курица',
  'продукты',
];

/**
 * Магазины и сервисы, которые показываются в интерфейсе.
 * available: false — источник честно помечен как недоступный (нет онлайн-цен / доставки).
 */
export const CHAINS = {
  magnit: {
    id: 'magnit',
    name: 'Магнит',
    letter: 'М',
    color: '#D91E2B',
    soft: '#FDE8E9',
    kind: 'store',
    available: true,
    sourceNote: 'Официальный API magnit.ru (вся Россия) + Яндекс Еда',
  },
  pyaterochka: {
    id: 'pyaterochka',
    name: 'Пятёрочка',
    letter: 'П',
    color: '#16A34A',
    soft: '#E3F6EA',
    kind: 'store',
    available: true,
    sourceNote: 'Яндекс Еда',
  },
  lenta: {
    id: 'lenta',
    name: 'Лента',
    letter: 'Л',
    color: '#1D4ED8',
    soft: '#E6EDFD',
    kind: 'store',
    available: true,
    sourceNote: 'Гипер Лента и Супер Лента через Яндекс Еду',
  },
  chizhik: {
    id: 'chizhik',
    name: 'Чижик',
    letter: 'Ч',
    color: '#E07B00',
    soft: '#FFF1DC',
    kind: 'store',
    available: true,
    sourceNote: 'Яндекс Еда',
  },
  begemag: {
    id: 'begemag',
    name: 'Бегемаг',
    letter: 'Б',
    color: '#B31E4B',
    soft: '#FBE7EE',
    kind: 'store',
    available: true,
    sourceNote: 'begemag.ru — готовая еда, выпечка, «Цена недели»',
  },
  monetka: {
    id: 'monetka',
    name: 'Монетка',
    letter: 'Мн',
    color: '#C8102E',
    soft: '#FCE7EA',
    kind: 'store',
    available: true,
    sourceNote: 'Яндекс Еда',
  },
  moya_cena: {
    id: 'moya_cena',
    name: 'Моя цена',
    letter: 'МЦ',
    color: '#D7263D',
    soft: '#FDE8EA',
    kind: 'store',
    available: true,
    sourceNote: 'Яндекс Еда',
  },
  fix_price: {
    id: 'fix_price',
    name: 'Fix Price',
    letter: 'FP',
    color: '#0B8A5A',
    soft: '#E3F5ED',
    kind: 'store',
    available: true,
    sourceNote: 'Яндекс Еда',
  },
  okej: {
    id: 'okej',
    name: "О'КЕЙ",
    letter: 'Ок',
    color: '#E30613',
    soft: '#FDE7E8',
    kind: 'store',
    available: true,
    sourceNote: 'Яндекс Еда',
  },
  galamart: {
    id: 'galamart',
    name: 'Галамарт',
    letter: 'Гл',
    color: '#7C3AED',
    soft: '#EFE7FD',
    kind: 'store',
    available: true,
    sourceNote: 'Яндекс Еда',
  },
  eda: {
    id: 'eda',
    name: 'Яндекс Доставка',
    letter: 'Я',
    color: '#FC3F1D',
    soft: '#FFEAE5',
    kind: 'delivery',
    available: true,
    sourceNote: 'Яндекс Еда — доставка из магазинов-партнёров',
  },
  yarche: {
    id: 'yarche',
    name: 'Ярче',
    letter: 'Яр',
    color: '#6E9F1B',
    soft: '#EEF6DF',
    kind: 'store',
    available: false,
    sourceNote: 'Интернет-магазин yarcheplus.ru закрыт с 1 ноября 2026; открытого каталога с ценами нет',
  },
  samokat: {
    id: 'samokat',
    name: 'Самокат',
    letter: 'С',
    color: '#F4511E',
    soft: '#FFECE4',
    kind: 'delivery',
    available: false,
    sourceNote: 'Сайт и API закрыты антибот-защитой — цены и адреса недоступны',
  },
};

export const CHAIN_LIST = Object.values(CHAINS).map((chain) => ({ ...chain }));

/**
 * Начальные статусы источников. Статусы обновляются после каждого поиска.
 * ok — данные получены; degraded — работает частично; error — источник не ответил;
 * unavailable — у источника нет онлайн-цен или доставки в Кемерово.
 */
export const INITIAL_SOURCES = [
  {
    id: 'magnit',
    name: 'Магнит',
    chain: 'magnit',
    channel: 'magnit.ru + Яндекс Еда',
    status: 'ok',
    message: 'Подключён: официальный API и доставка через Яндекс Еду',
    offers: null,
    updatedAt: null,
  },
  {
    id: 'pyaterochka',
    name: 'Пятёрочка',
    chain: 'pyaterochka',
    channel: 'Яндекс Еда',
    status: 'ok',
    message: 'Подключена через Яндекс Еду (прямой сайт закрыт защитой)',
    offers: null,
    updatedAt: null,
  },
  {
    id: 'lenta',
    name: 'Лента',
    chain: 'lenta',
    channel: 'Яндекс Еда (Гипер и Супер Лента)',
    status: 'ok',
    message: 'Подключена через Яндекс Еду (прямой сайт закрыт защитой)',
    offers: null,
    updatedAt: null,
  },
  {
    id: 'chizhik',
    name: 'Чижик',
    chain: 'chizhik',
    channel: 'Яндекс Еда',
    status: 'ok',
    message: 'Подключён через Яндекс Еду (прямой сайт недоступен)',
    offers: null,
    updatedAt: null,
  },
  {
    id: 'begemag',
    name: 'Бегемаг',
    chain: 'begemag',
    channel: 'begemag.ru',
    status: 'ok',
    message: 'Подключён: онлайн-каталог готовой еды, выпечки и акций',
    offers: null,
    updatedAt: null,
  },
  {
    id: 'monetka',
    name: 'Монетка',
    chain: 'monetka',
    channel: 'Яндекс Еда',
    status: 'ok',
    message: 'Подключена через Яндекс Еду',
    offers: null,
    updatedAt: null,
  },
  {
    id: 'moya_cena',
    name: 'Моя цена',
    chain: 'moya_cena',
    channel: 'Яндекс Еда',
    status: 'ok',
    message: 'Подключена через Яндекс Еду',
    offers: null,
    updatedAt: null,
  },
  {
    id: 'fix_price',
    name: 'Fix Price',
    chain: 'fix_price',
    channel: 'Яндекс Еда',
    status: 'ok',
    message: 'Подключён через Яндекс Еду',
    offers: null,
    updatedAt: null,
  },
  {
    id: 'okej',
    name: "О'КЕЙ",
    chain: 'okej',
    channel: 'Яндекс Еда',
    status: 'ok',
    message: 'Подключён через Яндекс Еду',
    offers: null,
    updatedAt: null,
  },
  {
    id: 'galamart',
    name: 'Галамарт',
    chain: 'galamart',
    channel: 'Яндекс Еда',
    status: 'ok',
    message: 'Подключён через Яндекс Еду',
    offers: null,
    updatedAt: null,
  },
  {
    id: 'eda',
    name: 'Яндекс Доставка',
    chain: 'eda',
    channel: 'Яндекс Еда · eda.yandex.ru',
    status: 'ok',
    message: 'Доставка из магазинов-партнёров',
    offers: null,
    updatedAt: null,
  },
  {
    id: 'samokat',
    name: 'Самокат',
    chain: 'samokat',
    channel: 'samokat.ru',
    status: 'unavailable',
    message: 'Сайт и API закрыты антибот-защитой ServicePipe (403 даже для обычного Chrome), открытого каталога нет — защиту не обходим, цены и адреса дарксторов не подключаются',
    offers: null,
    updatedAt: null,
  },
  {
    id: 'lavka',
    name: 'Яндекс Лавка',
    chain: null,
    channel: 'lavka.yandex.ru',
    status: 'unavailable',
    message: 'Отдельного открытого каталога нет — магазины Лавки ищем через Яндекс Еду',
    offers: null,
    updatedAt: null,
  },
  {
    id: 'yarche',
    name: 'Ярче',
    chain: 'yarche',
    channel: 'сайт сети',
    status: 'unavailable',
    message: 'Интернет-магазин «Ярче!» yarcheplus.ru прекратил работу 1 ноября 2026; сайты ярче.рф и акцииярче.рф не публикуют полный каталог с ценами (только акции)',
    offers: null,
    updatedAt: null,
  },
];

export const LIMITS = {
  searchCacheTtlMs: 10 * 60 * 1000,
  searchCacheMax: 40,
  magnitStoresTtlMs: 12 * 60 * 60 * 1000,
  magnitPerStoreLimit: 48,
  edaShopInfoTtlMs: 12 * 60 * 60 * 1000,
  edaMenuLimit: 70,
  begemagCatalogTtlMs: 6 * 60 * 60 * 1000,
  maxQueryLength: 80,
  visibleStep: 24,
  // Ограничения для публичного хостинга (на один IP; за прокси включите TRUST_PROXY=1).
  searchRateLimit: { windowMs: 60 * 1000, max: Number(process.env.RATE_LIMIT_SEARCH) || 30 },
  metaRateLimit: { windowMs: 60 * 1000, max: Number(process.env.RATE_LIMIT_META) || 120 },
  maxActiveSearches: Number(process.env.MAX_ACTIVE_SEARCHES) || 8,
};
