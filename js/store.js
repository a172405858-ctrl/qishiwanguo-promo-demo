/**
 * 本地持久化与跨标签页实时同步存储层
 * 使用 IndexedDB 存储配置与高清设计师换图（轻松支持几十 MB 高清 PNG/GIF，不会触发 localStorage 5MB 上限）
 * 同时支持加载同目录 ./config.json（未来部署到腾讯云后，只需把导出的配置保存为 config.json 即可上线）
 */

import { createDefaultConfig, migrateConfig } from './default-config.js';

const DB_NAME = 'KnightArcadePromoDB';
const DB_VERSION = 1;
const STORE_NAME = 'configs';
const RECORD_KEY = 'active_page_config';
const FALLBACK_LS_KEY = 'knight_arcade_promo_fallback_v1';
const CHANNEL_NAME = 'knight-arcade-promo-sync-v1';

let channel = null;
try {
  if (typeof BroadcastChannel !== 'undefined') {
    channel = new BroadcastChannel(CHANNEL_NAME);
  }
} catch (_) {
  channel = null;
}

function openDB() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet(key) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(key);
    req.onsuccess = () => resolve(req.result ?? null);
    req.onerror = () => reject(req.error);
  });
}

async function idbSet(key, value) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.put(value, key);
    req.onsuccess = () => resolve(true);
    req.onerror = () => reject(req.error);
  });
}

async function idbDelete(key) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.delete(key);
    req.onsuccess = () => resolve(true);
    req.onerror = () => reject(req.error);
  });
}

/** 深拷贝 */
export function cloneConfig(obj) {
  return JSON.parse(JSON.stringify(obj));
}

/** 尝试拉取线上发布的 ./config.json（如果存在） */
async function tryFetchPublishedConfig() {
  try {
    const res = await fetch(`./config.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return null;
    const data = await res.json();
    if (data && data.global && Array.isArray(data.sections)) {
      return data;
    }
  } catch (_) {
    // 本地 Demo 未生成 config.json 时安静忽略
  }
  return null;
}

/** 加载当前配置：优先本地装修缓存 -> 其次线上 config.json -> 最后内置默认演示数据 */
export async function loadConfig({ preferPublished = false } = {}) {
  if (preferPublished) {
    const pub = await tryFetchPublishedConfig();
    if (pub) return migrateConfig(pub);
  }

  try {
    const saved = await idbGet(RECORD_KEY);
    if (saved && saved.global && Array.isArray(saved.sections)) {
      return migrateConfig(saved);
    }
  } catch (_) {
    try {
      const raw = localStorage.getItem(FALLBACK_LS_KEY);
      if (raw) return migrateConfig(JSON.parse(raw));
    } catch (__) {
      // ignore
    }
  }

  const published = await tryFetchPublishedConfig();
  if (published) return migrateConfig(published);

  return createDefaultConfig();
}

/** 保存配置并通知其他打开的标签页热更新 */
export async function saveConfig(config) {
  const toSave = cloneConfig(config);
  toSave.updatedAt = new Date().toISOString();

  try {
    await idbSet(RECORD_KEY, toSave);
  } catch (_) {
    try {
      localStorage.setItem(FALLBACK_LS_KEY, JSON.stringify(toSave));
    } catch (err) {
      console.warn('本地存储空间不足，建议导出 JSON 配置包备份：', err);
    }
  }

  if (channel) {
    try {
      channel.postMessage({ type: 'CONFIG_UPDATED', updatedAt: toSave.updatedAt });
    } catch (_) {
      // ignore
    }
  }
  return toSave;
}

/** 恢复初始默认演示配置 */
export async function resetConfig() {
  try {
    await idbDelete(RECORD_KEY);
  } catch (_) {
    // ignore
  }
  try {
    localStorage.removeItem(FALLBACK_LS_KEY);
  } catch (_) {
    // ignore
  }
  const fresh = createDefaultConfig();
  if (channel) {
    try {
      channel.postMessage({ type: 'CONFIG_UPDATED', updatedAt: fresh.updatedAt });
    } catch (_) {
      // ignore
    }
  }
  return fresh;
}

/** 订阅跨标签页实时更新 */
export function subscribeConfigUpdates(callback) {
  if (!channel) return () => {};
  const handler = async (event) => {
    if (event?.data?.type === 'CONFIG_UPDATED') {
      const latest = await loadConfig();
      callback(latest);
    }
  };
  channel.addEventListener('message', handler);
  return () => channel.removeEventListener('message', handler);
}

/** 读取本地图片为 DataURL（若超大 JPG/PNG 则自动做无损感观的宽度限幅，GIF 保持原样不丢动效） */
export function readImageFile(file, { maxWidth = 1500, quality = 0.9 } = {}) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      reject(new Error('请选择有效的图片文件（JPG / PNG / WebP / GIF）'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('图片读取失败'));

    // GIF 动图和小于 400KB 的图片直接原样保留，防止丢失透明或帧动画
    if (file.type === 'image/gif' || file.size < 400 * 1024) {
      reader.onload = () => resolve(String(reader.result));
      reader.readAsDataURL(file);
      return;
    }

    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        if (img.width <= maxWidth) {
          resolve(String(reader.result));
          return;
        }
        const ratio = maxWidth / img.width;
        const canvas = document.createElement('canvas');
        canvas.width = maxWidth;
        canvas.height = Math.round(img.height * ratio);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const outType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        resolve(canvas.toDataURL(outType, quality));
      };
      img.onerror = () => resolve(String(reader.result));
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

/** 导出 JSON 配置文件（包含所有已上传的图片，方便备份或直接发给技术人员上传云端） */
export function downloadConfigJson(config, filename = 'knight-arcade-promo-config.json') {
  const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
