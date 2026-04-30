"use strict";
/* ============================================================
   WebGL Particle Engine — Hand-written 100% native
   ============================================================ */
const ParticleEngine = (() => {
  let gl = null, canvas = null, program = null;
  let posBuffer = null, colorBuffer = null, sizeBuffer = null;
  let particles = [];
  let config = { ...DEFAULT_PARTICLE };
  let camera = { ...DEFAULT_CAMERA };
  let running = false;
  let lastTime = 0;
  let canvasW = 0, canvasH = 0;
  let mouseState = { x: 0, y: 0, active: false };
  let emitAccum = 0;
  let fallback2D = false;
  let ctx2d = null;

  const VS = `
    attribute vec2 aPos;
    attribute vec4 aColor;
    attribute float aSize;
    uniform vec2 uResolution;
    varying vec4 vColor;
    void main() {
      vec2 clip = (aPos / uResolution) * 2.0 - 1.0;
      clip.y = -clip.y;
      gl_Position = vec4(clip, 0.0, 1.0);
      gl_PointSize = aSize;
      vColor = aColor;
    }
  `;
  const FS = `
    precision mediump float;
    varying vec4 vColor;
    void main() {
      vec2 c = gl_PointCoord - 0.5;
      float d = length(c);
      if (d > 0.5) discard;
      float alpha = vColor.a * (1.0 - smoothstep(0.3, 0.5, d));
      gl_FragColor = vec4(vColor.rgb, alpha);
    }
  `;

  function createShader(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.error('Shader error:', gl.getShaderInfoLog(s));
      gl.deleteShader(s);
      return null;
    }
    return s;
  }

  function initProgram() {
    const vs = createShader(gl.VERTEX_SHADER, VS);
    const fs = createShader(gl.FRAGMENT_SHADER, FS);
    if (!vs || !fs) return false;
    program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error('Program link error:', gl.getProgramInfoLog(program));
      return false;
    }
    gl.useProgram(program);
    posBuffer = gl.createBuffer();
    colorBuffer = gl.createBuffer();
    sizeBuffer = gl.createBuffer();
    return true;
  }

  function createParticle(x, y, cfg) {
    const ang = Utils.deg2rad(cfg.direction + (Math.random() - 0.5) * cfg.spread);
    const spd = cfg.speed * (0.5 + Math.random() * 0.5);
    const life = cfg.lifetime * (0.5 + Math.random() * 0.5);
    const col = cfg.colors[Math.floor(Math.random() * cfg.colors.length)];
    const rgb = Utils.hexToRgb(col);
    const sz = cfg.minSize + Math.random() * (cfg.maxSize - cfg.minSize);
    return {
      x, y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      life, maxLife: life,
      r: rgb.r / 255, g: rgb.g / 255, b: rgb.b / 255,
      alpha: cfg.maxAlpha,
      maxAlpha: cfg.minAlpha + Math.random() * (cfg.maxAlpha - cfg.minAlpha),
      size: sz
    };
  }

  function emitParticles(dt) {
    emitAccum += dt;
    const interval = 1000 / config.emitRate;
    while (emitAccum >= interval) {
      emitAccum -= interval;
      if (particles.length < config.count) {
        particles.push(createParticle(canvasW / 2, canvasH / 2, config));
      }
    }
    if (particles.length < config.count && config.emitRate > 0) {
      const needed = Math.min(5, config.count - particles.length);
      for (let i = 0; i < needed; i++) {
        particles.push(createParticle(canvasW / 2, canvasH / 2, config));
      }
    }
  }

  function updateParticlesCPU(dt) {
    const dtSec = dt / 1000;
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.vy += config.gravity * dtSec * 100;
      p.vx += config.wind * dtSec * 50;
      p.vx *= config.friction;
      p.vy *= config.friction;
      if (mouseState.active) {
        const dx = mouseState.x - p.x;
        const dy = mouseState.y - p.y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        if (dist < 200) {
          const force = (config.attraction || config.repulsion || 0) * dtSec * 50 / dist;
          const dir = config.attraction > 0 ? 1 : -1;
          p.vx += dx * force * dir;
          p.vy += dy * force * dir;
        }
      }
      p.x += p.vx * dtSec;
      p.y += p.vy * dtSec;
      p.life -= dt;
      p.alpha = Math.max(0, p.life / p.maxLife) * p.maxAlpha;
      if (config.bounce > 0) {
        if (p.y > canvasH) { p.y = canvasH; p.vy *= -config.bounce; }
        if (p.y < 0) { p.y = 0; p.vy *= -config.bounce; }
        if (p.x > canvasW) { p.x = canvasW; p.vx *= -config.bounce; }
        if (p.x < 0) { p.x = 0; p.vx *= -config.bounce; }
      }
      if (p.life <= 0) particles.splice(i, 1);
    }
  }

  function renderGL() {
    const n = particles.length;
    if (n === 0) return;
    const positions = new Float32Array(n * 2);
    const colors = new Float32Array(n * 4);
    const sizes = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const p = particles[i];
      positions[i * 2] = p.x;
      positions[i * 2 + 1] = p.y;
      colors[i * 4] = p.r;
      colors[i * 4 + 1] = p.g;
      colors[i * 4 + 2] = p.b;
      colors[i * 4 + 3] = p.alpha;
      sizes[i] = p.size * (canvasW / 800);
    }
    gl.viewport(0, 0, canvasW, canvasH);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    const aPos = gl.getAttribLocation(program, 'aPos');
    const aColor = gl.getAttribLocation(program, 'aColor');
    const aSize = gl.getAttribLocation(program, 'aSize');
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, positions, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, colorBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, colors, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(aColor);
    gl.vertexAttribPointer(aColor, 4, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, sizeBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, sizes, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(aSize);
    gl.vertexAttribPointer(aSize, 1, gl.FLOAT, false, 0, 0);
    const uRes = gl.getUniformLocation(program, 'uResolution');
    gl.uniform2f(uRes, canvasW, canvasH);
    gl.drawArrays(gl.POINTS, 0, n);
  }

  function renderFallback2D() {
    if (!ctx2d) return;
    ctx2d.clearRect(0, 0, canvasW, canvasH);
    for (const p of particles) {
      ctx2d.globalAlpha = p.alpha;
      ctx2d.fillStyle = Utils.rgba(Math.round(p.r*255), Math.round(p.g*255), Math.round(p.b*255), 1);
      ctx2d.beginPath();
      ctx2d.arc(p.x, p.y, p.size * (canvasW/800), 0, Math.PI * 2);
      ctx2d.fill();
    }
    ctx2d.globalAlpha = 1;
  }

  function loop(timestamp) {
    if (!running) return;
    const dt = lastTime ? Math.min(timestamp - lastTime, 50) : 16;
    lastTime = timestamp;
    emitParticles(dt);
    if (Workers.isReady()) {
      Workers.postPhysics({ type: 'step', dt });
    } else {
      updateParticlesCPU(dt);
      renderFrame();
    }
    EventBus.emit('particle:count', particles.length);
    requestAnimationFrame(loop);
  }

  function renderFrame() {
    if (fallback2D) { renderFallback2D(); } else if (gl) { renderGL(); }
  }

  EventBus.on('physics:result', data => {
    if (data.type === 'step') {
      particles = data.particles;
      renderFrame();
    }
  });

  return {
    init(canvasEl, glCanvasEl) {
      canvas = glCanvasEl;
      canvasW = canvasEl.width;
      canvasH = canvasEl.height;
      canvas.width = canvasW;
      canvas.height = canvasH;
      try {
        gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: false, antialias: true });
        if (!gl) gl = canvas.getContext('experimental-webgl', { alpha: true });
      } catch(e) {}
      if (gl) {
        fallback2D = false;
        initProgram();
      } else {
        fallback2D = true;
        ctx2d = canvas.getContext('2d');
        console.warn('WebGL unavailable, using 2D fallback');
      }
      EventBus.on('particle:config', cfg => { Object.assign(config, cfg); Workers.postPhysics({ type: 'config', config }); });
    },
    start() {
      if (running) return;
      running = true;
      lastTime = 0;
      emitAccum = 0;
      particles = [];
      const st = StateManager.get();
      if (st.particles.length) Object.assign(config, st.particles[0]);
      requestAnimationFrame(loop);
      EventBus.emit('particle:start');
    },
    stop() { running = false; particles = []; renderFrame(); EventBus.emit('particle:stop'); },
    isRunning: () => running,
    resize(w, h) { canvasW = w; canvasH = h; if (canvas) { canvas.width = w; canvas.height = h; } },
    setConfig(cfg) { Object.assign(config, cfg); },
    getConfig: () => ({ ...config }),
    setCamera(c) { Object.assign(camera, c); },
    setMouse(x, y, active) { mouseState = { x, y, active }; Workers.postPhysics({ type: 'mouse', x, y, active }); },
    getParticleCount: () => particles.length,
    spawnBurst(x, y, count = 100) {
      for (let i = 0; i < count; i++) {
        if (particles.length < config.count + count) {
          particles.push(createParticle(x, y, { ...config, spread: 360, direction: 0 }));
        }
      }
    },
    renderFrame
  };
})();
