/* ==========================================================================
   Ценомер — клиентская логика
   ========================================================================== */

const FALLBACK_CHAINS = [
  { id: 'magnit', name: 'Магнит', letter: 'М', color: '#D91E2B', soft: '#FDE8E9', available: true, sourceNote: 'Официальный API magnit.ru + Яндекс Еда' },
  { id: 'pyaterochka', name: 'Пятёрочка', letter: 'П', color: '#16A34A', soft: '#E3F6EA', available: true, sourceNote: 'Яндекс Еда' },
  { id: 'lenta', name: 'Лента', letter: 'Л', color: '#1D4ED8', soft: '#E6EDFD', available: true, sourceNote: 'Гипер Лента и Супер Лента через Яндекс Еду' },
  { id: 'chizhik', name: 'Чижик', letter: 'Ч', color: '#E07B00', soft: '#FFF1DC', available: true, sourceNote: 'Яндекс Еда' },
  { id: 'begemag', name: 'Бегемаг', letter: 'Б', color: '#B31E4B', soft: '#FBE7EE', available: true, sourceNote: 'begemag.ru — готовая еда, выпечка, «Цена недели»' },
  { id: 'monetka', name: 'Монетка', letter: 'Мн', color: '#C8102E', soft: '#FCE7EA', available: true, sourceNote: 'Яндекс Еда' },
  { id: 'moya_cena', name: 'Моя цена', letter: 'МЦ', color: '#D7263D', soft: '#FDE8EA', available: true, sourceNote: 'Яндекс Еда' },
  { id: 'fix_price', name: 'Fix Price', letter: 'FP', color: '#0B8A5A', soft: '#E3F5ED', available: true, sourceNote: 'Яндекс Еда' },
  { id: 'okej', name: "О'КЕЙ", letter: 'Ок', color: '#E30613', soft: '#FDE7E8', available: true, sourceNote: 'Яндекс Еда' },
  { id: 'galamart', name: 'Галамарт', letter: 'Гл', color: '#7C3AED', soft: '#EFE7FD', available: true, sourceNote: 'Яндекс Еда' },
  { id: 'perekrestok', name: 'Перекрёсток', letter: 'Пк', color: '#00843D', soft: '#E3F4EA', available: true, sourceNote: 'Яндекс Еда' },
  { id: 'vkusvill', name: 'ВкусВилл', letter: 'ВВ', color: '#5BA829', soft: '#ECF7E3', available: true, sourceNote: 'Яндекс Еда' },
  { id: 'auchan', name: 'Ашан', letter: 'Аш', color: '#E4002B', soft: '#FDE6EA', available: true, sourceNote: 'Яндекс Еда' },
  { id: 'diksi', name: 'Дикси', letter: 'Д', color: '#E31E24', soft: '#FDE8E8', available: true, sourceNote: 'Яндекс Еда' },
  { id: 'verny', name: 'Верный', letter: 'В', color: '#1F8A4C', soft: '#E5F4EB', available: true, sourceNote: 'Яндекс Еда' },
  { id: 'metro', name: 'METRO', letter: 'Мт', color: '#003D7C', soft: '#E6EEF7', available: true, sourceNote: 'Яндекс Еда' },
  { id: 'sambieri', name: 'Самбери', letter: 'Сб', color: '#F26A21', soft: '#FEEEE5', available: true, sourceNote: 'Яндекс Еда' },
  { id: 'azbuka', name: 'Азбука вкуса', letter: 'Ав', color: '#6B2D5C', soft: '#F3E7F0', available: true, sourceNote: 'Яндекс Еда' },
  { id: 'zhiznmart', name: 'Жизньмарт', letter: 'Ж', color: '#00A3A1', soft: '#E0F5F5', available: true, sourceNote: 'Яндекс Еда' },
  { id: 'krasnyyar', name: 'Красный Яр', letter: 'КЯ', color: '#C8102E', soft: '#FCE7EA', available: true, sourceNote: 'Яндекс Еда' },
  { id: 'komandor', name: 'Командор', letter: 'Км', color: '#1D4ED8', soft: '#E6EDFD', available: true, sourceNote: 'Яндекс Еда' },
  { id: 'remi', name: 'Реми', letter: 'Рм', color: '#0F766E', soft: '#E0F2F1', available: true, sourceNote: 'Яндекс Еда' },
  { id: 'magnoliya', name: 'Магнолия', letter: 'Мг', color: '#2F855A', soft: '#E6F4EC', available: true, sourceNote: 'Яндекс Еда' },
  { id: 'bakhetle', name: 'Бахетле', letter: 'Бх', color: '#B45309', soft: '#FEF0DC', available: true, sourceNote: 'Яндекс Еда' },
  { id: 'eda', name: 'Яндекс Доставка', letter: 'Я', color: '#FC3F1D', soft: '#FFEAE5', available: true, sourceNote: 'Яндекс Еда — доставка из магазинов-партнёров' },
  { id: 'yarche', name: 'Ярче', letter: 'Яр', color: '#6E9F1B', soft: '#EEF6DF', available: false, sourceNote: 'Интернет-магазин yarcheplus.ru закрыт с 1 ноября 2026; открытого каталога с ценами нет' },
  { id: 'samokat', name: 'Самокат', letter: 'С', color: '#F4511E', soft: '#FFECE4', available: false, sourceNote: 'Сайт и API закрыты антибот-защитой — цены и адреса недоступны' },
];

const DEFAULT_CITIES = [
  { id: 'kemerovo', name: 'Кемерово' },
  { id: 'novokuznetsk', name: 'Новокузнецк' },
];
const CITY_STORAGE_KEY = 'cenomer:city:v1';

const DEFAULT_QUERIES = ['молоко', 'колбаса', 'напиток', 'хлеб', 'сыр', 'яйца', 'творог', 'курица', 'продукты'];
const STORAGE_KEYS = {
  favorites: 'cenomer:favorites:v1',
  basket: 'cenomer:basket:v1',
  hiddenChains: 'cenomer:hidden-chains:v1',
  offline: 'cenomer:offline:v4',
  alerts: 'cenomer:alerts:v1',
};
const PAGE_STEP = 24;
const MAX_FAVORITES = 80;
const MAX_QTY = 99;
const OFFLINE_MAX_PRODUCTS = 300;
let tabScrollAnim = 0;
let tabScrollGoal = 0;
const DEFAULT_CHAIN = { id: 'other', name: 'Магазин', letter: 'М', color: '#0F5C46', soft: '#E4F1EB', available: true, sourceNote: '' };
const STATUS_LABEL = { ok: 'Работает', degraded: 'Частично', error: 'Ошибка', unavailable: 'Недоступно' };

const ICONS = {
  heart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21.2l7.8-7.8 1-1.1a5.5 5.5 0 0 0 0-7.7Z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/></svg>',
  cart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l-1.2 11.1a2 2 0 0 1-2 1.9H8.2a2 2 0 0 1-2-1.9L5 8Zm4-1a3 3 0 0 1 6 0" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  pin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s7-5.7 7-11.3A7 7 0 0 0 5 9.7C5 15.3 12 21 12 21Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="9.6" r="2.4" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>',
  ext: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 16 16 8M9 8h7v7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  trash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 7V5h4v2m-7 0 .8 12h8.4L17 7M10 11v5m4-5v5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  copy: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="11" height="12" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M16 8V6.5A2.5 2.5 0 0 0 13.5 4h-6A2.5 2.5 0 0 0 5 6.5v9A2.5 2.5 0 0 0 7.5 18H8" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>',
  warn: '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="M12 4 2.8 19.5h18.4L12 4Z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M12 9.5v4.6M12 16.8v.3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="m16 16 4.2 4.2" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>',
  refresh: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 6.3M20 5v6h-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  share: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="12" r="2.6" fill="none" stroke="currentColor" stroke-width="1.9"/><circle cx="17" cy="6" r="2.6" fill="none" stroke="currentColor" stroke-width="1.9"/><circle cx="17" cy="18" r="2.6" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="m8.3 10.7 6.4-3.4M8.3 13.3l6.4 3.4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>',
  sliders: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h7M15 7h5M4 12h2M10 12h10M4 17h9M17 17h3" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><circle cx="13" cy="7" r="2" fill="none" stroke="currentColor" stroke-width="1.9"/><circle cx="8" cy="12" r="2" fill="none" stroke="currentColor" stroke-width="1.9"/><circle cx="15" cy="17" r="2" fill="none" stroke="currentColor" stroke-width="1.9"/></svg>',
  bell: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15L6 16Zm4 4.5h4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};

const els = {};
const state = {
  chains: FALLBACK_CHAINS.map((chain) => ({ ...chain })),
  popularQueries: DEFAULT_QUERIES.slice(),
  cities: DEFAULT_CITIES.slice(),
  regions: [],
  cityId: 'kemerovo',
  defaultCityId: 'kemerovo',
  meta: null,
  query: '',
  result: null,
  loading: false,
  error: null,
  activeTab: 'all',
  sort: 'discount',
  onlyDiscount: false,
  storeFilter: '',
  visible: PAGE_STEP,
  favorites: new Map(),
  basket: [],
  hiddenChains: new Set(),
  pendingProductId: null,
  sources: [],
  modalProductId: null,
  modalProduct: null,
  activeOverlay: null,
  lastFocus: null,
  controller: null,
  requestSeq: 0,
  toastTimer: null,
  alerts: [],
  alertStatus: {},
  alertSeq: 0,
  alertBotUsername: '',
  alertTelegramConfigured: false,
  historySeq: 0,
  productChartSeq: 0,
};

/* ---------- Утилиты ---------- */

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

function safeColor(value, fallback) {
  return /^#[0-9a-f]{3,8}$/i.test(String(value || '')) ? value : fallback;
}

function safeUrl(value) {
  if (!value) return '';
  try {
    const url = new URL(String(value), window.location.origin);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : '';
  } catch {
    return '';
  }
}

const moneyFormatter = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const timeFormatter = new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit' });
const dateTimeFormatter = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

function money(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return '—';
  return `${moneyFormatter.format(number).replace(/\s/g, '\u00A0')}\u00A0₽`;
}

function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function plural(n, one, few, many) {
  const abs = Math.abs(Number(n)) % 100;
  const last = abs % 10;
  if (abs > 10 && abs < 20) return many;
  if (last > 1 && last < 5) return few;
  if (last === 1) return one;
  return many;
}

function inShops(n) {
  const abs = Math.abs(Number(n)) % 100;
  const last = abs % 10;
  return last === 1 && abs !== 11 ? 'магазине' : 'магазинах';
}

function formatTime(iso) {
  const date = iso ? new Date(iso) : null;
  return date && !Number.isNaN(date.getTime()) ? timeFormatter.format(date) : '—';
}

function formatDateTime(iso) {
  const date = iso ? new Date(iso) : null;
  return date && !Number.isNaN(date.getTime()) ? dateTimeFormatter.format(date) : '—';
}

/** Удельная цена из ответа сервера: { kind: 'kg' | 'l', price }. */
function formatUnitPrice(unit) {
  if (!unit || !Number.isFinite(Number(unit.price))) return '';
  const value = moneyFormatter.format(Number(unit.price)).replace(/\s/g, '\u00A0');
  return `${value}\u00A0₽/${unit.kind === 'kg' ? 'кг' : 'л'}`;
}

/** «Подешевело на 15% за неделю» — только если сервер нашёл снимок цены недельной давности. */
function historyText(product) {
  const history = product?.history;
  const changePct = Math.round(Number(history?.changePct));
  if (!history || !Number.isFinite(changePct) || !changePct) return '';
  const days = Math.max(1, Math.round(Number(history.days) || 7));
  const period = days >= 6 && days <= 8 ? 'за неделю' : `за ${days} ${plural(days, 'день', 'дня', 'дней')}`;
  return changePct < 0
    ? `Подешевело на ${Math.abs(changePct)}% ${period}`
    : `Подорожало на ${changePct}% ${period}`;
}

function cityName() {
  return state.cities.find((city) => city.id === state.cityId)?.name || 'Кемерово';
}

const cityUi = { open: false, filter: '', active: 0 };
// Выбранная область в фильтре городов ('' — все регионы).
const regionUi = { regionId: '', open: false, filter: '', active: 0 };
const sortUi = { open: false, active: 0 };
const storeUi = { query: '', tab: 'list' };
const SORT_OPTIONS = [
  { value: 'discount', label: 'Сначала выгодные' },
  { value: 'unit_asc', label: 'Дешевле за кг / л' },
  { value: 'price_asc', label: 'Сначала дешёвые' },
  { value: 'price_desc', label: 'Сначала дорогие' },
  { value: 'shops', label: 'Больше предложений' },
  { value: 'name', label: 'По названию' },
];

function normalizeCityText(value) {
  return String(value || '').toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
}

function regionOfCity(cityId) {
  return state.regions.find((region) => (region.cities || []).some((city) => city.id === cityId)) || null;
}

function regionName() {
  return regionOfCity(state.cityId)?.name || state.meta?.region || 'Россия';
}

function cityOptions() {
  const region = regionUi.regionId ? state.regions.find((item) => item.id === regionUi.regionId) : null;
  const pool = region ? region.cities || [] : state.cities;
  const query = normalizeCityText(cityUi.filter);
  if (!query) return pool;
  return pool.filter((city) => {
    if (normalizeCityText(city.name).includes(query)) return true;
    if (region) return false;
    const name = regionOfCity(city.id)?.name;
    return name ? normalizeCityText(name).includes(query) : false;
  });
}

function regionOptions() {
  const all = [{ id: '', name: 'Все регионы' }, ...state.regions];
  const query = normalizeCityText(regionUi.filter);
  if (!query) return all;
  return all.filter((region) => normalizeCityText(region.name).includes(query));
}

function regionLabel() {
  return state.regions.find((region) => region.id === regionUi.regionId)?.name || 'Все регионы';
}

function renderRegionOptions() {
  if (!els.regionList) return;
  const options = regionOptions();
  if (regionUi.active >= options.length) regionUi.active = Math.max(0, options.length - 1);
  els.regionList.innerHTML = options.map((region, index) => {
    const selected = region.id === regionUi.regionId;
    const classes = ['city-option', selected ? 'is-selected' : '', index === regionUi.active ? 'is-active' : ''].filter(Boolean).join(' ');
    const key = region.id || 'all';
    return `<li class="${classes}" id="regionOpt-${esc(key)}" role="option" data-region="${esc(region.id)}" aria-selected="${selected}"><span>${esc(region.name)}</span><svg class="city-option-check" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></li>`;
  }).join('');
  els.regionEmpty.hidden = options.length > 0;
  const active = options[regionUi.active];
  els.regionFilter.setAttribute('aria-activedescendant', active ? `regionOpt-${active.id || 'all'}` : '');
  const activeEl = els.regionList.querySelector('.is-active');
  if (activeEl) {
    const top = activeEl.offsetTop;
    const bottom = top + activeEl.offsetHeight;
    if (top < els.regionList.scrollTop) els.regionList.scrollTop = top;
    else if (bottom > els.regionList.scrollTop + els.regionList.clientHeight) els.regionList.scrollTop = bottom - els.regionList.clientHeight;
  }
}

function renderRegionPicker() {
  if (regionUi.regionId && !state.regions.some((region) => region.id === regionUi.regionId)) regionUi.regionId = '';
  if (els.regionValue) els.regionValue.textContent = regionLabel();
  if (els.regionTrigger) els.regionTrigger.setAttribute('aria-label', `Область или регион: ${regionLabel()}. Изменить регион`);
  if (els.regionMenuFoot) els.regionMenuFoot.textContent = `Россия · ${state.regions.length} ${plural(state.regions.length, 'регион', 'региона', 'регионов')}`;
  renderRegionOptions();
}

function openRegionMenu() {
  if (!els.regionMenu || regionUi.open) return;
  if (cityUi.open) closeCityMenu();
  regionUi.open = true;
  regionUi.filter = '';
  els.regionFilter.value = '';
  regionUi.active = Math.max(0, regionOptions().findIndex((region) => region.id === regionUi.regionId));
  els.regionMenu.hidden = false;
  els.regionPicker.classList.add('is-open');
  els.regionTrigger.setAttribute('aria-expanded', 'true');
  renderRegionOptions();
  els.regionFilter.focus({ preventScroll: true });
}

function closeRegionMenu({ focusTrigger = false } = {}) {
  if (!regionUi.open) return;
  regionUi.open = false;
  els.regionMenu.hidden = true;
  els.regionPicker.classList.remove('is-open');
  els.regionTrigger.setAttribute('aria-expanded', 'false');
  if (focusTrigger) els.regionTrigger.focus({ preventScroll: true });
}

function chooseRegion(regionId) {
  regionUi.regionId = regionId;
  closeRegionMenu({ focusTrigger: true });
  cityUi.filter = '';
  els.cityFilter.value = '';
  if (!cityUi.open) openCityMenu();
  else {
    cityUi.active = Math.max(0, cityOptions().findIndex((city) => city.id === state.cityId));
    renderCityOptions();
  }
  renderCityPicker();
}

