import http from 'node:http';
import { gzipSync } from 'node:zlib';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { APP_NAME, CITY, DEFAULT_CITY_ID, HOST, PORT, LIMITS } from './src/config.js';
import { searchAll, getMeta, getPriceHistory, compareCities } from './src/aggregator.js';
import {
  createAlert, deleteAlert, getAlertsPayload,
  botRegister, botGetAlerts, botLinkAlert, botUnlinkAlerts, botSetMuted, botReport,
} from './src/alerts.js';

// Локальный .env (ALERTS_API_KEY и т. п.): переменные окружения из системы имеют приоритет.
try { process.loadEnvFile(new URL('./.env', import.meta.url)); } catch { /* .env необязателен */ }

const BOT_HANDLERS = {
  '/api/bot/register': botRegister,
  '/api/bot/alerts': botGetAlerts,
  '/api/bot/link': botLinkAlert,
  '/api/bot/unlink': botUnlinkAlerts,
  '/api/bot/mute': botSetMuted,
  '/api/bot/report': botReport,
};

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.join(__dirname, 'public');
const PUBLIC_PREFIX = PUBLIC_DIR.endsWith(path.sep) ? PUBLIC_DIR : PUBLIC_DIR + path.sep;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

function sendJson(res, statusCode, payload) {
  const json = JSON.stringify(payload);
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Access-Control-Allow-Origin': '*',
  };
  // Большие ответы поиска (списки адресов магазинов) отдаём сжатыми, если клиент поддерживает gzip.
  if (json.length > 8192 && /\bgzip\b/i.test(String(res.req?.headers?.['accept-encoding'] || ''))) {
    const body = gzipSync(json);
    headers['Content-Encoding'] = 'gzip';
    headers['Vary'] = 'Accept-Encoding';
    res.writeHead(statusCode, headers);
    res.end(body);
    return;
  }
  res.writeHead(statusCode, headers);
  res.end(json);
}

/** JSON-тело запроса (не больше 16 КБ) для POST /api/alerts. */
function readJsonBody(req, maxBytes = 16 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(Object.assign(new Error('Слишком большой запрос'), { statusCode: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8').trim();
        resolve(text ? JSON.parse(text) : {});
      } catch {
        reject(Object.assign(new Error('Некорректный JSON в теле запроса'), { statusCode: 400 }));
      }
    });
    req.on('error', reject);
  });
}

const ALERT_RATE_LIMIT = { windowMs: 60 * 1000, max: Number(process.env.RATE_LIMIT_ALERTS) || 10 };

// --- Ограничения для публичного хостинга ---

// shortcut: кэш, лимиты и статусы источников живут в памяти процесса — при нескольких инстансах понадобится общий кэш/лимитер (Redis).
const rateBuckets = new Map();
let activeSearches = 0;

function clientIp(req) {
  if (process.env.TRUST_PROXY === '1') {
    const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
    if (forwarded) return forwarded;
  }
  return req.socket.remoteAddress || 'unknown';
}

/** Простой лимит запросов на IP (окно фиксированной длины). */
function allowRequest(req, res, scope, { windowMs, max }) {
  const now = Date.now();
  if (rateBuckets.size > 5000) {
    for (const [key, bucket] of rateBuckets) if (bucket.resetAt <= now) rateBuckets.delete(key);
  }
  const key = `${scope}|${clientIp(req)}`;
  let bucket = rateBuckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + windowMs };
    rateBuckets.set(key, bucket);
  }
  bucket.count += 1;
  if (bucket.count <= max) return true;
  const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
  res.writeHead(429, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Retry-After': String(retryAfter),
  });
  res.end(JSON.stringify({ error: `Слишком много запросов. Попробуйте через ${retryAfter} с.` }));
  return false;
}

