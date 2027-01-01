/* Сравнение цен двух городов: таблица разницы по одинаковым товарам. */

const form = document.getElementById('compareForm');
const cityASelect = document.getElementById('cityA');
const cityBSelect = document.getElementById('cityB');
const queryInput = document.getElementById('compareQuery');
const statusEl = document.getElementById('compareStatus');
const resultEl = document.getElementById('compareResult');
const submitBtn = document.getElementById('compareSubmit');

const moneyFormatter = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const MAX_ROWS = 300;

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

function money(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return '—';
  return `${moneyFormatter.format(number).replace(/\s/g, '\u00A0')}\u00A0₽`;
}

function plural(n, one, few, many) {
  const abs = Math.abs(Number(n)) % 100;
  const last = abs % 10;
  if (abs > 10 && abs < 20) return many;
  if (last > 1 && last < 5) return few;
  if (last === 1) return one;
  return many;
}

function fillCities(meta) {
  const regions = Array.isArray(meta.regions) && meta.regions.length
    ? meta.regions
    : [{ id: '', name: 'Города', cities: meta.cities || [] }];
  const options = regions.map((region) => {
    const cities = (region.cities || []).map((city) => `<option value="${esc(city.id)}">${esc(city.name)}</option>`).join('');
    return cities ? `<optgroup label="${esc(region.name)}">${cities}</optgroup>` : '';
  }).join('');
  cityASelect.innerHTML = options;
  cityBSelect.innerHTML = options;

  const params = new URLSearchParams(window.location.search);
  const pick = (select, wanted, fallback) => {
    const ids = [...select.options].map((option) => option.value);
    select.value = ids.includes(wanted) ? wanted : (ids.includes(fallback) ? fallback : ids[0] || '');
  };
  pick(cityASelect, params.get('a') || 'kemerovo', 'kemerovo');
  pick(cityBSelect, params.get('b') || 'moskva', 'moskva');
  queryInput.value = (params.get('q') || 'молоко').replace(/\s+/g, ' ').trim().slice(0, 80);
}

function renderRows(data) {
  const rows = Array.isArray(data.rows) ? data.rows : [];
  const nameA = data.cityA.name;
  const nameB = data.cityB.name;
  if (!rows.length) {
    statusEl.textContent = `Совпадающих товаров по запросу «${data.query}» не нашлось (в городе ${nameA}: ${data.found.a}, в городе ${nameB}: ${data.found.b}). Попробуйте другой запрос — например, «молоко», «сыр», «яйца» или «хлеб».`;
    resultEl.innerHTML = '';
    return;
  }
  const cheaperA = rows.filter((row) => row.cheaper === 'a').length;
  const cheaperB = rows.filter((row) => row.cheaper === 'b').length;
  const same = rows.length - cheaperA - cheaperB;
  const shown = rows.slice(0, MAX_ROWS);
  statusEl.textContent = `Запрос «${data.query}»: совпало ${rows.length} ${plural(rows.length, 'товар', 'товара', 'товаров')} · в городе ${nameA} найдено ${data.found.a}, в городе ${nameB} — ${data.found.b}.`;

  const table = shown.map((row) => {
    const diffText = row.diff === 0
      ? 'одинаково'
      : `${money(Math.abs(row.diff))} · ${Math.abs(row.diffPct)}%`;
    const diffClass = row.diff > 0 ? 'diff-up' : row.diff < 0 ? 'diff-down' : '';
    const diffTitle = row.diff > 0
      ? `В городе ${nameB} дороже на ${Math.abs(row.diffPct)}%`
      : row.diff < 0
        ? `В городе ${nameB} дешевле на ${Math.abs(row.diffPct)}%`
        : 'Цены одинаковые';
    return `<tr>
      <td><strong>${esc(row.name)}</strong>${row.weight ? `<br><span class="chart-note">${esc(row.weight)}</span>` : ''}</td>
      <td class="num${row.cheaper === 'a' ? ' is-cheaper' : ''}">${money(row.priceA)}</td>
      <td class="num${row.cheaper === 'b' ? ' is-cheaper' : ''}">${money(row.priceB)}</td>
      <td class="num ${diffClass}" title="${esc(diffTitle)}">${diffText}</td>
    </tr>`;
  }).join('');

  const errors = Array.isArray(data.errors) ? data.errors : [];
  resultEl.innerHTML = `
    <div class="compare-summary">
      <span class="compare-pill">Дешевле в городе ${esc(nameA)}: ${cheaperA}</span>
      <span class="compare-pill">Дешевле в городе ${esc(nameB)}: ${cheaperB}</span>
      <span class="compare-pill">Одинаковая цена: ${same}</span>
    </div>
    <div class="compare-table-wrap">
      <table class="compare-table">
        <thead>
          <tr>
            <th>Товар</th>
            <th class="num">${esc(nameA)}, мин. цена</th>
            <th class="num">${esc(nameB)}, мин. цена</th>
            <th class="num" title="Разница: цена города ${esc(nameB)} минус цена города ${esc(nameA)}">Разница (${esc(nameB)} − ${esc(nameA)})</th>
          </tr>
        </thead>
        <tbody>${table}</tbody>
      </table>
    </div>
    ${rows.length > shown.length ? `<p class="chart-note">Показаны первые ${shown.length} из ${rows.length} — уточните запрос, чтобы увидеть остальные.</p>` : ''}
    <p class="chart-caption">Сравниваются минимальные цены одинаковых товаров, найденных в обоих городах. Набор магазинов зависит от города; цены — на момент запроса (${esc(new Date(data.generatedAt).toLocaleString('ru-RU'))}).${errors.length ? ` Источники ответили с замечаниями: ${esc(errors.slice(0, 3).join('; '))}.` : ''}</p>`;
}

async function runCompare() {
  const a = cityASelect.value;
  const b = cityBSelect.value;
  const q = queryInput.value.replace(/\s+/g, ' ').trim().slice(0, 80);
  if (!a || !b) return;
  if (a === b) {
    statusEl.textContent = 'Выберите два разных города.';
    resultEl.innerHTML = '';
    return;
  }
  if (!q) {
    statusEl.textContent = 'Введите товар, например «молоко».';
    resultEl.innerHTML = '';
    queryInput.focus();
    return;
  }
  const params = new URLSearchParams({ q, a, b });
  try { window.history.replaceState(null, '', `${window.location.pathname}?${params.toString()}`); } catch { /* песочница */ }
  submitBtn.disabled = true;
  statusEl.textContent = 'Сравниваем цены в двух городах… Это может занять до 15 секунд.';
  resultEl.innerHTML = '';
  try {
    const response = await fetch(`/api/compare?${params.toString()}`, { headers: { Accept: 'application/json' } });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data) throw new Error(data?.error || `сервер ответил ${response.status}`);
    renderRows(data);
  } catch (error) {
    statusEl.textContent = `Не удалось сравнить: ${error?.message || 'ошибка сети'}`;
  } finally {
    submitBtn.disabled = false;
  }
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  runCompare();
});

fetch('/api/meta', { headers: { Accept: 'application/json' } })
  .then((response) => {
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
  })
  .then((meta) => {
    fillCities(meta);
    statusEl.textContent = '';
    runCompare();
  })
  .catch((error) => {
    statusEl.textContent = `Не удалось загрузить список городов: ${error?.message || 'ошибка сети'}`;
  });
