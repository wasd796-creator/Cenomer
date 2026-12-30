/**
 * Обновляет кэш запущенного сервера Ценомер: каталог без запроса и популярные запросы.
 *
 * Использование:
 *   npm run refresh
 *   npm run refresh -- молоко колбаса сыр
 *   set PORT=3211 && npm run refresh
 *
 * Сервер должен быть уже запущен (start.bat или npm start).
 */
import { POPULAR_QUERIES, PORT, APP_NAME } from '../src/config.js';

const base = (process.env.APP_URL || `http://localhost:${process.env.PORT || PORT}`).replace(/\/+$/, '');
const queries = process.argv.slice(2).map((value) => value.trim()).filter(Boolean);
// По умолчанию обновляем и каталог без запроса, и популярные запросы.
const targets = queries.length ? queries : ['', ...POPULAR_QUERIES];

async function checkServer() {
  try {
    const response = await fetch(`${base}/api/health`, { signal: AbortSignal.timeout(4000) });
    return response.ok;
  } catch {
    return false;
  }
}

async function refreshOne(query) {
  const startedAt = Date.now();
  const response = await fetch(`${base}/api/search?q=${encodeURIComponent(query)}&fresh=1`, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(90000),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(data?.error || `HTTP ${response.status}`);
  }
  const failed = data.sources.filter((source) => source.status === 'error').map((source) => source.name);
  return {
    ms: Date.now() - startedAt,
    products: data.products.length,
    offers: data.stats?.offers ?? 0,
    shops: data.stats?.shops ?? 0,
    minPrice: data.stats?.minPrice,
    warnings: (data.errors || []).length + (failed.length ? failed.length : 0),
    failed,
  };
}

console.log(`\n${APP_NAME} · обновление кэша ${base}`);
if (!(await checkServer())) {
  console.error('Сервер не отвечает. Сначала запустите start.bat или npm start, затем повторите refresh.');
  process.exit(1);
}

let failures = 0;
for (const query of targets) {
  try {
    const row = await refreshOne(query);
    console.log(
      `  ${query ? `«${query}»` : 'каталог'} — ${row.products} тов. / ${row.offers} предл. / ${row.shops} маг. за ${(row.ms / 1000).toFixed(1)} с`
      + `${row.failed.length ? ` · ошибки: ${row.failed.join(', ')}` : ''}`,
    );
  } catch (error) {
    failures += 1;
    console.error(`  ${query ? `«${query}»` : 'каталог'} — ошибка: ${error.message}`);
  }
}
console.log(failures ? `\nГотово с ошибками: ${failures} из ${targets.length}.\n` : `\nКэш обновлён: ${targets.length} запрос(ов).\n`);
process.exit(failures ? 1 : 0);
