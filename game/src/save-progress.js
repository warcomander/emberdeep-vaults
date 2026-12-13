// save-progress.js — localStorage best stars/score; game runs fully without it.

const KEY = 'emberdeep-vaults-save-v1';

export function loadSave() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return { best: parsed.best || {}, totalStars: parsed.totalStars || 0, bestScore: parsed.bestScore || 0 };
      }
    }
  } catch { /* private mode etc. — play without saving */ }
  return { best: {}, totalStars: 0, bestScore: 0 };
}

export function storeSave(save) {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* ignore */ }
}
