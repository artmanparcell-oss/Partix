"use strict";
/* ============================================================
   Context Menu Handler
   ============================================================ */
EventBus.on('context:show', ({ x, y }) => {
  const menu = document.getElementById('ctxMenu');
  menu.style.left = x + 'px';
  menu.style.top = y + 'px';
  menu.classList.add('show');
  // Adjust position if off-screen
  const rect = menu.getBoundingClientRect();
  if (rect.right > window.innerWidth) menu.style.left = (x - rect.width) + 'px';
  if (rect.bottom > window.innerHeight) menu.style.top = (y - rect.height) + 'px';
});

/* ============================================================
   Main Initialization
   ============================================================ */
(async function init() {
  try {
    // Init Storage
    await Storage.init();

    // Init Web Workers
    Workers.init();

    // Init Canvas Editor
    const mainCanvas = document.getElementById('mainCanvas');
    CanvasEditor.init(mainCanvas);

    // Init WebGL Particle Engine
    const glCanvas = document.getElementById('glCanvas');
    const wrap = document.getElementById('canvasWrap');
    glCanvas.width = wrap.clientWidth;
    glCanvas.height = wrap.clientHeight;
    ParticleEngine.init(mainCanvas, glCanvas);

    // Init Timeline
    Timeline.init();

    // Init UI
    UI.init();

    // Resize handler
    const onResize = Utils.debounce(() => {
      CanvasEditor.resize();
      const w2 = document.getElementById('canvasWrap');
      const gl = document.getElementById('glCanvas');
      gl.width = w2.clientWidth;
      gl.height = w2.clientHeight;
      ParticleEngine.resize(w2.clientWidth, w2.clientHeight);
      Timeline.resize();
    }, 100);
    window.addEventListener('resize', onResize);

    // Context menu
    document.getElementById('canvasWrap').addEventListener('contextmenu', e => {
      e.preventDefault();
    });

    // Mouse interaction with particles
    EventBus.on('canvas:mouse', ({ x, y }) => {
      ParticleEngine.setMouse(x, y, true);
    });
    document.getElementById('mainCanvas').addEventListener('pointerdown', e => {
      if (e.button === 0) {
        const wp = { x: (e.offsetX / CanvasEditor.getZoom()), y: (e.offsetY / CanvasEditor.getZoom()) };
        // Check if clicking on empty space — burst particles
        const hit = CanvasEditor.getElements().length > 0;
        if (!hit) ParticleEngine.spawnBurst(wp.x, wp.y, 200);
      }
    });

    // Timeline tick → update element animations
    EventBus.on('timeline:tick', time => {
      const computed = {};
      const tracks = Timeline.getTracks();
      for (const trk of tracks) {
        if (!trk.keyframes || trk.keyframes.length < 2) continue;
        const sorted = trk.keyframes.slice().sort((a, b) => a.time - b.time);
        let val = { ...sorted[0].value };
        for (let i = 0; i < sorted.length - 1; i++) {
          const k0 = sorted[i], k1 = sorted[i + 1];
          if (time >= k0.time && time <= k1.time) {
            let t = (time - k0.time) / (k1.time - k0.time);
            const easing = k1.easing || 'linear';
            if (Easing[easing]) t = Easing[easing](t);
            val = {};
            for (const k in k0.value) {
              if (k1.value[k] !== undefined) val[k] = k0.value[k] + (k1.value[k] - k0.value[k]) * t;
              else val[k] = k0.value[k];
            }
            break;
          }
        }
        if (time >= sorted[sorted.length - 1].time) val = { ...sorted[sorted.length - 1].value };
        computed[trk.elementId] = val;
      }
      for (const [elId, vals] of Object.entries(computed)) {
        const update = {};
        if (vals.x !== undefined) update.x = vals.x;
        if (vals.y !== undefined) update.y = vals.y;
        if (vals.rotation !== undefined) update.rotation = vals.rotation;
        if (vals.opacity !== undefined) update.opacity = vals.opacity;
        if (vals.width !== undefined) update.width = vals.width;
        if (vals.height !== undefined) update.height = vals.height;
        CanvasEditor.updateElement(elId, update);
      }
    });

    // Skeleton hide
    setTimeout(() => {
      document.getElementById('loader').classList.add('hide');
      setTimeout(() => document.getElementById('loader').remove(), 600);
    }, 800);

    // Add default demo elements
    CanvasEditor.addElement('rect', { x: wrap.clientWidth / 2 - 100, y: wrap.clientHeight / 2, width: 200, height: 120, fill: '#6366F1', name: 'Rectangle 1' });
    CanvasEditor.addElement('circle', { x: wrap.clientWidth / 2 + 150, y: wrap.clientHeight / 2 - 30, width: 100, height: 100, fill: '#22D3EE', name: 'Circle 1' });
    CanvasEditor.addElement('star', { x: wrap.clientWidth / 2 - 250, y: wrap.clientHeight / 2 + 50, width: 80, height: 80, fill: '#F59E0B', name: 'Star 1' });
    CanvasEditor.addElement('text', { x: wrap.clientWidth / 2, y: wrap.clientHeight / 2 - 120, width: 300, height: 50, fill: '#F8FAFC', name: 'Title', text: 'ParticleFlow 编辑器', fontSize: 32 });

    // Add default timeline tracks
    const els = CanvasEditor.getElements();
    els.forEach(el => {
      Timeline.addTrack(el.name, el.id, { x: el.x, y: el.y, opacity: 1, rotation: 0 });
    });

    document.getElementById('stElem').textContent = els.length;
    console.log('ParticleFlow 初始化完成');
  } catch(e) {
    console.error('Init error:', e);
    document.getElementById('loader').innerHTML = '<div style="color:var(--danger);font-size:16px">初始化错误</div><div style="color:var(--text-tertiary);font-size:13px">' + e.message + '</div>';
  }
})();
