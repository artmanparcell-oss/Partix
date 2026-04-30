"use strict";
/* ============================================================
   ParticleFlow — Core Infrastructure
   ============================================================ */

// ---- EventBus ----
const EventBus = (() => {
  const listeners = {};
  return {
    on(evt, fn) { (listeners[evt] = listeners[evt] || []).push(fn); },
    off(evt, fn) { if (listeners[evt]) listeners[evt] = listeners[evt].filter(f => f !== fn); },
    emit(evt, ...args) { (listeners[evt] || []).forEach(fn => { try { fn(...args); } catch(e) { console.error(`EventBus[${evt}]:`, e); } }); }
  };
})();

// ---- Utils ----
const Utils = {
  uid: () => '_' + Math.random().toString(36).slice(2, 11),
  clamp: (v, lo, hi) => Math.max(lo, Math.min(hi, v)),
  lerp: (a, b, t) => a + (b - a) * t,
  deg2rad: d => d * Math.PI / 180,
  rad2deg: r => r * 180 / Math.PI,
  dist: (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1),
  formatTime(ms) {
    const s = ms / 1000;
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    const mil = Math.floor(ms % 1000);
    return `${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')}.${String(mil).padStart(3,'0')}`;
  },
  deepClone: obj => JSON.parse(JSON.stringify(obj)),
  throttle(fn, ms) { let last = 0; return (...a) => { const now = Date.now(); if (now - last >= ms) { last = now; fn(...a); } }; },
  debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; },
  rgba(r, g, b, a = 1) { return `rgba(${r},${g},${b},${a})`; },
  hexToRgb(hex) {
    hex = hex.replace('#', '');
    if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
    const n = parseInt(hex, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  },
  rgbToHex(r, g, b) { return '#' + [r, g, b].map(c => c.toString(16).padStart(2, '0')).join(''); },
  isDark() { return document.documentElement.getAttribute('data-theme') === 'dark'; }
};

// ---- Easing Functions ----
const Easing = {
  linear: t => t,
  easeInQuad: t => t * t,
  easeOutQuad: t => t * (2 - t),
  easeInOutQuad: t => t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t,
  easeInCubic: t => t * t * t,
  easeOutCubic: t => (--t) * t * t + 1,
  easeInOutCubic: t => t < 0.5 ? 4 * t * t * t : (t - 1) * (2 * t - 2) * (2 * t - 2) + 1,
  easeOutBack: t => { const c = 1.70158; return (t = t - 1) * t * ((c + 1) * t + c) + 1; },
  easeOutElastic: t => t === 0 ? 0 : t === 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t - 0.1) * 5 * Math.PI) + 1,
  easeOutBounce: t => { if (t < 1/2.75) return 7.5625*t*t; if (t < 2/2.75) return 7.5625*(t-=1.5/2.75)*t+.75; if (t < 2.5/2.75) return 7.5625*(t-=2.25/2.75)*t+.9375; return 7.5625*(t-=2.625/2.75)*t+.984375; }
};
const EASING_NAMES = Object.keys(Easing);

// ---- Default Config ----
const DEFAULT_PARTICLE = {
  count: 5000, size: 3, minSize: 0.5, maxSize: 8,
  colors: ['#6366F1', '#818CF8', '#22D3EE', '#10B981'],
  minAlpha: 0.2, maxAlpha: 1, shape: 'circle',
  lifetime: 3000, speed: 50, spread: 360, direction: 90,
  gravity: 0, wind: 0, friction: 0.98, bounce: 0,
  emitRate: 500, emitShape: 'point',
  attraction: 0, repulsion: 0
};
const DEFAULT_CAMERA = { x: 0, y: 0, z: 500, rotX: 0, rotY: 0, rotZ: 0, fov: 60, ortho: false };