function renderCityOptions() {
  if (!els.cityList) return;
  const options = cityOptions();
  if (cityUi.active >= options.length) cityUi.active = Math.max(0, options.length - 1);
  const showRegion = !regionUi.regionId;
  els.cityList.innerHTML = options.map((city, index) => {
    const selected = city.id === state.cityId;
    const classes = ['city-option', selected ? 'is-selected' : '', index === cityUi.active ? 'is-active' : ''].filter(Boolean).join(' ');
    const region = showRegion ? regionOfCity(city.id)?.name : '';
    return `<li class="${classes}" id="cityOpt-${esc(city.id)}" role="option" data-city="${esc(city.id)}" aria-selected="${selected}"><span>${esc(city.name)}${region ? `<span class="city-option-region"> · ${esc(region)}</span>` : ''}</span><svg class="city-option-check" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></li>`;
  }).join('');
  els.cityEmpty.hidden = options.length > 0;
  const active = options[cityUi.active];
  els.cityFilter.setAttribute('aria-activedescendant', active ? `cityOpt-${active.id}` : '');
  // Прокручиваем только сам список, иначе страница прыгает при открытии меню.
  const activeEl = els.cityList.querySelector('.is-active');
  if (activeEl) {
    const top = activeEl.offsetTop;
    const bottom = top + activeEl.offsetHeight;
    if (top < els.cityList.scrollTop) els.cityList.scrollTop = top;
    else if (bottom > els.cityList.scrollTop + els.cityList.clientHeight) els.cityList.scrollTop = bottom - els.cityList.clientHeight;
  }
}

function renderCityPicker() {
  if (els.cityValue) els.cityValue.textContent = cityName();
  if (els.cityTrigger) els.cityTrigger.setAttribute('aria-label', `Ваш город: ${cityName()}. Изменить город`);
  const selectedRegion = regionUi.regionId ? state.regions.find((region) => region.id === regionUi.regionId) : null;
  if (els.cityMenuFoot) els.cityMenuFoot.textContent = selectedRegion ? selectedRegion.name : 'Россия · выберите область и город';
  renderRegionPicker();
  renderCityOptions();
}

function openCityMenu() {
  if (!els.cityMenu || cityUi.open) return;
  if (regionUi.open) closeRegionMenu();
  cityUi.open = true;
  cityUi.filter = '';
  els.cityFilter.value = '';
  cityUi.active = Math.max(0, cityOptions().findIndex((city) => city.id === state.cityId));
  els.cityMenu.hidden = false;
  els.cityPicker.classList.add('is-open');
  els.cityTrigger.setAttribute('aria-expanded', 'true');
  renderCityOptions();
  els.cityFilter.focus({ preventScroll: true });
}

function closeCityMenu({ focusTrigger = false } = {}) {
  if (!cityUi.open) return;
  cityUi.open = false;
  els.cityMenu.hidden = true;
  els.cityPicker.classList.remove('is-open');
  els.cityTrigger.setAttribute('aria-expanded', 'false');
  if (focusTrigger) els.cityTrigger.focus({ preventScroll: true });
}

function chooseCity(cityId) {
  closeCityMenu({ focusTrigger: true });
  setCity(cityId, { search: true });
}

function applyCityText() {
  const name = cityName();
  if (els.brandCity) els.brandCity.textContent = name;
  if (els.heroCity) els.heroCity.textContent = name;
  if (els.footerCity) els.footerCity.textContent = name;
  if (els.footerRegion) els.footerRegion.textContent = regionName();
  document.title = `Ценомер — цены магазинов: ${name} и другие города России`;
}

function setCity(cityId, { search = true } = {}) {
  if (!cityId || cityId === state.cityId) return;
  if (!state.cities.some((city) => city.id === cityId)) return;
  state.cityId = cityId;
  state.storeFilter = '';
  regionUi.regionId = regionOfCity(cityId)?.id || '';
  try { localStorage.setItem(CITY_STORAGE_KEY, cityId); } catch { /* хранилище недоступно */ }
  applyCityText();
  renderCityPicker();
  syncStoreButton();
  refreshStoreModal();
  if (search) performSearch(state.query, { scroll: false, fillInput: false });
}

/* ---------- Сортировка: выпадающий список в стиле выбора города ---------- */

function sortLabel() {
  return SORT_OPTIONS.find((option) => option.value === state.sort)?.label || SORT_OPTIONS[0].label;
}

function renderSortOptions() {
  if (!els.sortList) return;
  if (sortUi.active >= SORT_OPTIONS.length) sortUi.active = Math.max(0, SORT_OPTIONS.length - 1);
  els.sortList.innerHTML = SORT_OPTIONS.map((option, index) => {
    const selected = option.value === state.sort;
    const classes = ['city-option', selected ? 'is-selected' : '', index === sortUi.active ? 'is-active' : ''].filter(Boolean).join(' ');
    return `<li class="${classes}" id="sortOpt-${esc(option.value)}" role="option" data-sort="${esc(option.value)}" aria-selected="${selected}"><span>${esc(option.label)}</span><svg class="city-option-check" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></li>`;
  }).join('');
  const active = SORT_OPTIONS[sortUi.active];
  if (active) els.sortTrigger.setAttribute('aria-activedescendant', `sortOpt-${active.value}`);
}

function renderSortPicker() {
  if (els.sortValue) els.sortValue.textContent = sortLabel();
  renderSortOptions();
}

function openSortMenu() {
  if (!els.sortMenu || sortUi.open) return;
  sortUi.open = true;
  sortUi.active = Math.max(0, SORT_OPTIONS.findIndex((option) => option.value === state.sort));
  els.sortMenu.hidden = false;
  els.sortPicker.classList.add('is-open');
  els.sortTrigger.setAttribute('aria-expanded', 'true');
  renderSortOptions();
}

function closeSortMenu() {
  if (!sortUi.open) return;
  sortUi.open = false;
  els.sortMenu.hidden = true;
  els.sortPicker.classList.remove('is-open');
  els.sortTrigger.setAttribute('aria-expanded', 'false');
}

function chooseSort(value) {
  if (!SORT_OPTIONS.some((option) => option.value === value)) return;
  state.sort = value;
  closeSortMenu();
  renderSortPicker();
  state.visible = PAGE_STEP;
  renderResults();
  els.sortTrigger.focus({ preventScroll: true });
}

function chainById(id) {
  return state.chains.find((chain) => chain.id === id) || state.chains.find((chain) => chain.id === 'magnit') || DEFAULT_CHAIN;
}

function chainVars(chain) {
  return `--c:${safeColor(chain?.color, '#0F5C46')};--cs:${safeColor(chain?.soft, '#E4F1EB')}`;
}

function chainDotColor(chain) {
  return safeColor(chain?.color, '#0F5C46');
}

function fallbackLetter(product, chain) {
  const chainLetter = chain?.letter || 'М';
  return chainLetter.length <= 2 ? chainLetter : chainLetter.slice(0, 1);
}

function chainChip(chain) {
  return `<span class="chain-chip" style="${chainVars(chain)}"><span class="chain-chip-dot" aria-hidden="true"></span>${esc(chain.name)}</span>`;
}

function miniChain(chain) {
  const letter = chain.letter || chain.name.slice(0, 1);
  return `<span class="mini-chain${letter.length > 1 ? ' is-two' : ''}" style="${chainVars(chain)}" title="${esc(chain.name)}">${esc(letter)}</span>`;
}

/* ---------- Избранное и корзина: поиск и сортировка ---------- */

function offerAddresses(offer) {
  if (Array.isArray(offer?.addresses) && offer.addresses.length) return offer.addresses.filter(Boolean);
  return offer?.address ? [offer.address] : [];
}

/** Товар без предложений скрытых сетей и (если выбран магазин) только по выбранному адресу. */
function visibleProduct(product) {
  if (!product) return null;
  const store = state.storeFilter;
  if (!state.hiddenChains.size && !store) return product;
  const all = product.offers || [];
  let offers = all.filter((offer) => !state.hiddenChains.has(offer.chain));
  if (store) {
    offers = offers
      .filter((offer) => offerAddresses(offer).includes(store))
      .map((offer) => {
        const addresses = offerAddresses(offer).filter((address) => address === store);
        if (addresses.length === (offer.addresses?.length || 1) && offer.address === store) return offer;
        return {
          ...offer,
          address: addresses[0],
          addresses,
          addressCount: addresses.length,
          shopIds: [`${store}|${offer.chain || offer.sourceId || offer.shopName}`],
        };
      });
  }
  if (!offers.length) return null;
  if (offers.length === all.length && !store) return product;
  const sorted = offers.slice().sort((a, b) => a.price - b.price || discountOfOffer(b) - discountOfOffer(a) || String(a.shopName).localeCompare(String(b.shopName), 'ru'));
  const best = sorted[0];
  const chains = [];
  for (const offer of sorted) if (offer.chain && !chains.includes(offer.chain)) chains.push(offer.chain);
  const priceMax = sorted.reduce((max, offer) => Math.max(max, Number(offer.price) || 0), Number(best.price) || 0);
  return {
    ...product,
    offers: sorted,
    chains,
    offerCount: sorted.length,
    shopCount: countShops(sorted),
    priceMin: best.price,
    priceMax,
    bestDiscount: discountOfOffer(best),
    savings: best.oldPrice && best.oldPrice > best.price ? roundMoney(best.oldPrice - best.price) : 0,
  };
}

function findProduct(id) {
  if (!id) return null;
  const source = state.result?.products?.find((product) => product.id === id)
    || state.favorites.get(id)
    || (state.modalProductId === id ? state.modalProduct : null);
  return visibleProduct(source);
}

function getTabProducts() {
  if (state.activeTab === 'favorite') return [...state.favorites.values()].map(visibleProduct).filter(Boolean);
  return (state.result?.products || []).map(visibleProduct).filter(Boolean);
}

function filterByTab(products) {
  if (state.activeTab === 'all' || state.activeTab === 'favorite') return products;
  if (state.activeTab === 'eda') {
    return products.filter((product) => product.offers.some((offer) => offer.sourceId === 'eda'));
  }
  return products.filter((product) => (product.chains || []).includes(state.activeTab));
}

/**
 * Самое выгодное предложение — с минимальной итоговой ценой.
 * Если итоговая цена одинаковая, выигрывает предложение с большей скидкой.
 * Цена и скидка в карточке всегда берутся из одного и того же предложения.
 */
function discountOfOffer(offer) {
  if (!offer) return 0;
  const discount = Number(offer.discount);
  if (Number.isFinite(discount) && discount > 0) return Math.round(discount);
  const price = Number(offer.price);
  const oldPrice = Number(offer.oldPrice);
  return oldPrice > price && price > 0 ? Math.round((1 - price / oldPrice) * 100) : 0;
}

function bestOfferOf(product) {
  return product?.offers?.[0] || null;
}

function bestDiscountOf(product) {
  return discountOfOffer(bestOfferOf(product));
}

function sortProducts(products) {
  const list = products.slice();
  const byName = (a, b) => a.name.localeCompare(b.name, 'ru');
  const sorters = {
    discount: (a, b) => bestDiscountOf(b) - bestDiscountOf(a) || a.priceMin - b.priceMin || byName(a, b),
    price_asc: (a, b) => a.priceMin - b.priceMin || byName(a, b),
    price_desc: (a, b) => b.priceMin - a.priceMin || byName(a, b),
    shops: (a, b) => (b.offerCount || 0) - (a.offerCount || 0) || a.priceMin - b.priceMin || byName(a, b),
    unit_asc: (a, b) => {
      const au = a.unit?.price;
      const bu = b.unit?.price;
      if (au != null && bu != null && au !== bu) return au - bu;
      if (au != null && bu == null) return -1;
      if (au == null && bu != null) return 1;
      return a.priceMin - b.priceMin || byName(a, b);
    },
    name: byName,
  };
  return list.sort(sorters[state.sort] || sorters.discount);
}

function hasDiscount(product) {
  return bestDiscountOf(product) > 0;
}

function computeListState() {
  const allBase = getTabProducts();
  const chainFiltered = filterByTab(allBase);
  const discountFiltered = state.onlyDiscount ? chainFiltered.filter(hasDiscount) : chainFiltered;
  return { allBase, chainFiltered, list: sortProducts(discountFiltered) };
}

/* ---------- Вкладки и «Лучшие цены» ---------- */

function tabCount(chainId) {
  if (state.loading) return '…';
  if (chainId === 'favorite') return [...state.favorites.values()].map(visibleProduct).filter(Boolean).length;
  const products = (state.result?.products || []).map(visibleProduct).filter(Boolean);
  if (chainId === 'all') return products.length;
  if (chainId === 'eda') return products.filter((product) => product.offers.some((offer) => offer.sourceId === 'eda')).length;
  return products.filter((product) => (product.chains || []).includes(chainId)).length;
}

function tabHtml({ id, label, chain, icon, fav, disabled, title }) {
  const active = state.activeTab === id;
  let iconHtml;
  if (icon) iconHtml = `<span class="tab-icon tab-icon-all">${esc(icon)}</span>`;
  else if (fav) iconHtml = `<span class="tab-icon">${ICONS.heart}</span>`;
  else {
    const letter = chain?.letter || 'М';
    iconHtml = `<span class="tab-icon${letter.length > 1 ? ' is-two' : ''}" style="${chainVars(chain)}">${esc(letter)}</span>`;
  }
  let tail;
  if (disabled) tail = '<span class="tab-note">нет цен</span>';
  else {
    const count = id === 'favorite' && state.loading ? state.favorites.size : tabCount(id);
    tail = `<span class="tab-count">${esc(count)}</span>`;
  }
  return `<button type="button" class="tab${active ? ' is-active' : ''}${fav ? ' tab-fav' : ''}${disabled ? ' is-disabled' : ''}" role="tab" aria-selected="${active}" data-chain="${esc(id)}"${disabled ? ` aria-disabled="true" title="${esc(title || '')}"` : ''}>${iconHtml}<span>${esc(label)}</span>${tail}</button>`;
}

/** Плавная прокрутка ленты сетей: колесо двигает цель, rAF догоняет её с замедлением. */
function scrollTabsTo(target, smooth = true) {
  const max = Math.max(0, els.chainTabs.scrollWidth - els.chainTabs.clientWidth);
  const goal = Math.max(0, Math.min(max, target));
  tabScrollGoal = goal;
  if (tabScrollAnim) {
    cancelAnimationFrame(tabScrollAnim);
    tabScrollAnim = 0;
  }
  if (!smooth) {
    els.chainTabs.scrollLeft = goal;
    return;
  }
  const start = els.chainTabs.scrollLeft;
  if (Math.abs(goal - start) < 1) return;
  const t0 = performance.now();
  const duration = 220;
  const step = (now) => {
    const progress = Math.min(1, (now - t0) / duration);
    els.chainTabs.scrollLeft = start + (goal - start) * (1 - Math.pow(1 - progress, 3));
    tabScrollAnim = progress < 1 ? requestAnimationFrame(step) : 0;
  };
  tabScrollAnim = requestAnimationFrame(step);
}

function renderTabs() {
  if (!els.chainTabs) return;
  const tabs = [];
  tabs.push(tabHtml({ id: 'all', label: 'Все', icon: 'Ц', title: 'Все магазины' }));
  tabs.push(tabHtml({ id: 'favorite', label: 'Избранное', fav: true }));
  for (const chain of state.chains) {
    if (state.hiddenChains.has(chain.id)) continue;
    tabs.push(tabHtml({
      id: chain.id,
      label: chain.name,
      chain,
      disabled: chain.available === false,
      title: chain.available === false ? `${chain.name}: ${chain.sourceNote || 'нет онлайн-цен'}` : '',
    }));
  }
  const scrollLeft = els.chainTabs.scrollLeft;
  if (tabScrollAnim) {
    cancelAnimationFrame(tabScrollAnim);
    tabScrollAnim = 0;
  }
  els.chainTabs.innerHTML = tabs.join('');
  els.chainTabs.scrollLeft = scrollLeft;
  tabScrollGoal = scrollLeft;
  renderMyChains();
}

/* ---------- «Мои сети»: скрыть ненужные сети, выбор хранится в браузере ---------- */

function myChainsListHtml() {
  return state.chains
    .filter((chain) => chain.available !== false)
    .map((chain) => `<label class="my-chains-item">
      <input type="checkbox" data-my-chain="${esc(chain.id)}"${state.hiddenChains.has(chain.id) ? '' : ' checked'}>
      <span class="my-chains-dot" style="background:${chainDotColor(chain)}" aria-hidden="true"></span>
      <span>${esc(chain.name)}</span>
    </label>`)
    .join('');
}

function renderMyChains() {
  if (!els.myChainsBtn) return;
  const hiddenCount = state.hiddenChains.size;
  els.myChainsCount.textContent = hiddenCount ? `−${hiddenCount}` : '';
  els.myChainsCount.hidden = !hiddenCount;
  els.myChainsBtn.classList.toggle('is-active', hiddenCount > 0);
  const open = !els.myChainsMenu.hidden;
  els.myChainsBtn.setAttribute('aria-expanded', String(open));
  if (open) els.myChainsList.innerHTML = myChainsListHtml();
}

function openMyChains() {
  els.myChainsMenu.hidden = false;
  els.myChainsList.innerHTML = myChainsListHtml();
  renderMyChains();
}

function closeMyChains() {
  if (els.myChainsMenu.hidden) return;
  els.myChainsMenu.hidden = true;
  renderMyChains();
}

function saveHiddenChains() {
  try { localStorage.setItem(STORAGE_KEYS.hiddenChains, JSON.stringify([...state.hiddenChains])); } catch (error) { console.warn('hiddenChains:', error); }
}

function refreshAfterChainsChange() {
  if (state.hiddenChains.has(state.activeTab)) state.activeTab = 'all';
  state.visible = PAGE_STEP;
  renderTabs();
  renderLive();
  renderResults();
  if (state.modalProductId) {
    const next = findProduct(state.modalProductId);
    if (next) { state.modalProduct = next; renderProductModal(); } else closeOverlay();
  }
}

function setChainHidden(chainId, hidden) {
  const chain = state.chains.find((item) => item.id === chainId);
  if (!chain || chain.available === false) return;
  if (hidden) state.hiddenChains.add(chainId);
  else state.hiddenChains.delete(chainId);
  saveHiddenChains();
  refreshAfterChainsChange();
}

function resetHiddenChains() {
  if (!state.hiddenChains.size) return;
  state.hiddenChains.clear();
  saveHiddenChains();
  refreshAfterChainsChange();
}

