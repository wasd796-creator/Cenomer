import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

// Хранилище работает в двух режимах: Netlify Blobs (в функциях Netlify) и файлы в ~/.cenomer (локальный сервер).
const stores = new Map();

function dataDir() {
  return process.env.CENOMER_DATA_DIR || path.join(os.homedir(), '.cenomer');
}

function localFile(name, key) {
  const safeName = String(name).replace(/[^a-z0-9._-]/gi, '_');
  const safeKey = String(key).replace(/[^a-z0-9._-]/gi, '_');
  return path.join(dataDir(), safeName, safeKey);
}

function onNetlify() {
  return Boolean(process.env.NETLIFY_BLOBS_CONTEXT || process.env.AWS_LAMBDA_FUNCTION_NAME);
}

async function createStore(name) {
  if (onNetlify()) {
    const { getStore } = await import('@netlify/blobs');
    const store = getStore({ name });
    return {
      async getText(key) {
        return store.get(key, { type: 'text' });
      },
      async setText(key, text) {
        await store.set(key, text);
      },
      async getBytes(key) {
        try {
          const data = await store.get(key, { type: 'arrayBuffer' });
          return data ? new Uint8Array(data) : null;
        } catch (error) {
          if (error?.status === 404) return null;
          throw error;
        }
      },
      async setBytes(key, bytes) {
        await store.set(key, bytes);
      },
    };
  }
  return {
    async getText(key) {
      try {
        return await fs.readFile(localFile(name, key), 'utf8');
      } catch (error) {
        if (error.code === 'ENOENT') return null;
        throw error;
      }
    },
    async setText(key, text) {
      const file = localFile(name, key);
      await fs.mkdir(path.dirname(file), { recursive: true });
      await fs.writeFile(file, text, 'utf8');
    },
    async getBytes(key) {
      try {
        return new Uint8Array(await fs.readFile(localFile(name, key)));
      } catch (error) {
        if (error.code === 'ENOENT') return null;
        throw error;
      }
    },
    async setBytes(key, bytes) {
      const file = localFile(name, key);
      await fs.mkdir(path.dirname(file), { recursive: true });
      await fs.writeFile(file, bytes);
    },
  };
}

/** Асинхронное key-value хранилище: getText/setText и getBytes/setBytes. */
export async function getStore(name) {
  if (!stores.has(name)) stores.set(name, createStore(name));
  return stores.get(name);
}
