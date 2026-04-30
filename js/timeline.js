"use strict";
/* ============================================================
   Timeline — Multi-track keyframe animation system
   ============================================================ */
const Timeline = (() => {
  let canvas, ctx, wrapEl;
  let tracks = [];
  let currentTime = 0;
  let duration = 5000;
  let playing = false;
  let loopEnabled = false;
  let speed = 1.0;
  let lastFrameTime = 0;
  let timeScale = 0.05;
  let scrollX = 0;
  let draggingPlayhead = false;
  let selectedKeyframe = null;
  let draggingKeyframe = null;
  let dragKfStartX = 0, dragKfStartTime = 0;
  let trackHeight = 28;
  let headerH = 24;

  const COLORS = ['#6366F1', '#10B981', '#F59E0B', '#EF4444', '#22D3EE', '#EC4899', '#8B5CF6', '#14B8A6'];

  function pxPerMs() { return timeScale * 100; }

  function draw() {
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = Utils.isDark() ? '#0B0E1F' : '#F8FAFC';
    ctx.fillRect(0, 0, w, h);

    const trackAreaY = headerH;
    const trackCount = tracks.length;
    const totalH = trackCount * trackHeight + trackAreaY;

    // Time ruler
    ctx.fillStyle = Utils.isDark() ? '#111427' : '#FFFFFF';
    ctx.fillRect(0, 0, w, headerH);
    ctx.strokeStyle = Utils.isDark() ? '#1E2240' : '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, headerH); ctx.lineTo(w, headerH); ctx.stroke();

    const ppm = pxPerMs();
    let step = 100;
    if (ppm < 0.1) step = 5000;
    else if (ppm < 0.5) step = 1000;
    else if (ppm < 2) step = 500;
    else if (ppm < 5) step = 200;
    else if (ppm < 20) step = 100;
    else if (ppm < 50) step = 50;
    else step = 10;

    ctx.font = '10px ' + getComputedStyle(document.body).fontFamily;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let t = 0; t <= duration; t += step) {
      const x = (t * ppm) - scrollX;
      if (x < -20 || x > w + 20) continue;
      ctx.fillStyle = Utils.isDark() ? '#64748B' : '#94A3B8';
      ctx.fillText(Utils.formatTime(t), x, 4);
      ctx.strokeStyle = Utils.isDark() ? '#1E2240' : '#E2E8F0';
      ctx.beginPath(); ctx.moveTo(x, 14); ctx.lineTo(x, headerH); ctx.stroke();
      // Track grid lines
      ctx.strokeStyle = Utils.isDark() ? 'rgba(30,34,64,0.5)' : 'rgba(226,232,240,0.5)';
      ctx.beginPath(); ctx.moveTo(x, trackAreaY); ctx.lineTo(x, totalH); ctx.stroke();
    }

    // Draw tracks
    for (let i = 0; i < trackCount; i++) {
      const trk = tracks[i];
      const ty = trackAreaY + i * trackHeight;
      ctx.fillStyle = (i % 2 === 0) ? (Utils.isDark() ? '#111427' : '#FFFFFF') : (Utils.isDark() ? '#0D1025' : '#F8FAFC');
      ctx.fillRect(0, ty, w, trackHeight);
      ctx.strokeStyle = Utils.isDark() ? '#1E2240' : '#E2E8F0';
      ctx.beginPath(); ctx.moveTo(0, ty + trackHeight); ctx.lineTo(w, ty + trackHeight); ctx.stroke();

      // Keyframes
      const color = COLORS[i % COLORS.length];
      for (const kf of (trk.keyframes || [])) {
        const kx = (kf.time * ppm) - scrollX;
        if (kx < -10 || kx > w + 10) continue;
        const ky = ty + trackHeight / 2;
        ctx.save();
        ctx.translate(kx, ky);
        ctx.rotate(Math.PI / 4);
        const isSelected = selectedKeyframe && selectedKeyframe.trackId === trk.id && selectedKeyframe.kfTime === kf.time;
        ctx.fillStyle = isSelected ? '#fff' : color;
        ctx.strokeStyle = isSelected ? color : 'rgba(255,255,255,0.3)';
        ctx.lineWidth = isSelected ? 2 : 1;
        const sz = isSelected ? 7 : 6;
        ctx.fillRect(-sz / 2, -sz / 2, sz, sz);
        ctx.strokeRect(-sz / 2, -sz / 2, sz, sz);
        ctx.restore();
      }
    }

    // Playhead
    const phX = (currentTime * ppm) - scrollX;
    if (phX >= 0 && phX <= w) {
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(phX, 0); ctx.lineTo(phX, totalH); ctx.stroke();
      ctx.fillStyle = '#EF4444';
      ctx.beginPath(); ctx.moveTo(phX - 5, 0); ctx.lineTo(phX + 5, 0); ctx.lineTo(phX, 6); ctx.closePath(); ctx.fill();
    }

    // Duration marker
    const durX = (duration * ppm) - scrollX;
    if (durX > 0 && durX < w) {
      ctx.strokeStyle = 'rgba(239,68,68,0.3)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.moveTo(durX, 0); ctx.lineTo(durX, totalH); ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  function updateTrackHeaders() {
    const container = document.getElementById('tlTracks');
    let html = '<div class="trk-hdr" style="background:var(--bg-tertiary)"><span style="font-size:11px;color:var(--text-tertiary);padding-left:8px">Tracks</span></div>';
    tracks.forEach((trk, i) => {
      const color = COLORS[i % COLORS.length];
      html += `<div class="trk-hdr" data-track-id="${trk.id}">
        <div class="trk-color" style="background:${color}"></div>
        <span class="trk-name">${trk.name}</span>
        <div class="trk-acts">
          <button class="trk-ab" data-action="mute" title="静音">M</button>
          <button class="trk-ab" data-action="lock" title="锁定">L</button>
          <button class="trk-ab" data-action="del" title="删除">×</button>
        </div>
      </div>`;
    });
    container.innerHTML = html;
    container.querySelectorAll('.trk-ab[data-action="del"]').forEach(btn => {
      btn.onclick = e => {
        e.stopPropagation();
        const trkId = btn.closest('.trk-hdr').dataset.trackId;
        tracks = tracks.filter(t => t.id !== trkId);
        updateTrackHeaders();
        draw();
      };
    });
  }

  function onCanvasClick(e) {
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    if (my < headerH) {
      // Click on ruler — seek
      const t = ((mx + scrollX) / pxPerMs());
      currentTime = Utils.clamp(t, 0, duration);
      draw();
      EventBus.emit('timeline:seek', currentTime);
      return;
    }

    // Check keyframe hit
    for (let i = 0; i < tracks.length; i++) {
      const trk = tracks[i];
      const ty = headerH + i * trackHeight;
      for (const kf of (trk.keyframes || [])) {
        const kx = (kf.time * pxPerMs()) - scrollX;
        const ky = ty + trackHeight / 2;
        if (Math.abs(mx - kx) < 8 && Math.abs(my - ky) < 8) {
          selectedKeyframe = { trackId: trk.id, kfTime: kf.time };
          draw();
          return;
        }
      }
    }

    // Click on track area — add keyframe
    const t = ((mx + scrollX) / pxPerMs());
    const trackIdx = Math.floor((my - headerH) / trackHeight);
    if (trackIdx >= 0 && trackIdx < tracks.length && t >= 0 && t <= duration) {
      const trk = tracks[trackIdx];
      if (!trk.keyframes) trk.keyframes = [];
      const existing = trk.keyframes.find(k => Math.abs(k.time - t) < 5);
      if (!existing) {
        trk.keyframes.push({
          time: t,
          value: trk.defaultValue ? { ...trk.defaultValue } : { x: 0, y: 0, opacity: 1 },
          easing: 'easeInOutCubic'
        });
        trk.keyframes.sort((a, b) => a.time - b.time);
        draw();
        EventBus.emit('timeline:change', tracks);
      }
    }
  }

  let lastMouseDown = 0;
  function onCanvasMouseDown(e) {
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    lastMouseDown = Date.now();

    if (my < headerH) {
      draggingPlayhead = true;
      seekToPixel(mx);
      return;
    }

    // Check if dragging a keyframe
    for (let i = 0; i < tracks.length; i++) {
      const trk = tracks[i];
      const ty = headerH + i * trackHeight;
      for (const kf of (trk.keyframes || [])) {
        const kx = (kf.time * pxPerMs()) - scrollX;
        const ky = ty + trackHeight / 2;
        if (Math.abs(mx - kx) < 8 && Math.abs(my - ky) < 8) {
          draggingKeyframe = { trackId: trk.id, kfTime: kf.time };
          dragKfStartX = mx;
          dragKfStartTime = kf.time;
          selectedKeyframe = draggingKeyframe;
          return;
        }
      }
    }
  }

  function onCanvasMouseMove(e) {
    if (!draggingPlayhead && !draggingKeyframe) return;
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    if (draggingPlayhead) {
      seekToPixel(mx);
      return;
    }
    if (draggingKeyframe) {
      const dx = mx - dragKfStartX;
      const dt = dx / pxPerMs();
      const newTime = Utils.clamp(dragKfStartTime + dt, 0, duration);
      const trk = tracks.find(t => t.id === draggingKeyframe.trackId);
      if (trk) {
        const kf = trk.keyframes.find(k => k.time === draggingKeyframe.kfTime);
        if (kf) {
          kf.time = newTime;
          draggingKeyframe.kfTime = newTime;
          selectedKeyframe = draggingKeyframe;
          trk.keyframes.sort((a, b) => a.time - b.time);
          draw();
        }
      }
    }
  }

  function onCanvasMouseUp() {
    if (draggingPlayhead || draggingKeyframe) {
      EventBus.emit('timeline:change', tracks);
    }
    draggingPlayhead = false;
    draggingKeyframe = null;
  }

  function onCanvasWheel(e) {
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    if (e.ctrlKey || e.metaKey) {
      // Zoom
      const oldPPM = pxPerMs();
      const zoomFactor = e.deltaY > 0 ? 0.9 : 1.1;
      timeScale = Utils.clamp(timeScale * zoomFactor, 0.001, 2);
      // Keep the time under cursor stable
      const newPPM = pxPerMs();
      scrollX = (scrollX + mx) * (newPPM / oldPPM) - mx;
    } else {
      scrollX += e.deltaY * 2;
      scrollX = Math.max(0, scrollX);
    }
    draw();
  }

  function seekToPixel(px) {
    const t = ((px + scrollX) / pxPerMs());
    currentTime = Utils.clamp(t, 0, duration);
    draw();
    EventBus.emit('timeline:seek', currentTime);
  }

  function playLoop(timestamp) {
    if (!playing) return;
    if (lastFrameTime === 0) lastFrameTime = timestamp;
    const dt = (timestamp - lastFrameTime) * speed;
    lastFrameTime = timestamp;
    currentTime += dt;
    if (currentTime >= duration) {
      if (loopEnabled) { currentTime = 0; }
      else { currentTime = duration; playing = false; updatePlayButton(); }
    }
    draw();
    EventBus.emit('timeline:tick', currentTime);
    if (playing) requestAnimationFrame(playLoop);
  }

  function updatePlayButton() {
    const icon = document.getElementById('playIcon');
    if (playing) {
      icon.innerHTML = '<rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>';
    } else {
      icon.innerHTML = '<polygon points="5,3 19,12 5,21"/>';
    }
  }

  const speeds = [0.1, 0.25, 0.5, 0.75, 1.0, 1.5, 2.0, 3.0, 4.0];
  let speedIdx = 4;

  return {
    init() {
      canvas = document.getElementById('tlCanvas');
      ctx = canvas.getContext('2d');
      wrapEl = document.getElementById('tlCanvasWrap');
      this.resize();

      canvas.addEventListener('mousedown', onCanvasMouseDown);
      window.addEventListener('mousemove', onCanvasMouseMove);
      window.addEventListener('mouseup', onCanvasMouseUp);
      canvas.addEventListener('wheel', onCanvasWheel, { passive: false });

      // Controls
      document.getElementById('tlPlay').onclick = () => {
        playing = !playing;
        if (playing) { lastFrameTime = 0; requestAnimationFrame(playLoop); }
        updatePlayButton();
      };
      document.getElementById('tlStop').onclick = () => {
        playing = false; currentTime = 0; lastFrameTime = 0;
        updatePlayButton(); draw(); EventBus.emit('timeline:seek', 0);
      };
      document.getElementById('tlSkipBack').onclick = () => {
        currentTime = 0; draw(); EventBus.emit('timeline:seek', 0);
      };
      document.getElementById('tlSkipEnd').onclick = () => {
        currentTime = duration; draw(); EventBus.emit('timeline:seek', duration);
      };
      document.getElementById('tlLoop').onclick = () => {
        loopEnabled = !loopEnabled;
        document.getElementById('tlLoop').classList.toggle('active', loopEnabled);
      };
      document.getElementById('tlSpeed').onclick = () => {
        speedIdx = (speedIdx + 1) % speeds.length;
        speed = speeds[speedIdx];
        document.getElementById('tlSpeed').textContent = speed + 'x';
      };
      document.getElementById('tlDuration').onchange = e => {
        duration = parseInt(e.target.value) || 5000;
        draw();
      };

      // Timeline resize
      const resizeEl = document.getElementById('tlResize');
      let tlDragging = false, tlStartY = 0, tlStartH = 0;
      resizeEl.addEventListener('mousedown', e => {
        tlDragging = true; tlStartY = e.clientY;
        tlStartH = document.getElementById('timeline').offsetHeight;
        e.preventDefault();
      });
      window.addEventListener('mousemove', e => {
        if (!tlDragging) return;
        const newH = Utils.clamp(tlStartH - (e.clientY - tlStartY), 100, window.innerHeight * 0.6);
        document.getElementById('timeline').style.height = newH + 'px';
        this.resize();
      });
      window.addEventListener('mouseup', () => { tlDragging = false; });

      EventBus.on('state:change', s => {
        tracks = s.tracks || [];
        duration = s.duration || 5000;
        updateTrackHeaders();
        draw();
      });
    },
    resize() {
      canvas.width = wrapEl.clientWidth;
      canvas.height = wrapEl.clientHeight;
      draw();
    },
    addTrack(name, elementId, defaultValue) {
      const trk = {
        id: Utils.uid(), name, elementId,
        keyframes: [], muted: false, locked: false,
        defaultValue: defaultValue || { x: 0, y: 0, opacity: 1, rotation: 0 }
      };
      tracks.push(trk);
      StateManager.push(s => { s.tracks = Utils.deepClone(tracks); });
      updateTrackHeaders();
      draw();
      return trk;
    },
    addKeyframe(trackId, time, value, easing) {
      const trk = tracks.find(t => t.id === trackId);
      if (!trk) return;
      trk.keyframes.push({ time, value, easing: easing || 'easeInOutCubic' });
      trk.keyframes.sort((a, b) => a.time - b.time);
      StateManager.push(s => { s.tracks = Utils.deepClone(tracks); });
      draw();
    },
    play() { playing = true; lastFrameTime = 0; requestAnimationFrame(playLoop); updatePlayButton(); },
    pause() { playing = false; updatePlayButton(); },
    seek(t) { currentTime = Utils.clamp(t, 0, duration); draw(); },
    getTime: () => currentTime,
    getDuration: () => duration,
    isPlaying: () => playing,
    getTracks: () => tracks,
    seekToPixel
  };
})();
