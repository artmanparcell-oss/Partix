"use strict";
/* ============================================================
   Web Workers — Physics + Animation (inline Blob URLs)
   ============================================================ */
const Workers = (() => {
  let physicsWorker = null;
  let animWorker = null;
  let ready = false;

  const physicsCode = `
    let particles = [];
    let config = {};
    let running = false;
    let mouseX = 0, mouseY = 0, mouseActive = false;
    self.onmessage = function(e) {
      const d = e.data;
      if (d.type === 'init') { config = d.config || {}; }
      else if (d.type === 'particles') { particles = d.particles; }
      else if (d.type === 'mouse') { mouseX = d.x; mouseY = d.y; mouseActive = d.active; }
      else if (d.type === 'config') { config = Object.assign(config, d.config); }
      else if (d.type === 'step') { step(d.dt); }
    };
    function step(dt) {
      const dtSec = dt / 1000;
      const gravity = config.gravity || 0;
      const wind = config.wind || 0;
      const friction = config.friction || 0.98;
      const bounce = config.bounce || 0;
      const attract = config.attraction || 0;
      const repulse = config.repulsion || 0;
      const cw = config.width || 800;
      const ch = config.height || 600;
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (p.life <= 0) continue;
        p.vy += gravity * dtSec * 100;
        p.vx += wind * dtSec * 50;
        p.vx *= friction;
        p.vy *= friction;
        if (mouseActive) {
          const dx = mouseX - p.x;
          const dy = mouseY - p.y;
          const dist = Math.sqrt(dx * dx + dy * dy) || 1;
          if (dist < 200) {
            const force = attract || repulse;
            const dir = attract ? 1 : -1;
            const f = force * dir * dtSec * 50 / dist;
            p.vx += dx * f;
            p.vy += dy * f;
          }
        }
        p.x += p.vx * dtSec;
        p.y += p.vy * dtSec;
        p.life -= dt;
        p.alpha = Math.max(0, p.life / p.maxLife) * p.maxAlpha;
        if (p.y > ch) { p.y = ch; p.vy *= -bounce; }
        if (p.y < 0) { p.y = 0; p.vy *= -bounce; }
        if (p.x > cw) { p.x = cw; p.vx *= -bounce; }
        if (p.x < 0) { p.x = 0; p.vx *= -bounce; }
      }
      self.postMessage({ type: 'step', particles: particles });
    }
  `;

  const animCode = `
    let tracks = [];
    let currentTime = 0;
    let duration = 5000;
    self.onmessage = function(e) {
      const d = e.data;
      if (d.type === 'tracks') { tracks = d.tracks; duration = d.duration || 5000; }
      else if (d.type === 'seek') { currentTime = d.time; compute(); }
    };
    function compute() {
      const result = {};
      for (const trk of tracks) {
        if (!trk.keyframes || trk.keyframes.length < 2) continue;
        const sorted = trk.keyframes.slice().sort((a,b) => a.time - b.time);
        let val = sorted[0].value;
        for (let i = 0; i < sorted.length - 1; i++) {
          const kf0 = sorted[i], kf1 = sorted[i+1];
          if (currentTime >= kf0.time && currentTime <= kf1.time) {
            let t = (currentTime - kf0.time) / (kf1.time - kf0.time);
            const easing = kf1.easing || 'linear';
            t = applyEasing(t, easing);
            val = {};
            for (const k in kf0.value) {
              if (kf1.value[k] !== undefined) {
                val[k] = kf0.value[k] + (kf1.value[k] - kf0.value[k]) * t;
              } else {
                val[k] = kf0.value[k];
              }
            }
            break;
          }
        }
        if (currentTime >= sorted[sorted.length-1].time) val = sorted[sorted.length-1].value;
        result[trk.elementId] = val;
      }
      self.postMessage({ type: 'computed', values: result, time: currentTime });
    }
    function applyEasing(t, name) {
      switch(name) {
        case 'easeInQuad': return t*t;
        case 'easeOutQuad': return t*(2-t);
        case 'easeInOutQuad': return t<0.5?2*t*t:-1+(4-2*t)*t;
        case 'easeInCubic': return t*t*t;
        case 'easeOutCubic': return (--t)*t*t+1;
        case 'easeInOutCubic': return t<0.5?4*t*t*t:(t-1)*(2*t-2)*(2*t-2)+1;
        case 'easeOutBack': { const c=1.70158; return (t=t-1)*t*((c+1)*t+c)+1; }
        case 'easeOutElastic': return t===0?0:t===1?1:Math.pow(2,-10*t)*Math.sin((t-0.1)*5*Math.PI)+1;
        default: return t;
      }
    }
  `;

  function createWorker(code) {
    try {
      const blob = new Blob([code], { type: 'application/javascript' });
      return new Worker(URL.createObjectURL(blob));
    } catch(e) {
      console.warn('Web Worker creation failed, falling back to main thread:', e);
      return null;
    }
  }

  return {
    init() {
      physicsWorker = createWorker(physicsCode);
      animWorker = createWorker(animCode);
      ready = !!(physicsWorker && animWorker);
      if (physicsWorker) physicsWorker.onmessage = e => EventBus.emit('physics:result', e.data);
      if (animWorker) animWorker.onmessage = e => EventBus.emit('anim:result', e.data);
      return ready;
    },
    isReady: () => ready,
    postPhysics(msg) { if (physicsWorker) physicsWorker.postMessage(msg); },
    postAnim(msg) { if (animWorker) animWorker.postMessage(msg); },
    terminate() {
      if (physicsWorker) physicsWorker.terminate();
      if (animWorker) animWorker.terminate();
    }
  };
})();