function liveSkeletonHtml() {
  return `
    <div class="live-skeleton"><span class="sk sk-dot"></span><span class="sk sk-line w70"></span><span class="sk sk-line w20"></span></div>
    <div class="live-skeleton"><span class="sk sk-dot"></span><span class="sk sk-line w60"></span><span class="sk sk-line w20"></span></div>
    <div class="live-skeleton"><span class="sk sk-dot"></span><span class="sk sk-line w75"></span><span class="sk sk-line w20"></span></div>`;
}

function liveScopeLabel() {
  const base = state.query ? `«${state.query}»` : 'каталог';
  if (state.activeTab === 'favorite') return 'избранное';
  const chain = state.activeTab !== 'all' && state.activeTab !== 'eda' ? chainById(state.activeTab) : null;
  return chain ? `${chain.name}: ${base}` : base;
}

/** Для вкладки сети «Лучшие цены» показывают предложение именно этой сети, а не самое дешёвое по всем. */
function liveOfferOf(product) {
  const offers = product.offers || [];
  if (state.activeTab === 'favorite' || state.activeTab === 'all') return offers[0] || null;
  const matches = state.activeTab === 'eda'
    ? (offer) => offer.sourceId === 'eda'
    : (offer) => offer.chain === state.activeTab;
  return offers.find(matches) || offers[0] || null;
}

function liveEmptyText() {
  if (state.activeTab === 'favorite') return 'В избранном пока нет товаров.';
  const chain = state.activeTab !== 'all' && state.activeTab !== 'eda' ? chainById(state.activeTab) : null;
  if (chain) {
    if (state.onlyDiscount) return `В разделе «${chain.name}» сейчас нет товаров со скидкой.`;
    return state.query ? `В разделе «${chain.name}» по запросу «${state.query}» ничего нет.` : `В разделе «${chain.name}» сейчас нет товаров.`;
  }
  if (state.onlyDiscount) return state.query ? `По запросу «${state.query}» сейчас нет товаров со скидкой.` : 'В каталоге сейчас нет товаров со скидкой.';
  return state.query ? `По запросу «${state.query}» сейчас ничего не нашлось.` : 'В каталоге сейчас ничего не нашлось.';
}

function renderLive() {
  els.liveQuery.textContent = liveScopeLabel();
  if (state.loading) {
    els.liveList.innerHTML = liveSkeletonHtml();
    els.liveTime.textContent = '—';
    return;
  }
  if (state.error || !state.result) {
    els.liveList.innerHTML = state.error
      ? '<div class="live-empty">Лучшие цены временно недоступны. Попробуйте обновить поиск.</div>'
      : '<div class="live-empty">Загружаем товары и лучшие цены…</div>';
    els.liveTime.textContent = '—';
    return;
  }
  const result = state.result;
  els.liveTime.textContent = formatTime(result.offline ? result.offlineAt : result.generatedAt);
  if (result.allSourcesFailed) {
    els.liveList.innerHTML = '<div class="live-empty">Источники не ответили — попробуйте обновить поиск.</div>';
    return;
  }
  const { list } = computeListState();
  const top = list
    .map((product) => ({ product, offer: liveOfferOf(product) }))
    .filter((row) => row.offer)
    .sort((a, b) => discountOfOffer(b.offer) - discountOfOffer(a.offer) || Number(a.offer.price) - Number(b.offer.price))
    .slice(0, 3);
  if (!top.length) {
    els.liveList.innerHTML = `<div class="live-empty">${esc(liveEmptyText())}</div>`;
    return;
  }
  els.liveList.innerHTML = top.map(({ product, offer: best }) => {
    const chain = chainById(best.chain);
    const bestDiscount = discountOfOffer(best);
    return `<button type="button" class="live-row" data-product-id="${esc(product.id)}" aria-label="${esc(`${product.name} — от ${money(best.price)}, ${best.shopName}. Открыть сравнение цен`)}">
      <span class="live-dot" style="background:${chainDotColor(chain)}" aria-hidden="true"></span>
      <span class="live-main">
        <span class="live-name">${esc(product.name)}</span>
        <span class="live-shop">${esc(best.shopName)} · ${esc(best.chainName || chain.name)}</span>
      </span>
      <span class="live-price">${money(best.price)}</span>
      ${bestDiscount > 0 ? `<span class="live-badge">−${bestDiscount}%</span>` : ''}
    </button>`;
  }).join('');
}

/* ---------- Загрузка, карточки и выдача ---------- */

function skeletonCardsHtml(count) {
  return Array.from({ length: count }, () => `
    <div class="skeleton-card" aria-hidden="true">
      <div class="sk sk-media"></div>
      <div class="sk-body">
        <span class="sk sk-line w40"></span>
        <span class="sk sk-line w90"></span>
        <span class="sk sk-line w70"></span>
        <div class="sk-footer"><span class="sk sk-price"></span><span class="sk sk-pill"></span></div>
        <span class="sk sk-line w65"></span>
      </div>
    </div>`).join('');
}

function renderLoading() {
  els.resultsTitle.textContent = state.query ? 'Ищем предложения…' : 'Загружаем каталог товаров…';
  els.resultsMeta.textContent = `Сравниваем цены в магазинах и доставках: ${cityName()}`;
  els.notice.hidden = true;
  els.emptyState.hidden = true;
  els.emptyState.innerHTML = '';
  els.loadMoreWrap.hidden = true;
  els.productGrid.hidden = false;
  els.productGrid.setAttribute('aria-busy', 'true');
  els.productGrid.innerHTML = skeletonCardsHtml(6);
}

