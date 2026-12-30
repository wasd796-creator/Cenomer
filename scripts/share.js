/**
 * Публичный доступ к локальному Ценомеру через Cloudflare Quick Tunnel.
 * Запуск: node scripts/share.js (поднимает сервер при необходимости и печатает ссылку).
 * Остановка: node scripts/share.js --stop.
 */
import fs from 'node:fs';
import https from 'node:https';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { checkServerIdentity } from 'node:tls';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT) || 3210;
const LOCAL_URL = `http://127.0.0.1:${PORT}`;
const STATE_DIR = path.join(process.env.LOCALAPPDATA || ROOT, 'Cenomer');
const PID_FILE = path.join(STATE_DIR, 'public-tunnel.pid');
const URL_FILE = path.join(STATE_DIR, 'public-url.txt');
const LOG_FILE = path.join(STATE_DIR, 'public-tunnel.log');
const SERVER_LOG = path.join(STATE_DIR, 'server-public.log');
const CLOUDFLARED_CANDIDATES = [
  path.join(ROOT, 'cloudflared.exe'),
  path.join(STATE_DIR, 'cloudflared.exe'),
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function readFileSafe(file) {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch {
    return '';
  }
}

function isAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === 'EPERM';
  }
}

function processName(pid) {
  const result = spawnSync('tasklist', ['/FI', `PID eq ${pid}`, '/FO', 'CSV', '/NH'], {
    encoding: 'utf8',
    windowsHide: true,
  });
  const first = String(result.stdout || '').split(/\r?\n/).find((line) => line.trim());
  return first?.match(/^"([^"]+)"/)?.[1]?.toLowerCase() || '';
}

async function healthy(baseUrl, timeoutMs) {
  try {
    const response = await fetch(`${baseUrl}/api/health`, { signal: AbortSignal.timeout(timeoutMs) });
    if (!response.ok) return false;
    const data = await response.json().catch(() => null);
    return Boolean(data?.ok && data?.app);
  } catch {
    return false;
  }
}

// Свежие имена *.trycloudflare.com локальный DNS может закэшировать как NXDOMAIN,
// поэтому публичную проверку делаем через DoH и прямое подключение к IP Cloudflare.
async function resolvePublic(hostname) {
  const endpoints = [
    `https://cloudflare-dns.com/dns-query?name=${hostname}&type=A`,
    `https://dns.google/resolve?name=${hostname}&type=A`,
  ];
  for (const endpoint of endpoints) {
    try {
      const response = await fetch(endpoint, {
        headers: { accept: 'application/dns-json' },
        signal: AbortSignal.timeout(6000),
      });
      if (!response.ok) continue;
      const data = await response.json();
      const answer = (data.Answer || []).find((item) => item.type === 1 && /^\d+\.\d+\.\d+\.\d+$/.test(item.data));
      if (answer) return answer.data;
    } catch {}
  }
  return null;
}

function requestHealth(ip, hostname, timeoutMs) {
  return new Promise((resolve) => {
    const request = https.request(
      {
        host: ip,
        servername: hostname,
        checkServerIdentity: (_host, cert) => checkServerIdentity(hostname, cert),
        path: '/api/health',
        method: 'GET',
        headers: { Host: hostname, 'Accept-Encoding': 'identity' },
        timeout: timeoutMs,
      },
      (response) => {
        let body = '';
        response.setEncoding('utf8');
        response.on('data', (chunk) => {
          body += chunk;
          if (body.length > 8192) request.destroy();
        });
        response.on('end', () => {
          if (response.statusCode !== 200) return resolve(false);
          try {
            const data = JSON.parse(body);
            resolve(Boolean(data?.ok && data?.app));
          } catch {
            resolve(false);
          }
        });
      },
    );
    request.on('timeout', () => {
      request.destroy();
      resolve(false);
    });
    request.on('error', () => resolve(false));
    request.end();
  });
}

async function publicHealthy(baseUrl, timeoutMs) {
  const hostname = new URL(baseUrl).hostname;
  const ip = await resolvePublic(hostname);
  if (!ip) return false;
  return requestHealth(ip, hostname, timeoutMs);
}

async function ensureServer() {
  if (await healthy(LOCAL_URL, 1500)) return;
  fs.mkdirSync(STATE_DIR, { recursive: true });
  const logFd = fs.openSync(SERVER_LOG, 'a');
  const child = spawn(process.execPath, ['server.js'], {
    cwd: ROOT,
    env: process.env,
    detached: true,
    windowsHide: true,
    stdio: ['ignore', logFd, logFd],
  });
  child.unref();
  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    await sleep(400);
    if (await healthy(LOCAL_URL, 1500)) {
      console.log('Локальный сервер Ценомер запущен.');
      return;
    }
  }
  throw new Error('Локальный сервер не запустился за 30 секунд. Запустите start.bat и повторите.');
}

