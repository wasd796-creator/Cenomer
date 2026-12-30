import { gzipSync } from 'node:zlib';
import { APP_NAME, CITY } from '../../src/config.js';
import { getMeta, searchAll } from '../../src/aggregator.js';

function json(req, status, payload) {
  const text = JSON.stringify(payload);
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  };
  // Большой ответ каталога сжимаем, чтобы уложиться в лимит ответа функции 6 МБ.
  if (text.length > 8192 && /\bgzip\b/i.test(req.headers.get('accept-encoding') || '')) {
    headers['Content-Encoding'] = 'gzip';
    headers['Vary'] = 'Accept-Encoding';
    return new Response(gzipSync(text), { status, headers });
  }
  return new Response(text, { status, headers });
}

export default async (req) => {
  const url = new URL(req.url);
  try {
    if (url.pathname === '/api/health') {
      return json(req, 200, { ok: true, app: APP_NAME, city: CITY, time: new Date().toISOString() });
    }
    if (url.pathname === '/api/meta') {
      return json(req, 200, getMeta(url.searchParams.get('city') || undefined));
    }
    if (url.pathname === '/api/search') {
      const q = url.searchParams.get('q') || '';
      const fresh = url.searchParams.get('fresh') === '1';
      const city = url.searchParams.get('city') || undefined;
      const result = await searchAll(q, { fresh, cityId: city });
      return json(req, 200, result);
    }
    return json(req, 404, { error: 'API-метод не найден' });
  } catch (error) {
    const status = Number(error?.statusCode) || 500;
    if (status >= 500) console.error('[api]', error);
    return json(req, status, { error: error?.message || 'Внутренняя ошибка сервера' });
  }
};

export const config = {
  path: '/api/*',
  method: 'GET',
};