function productCardHtml(product, index) {
  const offers = product.offers || [];
  const best = offers[0];
  if (!best) return '';
  const bestChain = chainById(best.chain);
  const productChains = (product.chains && product.chains.length ? product.chains : [best.chain]).map(chainById);
  const isFav = state.favorites.has(product.id);
  const image = safeUrl(product.image);
  const discount = discountOfOffer(best);
  const savings = best.oldPrice && best.oldPrice > best.price ? roundMoney(best.oldPrice - best.price) : 0;
  const offerWord = plural(product.offerCount, 'предложение', 'предложения', 'предложений');
  const compareText = `${product.offerCount} ${offerWord} в ${product.shopCount} ${inShops(product.shopCount)}`;
  const stacked = productChains.slice(0, 3).map(miniChain).join('');
  const moreChains = productChains.length > 3 ? `<span class="chain-more">+${productChains.length - 3}</span>` : '';
  const aria = `${product.name} — от ${money(product.priceMin)}, ${compareText}. Открыть сравнение цен`;
  const weightParts = [product.weight ? esc(product.weight) : '', product.unit ? esc(formatUnitPrice(product.unit)) : ''].filter(Boolean);
  const historyLabel = historyText(product);
  const historyLine = historyLabel
    ? `<div class="card-history${product.history.changePct < 0 ? ' is-down' : ' is-up'}" title="${esc(`${product.history.changePct < 0 ? 'Подешевело' : 'Подорожало'}: было ${money(product.history.then)}, стало ${money(product.priceMin)}`)}">${esc(historyLabel)}</div>`
    : '';

  return `<article class="product-card" data-product-id="${esc(product.id)}" tabindex="0" role="button" aria-label="${esc(aria)}" style="--i:${Math.min(index, 12)}">
    <div class="card-media" style="${chainVars(bestChain)}">
      <div class="media-fallback" aria-hidden="true"><span>${esc(fallbackLetter(product, bestChain))}</span></div>
      ${image ? `<img src="${esc(image)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-fallback="1">` : ''}
      ${discount > 0 ? `<span class="badge-discount" title="Скидка на предложение с минимальной ценой">−${discount}%</span>` : ''}
      <button type="button" class="fav-btn${isFav ? ' is-active' : ''}" data-action="favorite" data-product-id="${esc(product.id)}" aria-pressed="${isFav}" aria-label="${isFav ? 'Убрать из избранного' : 'Добавить в избранное'}" title="${isFav ? 'Убрать из избранного' : 'Добавить в избранное'}">${ICONS.heart}</button>
    </div>
    <div class="card-body">
      <div class="card-shop">
        <span class="shop-dot" style="background:${chainDotColor(bestChain)}" aria-hidden="true"></span>
        <span class="shop-name">${esc(best.shopName || best.chainName)}</span>
        <span class="shop-channel">${esc(best.sourceName || best.chainName || '')}</span>
      </div>
      <h3 class="card-title" title="${esc(product.name)}">${esc(product.name)}</h3>
      ${weightParts.length ? `<div class="card-weight">${weightParts.join(' · ')}</div>` : ''}
      <div class="card-price-row">
        <div class="price-block">
          <span class="price-now">${money(product.priceMin)}</span>
          ${best.oldPrice && best.oldPrice > best.price ? `<span class="price-old">${money(best.oldPrice)}</span>` : ''}
        </div>
        ${savings >= 1 ? `<span class="save-pill" title="Экономия по сравнению со старой ценой">−${money(savings)}</span>` : ''}
      </div>
      ${historyLine}
      <div class="card-compare">
        <span class="chain-stack" aria-hidden="true">${stacked}${moreChains}</span>
        <span class="compare-text" title="${esc(compareText)}">${esc(compareText)}</span>
        <span class="compare-arrow" aria-hidden="true">${ICONS.arrow}</span>
      </div>
    </div>
  </article>`;
}

function attachImageFallbacks(root) {
  root.querySelectorAll('img[data-fallback]').forEach((img) => {
    const remove = () => img.remove();
    img.addEventListener('error', remove, { once: true });
    if (img.complete && img.naturalWidth === 0) remove();
  });
}

function showEmpty({ tone = '', icon = ICONS.search, title, text, actions = [] }) {
  const actionsHtml = actions.length
    ? `<div class="empty-actions">${actions.map((action) => {
      if (action.query != null) {
        return `<button type="button" class="empty-chip" data-empty-query="${esc(action.query)}">${esc(action.label)}</button>`;
      }
      return `<button type="button" class="${action.primary ? 'btn-primary' : 'empty-chip'}" data-empty-action="${esc(action.action)}">${action.primary ? ICONS.refresh : ''}<span>${esc(action.label)}</span></button>`;
    }).join('')}</div>`
    : '';
  els.productGrid.hidden = true;
  els.productGrid.innerHTML = '';
  els.loadMoreWrap.hidden = true;
  els.emptyState.className = 'empty-state';
  els.emptyState.innerHTML = `<div class="empty-icon ${tone}" aria-hidden="true">${icon}</div><h3>${esc(title)}</h3><p>${esc(text)}</p>${actionsHtml}`;
  els.emptyState.hidden = false;
}

function suggestionActions() {
  const current = state.query.toLowerCase();
  return state.popularQueries
    .filter((query) => query.toLowerCase() !== current)
    .slice(0, 4)
    .map((query) => ({ label: `«${query}»`, query }));
}

/* ---------- Магазины предложения: сгруппированный оффер несёт shopIds ---------- */

function offerShopIds(offer) {
  if (Array.isArray(offer?.shopIds) && offer.shopIds.length) return offer.shopIds;
  const id = offer?.shopId || offer?.shopName;
  return id ? [id] : [];
}

function countShops(offers) {
  const ids = new Set();
  for (const offer of offers) for (const id of offerShopIds(offer)) ids.add(id);
  return ids.size;
}

function renderToolbar(allBase, list, isFavTab) {
  const chain = chainById(state.activeTab);
  let title;
  if (state.activeTab === 'favorite') title = 'Избранные товары';
  else if (state.activeTab === 'all') title = state.query ? `Цены на «${state.query}»` : 'Каталог товаров';
  else title = state.query ? `${chain.name}: цены на «${state.query}»` : `${chain.name}: каталог товаров`;
  els.resultsTitle.textContent = title;

  const parts = [];
  if (list.length !== allBase.length) {
    parts.push(`Показано <b>${list.length}</b> из ${allBase.length} ${plural(allBase.length, 'товара', 'товаров', 'товаров')}`);
  } else {
    parts.push(`<b>${allBase.length}</b> ${plural(allBase.length, 'товар', 'товара', 'товаров')}`);
  }
  if (list.length) {
    const offers = list.flatMap((product) => product.offers || []);
    const shops = countShops(offers);
    const prices = list.map((product) => Number(product.priceMin)).filter((value) => Number.isFinite(value));
    const maxDiscount = list.reduce((max, product) => Math.max(max, bestDiscountOf(product)), 0);
    parts.push(`<b>${offers.length}</b> ${plural(offers.length, 'предложение', 'предложения', 'предложений')}`);
    parts.push(`<b>${shops}</b> ${plural(shops, 'магазин', 'магазина', 'магазинов')}`);
    if (prices.length) parts.push(`минимум <b>${money(Math.min(...prices))}</b>`);
    if (maxDiscount > 0) parts.push(`скидки до <b>${Math.round(maxDiscount)}%</b>`);
  }
  if (state.hiddenChains.size) parts.push(`скрыто ${state.hiddenChains.size} ${plural(state.hiddenChains.size, 'сеть', 'сети', 'сетей')}`);
  if (isFavTab) parts.push('сохранено в браузере');
  else if (state.result?.offline) parts.push('сохранённый каталог');
  else if (state.result?.fromCache) parts.push('из кэша');
  els.resultsMeta.innerHTML = parts.join(' · ');
}

function renderNotice(isFavTab) {
  const result = state.result;
  if (isFavTab || state.loading || state.error) {
    els.notice.hidden = true;
    return;
  }
  if (result?.offline) {
    els.notice.className = 'notice';
    els.notice.innerHTML = `${ICONS.warn}<div><strong>Нет связи с сервером.</strong> Показан сохранённый каталог от ${esc(formatDateTime(result.offlineAt))} — цены могли измениться. Обновите страницу, когда появится интернет.</div>`;
    els.notice.hidden = false;
    return;
  }
  if (!result || result.allSourcesFailed) {
    els.notice.hidden = true;
    return;
  }
  const errors = Array.isArray(result.errors) ? result.errors.filter(Boolean) : [];
  if (!errors.length) {
    els.notice.hidden = true;
    return;
  }
  const shown = errors.slice(0, 2).join('; ');
  const tail = errors.length > 2 ? ` и ещё ${errors.length - 2}` : '';
  els.notice.className = 'notice';
  els.notice.innerHTML = `${ICONS.warn}<div><strong>Часть источников ответила не полностью.</strong> ${esc(shown + tail)}. Остальные цены получены и показаны ниже.</div>`;
  els.notice.hidden = false;
}

function emptyContent(allBase, chainFiltered, isFavTab) {
  if (isFavTab) {
    if (state.favorites.size === 0) {
      return {
        tone: 'is-accent',
        icon: ICONS.heart,
        title: 'В избранном пока пусто',
        text: 'Нажмите на сердечко в карточке товара — он сохранится здесь и будет доступен в следующих поисках.',
        actions: [{ label: 'К результатам поиска', action: 'allChains', primary: true }],
      };
    }
    if (state.storeFilter && allBase.length === 0) {
      return {
        icon: ICONS.heart,
        title: 'В выбранном магазине нет избранных товаров',
        text: `По адресу «${shortAddress(state.storeFilter)}» среди избранного ничего нет. Выберите другой магазин или покажите все.`,
        actions: [{ label: 'Все магазины', action: 'resetStore', primary: true }],
      };
    }
    return {
      tone: 'is-accent',
      icon: ICONS.heart,
      title: 'Среди избранного нет товаров со скидкой',
      text: 'Снимите фильтр «Только со скидкой», чтобы увидеть все сохранённые товары.',
      actions: [{ label: 'Показать все товары', action: 'resetDiscount', primary: true }],
    };
  }
  if (chainFiltered.length === 0) {
    if (allBase.length === 0) {
      if (state.storeFilter) {
        return {
          icon: ICONS.pin,
          title: 'В выбранном магазине ничего нет',
          text: `По адресу «${shortAddress(state.storeFilter)}» в этой подборке нет подходящих товаров. Выберите другой магазин или покажите все.`,
          actions: [{ label: 'Все магазины', action: 'resetStore', primary: true }],
        };
      }
      if (state.hiddenChains.size) {
        return {
          icon: ICONS.sliders,
          title: state.activeTab === 'all' ? 'Все сети скрыты' : 'В этой подборке только скрытые сети',
          text: 'Вы скрыли часть сетей в «Моих сетях». Включите нужные сети или покажите все — товары появятся снова.',
          actions: [{ label: 'Показать все сети', action: 'resetChains', primary: true }],
        };
      }
      if (!state.query) {
        return {
          icon: ICONS.search,
          title: 'В каталоге пока нет товаров',
          text: 'Источники не вернули товары для этого города. Попробуйте обновить каталог или выбрать другой город.',
          actions: [{ label: 'Обновить каталог', action: 'retry', primary: true }, ...suggestionActions()],
        };
      }
      return {
        icon: ICONS.search,
        title: `По запросу «${state.query}» ничего не нашлось`,
        text: 'Проверьте написание или попробуйте другое слово. Магазины по-разному называют похожие товары — иногда помогает более общий запрос.',
        actions: suggestionActions(),
      };
    }
    const chain = chainById(state.activeTab);
    return {
      icon: ICONS.search,
      title: state.query
        ? `В разделе «${chain.name}» по запросу «${state.query}» ничего нет`
        : `В разделе «${chain.name}» пока нет товаров`,
      text: 'В этой подборке сейчас нет подходящих товаров. Посмотрите предложения других магазинов.',
      actions: state.onlyDiscount
        ? [{ label: 'Показать все магазины', action: 'allChains', primary: true }, { label: 'Снять фильтр скидок', action: 'resetDiscount' }]
        : [{ label: 'Показать все магазины', action: 'allChains', primary: true }],
    };
  }
  return {
    tone: 'is-accent',
    icon: ICONS.search,
    title: 'Со скидкой сейчас ничего нет',
    text: state.query
      ? `По запросу «${state.query}» в этой подборке нет товаров со скидкой. Снимите фильтр, чтобы увидеть все предложения.`
      : 'В этой подборке каталога нет товаров со скидкой. Снимите фильтр, чтобы увидеть все предложения.',
    actions: state.activeTab === 'all'
      ? [{ label: 'Показать все товары', action: 'resetDiscount', primary: true }]
      : [{ label: 'Показать все товары', action: 'resetDiscount', primary: true }, { label: 'Все магазины', action: 'allChains' }],
  };
}

function renderErrorState() {
  els.resultsTitle.textContent = 'Не удалось получить цены';
  els.resultsMeta.textContent = state.query ? `Запрос «${state.query}»` : 'Каталог товаров';
  els.notice.hidden = true;
  showEmpty({
    tone: 'is-danger',
    icon: ICONS.warn,
    title: 'Сервис поиска недоступен',
    text: `Не получилось загрузить предложения: ${state.error}. Проверьте соединение и попробуйте ещё раз.`,
    actions: [{ label: 'Повторить поиск', action: 'retry', primary: true }],
  });
}

function renderFailureState() {
  const errors = Array.isArray(state.result?.errors) ? state.result.errors.filter(Boolean) : [];
  els.resultsTitle.textContent = 'Источники не ответили';
  els.resultsMeta.textContent = state.query ? `Запрос «${state.query}»` : 'Каталог товаров';
  els.notice.hidden = true;
  const detail = errors.length ? ` ${errors.slice(0, 2).join('; ')}.` : '';
  showEmpty({
    tone: 'is-danger',
    icon: ICONS.warn,
    title: 'Не удалось получить цены',
    text: `${state.query ? 'Ни один источник не ответил на запрос.' : 'Ни один источник не ответил.'}${detail} Проверьте подключение к интернету и попробуйте ещё раз.`,
    actions: [{ label: state.query ? 'Повторить поиск' : 'Повторить загрузку', action: 'retry', primary: true }],
  });
}

function renderIdleState() {
  els.resultsTitle.textContent = 'Что будем сравнивать?';
  els.resultsMeta.textContent = `${cityName()} · цены магазинов и доставки`;
  els.notice.hidden = true;
  showEmpty({
    icon: ICONS.search,
    title: 'Введите товар — сравним цены',
    text: `Например, «молоко», «хлеб» или «сыр». Покажем предложения магазинов города ${cityName()}.`,
    actions: state.popularQueries.slice(0, 4).map((query) => ({ label: `«${query}»`, query })),
  });
}

function renderResults() {
  els.productGrid.setAttribute('aria-busy', state.loading ? 'true' : 'false');
  const isFavTab = state.activeTab === 'favorite';
  if (!isFavTab) {
    if (state.loading) return;
    if (state.error) { renderErrorState(); return; }
    if (!state.result) {
      if (!state.query) renderIdleState();
      return;
    }
    if (state.result.allSourcesFailed) { renderFailureState(); return; }
  }

  const { allBase, chainFiltered, list } = computeListState();
  renderToolbar(allBase, list, isFavTab);
  renderNotice(isFavTab);

  if (!list.length) {
    const empty = emptyContent(allBase, chainFiltered, isFavTab);
    showEmpty(empty);
    return;
  }

  els.emptyState.hidden = true;
  els.emptyState.innerHTML = '';
  els.productGrid.hidden = false;
  const visibleList = list.slice(0, state.visible);
  els.productGrid.innerHTML = visibleList.map((product, index) => productCardHtml(product, index)).join('');
  attachImageFallbacks(els.productGrid);
  els.loadMoreWrap.hidden = list.length <= state.visible;
  els.loadMoreCount.textContent = `Показано ${visibleList.length} из ${list.length}`;
}

function loadMore() {
  const { list } = computeListState();
  const previous = state.visible;
  state.visible = Math.min(state.visible + PAGE_STEP, list.length);
  const next = list.slice(previous, state.visible);
  if (next.length) {
    els.productGrid.insertAdjacentHTML('beforeend', next.map((product, index) => productCardHtml(product, index)).join(''));
    attachImageFallbacks(els.productGrid);
  }
  els.loadMoreWrap.hidden = state.visible >= list.length;
  els.loadMoreCount.textContent = `Показано ${Math.min(state.visible, list.length)} из ${list.length}`;
}

function syncDiscountButton() {
  els.discountToggle.classList.toggle('is-active', state.onlyDiscount);
  els.discountToggle.setAttribute('aria-pressed', String(state.onlyDiscount));
}

/* ---------- Фильтр по магазину: адрес или карта ---------- */

let storeMap = null;
let storeMarkers = null;

function shortAddress(address) {
  const city = cityName();
  const escaped = city.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return String(address || '').replace(new RegExp(`^${escaped}\\s*,\\s*`, 'i'), '');
}

/** Все адреса магазинов текущей выдачи: сети, число товаров и координаты (если источник их отдал). */
function storeIndex() {
  const map = new Map();
  // Пока грузится новый город, в state.result ещё лежит старая выдача — не показываем её магазины.
  const result = state.result && (!state.result.cityId || state.result.cityId === state.cityId) ? state.result : null;
  const products = result?.products || [];
  for (const product of products) {
    for (const offer of product.offers || []) {
      if (state.hiddenChains.has(offer.chain)) continue;
      const points = Array.isArray(offer.points) ? offer.points : [];
      for (const address of offerAddresses(offer)) {
        let entry = map.get(address);
        if (!entry) {
          entry = { address, offers: 0, products: new Set(), chains: new Set(), lat: null, lon: null };
          map.set(address, entry);
        }
        entry.offers += 1;
        entry.products.add(product.id);
        if (offer.chain) entry.chains.add(offer.chain);
        const point = points.find((item) => item.address === address);
        if (point && Number.isFinite(point.lat) && Number.isFinite(point.lon)) {
          entry.lat = point.lat;
          entry.lon = point.lon;
        }
      }
    }
  }
  return [...map.values()].sort((a, b) => a.address.localeCompare(b.address, 'ru'));
}

function filteredStores() {
  const query = normalizeCityText(storeUi.query);
  const all = storeIndex();
  if (!query) return all;
  return all.filter((store) => {
    if (normalizeCityText(store.address).includes(query)) return true;
    return [...store.chains].some((id) => normalizeCityText(chainById(id).name).includes(query));
  });
}

function syncStoreButton() {
  if (!els.storeToggle) return;
  const active = Boolean(state.storeFilter);
  els.storeToggle.classList.toggle('is-active', active);
  els.storeToggle.setAttribute('aria-pressed', String(active));
  els.storeToggleLabel.textContent = active ? shortAddress(state.storeFilter) : 'Выбрать магазин';
  els.storeToggle.title = active ? `Магазин: ${state.storeFilter}. Нажмите, чтобы изменить` : 'Выбрать магазин по адресу или на карте';
}

function storeMetaText(store) {
  const chainNames = [...store.chains].map((id) => chainById(id).name);
  const shown = chainNames.slice(0, 3).join(', ');
  const tail = chainNames.length > 3 ? ` +${chainNames.length - 3}` : '';
  return `${store.products.size} ${plural(store.products.size, 'товар', 'товара', 'товаров')} · ${shown}${tail}`;
}

function renderStoreList() {
  if (!els.storeList) return;
  const stores = filteredStores();
  els.storeList.innerHTML = stores.map((store) => {
    const selected = store.address === state.storeFilter;
    const chain = chainById([...store.chains][0]);
    return `<button type="button" class="store-row${selected ? ' is-selected' : ''}" data-store-address="${esc(store.address)}" role="option" aria-selected="${selected}">
      <span class="store-row-pin" style="background:${chainDotColor(chain)}" aria-hidden="true">${ICONS.pin}</span>
      <span class="store-row-main"><strong>${esc(shortAddress(store.address))}</strong><span>${esc(storeMetaText(store))}</span></span>
      ${selected ? `<svg class="store-row-check" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>` : ''}
    </button>`;
  }).join('');
  els.storeEmpty.hidden = stores.length > 0;
  els.storeReset.hidden = !state.storeFilter;
}

function renderStoreMap() {
  if (!window.L || !els.storeMap) return;
  if (!storeMap) {
    // Тайлы Яндекса в проекции EPSG:3395 — в EPSG:3857 они съезжают на десятки километров к северу.
    storeMap = window.L.map(els.storeMap, { crs: window.L.CRS.EPSG3395, scrollWheelZoom: false, attributionControl: false });
    window.L.control.attribution({ prefix: false }).addTo(storeMap);
    window.L.tileLayer('https://core-renderer-tiles.maps.yandex.net/tiles?l=map&x={x}&y={y}&z={z}&scale=1&lang=ru_RU', {
      maxZoom: 19,
      attribution: '&copy; Яндекс',
    }).addTo(storeMap);
    storeMarkers = window.L.layerGroup().addTo(storeMap);
  }
  storeMarkers.clearLayers();
  const stores = filteredStores().filter((store) => store.lat != null && store.lon != null);
  const bounds = [];
  for (const store of stores) {
    const chain = chainById([...store.chains][0]);
    const chainNames = [...store.chains].map((id) => chainById(id).name).join(', ');
    const marker = window.L.circleMarker([store.lat, store.lon], {
      radius: 9,
      color: '#ffffff',
      weight: 2,
      fillColor: chainDotColor(chain),
      fillOpacity: 1,
    });
    marker.bindPopup(`<div class="store-popup"><strong>${esc(shortAddress(store.address))}</strong><span>${esc(chainNames)}</span><button type="button" class="store-popup-btn" data-store-address="${esc(store.address)}">Выбрать магазин</button></div>`);
    marker.addTo(storeMarkers);
    bounds.push([store.lat, store.lon]);
  }
  const city = state.cities.find((item) => item.id === state.cityId);
  const cityPoint = city && Number.isFinite(city.lat) && Number.isFinite(city.lon) ? [city.lat, city.lon] : null;
  const center = bounds.length
    ? bounds.reduce((acc, point) => [acc[0] + point[0] / bounds.length, acc[1] + point[1] / bounds.length], [0, 0])
    : null;
  storeMap.invalidateSize();
  if (bounds.length === 1) storeMap.setView(bounds[0], 15);
  else if (bounds.length) {
    // Не отдаляемся дальше 12-го зума: иначе город выглядит как поле с редкими точками.
    const boundsZoom = storeMap.getBoundsZoom(window.L.latLngBounds(bounds), false, [24, 24]);
    if (boundsZoom < 12) storeMap.setView(cityPoint || center, 12);
    else storeMap.fitBounds(bounds, { padding: [24, 24], maxZoom: 15 });
  } else if (cityPoint) storeMap.setView(cityPoint, 12);
  else storeMap.setView([61, 96], 3);
  if (els.storeMapHint) els.storeMapHint.textContent = `${cityName()} · нажмите на метку магазина, чтобы выбрать его`;
  els.storeMapEmpty.hidden = stores.length > 0;
  els.storeReset.hidden = !state.storeFilter;
  setTimeout(() => storeMap.invalidateSize(), 30);
}

/** Если модалка выбора магазина открыта во время загрузки выдачи — обновляем её после ответа. */
function refreshStoreModal() {
  if (state.activeOverlay !== els.storeOverlay) return;
  if (storeUi.tab === 'map') renderStoreMap();
  else renderStoreList();
}

function setStoreTab(tab) {
  storeUi.tab = tab === 'map' ? 'map' : 'list';
  const isMap = storeUi.tab === 'map';
  els.storeTabList.classList.toggle('is-active', !isMap);
  els.storeTabMap.classList.toggle('is-active', isMap);
  els.storeTabList.setAttribute('aria-selected', String(!isMap));
  els.storeTabMap.setAttribute('aria-selected', String(isMap));
  els.storeListPane.hidden = isMap;
  els.storeMapPane.hidden = !isMap;
  if (isMap) renderStoreMap();
  else renderStoreList();
}

function openStoreModal() {
  storeUi.query = '';
  els.storeSearch.value = '';
  renderStoreList();
  openOverlay(els.storeOverlay);
  setStoreTab(storeUi.tab);
}

function selectStore(address) {
  state.storeFilter = address || '';
  state.visible = PAGE_STEP;
  syncStoreButton();
  closeOverlay();
  renderTabs();
  renderLive();
  renderResults();
  if (state.storeFilter) showToast(`Показаны товары магазина: ${shortAddress(state.storeFilter)}`);
}

function resetStoreFilter() {
  state.storeFilter = '';
  state.visible = PAGE_STEP;
  syncStoreButton();
  renderTabs();
  renderLive();
  renderResults();
}

/* ---------- Источники ---------- */

function sourceRowHtml(source) {
  const status = STATUS_LABEL[source.status] ? source.status : 'ok';
  const showOffers = source.offers != null && status !== 'unavailable';
  const offers = Number(source.offers) || 0;
  return `<div class="source-row status-${status}">
    <span class="status-dot" aria-hidden="true"></span>
    <div class="source-main">
      <div class="source-line">
        <span class="source-name">${esc(source.name)}</span>
        ${showOffers ? `<span class="source-offers" title="Предложений по текущему запросу">${offers}</span>` : ''}
        <span class="status-pill status-${status}">${STATUS_LABEL[status]}</span>
      </div>
      ${source.channel ? `<div class="source-channel">${esc(source.channel)}</div>` : ''}
      ${source.message ? `<div class="source-msg">${esc(source.message)}</div>` : ''}
    </div>
  </div>`;
}

function sourcesHtml(sources) {
  const working = sources.filter((source) => source.status !== 'error' && source.status !== 'unavailable');
  const rest = sources.filter((source) => source.status === 'error' || source.status === 'unavailable');
  return [
    ...working.map(sourceRowHtml),
    ...(rest.length ? [`<div class="source-group-title">Недоступны сейчас или нет в городе</div>`, ...rest.map(sourceRowHtml)] : []),
  ].join('');
}

function renderSources() {
  const sources = state.sources;
  const placeholder = '<p class="side-note" style="margin:0">Статусы источников появятся после первого поиска.</p>';
  els.sourceList.innerHTML = sources.length ? sourcesHtml(sources) : placeholder;
  els.sourcesModalList.innerHTML = sources.length ? sourcesHtml(sources) : placeholder;

  const times = sources.map((source) => source.updatedAt).filter(Boolean).sort();
  els.sourcesUpdated.textContent = times.length ? `обновлено ${formatTime(times[times.length - 1])}` : '—';

  const active = sources.filter((source) => source.status !== 'unavailable');
  const okCount = active.filter((source) => source.status === 'ok').length;
  const worst = active.some((source) => source.status === 'error')
    ? 'error'
    : active.some((source) => source.status === 'degraded')
      ? 'warn'
      : 'ok';
  els.navStatusDot.className = `nav-dot${worst === 'warn' ? ' is-warn' : worst === 'error' ? ' is-error' : ''}`;
  els.navSources.setAttribute('aria-label', active.length ? `Источники цен: штатно работают ${okCount} из ${active.length}` : 'Источники цен');
}

function openSourcesModal() {
  renderSources();
  openOverlay(els.sourcesOverlay);
}

/* ---------- Карточка товара: все предложения ---------- */

function bestAddInner(inBasket) {
  return `${ICONS.cart}<span>${inBasket ? 'В списке · добавить ещё' : 'В список по лучшей цене'}</span>`;
}

function offerAddInner(inBasket) {
  return `${inBasket ? ICONS.check : ICONS.plus}<span>${inBasket ? 'В списке · +1' : 'В список'}</span>`;
}

function offerRowHtml(offer, isBest) {
  const chain = chainById(offer.chain);
  const letter = chain.letter || (offer.chainName || 'М').slice(0, 1);
  const url = safeUrl(offer.url);
  const inBasket = state.basket.some((item) => item.offerId === offer.id);
  const oldPrice = offer.oldPrice && offer.oldPrice > offer.price ? offer.oldPrice : null;
  const discount = offer.discount || (oldPrice ? Math.round((1 - offer.price / oldPrice) * 100) : 0);
  const addresses = Array.isArray(offer.addresses) ? offer.addresses.filter(Boolean) : [];
  const shopName = offer.shopName || offer.chainName || chain.name;
  const mapLink = (address) => `<button type="button" class="offer-map-link" data-action="show-map" data-address="${esc(address)}">На карте</button>`;

  let addressHtml = '';
  if (addresses.length > 1) {
    const addrWord = plural(addresses.length, 'адрес', 'адреса', 'адресов');
    addressHtml = `<div class="offer-address">${ICONS.pin}<div class="offer-address-body">
      <div class="offer-address-line"><span>${esc(addresses[0])}</span>${mapLink(addresses[0])}</div>
      <details class="offer-addresses">
        <summary>Показать все ${addresses.length} ${addrWord} сети</summary>
        <div class="offer-addresses-list">${addresses.map((address) => `<span class="offer-map-item"><span>${esc(address)}</span>${mapLink(address)}</span>`).join('')}</div>
      </details>
    </div></div>`;
  } else if (addresses.length === 1 || offer.address) {
    const address = addresses[0] || offer.address;
    addressHtml = `<div class="offer-address">${ICONS.pin}<span class="offer-address-line"><span>${esc(address)}</span>${mapLink(address)}</span></div>`;
  }

  const badges = [...new Set((offer.badges || []).map((badge) => String(badge).trim()).filter(Boolean))].slice(0, 2);
  const subItems = [
    offer.weight ? esc(offer.weight) : '',
    offer.delivery ? esc(offer.delivery) : '',
    offer.eta ? esc(`доставка ${offer.eta}`) : '',
    offer.rating ? esc(`рейтинг ${offer.rating}`) : '',
    offer.category && offer.category !== 'Цена недели' ? esc(offer.category) : '',
    offer.dateRange ? esc(offer.dateRange) : '',
  ].filter(Boolean);

  return `<div class="offer${isBest ? ' is-best' : ''}">
    <div class="offer-logo" style="${chainVars(chain)}" aria-hidden="true">${esc(letter)}</div>
    <div class="offer-main">
      <div class="offer-shop">
        <strong>${esc(shopName)}</strong>
        ${isBest ? `<span class="best-tag">${ICONS.check}Лучшая цена</span>` : ''}
        ${offer.chainName && shopName !== offer.chainName ? `<span class="channel-tag">${esc(offer.chainName)}</span>` : ''}
        ${offer.sourceName ? `<span class="channel-tag">${esc(offer.sourceName)}</span>` : ''}
        ${badges.map((badge) => `<span class="offer-badge">${esc(badge)}</span>`).join('')}
      </div>
      ${addressHtml}
      ${subItems.length ? `<div class="offer-sub">${subItems.map((item, index) => `${index ? '<span class="dot-sep" aria-hidden="true"></span>' : ''}<span>${item}</span>`).join('')}</div>` : ''}
    </div>
    <div class="offer-price">
      <div class="offer-now">${money(offer.price)}</div>
      ${oldPrice ? `<div class="offer-old-line"><span class="offer-old">${money(oldPrice)}</span><span class="offer-disc">−${Math.round(discount)}%</span></div>` : ''}
      <div class="offer-actions">
        <button type="button" class="offer-add${inBasket ? ' is-added' : ''}" data-action="add-offer" data-offer-id="${esc(offer.id)}" aria-label="${esc(`Добавить в список: ${shopName}, ${money(offer.price)}`)}">${offerAddInner(inBasket)}</button>
        ${url ? `<a class="offer-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer">На сайте ${ICONS.ext}</a>` : ''}
      </div>
    </div>
  </div>`;
}

function renderProductModal() {
  const product = state.modalProduct;
  if (!product) return;
  const offers = (product.offers || []).slice().sort((a, b) => a.price - b.price || discountOfOffer(b) - discountOfOffer(a) || String(a.shopName).localeCompare(String(b.shopName), 'ru'));
  if (!offers.length) return;
  const best = offers[0];
  const lowest = Math.min(...offers.map((offer) => Number(offer.price)).filter(Number.isFinite));
  const highest = Math.max(...offers.map((offer) => Number(offer.price)).filter(Number.isFinite));
  const bestChain = chainById(best.chain);
  const productChains = (product.chains && product.chains.length ? product.chains : [...new Set(offers.map((offer) => offer.chain))]).map(chainById);
  const isFav = state.favorites.has(product.id);
  const image = safeUrl(product.image);
  // Скидка в шапке карточки — только от самого выгодного (минимального по цене) предложения.
  const bestDisc = discountOfOffer(best);
  const bestOld = best.oldPrice && best.oldPrice > best.price ? best.oldPrice : null;
  const bestSave = bestOld ? roundMoney(bestOld - best.price) : 0;
  const shopsCount = countShops(offers);
  const hasBest = state.basket.some((item) => item.offerId === best.id);
  const historyLabel = historyText(product);

  let rangeHtml;
  if (highest > lowest) {
    const spread = roundMoney(highest - lowest);
    const pct = Math.round((spread / highest) * 100);
    rangeHtml = `<div class="range-block">
      <div class="range-labels"><span>Минимум <strong>${money(lowest)}</strong></span><span>Максимум <strong>${money(highest)}</strong></span></div>
      <div class="range-track" aria-hidden="true"><span class="range-marker" style="left:0%"></span><span class="range-marker" style="left:100%"></span></div>
      <div class="range-caption">Разница между минимальной и максимальной ценой — <strong>${money(spread)}</strong> (${pct}% от максимума).</div>
    </div>`;
  } else {
    rangeHtml = `<div class="range-single">${offers.length > 1 ? `Во всех предложениях одинаковая цена — ${money(lowest)}` : `Предложение одно — ${money(lowest)}`}</div>`;
  }

  els.modalBody.innerHTML = `
    <div class="pm-top">
      <div class="pm-media" style="${chainVars(bestChain)}">
        <div class="media-fallback" aria-hidden="true"><span>${esc(fallbackLetter(product, bestChain))}</span></div>
        ${image ? `<img src="${esc(image)}" alt="" decoding="async" referrerpolicy="no-referrer" data-fallback="1">` : ''}
        ${bestDisc > 0 ? `<span class="badge-discount" title="Скидка на предложение с минимальной ценой">−${bestDisc}%</span>` : ''}
      </div>
      <div class="pm-info">
        <div class="pm-eyebrow">${ICONS.pin} Сравнение цен · ${esc(cityName())}</div>
        <h2 id="modalTitle">${esc(product.name)}</h2>
        <div class="pm-tags">
          ${product.weight ? `<span class="pm-tag">${esc(product.weight)}</span>` : ''}
          ${product.unit ? `<span class="pm-tag" title="Цена за ${product.unit.kind === 'kg' ? 'килограмм' : 'литр'} по самому дешёвому предложению">${esc(formatUnitPrice(product.unit))}</span>` : ''}
          ${historyLabel ? `<span class="pm-tag pm-history${product.history.changePct < 0 ? ' is-down' : ' is-up'}" title="${esc(`Было ${money(product.history.then)}, стало ${money(product.priceMin)}`)}">${esc(historyLabel)}</span>` : ''}
          ${productChains.map(chainChip).join('')}
          <span class="pm-tag">${offers.length} ${plural(offers.length, 'предложение', 'предложения', 'предложений')}</span>
        </div>
        <div class="pm-price-row">
          <div>
            <div class="pm-price-label">Минимальная цена</div>
            <div class="pm-price">${money(lowest)}</div>
          </div>
          ${bestOld ? `<div class="pm-price-old"><span class="price-old">${money(bestOld)}</span><span class="save-pill">−${Math.round(bestDisc)}% · выгода ${money(bestSave)}</span></div>` : ''}
        </div>
        <div class="pm-mini-meta">
          <span>Минимум: <strong>${esc(best.shopName || best.chainName)}</strong></span>
          <span>Магазинов: <strong>${shopsCount}</strong></span>
          ${best.eta ? `<span>Доставка: <strong>${esc(best.eta)}</strong></span>` : ''}
        </div>
        ${rangeHtml}
        <div class="pm-actions">
          <button class="btn-primary" type="button" data-action="add-best" data-offer-id="${esc(best.id)}">${bestAddInner(hasBest)}</button>
          <button class="btn-soft${isFav ? ' is-active' : ''}" type="button" data-action="toggle-favorite" data-product-id="${esc(product.id)}" aria-pressed="${isFav}">${ICONS.heart}<span data-fav-label>${isFav ? 'В избранном' : 'В избранное'}</span></button>
          <button class="btn-soft" type="button" data-action="share-product">${ICONS.share}<span>Поделиться</span></button>
          <button class="btn-soft" type="button" data-action="toggle-alert" aria-expanded="false" aria-controls="pmAlert">${ICONS.bell}<span>Следить за ценой</span></button>
        </div>
        <div class="pm-alert" id="pmAlert" hidden></div>
      </div>
    </div>
    <div class="pm-chart" id="pmChart"><div class="chart-empty">Загружаем историю цены…</div></div>
    <div class="pm-offers-head">
      <h3>Все предложения</h3>
      <span>${offers.length} ${plural(offers.length, 'предложение', 'предложения', 'предложений')} · ${shopsCount} ${plural(shopsCount, 'магазин', 'магазина', 'магазинов')} · отсортированы по цене</span>
    </div>
    <div class="offers-list">${offers.map((offer, index) => offerRowHtml(offer, index === 0)).join('')}</div>
    <p class="pm-disclaimer">Цены и наличие взяты из ответов источников и могут измениться. Если товар сохранён в избранном или списке покупок, цена указана на момент добавления. Перед заказом проверьте стоимость, состав и условия доставки на сайте продавца.</p>`;

  attachImageFallbacks(els.modalBody);
  loadProductChart(product.id);
  refreshAlerts();
}

function openProduct(id) {
  const product = findProduct(id);
  if (!product) return;
  state.modalProductId = product.id;
  state.modalProduct = product;
  setProductParam(product.id);
  renderProductModal();
  openOverlay(els.productOverlay);
}

function syncModalFavorite(id) {
  if (state.modalProductId !== id) return;
  const button = els.modalBody.querySelector('[data-action="toggle-favorite"]');
  if (!button) return;
  const active = state.favorites.has(id);
  button.classList.toggle('is-active', active);
  button.setAttribute('aria-pressed', String(active));
  const label = button.querySelector('[data-fav-label]');
  if (label) label.textContent = active ? 'В избранном' : 'В избранное';
}

/* ---------- Графики истории цен и подписка «цена упала» ---------- */

const chartDateFormatter = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const chartNumberFormatter = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });

function chartDate(key) {
  return `${key.slice(8, 10)}.${key.slice(5, 7)}`;
}

function chartDateLong(key) {
  const date = new Date(`${key}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? key : chartDateFormatter.format(date);
}