const CSP = [
  "default-src 'self'",
  "img-src 'self' data: https:",
  "style-src 'self' 'unsafe-inline'",
  "script-src 'self'",
  "worker-src 'self'",
  "manifest-src 'self'",
  "connect-src 'self'",
  "font-src 'self' data:",
  "frame-src https://yandex.ru https://yandex.com",
  "frame-ancestors 'self'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

const gzipStaticCache = new Map();

async function serveStatic(req, res, pathname, method) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Некорректный путь');
    return;
  }
  const relative = decoded === '/' ? 'index.html' : decoded.replace(/^\/+/, '');
  const filePath = path.resolve(PUBLIC_DIR, relative);
  if (filePath !== PUBLIC_DIR && !filePath.startsWith(PUBLIC_PREFIX)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Доступ запрещён');
    return;
  }
  try {
    const stat = await fs.stat(filePath);
    if (!stat.isFile()) throw Object.assign(new Error('not a file'), { code: 'ENOENT' });
    const data = await fs.readFile(filePath);
    const ext = path.extname(filePath).toLowerCase();
    const headers = {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'X-Frame-Options': 'SAMEORIGIN',
      'Content-Security-Policy': CSP,
    };
    let body = data;
    const compressible = ['.html', '.css', '.js', '.mjs', '.json', '.webmanifest', '.svg', '.txt'].includes(ext);
    if (relative === 'sw.js') headers['Cache-Control'] = 'no-cache';
    if (compressible && data.length > 1024 && /\bgzip\b/i.test(String(req.headers['accept-encoding'] || ''))) {
      const cached = gzipStaticCache.get(filePath);
      if (cached && cached.mtimeMs === stat.mtimeMs) {
        body = cached.body;
      } else {
        body = gzipSync(data);
        gzipStaticCache.set(filePath, { mtimeMs: stat.mtimeMs, body });
      }
      headers['Content-Encoding'] = 'gzip';
      headers['Vary'] = 'Accept-Encoding';
    }
    headers['Content-Length'] = body.length;
    res.writeHead(200, headers);
    if (method === 'HEAD') res.end();
    else res.end(body);
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'EISDIR') {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Страница не найдена');
    } else {
      console.error('[static]', error);
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Внутренняя ошибка сервера');
    }
  }
}