function findCloudflared() {
  const found = CLOUDFLARED_CANDIDATES.find((file) => fs.existsSync(file));
  if (!found) {
    throw new Error('Не найден cloudflared.exe рядом с программой. Переустановите папку Ценомер целиком.');
  }
  return found;
}

function tailLog(file, limit = 1200) {
  return readFileSafe(file).trim().slice(-limit);
}

async function stopTunnel() {
  const pid = Number(readFileSafe(PID_FILE).trim());
  let stopped = false;
  if (Number.isInteger(pid) && pid > 0 && isAlive(pid) && processName(pid) === 'cloudflared.exe') {
    try {
      process.kill(pid);
      stopped = true;
    } catch {
      stopped = false;
    }
    for (let i = 0; i < 20 && isAlive(pid); i += 1) await sleep(100);
    if (isAlive(pid)) spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { windowsHide: true });
  }
  fs.rmSync(PID_FILE, { force: true });
  fs.rmSync(URL_FILE, { force: true });
  console.log(stopped ? 'Публичный доступ закрыт.' : 'Публичный доступ не был запущен.');
}

function existingTunnel() {
  const url = readFileSafe(URL_FILE).trim();
  const pid = Number(readFileSafe(PID_FILE).trim());
  if (!/^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/.test(url)) return null;
  if (!Number.isInteger(pid) || pid <= 0 || !isAlive(pid) || processName(pid) !== 'cloudflared.exe') return null;
  return { url, pid };
}

async function startTunnel() {
  await ensureServer();
  const existing = existingTunnel();
  if (existing) {
    if (await publicHealthy(existing.url, 8000)) return { url: existing.url, reused: true };
    await stopTunnel();
  }

  const cloudflared = findCloudflared();
  fs.mkdirSync(STATE_DIR, { recursive: true });
  fs.rmSync(URL_FILE, { force: true });
  fs.rmSync(PID_FILE, { force: true });
  const logFd = fs.openSync(LOG_FILE, 'w');
  const child = spawn(cloudflared, ['tunnel', '--no-autoupdate', '--url', LOCAL_URL], {
    cwd: STATE_DIR,
    detached: true,
    windowsHide: true,
    stdio: ['ignore', logFd, logFd],
  });
  child.unref();

  let url = null;
  const deadline = Date.now() + 45000;
  while (Date.now() < deadline) {
    await sleep(300);
    const match = readFileSafe(LOG_FILE).match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/);
    if (match) {
      url = match[0];
      break;
    }
    if (child.exitCode !== null) break;
  }
  if (!url) {
    if (isAlive(child.pid)) {
      try {
        process.kill(child.pid);
      } catch {}
    }
    const tail = tailLog(LOG_FILE);
    throw new Error(`Cloudflare не выдал ссылку за 45 секунд.${tail ? `\n${tail}` : ''}`);
  }

  fs.writeFileSync(PID_FILE, String(child.pid));
  fs.writeFileSync(URL_FILE, url);
  let ready = false;
  const checkUntil = Date.now() + 30000;
  while (Date.now() < checkUntil) {
    if (await publicHealthy(url, 7000)) {
      ready = true;
      break;
    }
    if (!isAlive(child.pid)) break;
    await sleep(700);
  }
  if (!ready) {
    await stopTunnel();
    const tail = tailLog(LOG_FILE);
    throw new Error(`Ссылка ${url} не открылась за 30 секунд.${tail ? `\n${tail}` : ''}`);
  }
  return { url, reused: false };
}

async function main() {
  if (process.argv.includes('--stop')) {
    await stopTunnel();
    return;
  }
  console.log('Готовлю публичную ссылку (обычно 10–30 секунд)…');
  const { url, reused } = await startTunnel();
  // clip.exe получает URL через stdin, поэтому кириллица в пути и кавычки не мешают.
  spawnSync('clip', [], { input: url, windowsHide: true });

  console.log('');
  console.log(reused ? 'Публичный доступ уже открыт. Ссылка для друзей:' : 'Публичный доступ открыт. Ссылка для друзей:');
  console.log(`  ${url}`);
  console.log('');
  console.log('Ссылка скопирована в буфер обмена — вставьте её в чат или мессенджер.');
  console.log('Друзьям нужен только браузер и интернет; компьютер должен быть включён.');
  console.log('Закрыть доступ: «Закрыть доступ.bat» (или «Остановить Ценомер.bat»).');
}

main().catch((error) => {
  console.error(`\nНе удалось открыть публичный доступ: ${error?.message || error}`);
  process.exitCode = 1;
});