/** Линейный SVG-график по точкам { date, price }. Возвращает '' если точек меньше двух. */
function priceChartSvg(series, label = 'График изменения цены') {
  if (!Array.isArray(series) || series.length < 2) return '';
  const W = 640;
  const H = 190;
  const L = 54;
  const R = 16;
  const T = 16;
  const B = 30;
  const times = series.map((point) => Date.parse(`${point.date}T00:00:00Z`));
  const prices = series.map((point) => Number(point.price));
  const tMin = Math.min(...times);
  const tMax = Math.max(...times);
  let min = Math.min(...prices);
  let max = Math.max(...prices);
  if (min === max) {
    min *= 0.95;
    max *= 1.05;
  }
  const pad = (max - min) * 0.14;
  min -= pad;
  max += pad;
  const x = (index) => L + ((times[index] - tMin) / (tMax - tMin || 1)) * (W - L - R);
  const y = (value) => T + (1 - (value - min) / (max - min || 1)) * (H - T - B);
  const points = series.map((point, index) => [x(index), y(prices[index])]);
  const line = points.map(([px, py], index) => `${index ? 'L' : 'M'}${px.toFixed(1)} ${py.toFixed(1)}`).join(' ');
  const baseY = (H - B).toFixed(1);
  const area = `${line} L${points[points.length - 1][0].toFixed(1)} ${baseY} L${points[0][0].toFixed(1)} ${baseY} Z`;
  const gridValues = [max - pad, (min + max) / 2, min + pad];
  const grid = gridValues.map((value) => {
    const gy = y(value).toFixed(1);
    return `<line class="chart-grid-line" x1="${L}" y1="${gy}" x2="${W - R}" y2="${gy}"/>
      <text class="chart-label" x="${L - 8}" y="${Number(gy) + 4}" text-anchor="end">${esc(chartNumberFormatter.format(value))} ₽</text>`;
  }).join('');
  const mid = Math.floor((series.length - 1) / 2);
  const xLabels = series.length > 2
    ? [[0, 'start', series[0].date], [mid, 'middle', series[mid].date], [series.length - 1, 'end', series[series.length - 1].date]]
    : [[0, 'start', series[0].date], [series.length - 1, 'end', series[series.length - 1].date]];
  const xText = xLabels.map(([index, anchor, date]) => `<text class="chart-label" x="${x(index).toFixed(1)}" y="${H - 8}" text-anchor="${anchor}">${esc(chartDate(date))}</text>`).join('');
  const dots = points.map(([px, py], index) => `<circle class="chart-dot" cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${index === points.length - 1 ? 4.5 : 3}"><title>${esc(`${chartDateLong(series[index].date)}: ${money(prices[index])}`)}</title></circle>`).join('');
  const last = points[points.length - 1];
  const lastValue = `<text class="chart-value" x="${Math.min(last[0], W - R - 4).toFixed(1)}" y="${Math.max(last[1] - 10, 12).toFixed(1)}" text-anchor="end">${esc(money(prices[prices.length - 1]))}</text>`;
  return `<svg class="chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">${grid}<path class="chart-area" d="${area}"/><path class="chart-line" d="${line}"/>${dots}${lastValue}${xText}</svg>`;
}

function historySummary(series) {
  if (!series.length) return null;
  const prices = series.map((point) => point.price);
  const min = Math.min(...prices);
  const minPoint = series[prices.indexOf(min)];
  const first = prices[0];
  const last = prices[prices.length - 1];
  const changePct = first > 0 ? Math.round(((last - first) / first) * 100) : 0;
  return { min, minDate: minPoint.date, first, last, changePct, lastDate: series[series.length - 1].date, snapshots: series.length };
}

function emptyChartText(series = []) {
  if (series.length === 1) return `Пока один снимок — ${chartDateLong(series[0].date)}: ${money(series[0].price)}. История копится раз в день, график появится после следующего снимка.`;
  return 'Снимков по этому товару ещё нет. Цены в историю попадают раз в день при загрузке каталога — график появится, когда накопится хотя бы два снимка.';
}

function renderQueryHistory(data) {
  const series = Array.isArray(data.series) ? data.series : [];
  const windowDays = Number(data.windowDays) || 30;
  els.historyTitle.textContent = `«${data.query}» — ${windowDays >= 28 ? 'за месяц' : `за ${windowDays} ${plural(windowDays, 'день', 'дня', 'дней')}`}`;
  const summary = historySummary(series);
  if (!summary) {
    els.historyNote.textContent = 'снимков пока нет';
    els.historyChart.innerHTML = `<div class="chart-empty">${esc(emptyChartText(series))}</div>`;
    return;
  }
  const changeText = summary.changePct === 0 ? 'без изменений' : `${summary.changePct < 0 ? '−' : '+'}${Math.abs(summary.changePct)}% за период`;
  els.historyNote.textContent = `минимум ${money(summary.min)} (${chartDate(summary.minDate)}) · ${changeText}`;
  if (series.length < 2) {
    els.historyChart.innerHTML = `<div class="chart-empty">${esc(emptyChartText(series))}</div>`;
    return;
  }
  els.historyChart.innerHTML = `${priceChartSvg(series, `Минимальная цена по запросу «${data.query}» за ${windowDays} дней`)}
    <p class="chart-caption">Дневные снимки минимальной цены среди товаров, найденных по запросу «${esc(data.query)}» в городе ${esc(data.city)}. Дни без снимков не дорисовываются.</p>`;
}

async function loadQueryHistory(query) {
  const seq = ++state.historySeq;
  if (!query) {
    els.historyCard.hidden = true;
    els.historyChart.innerHTML = '';
    return;
  }
  els.historyCard.hidden = false;
  els.historyTitle.textContent = `«${query}»`;
  els.historyNote.textContent = '';
  els.historyChart.innerHTML = '<div class="chart-empty">Загружаем историю цен…</div>';
  try {
    const params = new URLSearchParams({ q: query, city: state.cityId, days: '30' });
    const response = await fetch(`/api/history?${params.toString()}`, { headers: { Accept: 'application/json' } });
    const data = await response.json().catch(() => null);
    if (seq !== state.historySeq) return;
    if (!response.ok || !data) throw new Error(data?.error || `HTTP ${response.status}`);
    if (data.query !== query) return;
    renderQueryHistory(data);
  } catch {
    if (seq !== state.historySeq) return;
    els.historyNote.textContent = '';
    els.historyChart.innerHTML = '<div class="chart-empty">История цен сейчас недоступна — попробуйте позже.</div>';
  }
}

function hideQueryHistory() {
  state.historySeq += 1;
  els.historyCard.hidden = true;
  els.historyChart.innerHTML = '';
}

async function loadProductChart(productId) {
  const seq = ++state.productChartSeq;
  try {
    const params = new URLSearchParams({ product: productId, city: state.cityId, days: '30' });
    const response = await fetch(`/api/history?${params.toString()}`, { headers: { Accept: 'application/json' } });
    const data = await response.json().catch(() => null);
    if (seq !== state.productChartSeq) return;
    const box = els.modalBody.querySelector('#pmChart');
    if (!box || state.modalProductId !== productId) return;
    if (!response.ok || !data) throw new Error(data?.error || `HTTP ${response.status}`);
    const series = Array.isArray(data.series) ? data.series : [];
    const summary = historySummary(series);
    const period = (Number(data.windowDays) || 30) >= 28 ? 'за месяц' : `за ${data.windowDays} дн.`;
    if (!summary || series.length < 2) {
      box.innerHTML = `<div class="chart-head"><strong>История цены ${period}</strong></div><div class="chart-empty">${esc(emptyChartText(series))}</div>`;
      return;
    }
    const changeText = summary.changePct === 0 ? 'без изменений' : `${summary.changePct < 0 ? 'подешевело на' : 'подорожало на'} ${Math.abs(summary.changePct)}%`;
    box.innerHTML = `<div class="chart-head"><strong>История цены ${period}</strong><span class="chart-note">минимум ${money(summary.min)} (${chartDate(summary.minDate)}) · ${changeText}</span></div>
      ${priceChartSvg(series, `История цены товара «${state.modalProduct?.name || ''}»`)}
      <p class="chart-caption">Минимальная цена товара по дневным снимкам каталога ${esc(cityName())}.</p>`;
  } catch {
    if (seq !== state.productChartSeq) return;
    const box = els.modalBody.querySelector('#pmChart');
    if (box && state.modalProductId === productId) box.innerHTML = '<div class="chart-empty">История цены сейчас недоступна.</div>';
  }
}

function currentProductAlert(product = state.modalProduct) {
  if (!product) return null;
  return state.alerts.map((id) => state.alertStatus[id]).find((alert) => alert && alert.productId === product.id && alert.cityId === state.cityId) || null;
}

