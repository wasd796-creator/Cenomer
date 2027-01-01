/* Расширение Ценомера: выделенный на странице текст → минимальная цена в магазинах. */
const API = 'https://cenomer.bothosting.win';
const CITY_KEY = 'cenomer:city';
const form = document.getElementById('form');
const queryInput = document.getElementById('query');
const citySelect = document.getElementById('city');
const submitBtn = document.getElementById('submit');
const statusEl = document.getElementById('status');
const resultEl = document.getElementById('result');
const openLink = document.getElementById('openSite');

const moneyFormatter = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

function money(value) {
  const number = Number(value);
  return Number.isFinite(number) ? `${moneyFormatter.format(number).replace(/\s/g, '\u00A0')}\u00A0₽` : '—';
}

function setStatus(text, isError = false) {
  statusEl.textContent = text;
  statusEl.classList.toggle('is-error', isError);
}

function updateOpenLink() {
  const q = queryInput.value.trim().slice(0, 80);
  const params = new URLSearchParams({ city: citySelect.value || 'kemerovo' });
  if (q) params.set('q', q);
  openLink.href = `${API}/?${params.toString()}`;
}

function renderResult(data) {
  const products = Array.isArray(data.products) ? data.products.slice() : [];
  if (!products.length) {
    resultEl.innerHTML = '';
    setStatus(`По запросу «${queryInput.value.trim()}» в городе ${data.city} ничего не нашлось. Попробуйте другое название.`);
    return;
  }
  products.sort((a, b) => Number(a.priceMin) - Number(b.priceMin));
  const best = products[0];
  const offers = (best.offers || []).slice().sort((a, b) => Number(a.price) - Number(b.price)).slice(0, 4);
  setStatus(`Найдено товаров: ${products.length} · город ${data.city}`);
  resultEl.innerHTML = `
    <div class="best">
      <div class="best-name">${esc(best.name)}</div>
      <div class="best-price">${money(best.priceMin)}</div>
      <div class="best-meta">${best.weight ? `${esc(best.weight)} · ` : ''}минимальная цена среди ${offers.length ? (best.offers || []).length : 0} ${(best.offers || []).length === 1 ? 'предложения' : 'предложений'}</div>
    </div>
    <div class="offers">
      ${offers.map((offer) => `<div class="offer"><span>${esc(offer.shopName || offer.chainName || offer.chain || 'Магазин')}</span><strong>${money(offer.price)}</strong></div>`).join('')}
    </div>`;
}

async function search() {
  const q = queryInput.value.replace(/\s+/g, ' ').trim().slice(0, 80);
  const city = citySelect.value || 'kemerovo';
  updateOpenLink();
  if (!q) {
    setStatus('Выделите название товара на странице или введите его вручную.', true);
    queryInput.focus();
    return;
  }
  submitBtn.disabled = true;
  setStatus('Ищем цены в магазинах…');
  resultEl.innerHTML = '';
  try {
    const response = await fetch(`${API}/api/search?${new URLSearchParams({ q, city }).toString()}`, { headers: { Accept: 'application/json' } });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data) throw new Error(data?.error || `сервер ответил ${response.status}`);
    renderResult(data);
  } catch (error) {
    setStatus(`Не удалось получить цены: ${error?.message || 'нет связи с Ценомерем'}`, true);
  } finally {
    submitBtn.disabled = false;
  }
}

async function loadCities() {
  let saved = 'kemerovo';
  try {
    const stored = await chrome.storage.local.get(CITY_KEY);
    if (typeof stored[CITY_KEY] === 'string' && stored[CITY_KEY]) saved = stored[CITY_KEY];
  } catch { /* хранилище недоступно */ }
  try {
    const response = await fetch(`${API}/api/meta`, { headers: { Accept: 'application/json' } });
    const meta = await response.json();
    const regions = Array.isArray(meta.regions) && meta.regions.length ? meta.regions : [{ name: 'Города', cities: meta.cities || [] }];
    citySelect.innerHTML = regions.map((region) => {
      const options = (region.cities || []).map((city) => `<option value="${esc(city.id)}">${esc(city.name)}</option>`).join('');
      return options ? `<optgroup label="${esc(region.name)}">${options}</optgroup>` : '';
    }).join('');
    if ([...citySelect.options].some((option) => option.value === saved)) citySelect.value = saved;
  } catch {
    citySelect.innerHTML = '<option value="kemerovo">Кемерово</option><option value="moskva">Москва</option>';
  }
}

async function readSelection() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) return '';
    const [result] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => String(window.getSelection() || ''),
    });
    return String(result?.result || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  } catch {
    return '';
  }
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  search();
});

queryInput.addEventListener('input', updateOpenLink);
citySelect.addEventListener('change', () => {
  chrome.storage.local.set({ [CITY_KEY]: citySelect.value }).catch(() => {});
  updateOpenLink();
  if (queryInput.value.trim()) search();
});

(async () => {
  await loadCities();
  const selection = await readSelection();
  if (selection) {
    queryInput.value = selection;
    updateOpenLink();
    search();
  } else {
    updateOpenLink();
    queryInput.focus();
  }
})();