const server = http.createServer(async (req, res) => {
  const startedAt = Date.now();
  let url;
  try {
    url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Некорректный запрос');
    return;
  }

  try {
    if (req.method === 'OPTIONS' && url.pathname.startsWith('/api/')) {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Accept',
        'Access-Control-Max-Age': '86400',
      });
      res.end();
      return;
    }

    if (url.pathname === '/api/health') {
      sendJson(res, 200, { ok: true, app: APP_NAME, city: CITY, time: new Date().toISOString() });
      return;
    }

    if (url.pathname === '/api/meta') {
      if (req.method !== 'GET') {
        sendJson(res, 405, { error: 'Метод не поддерживается' });
        return;
      }
      if (!allowRequest(req, res, 'meta', LIMITS.metaRateLimit)) return;
      sendJson(res, 200, getMeta(url.searchParams.get('city') || undefined));
      return;
    }

    if (url.pathname === '/api/search') {
      if (req.method !== 'GET') {
        sendJson(res, 405, { error: 'Метод не поддерживается' });
        return;
      }
      if (!allowRequest(req, res, 'search', LIMITS.searchRateLimit)) return;
      if (activeSearches >= LIMITS.maxActiveSearches) {
        sendJson(res, 503, { error: 'Сервер сейчас загружен — попробуйте через несколько секунд' });
        return;
      }
      const q = url.searchParams.get('q') || '';
      const fresh = url.searchParams.get('fresh') === '1';
      const city = url.searchParams.get('city') || undefined;
      activeSearches += 1;
      let result;
      try {
        result = await searchAll(q, { fresh, cityId: city });
      } finally {
        activeSearches -= 1;
      }
      sendJson(res, 200, result);
      return;
    }

    if (url.pathname === '/api/history') {
      if (req.method !== 'GET') {
        sendJson(res, 405, { error: 'Метод не поддерживается' });
        return;
      }
      if (!allowRequest(req, res, 'meta', LIMITS.metaRateLimit)) return;
      const payload = await getPriceHistory({
        query: url.searchParams.get('q') || '',
        productId: url.searchParams.get('product') || '',
        cityId: url.searchParams.get('city') || undefined,
        days: url.searchParams.get('days') || 30,
      });
      sendJson(res, 200, payload);
      return;
    }

    if (url.pathname === '/api/compare') {
      if (req.method !== 'GET') {
        sendJson(res, 405, { error: 'Метод не поддерживается' });
        return;
      }
      if (!allowRequest(req, res, 'meta', LIMITS.metaRateLimit)) return;
      const payload = await compareCities(
        url.searchParams.get('q') || '',
        url.searchParams.get('a') || undefined,
        url.searchParams.get('b') || 'moskva',
      );
      sendJson(res, 200, payload);
      return;
    }

    if (url.pathname === '/api/alerts') {
      if (req.method === 'GET') {
        if (!allowRequest(req, res, 'meta', LIMITS.metaRateLimit)) return;
        sendJson(res, 200, await getAlertsPayload(url.searchParams.get('ids') || ''));
        return;
      }
      if (req.method === 'POST') {
        if (!allowRequest(req, res, 'alerts', ALERT_RATE_LIMIT)) return;
        const payload = await createAlert(await readJsonBody(req));
        sendJson(res, 201, payload);
        return;
      }
      if (req.method === 'DELETE') {
        const payload = await deleteAlert(url.searchParams.get('id') || '');
        sendJson(res, 200, payload);
        return;
      }
      sendJson(res, 405, { error: 'Метод не поддерживается' });
      return;
    }

    if (url.pathname.startsWith('/api/bot/')) {
      const handler = BOT_HANDLERS[url.pathname];
      if (!handler) {
        sendJson(res, 404, { error: 'API-метод не найден' });
        return;
      }
      if (req.method !== 'POST') {
        sendJson(res, 405, { error: 'Метод не поддерживается' });
        return;
      }
      if (!allowRequest(req, res, 'bot', LIMITS.metaRateLimit)) return;
      sendJson(res, 200, await handler(await readJsonBody(req, 256 * 1024)));
      return;
    }

    if (url.pathname.startsWith('/api/')) {
      sendJson(res, 404, { error: 'API-метод не найден' });
      return;
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8', Allow: 'GET, HEAD' });
      res.end('Метод не поддерживается');
      return;
    }
    await serveStatic(req, res, url.pathname, req.method);
  } catch (error) {
    const status = Number(error?.statusCode) || 500;
    if (status >= 500) console.error('[api]', error);
    if (!res.headersSent) {
      sendJson(res, status, { error: error?.message || 'Внутренняя ошибка сервера' });
    } else {
      res.end();
    }
  } finally {
    if (url.pathname.startsWith('/api/') && url.pathname !== '/api/health') {
      const ms = Date.now() - startedAt;
      if (ms > 1500 || process.env.DEBUG === '1') console.log(`[http] ${req.method} ${url.pathname}${url.search} → ${res.statusCode} за ${ms} мс`);
    }
  }
});

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`Порт ${PORT} уже занят. Закройте другое приложение или запустите с другим портом: set PORT=3211 && start.bat`);
  } else {
    console.error('Ошибка сервера:', error);
  }
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  const shownHost = HOST === '0.0.0.0' || HOST === '::' ? 'localhost' : HOST;
  console.log(`\n  ${APP_NAME} — цены магазинов России`);
  console.log(`  Слушает ${HOST}:${PORT}`);
  console.log(`  Откройте в браузере: http://${shownHost}:${PORT}\n`);
  if (process.env.NO_WARMUP !== '1') {
    const started = Date.now();
    // Каталог города по умолчанию в фоне загружает справочники источников и кэширует первую страницу.
    searchAll('', { cityId: DEFAULT_CITY_ID }).then((result) => {
      console.log(`  Прогрев каталога завершён за ${((Date.now() - started) / 1000).toFixed(1)} с: ${result.products.length} товаров, предупреждений: ${result.errors.length}\n`);
    }).catch((error) => {
      console.log(`  Прогрев каталога не удался: ${error?.message || error}\n`);
    });
  }
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 800).unref();
  });
}