function renderAlertBox() {
  const product = state.modalProduct;
  const box = els.modalBody?.querySelector('#pmAlert');
  const button = els.modalBody?.querySelector('[data-action="toggle-alert"]');
  if (button) button.setAttribute('aria-expanded', String(Boolean(box && !box.hidden)));
  if (!product || !box) return;
  const existing = currentProductAlert(product);
  if (!existing) {
    box.innerHTML = `<div class="alert-row">
        <label for="alertThreshold">Сообщить, когда цена упадёт на</label>
        <select id="alertThreshold" class="alert-select">
          <option value="1">1% и больше</option>
          <option value="3">3% и больше</option>
          <option value="5">5% и больше</option>
          <option value="10">10% и больше</option>
        </select>
        <button type="button" class="btn-primary btn-small" data-action="create-alert">${ICONS.bell}<span>Подписаться в Telegram</span></button>
      </div>
      <p class="alert-hint">Telegram-бот проверяет цену (обычно раз в 30 минут) и пришлёт сообщение, если она снизится. Чат привязывается нажатием Start у бота — после подписки здесь появится ссылка.</p>`;
    return;
  }
  const bot = state.alertBotUsername;
  const botLink = !existing.linked && bot
    ? `<a class="btn-soft btn-small" href="https://t.me/${encodeURIComponent(bot)}?start=${encodeURIComponent(existing.id)}" target="_blank" rel="noopener noreferrer">${ICONS.ext}<span>Открыть @${esc(bot)} и нажать Start</span></a>`
    : '';
  let statusText;
  if (existing.linked) {
    statusText = `Подписка активна${Number.isFinite(Number(existing.lastPrice)) ? `: сейчас ${money(existing.lastPrice)}` : ''}. Порог — снижение на ${esc(existing.thresholdPct)}% и больше.`;
    statusText += existing.notifiedAt ? ` Последнее уведомление: ${esc(formatDateTime(existing.notifiedAt))}.` : ' Уведомлений пока не было.';
    if (existing.muted) statusText += ' Уведомления выключены — включить можно кнопкой в боте.';
  } else if (state.alertTelegramConfigured) {
    statusText = 'Остался один шаг: откройте Telegram-бота, нажмите Start — он пришлёт подтверждение, и уведомления начнут приходить.';
  } else {
    statusText = 'Подписка сохранена на сервере, но Telegram-бот пока не запущен, поэтому сообщения не придут. Сообщите об этом владельцу сайта.';
  }
  box.innerHTML = `<div class="alert-row">
      <span class="alert-status${existing.linked ? ' is-on' : ''}">${esc(statusText)}</span>
      <span class="alert-actions">${botLink}
        <button type="button" class="btn-soft btn-small" data-action="delete-alert" data-alert-id="${esc(existing.id)}">Отписаться</button>
      </span>
    </div>`;
}

async function refreshAlerts() {
  if (!state.alerts.length) {
    renderAlertBox();
    return;
  }
  const seq = ++state.alertSeq;
  try {
    const response = await fetch(`/api/alerts?ids=${encodeURIComponent(state.alerts.join(','))}`, { headers: { Accept: 'application/json' } });
    const data = await response.json().catch(() => null);
    if (seq !== state.alertSeq || !response.ok || !data) return;
    const alerts = Array.isArray(data.alerts) ? data.alerts : [];
    state.alertStatus = Object.fromEntries(alerts.map((alert) => [alert.id, alert]));
    state.alertBotUsername = data.botUsername || '';
    state.alertTelegramConfigured = Boolean(data.telegramConfigured);
    const known = new Set(alerts.map((alert) => alert.id));
    const next = state.alerts.filter((id) => known.has(id));
    if (next.length !== state.alerts.length) {
      state.alerts = next;
      writeStorage(STORAGE_KEYS.alerts, state.alerts);
    }
  } catch {
    // Сеть недоступна — оставляем локальную подписку, покажем её при следующем открытии.
  }
  renderAlertBox();
}

async function createAlertForProduct(product, thresholdPct) {
  if (!product) return;
  try {
    const response = await fetch('/api/alerts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ cityId: state.cityId, productId: product.id, name: product.name, price: product.priceMin, thresholdPct }),
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data?.alert) throw new Error(data?.error || `сервер ответил ${response.status}`);
    state.alerts = [data.alert.id, ...state.alerts.filter((id) => id !== data.alert.id)].slice(0, 50);
    state.alertStatus[data.alert.id] = data.alert;
    state.alertBotUsername = data.botUsername || '';
    state.alertTelegramConfigured = Boolean(data.telegramConfigured);
    writeStorage(STORAGE_KEYS.alerts, state.alerts);
    renderAlertBox();
    showToast(data.telegramConfigured ? 'Подписка создана — привяжите Telegram-бота' : 'Подписка сохранена, но Telegram-бот ещё не запущен');
  } catch (error) {
    showToast(`Не удалось подписаться: ${error?.message || 'ошибка сети'}`);
  }
}

async function deleteAlertForProduct(alertId) {
  try {
    const response = await fetch(`/api/alerts?id=${encodeURIComponent(alertId)}`, { method: 'DELETE', headers: { Accept: 'application/json' } });
    if (!response.ok && response.status !== 400) throw new Error(`сервер ответил ${response.status}`);
  } catch (error) {
    showToast(`Не удалось отписаться: ${error?.message || 'ошибка сети'}`);
    return;
  }
  state.alerts = state.alerts.filter((id) => id !== alertId);
  delete state.alertStatus[alertId];
  writeStorage(STORAGE_KEYS.alerts, state.alerts);
  renderAlertBox();
  showToast('Подписка удалена');
}

/* ---------- Оверлеи и фокус ---------- */

function focusableIn(overlay) {
  return [...overlay.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea, summary, [tabindex]:not([tabindex="-1"])')]
    .filter((element) => !element.hidden && element.offsetParent !== null);
}

function openOverlay(overlay) {
  if (state.activeOverlay === overlay) return;
  if (state.activeOverlay) {
    state.activeOverlay.hidden = true;
  } else {
    state.lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  }
  state.activeOverlay = overlay;
  overlay.hidden = false;
  document.body.classList.add('modal-open');
  const target = overlay.querySelector('.modal-close, .drawer-close') || overlay;
  requestAnimationFrame(() => {
    if (state.activeOverlay === overlay) target.focus({ preventScroll: true });
  });
}

function closeOverlay() {
  const overlay = state.activeOverlay;
  if (!overlay) return;
  if (!els.mapOverlay.hidden) closeMap();
  overlay.hidden = true;
  state.activeOverlay = null;
  if (state.modalProductId) setProductParam('');
  state.modalProductId = null;
  state.modalProduct = null;
  document.body.classList.remove('modal-open');
  const target = state.lastFocus;
  state.lastFocus = null;
  if (target && document.contains(target)) {
    requestAnimationFrame(() => {
      try { target.focus({ preventScroll: true }); } catch { /* элемент мог исчезнуть */ }
    });
  }
}

/* ---------- Избранное и localStorage ---------- */

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.warn('localStorage:', error);
    showToast('Не удалось сохранить данные в браузере: хранилище переполнено или недоступно');
    return false;
  }
}

function loadStored() {
  try {
    const storedFavorites = JSON.parse(localStorage.getItem(STORAGE_KEYS.favorites) || '[]');
    if (Array.isArray(storedFavorites)) {
      for (const product of storedFavorites) {
        if (product && typeof product.id === 'string' && Array.isArray(product.offers) && product.offers.length && typeof product.name === 'string') {
          state.favorites.set(product.id, product);
        }
      }
    }
  } catch (error) {
    console.warn('favorites:', error);
  }
  try {
    const storedHidden = JSON.parse(localStorage.getItem(STORAGE_KEYS.hiddenChains) || '[]');
    if (Array.isArray(storedHidden)) state.hiddenChains = new Set(storedHidden.filter((id) => typeof id === 'string'));
  } catch (error) {
    console.warn('hiddenChains:', error);
  }
  try {
    const storedBasket = JSON.parse(localStorage.getItem(STORAGE_KEYS.basket) || '[]');
    if (Array.isArray(storedBasket)) {
      state.basket = storedBasket
        .filter((item) => item && typeof item.offerId === 'string' && Number.isFinite(Number(item.price)) && Number.isFinite(Number(item.qty)))
        .map((item) => ({
          ...item,
          price: Number(item.price),
          qty: Math.max(1, Math.min(MAX_QTY, Math.floor(Number(item.qty)))),
          url: safeUrl(item.url) || '',
          image: safeUrl(item.image) || '',
          chainPrices: item.chainPrices && typeof item.chainPrices === 'object'
            ? Object.fromEntries(Object.entries(item.chainPrices).filter(([chain, price]) => chain && Number.isFinite(Number(price)) && Number(price) > 0).slice(0, 30).map(([chain, price]) => [chain, Number(price)]))
            : null,
        }));
    }
  } catch (error) {
    console.warn('basket:', error);
    state.basket = [];
  }
  try {
    const storedAlerts = JSON.parse(localStorage.getItem(STORAGE_KEYS.alerts) || '[]');
    if (Array.isArray(storedAlerts)) state.alerts = storedAlerts.filter((id) => typeof id === 'string' && /^sub_[0-9a-f]{8,40}$/.test(id)).slice(0, 50);
  } catch (error) {
    console.warn('alerts:', error);
  }
}

function saveFavorites() {
  return writeStorage(STORAGE_KEYS.favorites, [...state.favorites.values()]);
}

function focusFavButton(id) {
  requestAnimationFrame(() => {
    const button = [...els.productGrid.querySelectorAll('.fav-btn')].find((element) => element.dataset.productId === id);
    if (button) button.focus({ preventScroll: true });
  });
}

function toggleFavorite(id, explicitProduct = null) {
  if (!id) return;
  const wasFocused = document.activeElement instanceof HTMLElement && document.activeElement.classList.contains('fav-btn');
  if (state.favorites.has(id)) {
    const previous = state.favorites.get(id);
    state.favorites.delete(id);
    if (!saveFavorites()) {
      state.favorites.set(id, previous);
      return;
    }
    showToast('Удалено из избранного');
  } else {
    const product = explicitProduct || findProduct(id);
    if (!product) return;
    if (state.favorites.size >= MAX_FAVORITES) {
      showToast(`В избранном может быть не больше ${MAX_FAVORITES} товаров`);
      return;
    }
    state.favorites.set(id, product);
    if (!saveFavorites()) {
      state.favorites.delete(id);
      return;
    }
    showToast('Добавлено в избранное');
  }
  updateHeaderCounts();
  renderTabs();
  renderLive();
  renderResults();
  syncModalFavorite(id);
  if (wasFocused) focusFavButton(id);
}

/* ---------- Список покупок ---------- */

function basketQty() {
  return state.basket.reduce((sum, item) => sum + (Number(item.qty) || 0), 0);
}

function basketTotal() {
  return roundMoney(state.basket.reduce((sum, item) => sum + Number(item.price) * Number(item.qty), 0));
}

function saveBasket() {
  return writeStorage(STORAGE_KEYS.basket, state.basket);
}

function updateHeaderCounts() {
  els.favCount.textContent = String(state.favorites.size);
  const qty = basketQty();
  els.basketCount.textContent = String(qty);
  els.sideBasketCount.textContent = String(qty);
}

function syncBasketControlsInModal() {
  const bestButton = els.modalBody.querySelector('[data-action="add-best"]');
  if (bestButton) {
    const hasBest = state.basket.some((item) => item.offerId === bestButton.dataset.offerId);
    bestButton.innerHTML = bestAddInner(hasBest);
  }
  els.modalBody.querySelectorAll('[data-action="add-offer"]').forEach((button) => {
    const added = state.basket.some((item) => item.offerId === button.dataset.offerId);
    button.classList.toggle('is-added', added);
    button.innerHTML = offerAddInner(added);
  });
}

function addOfferToBasket(product, offer) {
  if (!product || !offer) return;
  const before = JSON.stringify(state.basket);
  const existing = state.basket.find((item) => item.offerId === offer.id);
  if (existing) {
    if (existing.qty >= MAX_QTY) {
      showToast(`Максимум ${MAX_QTY} шт. одной позиции`);
      return;
    }
    existing.qty += 1;
  } else {
    // Минимальные цены по всем сетям на момент добавления — для сравнения итога корзины, если товар пропадёт из выдачи.
    const chainPrices = {};
    for (const item of product.offers || []) {
      const price = Number(item.price);
      if (!item.chain || !Number.isFinite(price) || price <= 0) continue;
      if (chainPrices[item.chain] == null || price < chainPrices[item.chain]) chainPrices[item.chain] = price;
    }
    state.basket.push({
      offerId: offer.id,
      productId: product.id,
      name: product.name,
      image: safeUrl(product.image) || '',
      shopName: offer.shopName || offer.chainName || '',
      chain: offer.chain || '',
      chainName: offer.chainName || '',
      chainPrices,
      address: offer.address || (Array.isArray(offer.addresses) ? offer.addresses[0] : '') || '',
      sourceName: offer.sourceName || '',
      url: safeUrl(offer.url) || '',
      price: Number(offer.price),
      oldPrice: offer.oldPrice || null,
      weight: offer.weight || product.weight || null,
      qty: 1,
    });
  }
  if (!saveBasket()) {
    state.basket = JSON.parse(before);
    updateBasketUI();
    syncBasketControlsInModal();
    return;
  }
  updateBasketUI();
  syncBasketControlsInModal();
  showToast(existing ? 'Количество увеличено' : `В списке: ${offer.shopName || offer.chainName} · ${money(offer.price)}`);
}

function chainPricesForItem(item) {
  const prices = new Map();
  const product = findProduct(item.productId);
  for (const offer of product?.offers || []) {
    const price = Number(offer.price);
    if (offer.chain && Number.isFinite(price) && price > 0 && (!prices.has(offer.chain) || price < prices.get(offer.chain))) prices.set(offer.chain, price);
  }
  if (!prices.size && item.chainPrices && typeof item.chainPrices === 'object') {
    for (const [chain, value] of Object.entries(item.chainPrices)) {
      const price = Number(value);
      if (chain && !state.hiddenChains.has(chain) && Number.isFinite(price) && price > 0) prices.set(chain, price);
    }
  }
  if (!prices.size && item.chain && !state.hiddenChains.has(item.chain) && Number.isFinite(Number(item.price))) prices.set(item.chain, Number(item.price));
  return prices;
}

/** Итог всего списка по каждой сети, где есть все позиции; сети отсортированы от дешёвой к дорогой. */
function basketChainTotals() {
  if (!state.basket.length) return [];
  let totals = null;
  for (const item of state.basket) {
    const qty = Number(item.qty) || 0;
    const prices = chainPricesForItem(item);
    if (!totals) {
      totals = new Map();
      for (const [chain, price] of prices) totals.set(chain, price * qty);
    } else {
      for (const [chain, total] of [...totals]) {
        if (prices.has(chain)) totals.set(chain, total + prices.get(chain) * qty);
        else totals.delete(chain);
      }
    }
  }
  return [...(totals || new Map())].map(([chain, total]) => ({ chain, total: roundMoney(total) })).sort((a, b) => a.total - b.total);
}

function basketChainInfo() {
  const rows = basketChainTotals();
  if (!rows.length) return null;
  const [best, next] = rows;
  const bestName = chainById(best.chain).name;
  if (next) {
    const diff = roundMoney(next.total - best.total);
    const nextName = chainById(next.chain).name;
    return {
      html: `<div class="basket-chains"><strong>Дешевле всего собрать список в сети «${esc(bestName)}» — ${money(best.total)}</strong><span>Это на ${money(diff)} меньше, чем в сети «${esc(nextName)}» (${money(next.total)}).</span></div>`,
      text: `Дешевле всего собрать список в сети «${bestName}» — ${money(best.total)} (на ${money(diff)} меньше, чем в сети «${nextName}»).`,
    };
  }
  return {
    html: `<div class="basket-chains"><strong>Весь список есть в сети «${esc(bestName)}» — ${money(best.total)}</strong><span>В других сетях нет всех позиций списка.</span></div>`,
    text: `Весь список есть в сети «${bestName}» — ${money(best.total)}.`,
  };
}

function renderBasketPreview() {
  if (!state.basket.length) {
    els.basketPreview.innerHTML = '<p class="basket-empty">Список пуст. Откройте товар и добавьте подходящее предложение — посчитаем итог.</p>';
    return;
  }
  const qty = basketQty();
  const total = basketTotal();
  const shown = state.basket.slice(0, 3);
  const rest = state.basket.length - shown.length;
  els.basketPreview.innerHTML = `
    <div class="basket-mini-list">
      ${shown.map((item) => `<div class="basket-mini"><span class="bm-name">${esc(item.name)}${item.qty > 1 ? ` × ${item.qty}` : ''}</span><span class="bm-price">${money(item.price * item.qty)}</span></div>`).join('')}
      ${rest > 0 ? `<div class="basket-mini-more">и ещё ${rest} ${plural(rest, 'позиция', 'позиции', 'позиций')}</div>` : ''}
    </div>
    <div class="basket-total-row"><span>Итого за ${qty} ${plural(qty, 'товар', 'товара', 'товаров')}</span><strong>${money(total)}</strong></div>
    <button type="button" class="basket-open-btn" data-action="open-basket">Открыть список ${ICONS.arrow}</button>`;
}

function basketItemHtml(item) {
  const chain = chainById(item.chain);
  const letter = (chain.letter || 'М').slice(0, 1);
  const image = safeUrl(item.image);
  return `<div class="basket-item">
    <div class="bi-media" style="${chainVars(chain)}">
      <div class="media-fallback" aria-hidden="true"><span>${esc(letter)}</span></div>
      ${image ? `<img src="${esc(image)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-fallback="1">` : ''}
    </div>
    <div class="bi-main">
      <div class="bi-name">${esc(item.name)}</div>
      <div class="bi-shop"><span class="shop-dot" style="background:${chainDotColor(chain)}" aria-hidden="true"></span>${esc(item.shopName)}${item.sourceName ? ` · ${esc(item.sourceName)}` : ''}</div>
      ${item.address ? `<div class="bi-address" title="${esc(item.address)}">${esc(item.address)}</div>` : ''}
      <div class="bi-controls">
        <div class="qty" role="group" aria-label="Количество">
          <button type="button" data-basket-action="dec" data-key="${esc(item.offerId)}" aria-label="Уменьшить количество">−</button>
          <span>${item.qty}</span>
          <button type="button" data-basket-action="inc" data-key="${esc(item.offerId)}" aria-label="Увеличить количество">+</button>
        </div>
        <div class="bi-price">${money(item.price * item.qty)}</div>
      </div>
    </div>
    <button type="button" class="bi-remove" data-basket-action="remove" data-key="${esc(item.offerId)}" aria-label="Удалить позицию из списка" title="Удалить">${ICONS.trash}</button>
  </div>`;
}

function renderBasketDrawer() {
  if (!state.basket.length) {
    els.basketBody.innerHTML = `<div class="drawer-empty">
      <div class="empty-icon" aria-hidden="true">${ICONS.cart}</div>
      <h3>Список пока пуст</h3>
      <p>Откройте любой товар, выберите подходящий магазин и нажмите «В список» — позиции и итог появятся здесь.</p>
      <button type="button" class="btn-primary" data-basket-action="close">${ICONS.arrow}<span>К покупкам</span></button>
    </div>`;
    els.basketFoot.hidden = true;
    els.basketFoot.innerHTML = '';
    return;
  }
  const qty = basketQty();
  const total = basketTotal();
  const chainInfo = basketChainInfo();
  els.basketBody.innerHTML = state.basket.map(basketItemHtml).join('');
  els.basketFoot.hidden = false;
  els.basketFoot.innerHTML = `
    <div class="basket-summary"><span>Итого за ${qty} ${plural(qty, 'товар', 'товара', 'товаров')}</span><strong>${money(total)}</strong></div>
    ${chainInfo ? chainInfo.html : '<p class="basket-summary-note">Ни одна сеть не покрывает все позиции списка — сравнить итог целиком нельзя.</p>'}
    <p class="basket-summary-note">Сумма по выбранным предложениям без учёта доставки и персональных акций. Цены могли измениться — проверьте их на сайте продавца.</p>
    <div class="drawer-actions">
      <button type="button" class="btn-ghost" data-basket-action="clear">Очистить</button>
      <button type="button" class="btn-primary" data-basket-action="copy">${ICONS.copy}<span>Скопировать список</span></button>
    </div>`;
  attachImageFallbacks(els.basketBody);
}

function updateBasketUI() {
  updateHeaderCounts();
  renderBasketPreview();
  if (state.activeOverlay === els.basketOverlay) renderBasketDrawer();
}

function openBasketModal() {
  renderBasketDrawer();
  openOverlay(els.basketOverlay);
}

async function copyText(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch { /* попробуем запасной способ */ }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

async function copyBasketText() {
  if (!state.basket.length) return;
  const lines = [`Список покупок — Ценомер (${cityName()})`, ''];
  state.basket.forEach((item, index) => {
    const qtyPart = item.qty > 1 ? ` × ${item.qty} = ${money(item.price * item.qty)}` : '';
    lines.push(`${index + 1}. ${item.name} — ${item.shopName}${item.address ? `, ${item.address}` : ''} — ${money(item.price)}${qtyPart}`);
  });
  const qty = basketQty();
  lines.push('', `Итого: ${money(basketTotal())} за ${qty} ${plural(qty, 'товар', 'товара', 'товаров')}.`);
  const chainInfo = basketChainInfo();
  if (chainInfo) lines.push(chainInfo.text);
  lines.push('Цены на момент добавления — проверьте их на сайте продавца.');
  const ok = await copyText(lines.join('\n'));
  showToast(ok ? 'Список скопирован — вставьте его в заметки или чат' : 'Не удалось скопировать список');
}

function handleBasketAction(action, key) {
  if (action === 'close') {
    closeOverlay();
    return;
  }
  if (action === 'copy') {
    copyBasketText();
    return;
  }
  if (!state.basket.length) return;
  const before = JSON.stringify(state.basket);
  if (action === 'clear') {
    state.basket = [];
    if (!saveBasket()) { state.basket = JSON.parse(before); return; }
    updateBasketUI();
    syncBasketControlsInModal();
    showToast('Список покупок очищен');
    requestAnimationFrame(() => els.basketClose.focus({ preventScroll: true }));
    return;
  }
  const index = state.basket.findIndex((item) => item.offerId === key);
  if (index < 0) return;
  const item = state.basket[index];
  let removed = false;
  if (action === 'inc') {
    if (item.qty >= MAX_QTY) {
      showToast(`Максимум ${MAX_QTY} шт. одной позиции`);
      return;
    }
    item.qty += 1;
  } else if (action === 'dec') {
    if (item.qty > 1) item.qty -= 1;
    else {
      state.basket.splice(index, 1);
      removed = true;
    }
  } else if (action === 'remove') {
    state.basket.splice(index, 1);
    removed = true;
  } else {
    return;
  }
  if (!saveBasket()) {
    state.basket = JSON.parse(before);
    return;
  }
  const scrollTop = els.basketBody.scrollTop;
  updateBasketUI();
  syncBasketControlsInModal();
  if (removed) showToast('Позиция удалена из списка');
  els.basketBody.scrollTop = scrollTop;
  requestAnimationFrame(() => {
    const target = [...els.basketOverlay.querySelectorAll('[data-basket-action]')].find((element) => element.dataset.basketAction === action && element.dataset.key === key);
    (target || els.basketClose).focus({ preventScroll: true });
  });
}

/* ---------- Тосты, подсказки, поиск ---------- */

function showToast(message) {
  if (!els.toast) return;
  els.toast.textContent = message;
  els.toast.classList.add('is-visible');
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => els.toast.classList.remove('is-visible'), 2800);
}

function renderQuickChips() {
  els.quickChips.innerHTML = state.popularQueries
    .map((query) => `<button type="button" class="quick-chip" data-query="${esc(query)}" aria-pressed="false">${esc(query)}</button>`)
    .join('');
  syncChipsActive();
}

function syncChipsActive(value = state.query) {
  const needle = String(value ?? '').trim().toLowerCase();
  els.quickChips.querySelectorAll('.quick-chip').forEach((button) => {
    const active = needle.length > 0 && button.dataset.query.toLowerCase() === needle;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  });
}

function syncClearButton() {
  els.searchClear.hidden = els.searchInput.value.length === 0;
}

function updateUrl(query) {
  const url = new URL(window.location.href);
  if (query) url.searchParams.set('q', query);
  else url.searchParams.delete('q');
  url.searchParams.set('city', state.cityId);
  url.searchParams.delete('product');
  replaceUrl(`${url.pathname}?${url.searchParams.toString()}`);
}

/** В песочнице (origin = null) history.replaceState бросает SecurityError — адрес не критичен. */
function replaceUrl(next) {
  try { window.history.replaceState(null, '', next); } catch { /* адресная строка недоступна */ }
}

/** Ссылка на текущую подборку (город + поиск) или на открытый товар. */
function shareUrl({ product = false } = {}) {
  const url = new URL(window.location.href);
  url.searchParams.set('city', state.cityId);
  if (state.query) url.searchParams.set('q', state.query);
  else url.searchParams.delete('q');
  if (product && state.modalProductId) url.searchParams.set('product', state.modalProductId);
  else url.searchParams.delete('product');
  return url.href;
}

function setProductParam(id) {
  const url = new URL(window.location.href);
  if (id) url.searchParams.set('product', id);
  else url.searchParams.delete('product');
  url.searchParams.set('city', state.cityId);
  replaceUrl(`${url.pathname}?${url.searchParams.toString()}`);
}

async function shareCurrentProduct() {
  if (!state.modalProduct) return;
  const ok = await copyText(shareUrl({ product: true }));
  showToast(ok ? 'Ссылка на товар скопирована' : 'Не удалось скопировать ссылку');
}

async function shareCurrentSelection() {
  const ok = await copyText(shareUrl());
  showToast(ok ? 'Ссылка на подборку скопирована' : 'Не удалось скопировать ссылку');
}

function scrollToResults() {
  if (!els.results) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const top = els.results.getBoundingClientRect().top + window.scrollY - 126;
  if (window.scrollY < top - 4) window.scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' });
}

async function loadMeta(requestedCityId) {
  try {
    const params = new URLSearchParams();
    if (requestedCityId) params.set('city', requestedCityId);
    const response = await fetch(`/api/meta${params.size ? `?${params.toString()}` : ''}`, { headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const meta = await response.json();
    state.meta = meta;
    if (Array.isArray(meta.chains) && meta.chains.length) state.chains = meta.chains.map((chain) => ({ ...chain }));
    const availableChainIds = new Set(state.chains.filter((chain) => chain.available !== false).map((chain) => chain.id));
    for (const chainId of [...state.hiddenChains]) if (!availableChainIds.has(chainId)) state.hiddenChains.delete(chainId);
    if (Array.isArray(meta.popularQueries) && meta.popularQueries.length) state.popularQueries = meta.popularQueries.slice();
    if (Array.isArray(meta.sources)) state.sources = meta.sources;
    if (Array.isArray(meta.cities) && meta.cities.length) state.cities = meta.cities.slice();
    if (Array.isArray(meta.regions)) state.regions = meta.regions.map((region) => ({ ...region, cities: Array.isArray(region.cities) ? region.cities.slice() : [] }));
    if (meta.defaultCityId) state.defaultCityId = meta.defaultCityId;
    if (meta.cityId) state.cityId = meta.cityId;
    regionUi.regionId = regionOfCity(state.cityId)?.id || '';
    try { localStorage.setItem(CITY_STORAGE_KEY, state.cityId); } catch { /* хранилище недоступно */ }
  } catch (error) {
    console.warn('Не удалось загрузить метаданные:', error);
  }
  applyCityText();
  renderCityPicker();
  renderQuickChips();
  renderTabs();
  renderSources();
}

function setBusy(busy) {
  els.searchSubmit.disabled = busy;
  els.refreshBtn.disabled = busy;
  els.refreshBtn.classList.toggle('is-spinning', busy);
}

/* ---------- Офлайн-каталог (PWA): последний удачный каталог в localStorage ---------- */

function trimOfferForOffline(offer) {
  const copy = { ...offer };
  if (Array.isArray(copy.addresses)) copy.addresses = copy.addresses.slice(0, 12);
  if (Array.isArray(copy.shopIds)) copy.shopIds = copy.shopIds.slice(0, 40);
  return copy;
}

function saveOfflineCatalog(result) {
  if (!result || result.query || result.allSourcesFailed || !Array.isArray(result.products) || !result.products.length) return;
  try {
    let all = {};
    try { all = JSON.parse(localStorage.getItem(STORAGE_KEYS.offline) || '{}') || {}; } catch { all = {}; }
    all[result.cityId] = {
      savedAt: new Date().toISOString(),
      result: {
        query: '',
        city: result.city,
        cityId: result.cityId,
        generatedAt: result.generatedAt,
        fromCache: false,
        products: result.products.slice(0, OFFLINE_MAX_PRODUCTS).map((product) => ({
          ...product,
          offers: (product.offers || []).map(trimOfferForOffline),
        })),
        stats: result.stats,
        sources: result.sources,
        errors: result.errors,
        allSourcesFailed: false,
      },
    };
    const keep = Object.keys(all)
      .sort((a, b) => String(all[b]?.savedAt || '').localeCompare(String(all[a]?.savedAt || '')))
      .slice(0, 3);
    const trimmed = {};
    for (const id of keep) trimmed[id] = all[id];
    localStorage.setItem(STORAGE_KEYS.offline, JSON.stringify(trimmed));
  } catch (error) {
    console.warn('offline:', error);
  }
}

function loadOfflineCatalog(cityId) {
  try {
    const all = JSON.parse(localStorage.getItem(STORAGE_KEYS.offline) || '{}');
    const entry = all?.[cityId];
    if (entry?.savedAt && Array.isArray(entry.result?.products) && entry.result.products.length) return entry;
  } catch (error) {
    console.warn('offline:', error);
  }
  return null;
}

function maybeOpenPendingProduct(data) {
  const pending = state.pendingProductId;
  if (!pending) return;
  state.pendingProductId = null;
  if (data.products.some((product) => product.id === pending)) {
    openProduct(pending);
  } else {
    setProductParam('');
    showToast('Товар из ссылки не найден в этой подборке');
  }
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('/sw.js').catch((error) => console.warn('serviceWorker:', error));
}

async function performSearch(rawQuery, { fresh = false, scroll = true, fillInput = true, keepPending = false } = {}) {
  const query = String(rawQuery ?? '').replace(/\s+/g, ' ').trim().slice(0, 80);
  if (!keepPending) state.pendingProductId = null;
  state.query = query;
  if (fillInput) els.searchInput.value = query;
  syncClearButton();
  syncChipsActive(query);
  if (state.activeTab === 'favorite') state.activeTab = 'all';
  state.loading = true;
  state.error = null;
  state.visible = PAGE_STEP;
  hideQueryHistory();
  if (state.controller) state.controller.abort();
  const controller = new AbortController();
  state.controller = controller;
  const seq = ++state.requestSeq;

  updateUrl(query);
  setBusy(true);
  renderTabs();
  renderLoading();
  renderLive();
  if (scroll) requestAnimationFrame(scrollToResults);

  try {
    const params = new URLSearchParams({ q: query, city: state.cityId });
    if (fresh) params.set('fresh', '1');
    const response = await fetch(`/api/search?${params.toString()}`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    let data = null;
    try { data = await response.json(); } catch { /* тело не JSON */ }
    if (!response.ok) throw new Error(data?.error || `сервер ответил ошибкой ${response.status}`);
    if (!data || !Array.isArray(data.products)) throw new Error('сервер вернул неожиданный ответ');
    if (seq !== state.requestSeq) return;

    state.result = data;
    if (Array.isArray(data.sources)) state.sources = data.sources;
    state.loading = false;
    state.error = null;
    if (!data.query) saveOfflineCatalog(data);
    renderTabs();
    renderLive();
    renderResults();
    renderSources();
    refreshStoreModal();
    maybeOpenPendingProduct(data);
    loadQueryHistory(query);
  } catch (error) {
    if (error?.name === 'AbortError' || seq !== state.requestSeq) return;
    const offline = query ? null : loadOfflineCatalog(state.cityId);
    if (offline) {
      state.result = { ...offline.result, offline: true, offlineAt: offline.savedAt };
      if (Array.isArray(offline.result.sources)) state.sources = offline.result.sources;
      state.loading = false;
      state.error = null;
      state.pendingProductId = null;
      setProductParam('');
      renderTabs();
      renderLive();
      renderResults();
      renderSources();
      refreshStoreModal();
      hideQueryHistory();
      return;
    }
    state.loading = false;
    state.result = null;
    state.error = error instanceof TypeError ? 'нет соединения с сервером' : (error?.message || 'неизвестная ошибка');
    renderTabs();
    renderLive();
    renderResults();
    renderSources();
    refreshStoreModal();
    hideQueryHistory();
  } finally {
    if (seq === state.requestSeq) {
      setBusy(false);
      state.controller = null;
    }
  }
}

/* ---------- Обработчики ---------- */

function handleEmptyClick(event) {
  const queryButton = event.target.closest('[data-empty-query]');
  if (queryButton) {
    const query = queryButton.dataset.emptyQuery;
    els.searchInput.value = query;
    performSearch(query, { scroll: true });
    return;
  }
  const actionButton = event.target.closest('[data-empty-action]');
  if (!actionButton) return;
  const action = actionButton.dataset.emptyAction;
  if (action === 'retry') {
    performSearch(state.query, { fresh: true, scroll: false, fillInput: false });
  } else if (action === 'resetDiscount') {
    state.onlyDiscount = false;
    syncDiscountButton();
    state.visible = PAGE_STEP;
    renderLive();
    renderResults();
  } else if (action === 'allChains') {
    state.activeTab = 'all';
    state.visible = PAGE_STEP;
    renderTabs();
    renderLive();
    renderResults();
  } else if (action === 'resetChains') {
    resetHiddenChains();
  } else if (action === 'resetStore') {
    resetStoreFilter();
  }
}

function openMap(address) {
  if (!address) return;
  els.mapAddress.textContent = address;
  els.mapFrame.src = `https://yandex.ru/map-widget/v1/?mode=search&text=${encodeURIComponent(address)}&z=16`;
  els.mapOverlay.hidden = false;
  els.mapClose.focus({ preventScroll: true });
}

function closeMap() {
  if (els.mapOverlay.hidden) return;
  els.mapOverlay.hidden = true;
  els.mapFrame.src = 'about:blank';
}

function handleModalClick(event) {
  const mapButton = event.target.closest('[data-action="show-map"]');
  if (mapButton) {
    openMap(mapButton.dataset.address || '');
    return;
  }
  const favoriteButton = event.target.closest('[data-action="toggle-favorite"]');
  if (favoriteButton) {
    toggleFavorite(favoriteButton.dataset.productId, state.modalProduct);
    return;
  }
  if (event.target.closest('[data-action="share-product"]')) {
    shareCurrentProduct();
    return;
  }
  const toggleAlert = event.target.closest('[data-action="toggle-alert"]');
  if (toggleAlert) {
    const box = els.modalBody.querySelector('#pmAlert');
    if (box) {
      box.hidden = !box.hidden;
      if (!box.hidden) {
        renderAlertBox();
        refreshAlerts();
      } else {
        renderAlertBox();
      }
    }
    return;
  }
  if (event.target.closest('[data-action="create-alert"]')) {
    const threshold = Number(els.modalBody.querySelector('#alertThreshold')?.value) || 1;
    createAlertForProduct(state.modalProduct, threshold);
    return;
  }
  const deleteAlertButton = event.target.closest('[data-action="delete-alert"]');
  if (deleteAlertButton) {
    deleteAlertForProduct(deleteAlertButton.dataset.alertId);
    return;
  }
  const addButton = event.target.closest('[data-action="add-offer"], [data-action="add-best"]');
  if (!addButton) return;
  const product = state.modalProduct;
  if (!product) return;
  const offer = (product.offers || []).find((item) => item.id === addButton.dataset.offerId);
  if (offer) addOfferToBasket(product, offer);
}

function handleBasketOverlayClick(event) {
  const button = event.target.closest('[data-basket-action]');
  if (!button) return;
  handleBasketAction(button.dataset.basketAction, button.dataset.key);
}

function bindEvents() {
  els.searchForm.addEventListener('submit', (event) => {
    event.preventDefault();
    performSearch(els.searchInput.value, { scroll: true });
  });
  els.searchInput.addEventListener('input', () => {
    syncClearButton();
    syncChipsActive(els.searchInput.value);
    if (els.searchInput.value === '' && state.query) {
      performSearch('', { scroll: false, fillInput: false });
    }
  });
  els.searchInput.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && els.searchInput.value) {
      event.preventDefault();
      els.searchInput.value = '';
      syncClearButton();
      syncChipsActive('');
      if (state.query) performSearch('', { scroll: false, fillInput: false });
    }
  });
  els.searchClear.addEventListener('click', () => {
    els.searchInput.value = '';
    syncClearButton();
    syncChipsActive('');
    els.searchInput.focus();
    if (state.query) performSearch('', { scroll: false, fillInput: false });
  });
  els.regionTrigger.addEventListener('click', () => {
    if (regionUi.open) closeRegionMenu();
    else openRegionMenu();
  });
  els.regionTrigger.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      openRegionMenu();
    }
  });
  els.regionFilter.addEventListener('input', () => {
    regionUi.filter = els.regionFilter.value;
    regionUi.active = 0;
    renderRegionOptions();
  });
  els.regionFilter.addEventListener('keydown', (event) => {
    const options = regionOptions();
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!options.length) return;
      const step = event.key === 'ArrowDown' ? 1 : -1;
      regionUi.active = (regionUi.active + step + options.length) % options.length;
      renderRegionOptions();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const region = options[regionUi.active];
      if (region) chooseRegion(region.id);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      closeRegionMenu({ focusTrigger: true });
    } else if (event.key === 'Tab') {
      closeRegionMenu();
    }
  });
  els.regionList.addEventListener('click', (event) => {
    const option = event.target.closest('.city-option');
    if (option) chooseRegion(option.dataset.region || '');
  });
  els.cityTrigger.addEventListener('click', () => {
    if (cityUi.open) closeCityMenu();
    else openCityMenu();
  });
  els.cityTrigger.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      openCityMenu();
    }
  });
  els.cityFilter.addEventListener('input', () => {
    cityUi.filter = els.cityFilter.value;
    cityUi.active = 0;
    renderCityOptions();
  });
  els.cityFilter.addEventListener('keydown', (event) => {
    const options = cityOptions();
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!options.length) return;
      const step = event.key === 'ArrowDown' ? 1 : -1;
      cityUi.active = (cityUi.active + step + options.length) % options.length;
      renderCityOptions();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const city = options[cityUi.active];
      if (city) chooseCity(city.id);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      closeCityMenu({ focusTrigger: true });
    } else if (event.key === 'Tab') {
      closeCityMenu();
    }
  });
  els.cityList.addEventListener('click', (event) => {
    const option = event.target.closest('.city-option');
    if (option) chooseCity(option.dataset.city);
  });
  document.addEventListener('pointerdown', (event) => {
    if (cityUi.open && !els.cityPicker.contains(event.target)) closeCityMenu();
    if (regionUi.open && !els.regionPicker.contains(event.target)) closeRegionMenu();
  });

  els.quickChips.addEventListener('click', (event) => {
    const chip = event.target.closest('.quick-chip');
    if (!chip) return;
    els.searchInput.value = chip.dataset.query;
    performSearch(chip.dataset.query, { scroll: true });
  });

  els.myChainsBtn.addEventListener('click', () => {
    if (els.myChainsMenu.hidden) openMyChains();
    else closeMyChains();
  });
  els.myChainsList.addEventListener('change', (event) => {
    const checkbox = event.target.closest('input[data-my-chain]');
    if (!checkbox) return;
    const chainId = checkbox.dataset.myChain;
    setChainHidden(chainId, !checkbox.checked);
    const again = els.myChainsList.querySelector(`input[data-my-chain="${chainId}"]`);
    if (again) again.focus({ preventScroll: true });
  });
  els.myChainsReset.addEventListener('click', () => {
    resetHiddenChains();
    els.myChainsBtn.focus({ preventScroll: true });
  });
  document.addEventListener('pointerdown', (event) => {
    if (!els.myChainsMenu.hidden && !els.myChainsMenu.contains(event.target) && !els.myChainsBtn.contains(event.target)) closeMyChains();
  });
  els.shareBtn.addEventListener('click', shareCurrentSelection);

  // Лента сетей прокручивается вертикальным колесом мыши и перетаскиванием (полоса прокрутки скрыта).
  els.chainTabs.addEventListener('wheel', (event) => {
    if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
    if (els.chainTabs.scrollWidth <= els.chainTabs.clientWidth) return;
    event.preventDefault();
    const base = tabScrollAnim ? tabScrollGoal : els.chainTabs.scrollLeft;
    scrollTabsTo(base + event.deltaY * (event.deltaMode === 1 ? 16 : 1));
  }, { passive: false });

  let tabDrag = null;
  let tabDragMoved = false;
  els.chainTabs.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    if (els.chainTabs.scrollWidth <= els.chainTabs.clientWidth) return;
    if (tabScrollAnim) {
      cancelAnimationFrame(tabScrollAnim);
      tabScrollAnim = 0;
    }
    tabDrag = { id: event.pointerId, startX: event.clientX, startScroll: els.chainTabs.scrollLeft };
    tabDragMoved = false;
  });
  window.addEventListener('pointermove', (event) => {
    if (!tabDrag || event.pointerId !== tabDrag.id) return;
    const dx = event.clientX - tabDrag.startX;
    if (!tabDragMoved && Math.abs(dx) < 6) return;
    tabDragMoved = true;
    els.chainTabs.classList.add('is-dragging');
    els.chainTabs.scrollLeft = tabDrag.startScroll - dx;
    tabScrollGoal = els.chainTabs.scrollLeft;
  });
  const endTabDrag = (event) => {
    if (!tabDrag || event.pointerId !== tabDrag.id) return;
    tabDrag = null;
    els.chainTabs.classList.remove('is-dragging');
    // Клик после перетаскивания не должен переключать вкладку.
    if (tabDragMoved) setTimeout(() => { tabDragMoved = false; }, 0);
  };
  window.addEventListener('pointerup', endTabDrag);
  window.addEventListener('pointercancel', endTabDrag);
  els.chainTabs.addEventListener('click', (event) => {
    if (!tabDragMoved) return;
    tabDragMoved = false;
    event.preventDefault();
    event.stopPropagation();
  }, true);

  els.chainTabs.addEventListener('click', (event) => {
    const tab = event.target.closest('.tab');
    if (!tab) return;
    const chainId = tab.dataset.chain;
    if (tab.getAttribute('aria-disabled') === 'true') {
      const chain = state.chains.find((item) => item.id === chainId);
      showToast(`${chain?.name || 'Источник'}: ${chain?.sourceNote || 'онлайн-цены недоступны'}`);
      return;
    }
    if (chainId === state.activeTab) return;
    state.activeTab = chainId;
    state.visible = PAGE_STEP;
    renderTabs();
    renderLive();
    renderResults();
  });

  if (els.sortTrigger) {
    els.sortTrigger.addEventListener('click', () => {
      if (sortUi.open) closeSortMenu();
      else openSortMenu();
    });
    els.sortTrigger.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        if (!sortUi.open) {
          openSortMenu();
          return;
        }
        const step = event.key === 'ArrowDown' ? 1 : -1;
        sortUi.active = (sortUi.active + step + SORT_OPTIONS.length) % SORT_OPTIONS.length;
        renderSortOptions();
      } else if ((event.key === 'Enter' || event.key === ' ') && sortUi.open) {
        event.preventDefault();
        chooseSort(SORT_OPTIONS[sortUi.active]?.value);
      } else if (event.key === 'Escape' && sortUi.open) {
        event.preventDefault();
        closeSortMenu();
      } else if (event.key === 'Tab' && sortUi.open) {
        closeSortMenu();
      }
    });
    els.sortList.addEventListener('click', (event) => {
      const option = event.target.closest('[data-sort]');
      if (option) chooseSort(option.dataset.sort);
    });
    document.addEventListener('pointerdown', (event) => {
      if (sortUi.open && !els.sortPicker.contains(event.target)) closeSortMenu();
    });
  }

  if (els.storeToggle) {
    els.storeToggle.addEventListener('click', () => {
      if (state.activeOverlay === els.storeOverlay) closeOverlay();
      else openStoreModal();
    });
    els.storeClose.addEventListener('click', closeOverlay);
    els.storeOverlay.addEventListener('click', (event) => {
      if (event.target === els.storeOverlay) closeOverlay();
    });
    els.storeTabList.addEventListener('click', () => setStoreTab('list'));
    els.storeTabMap.addEventListener('click', () => setStoreTab('map'));
    els.storeSearch.addEventListener('input', () => {
      storeUi.query = els.storeSearch.value;
      renderStoreList();
    });
    els.storeSearch.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        const first = filteredStores()[0];
        if (first) selectStore(first.address);
      }
    });
    els.storeList.addEventListener('click', (event) => {
      const row = event.target.closest('[data-store-address]');
      if (row) selectStore(row.dataset.storeAddress);
    });
    els.storeMap.addEventListener('click', (event) => {
      const button = event.target.closest('[data-store-address]');
      if (button) selectStore(button.dataset.storeAddress);
    });
    els.storeReset.addEventListener('click', () => {
      resetStoreFilter();
      closeOverlay();
      els.storeToggle.focus({ preventScroll: true });
    });
  }
  els.discountToggle.addEventListener('click', () => {
    state.onlyDiscount = !state.onlyDiscount;
    syncDiscountButton();
    state.visible = PAGE_STEP;
    renderLive();
    renderResults();
  });
  els.refreshBtn.addEventListener('click', () => {
    if (state.loading) return;
    performSearch(state.query, { fresh: true, scroll: false, fillInput: false });
  });
  els.loadMoreBtn.addEventListener('click', loadMore);

  els.productGrid.addEventListener('click', (event) => {
    const favoriteButton = event.target.closest('[data-action="favorite"]');
    if (favoriteButton) {
      event.stopPropagation();
      toggleFavorite(favoriteButton.dataset.productId);
      return;
    }
    const card = event.target.closest('.product-card');
    if (card) openProduct(card.dataset.productId);
  });
  els.productGrid.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const card = event.target.closest('.product-card');
    if (!card || event.target !== card) return;
    event.preventDefault();
    openProduct(card.dataset.productId);
  });
  els.liveList.addEventListener('click', (event) => {
    const row = event.target.closest('.live-row');
    if (row) openProduct(row.dataset.productId);
  });

  els.emptyState.addEventListener('click', handleEmptyClick);

  els.navSources.addEventListener('click', openSourcesModal);
  els.sourcesMoreBtn.addEventListener('click', openSourcesModal);
  els.sourcesClose.addEventListener('click', closeOverlay);
  els.sourcesOverlay.addEventListener('click', (event) => {
    if (event.target === els.sourcesOverlay) closeOverlay();
  });

  els.navFavorites.addEventListener('click', () => {
    state.activeTab = 'favorite';
    state.visible = PAGE_STEP;
    renderTabs();
    renderLive();
    renderResults();
    scrollToResults();
  });
  els.navBasket.addEventListener('click', openBasketModal);
  els.basketPreview.addEventListener('click', (event) => {
    if (event.target.closest('[data-action="open-basket"]')) openBasketModal();
  });
  els.basketClose.addEventListener('click', closeOverlay);
  els.basketOverlay.addEventListener('click', (event) => {
    if (event.target === els.basketOverlay) closeOverlay();
  });
  els.basketBody.addEventListener('click', handleBasketOverlayClick);
  els.basketFoot.addEventListener('click', handleBasketOverlayClick);

  els.productClose.addEventListener('click', closeOverlay);
  els.productOverlay.addEventListener('click', (event) => {
    if (event.target === els.productOverlay) closeOverlay();
  });
  els.modalBody.addEventListener('click', handleModalClick);
  els.mapClose.addEventListener('click', closeMap);
  els.mapOverlay.addEventListener('click', (event) => {
    if (event.target === els.mapOverlay) closeMap();
  });

  document.addEventListener('keydown', (event) => {
    if (!els.mapOverlay.hidden) {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeMap();
      }
      return;
    }
    if (sortUi.open && event.key === 'Escape') {
      event.preventDefault();
      closeSortMenu();
      els.sortTrigger.focus({ preventScroll: true });
      return;
    }
    if (regionUi.open && event.key === 'Escape') {
      event.preventDefault();
      closeRegionMenu({ focusTrigger: true });
      return;
    }
    if (cityUi.open && event.key === 'Escape') {
      event.preventDefault();
      closeCityMenu({ focusTrigger: true });
      return;
    }
    if (event.key === 'Escape' && !els.myChainsMenu.hidden && !state.activeOverlay) {
      event.preventDefault();
      closeMyChains();
      els.myChainsBtn.focus({ preventScroll: true });
      return;
    }
    if (state.activeOverlay) {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeOverlay();
        return;
      }
      if (event.key !== 'Tab') return;
      const focusables = focusableIn(state.activeOverlay);
      if (!focusables.length) {
        event.preventDefault();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const activeInside = state.activeOverlay.contains(document.activeElement);
      if (event.shiftKey && (!activeInside || document.activeElement === first)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (!activeInside || document.activeElement === last)) {
        event.preventDefault();
        first.focus();
      }
      return;
    }
    const target = event.target;
    const typing = target instanceof HTMLElement && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable);
    if (event.key === '/' && !typing && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      els.searchInput.focus();
      els.searchInput.select();
    }
  });

  // Клик по логотипу не должен перезагружать страницу, если мы уже в приложении.
  document.querySelector('.brand')?.addEventListener('click', (event) => {
    event.preventDefault();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    els.searchInput.focus({ preventScroll: true });
  });
}

function cacheElements() {
  const ids = [
    'searchForm', 'searchInput', 'searchClear', 'searchSubmit', 'quickChips', 'chainTabs',
    'myChainsBtn', 'myChainsCount', 'myChainsMenu', 'myChainsList', 'myChainsReset', 'shareBtn',
    'results', 'resultsTitle', 'resultsMeta', 'discountToggle', 'refreshBtn',
    'sortPicker', 'sortTrigger', 'sortValue', 'sortMenu', 'sortList',
    'storeToggle', 'storeToggleLabel', 'storeOverlay', 'storeClose', 'storeTabList', 'storeTabMap',
    'storeReset', 'storeSearch', 'storeList', 'storeEmpty', 'storeListPane', 'storeMapPane', 'storeMap', 'storeMapEmpty', 'storeMapHint',
    'notice', 'productGrid', 'loadMoreWrap', 'loadMoreBtn', 'loadMoreCount', 'emptyState',
    'sideBasketCount', 'basketPreview', 'sourcesUpdated', 'sourceList', 'sourcesMoreBtn',
    'liveQuery', 'liveList', 'liveTime', 'toast', 'navSources', 'navStatusDot', 'navFavorites',
    'favCount', 'navBasket', 'basketCount', 'productOverlay', 'productClose', 'productModal',
    'sourcesOverlay', 'sourcesClose', 'sourcesModalList', 'basketOverlay', 'basketClose',
    'basketBody', 'basketFoot', 'brandCity', 'heroCity', 'footerCity', 'footerRegion', 'cityMenuFoot',
    'cityPicker', 'cityTrigger', 'cityValue', 'cityMenu', 'cityFilter', 'cityList', 'cityEmpty',
    'regionPicker', 'regionTrigger', 'regionValue', 'regionMenu', 'regionFilter', 'regionList', 'regionEmpty', 'regionMenuFoot',
    'mapOverlay', 'mapClose', 'mapFrame', 'mapAddress',
    'historyCard', 'historyTitle', 'historyNote', 'historyChart',
  ];
  for (const id of ids) els[id] = document.getElementById(id);
  els.modalBody = document.getElementById('productModalBody');
}

function init() {
  cacheElements();
  loadStored();
  bindEvents();
  updateHeaderCounts();
  renderBasketPreview();
  renderTabs();
  renderSources();
  renderSortPicker();
  syncStoreButton();

  const params = new URLSearchParams(window.location.search);
  const initialQuery = (params.get('q') || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  const sharedProduct = (params.get('product') || '').trim();
  state.pendingProductId = /^p_[0-9a-f]{6,40}$/.test(sharedProduct) ? sharedProduct : null;
  els.searchInput.value = initialQuery;
  syncClearButton();

  let storedCity = null;
  try { storedCity = localStorage.getItem(CITY_STORAGE_KEY); } catch { /* хранилище недоступно */ }
  const requestedCity = params.get('city') || storedCity || state.cityId;

  renderLive();
  loadMeta(requestedCity).finally(() => {
    performSearch(initialQuery, { scroll: false, fillInput: false, keepPending: Boolean(state.pendingProductId) });
  });
  if (document.readyState === 'complete') registerServiceWorker();
  else window.addEventListener('load', registerServiceWorker, { once: true });
}

init();




