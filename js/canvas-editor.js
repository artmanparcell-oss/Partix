"use strict";
/* ============================================================
   Canvas Editor — Elements, transforms, selection
   ============================================================ */
const CanvasEditor = (() => {
  let canvas, ctx, w = 0, h = 0;
  let zoom = 1, panX = 0,panY = 0;
  let elements = [];
  let selectedId = null;
  let activeTool = 'select';
  let dragging = false, dragStartX = 0, dragStartY = 0, dragElStartX = 0, dragElStartY = 0;
  let resizing = false, resizeHandle = null, resizeStartW = 0, resizeStartH = 0;
  let rotating = false, rotateStart = 0, rotateElStart = 0;
  let panning = false, panStartX = 0, panStartY = 0, panStartPanX = 0, panStartPanY = 0;
  let clipboard = null;
  let showGrid = true;

  function screenToWorld(sx, sy) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (sx - rect.left - panX) / zoom,
      y: (sy - rect.top - panY) / zoom
    };
  }
  function worldToScreen(wx, wy) {
    return { x: wx * zoom + panX, y: wy * zoom + panY };
  }

  function createElement(type, opts = {}) {
    const base = {
      id: Utils.uid(), type, x: opts.x || w / 2 / zoom - panX / zoom,
      y: opts.y || h / 2 / zoom - panY / zoom,
      width: opts.width || 120, height: opts.height || 60,
      rotation: opts.rotation || 0, skewX: opts.skewX || 0, skewY: opts.skewY || 0,
      scaleX: 1, scaleY: 1, opacity: 1, locked: false, hidden: false,
      fill: opts.fill || '#6366F1', stroke: opts.stroke || 'transparent',
      strokeWidth: opts.strokeWidth || 0, name: opts.name || type.charAt(0).toUpperCase() + type.slice(1),
      fontSize: opts.fontSize || 24, fontFamily: opts.fontFamily || 'sans-serif',
      text: opts.text || 'Text', visible: true
    };
    if (type === 'particle') {
      Object.assign(base, { particleConfig: { ...DEFAULT_PARTICLE }, ...opts });
    }
    return base;
  }

  function getElementAt(wx, wy) {
    for (let i = elements.length - 1; i >= 0; i--) {
      const el = elements[i];
      if (el.hidden || el.locked) continue;
      const rad = Utils.deg2rad(el.rotation || 0);
      const cos = Math.cos(-rad), sin = Math.sin(-rad);
      const dx = wx - el.x, dy = wy - el.y;
      const lx = dx * cos - dy * sin;
      const ly = dx * sin + dy * cos;
      const hw = el.width / 2, hh = el.height / 2;
      if (lx >= -hw && lx <= hw && ly >= -hh && ly <= hh) return el;
    }
    return null;
  }

  function getHandleAt(wx, wy) {
    if (!selectedId) return null;
    const el = elements.find(e => e.id === selectedId);
    if (!el) return null;
    const rad = Utils.deg2rad(el.rotation || 0);
    const cos = Math.cos(-rad), sin = Math.sin(-rad);
    const dx = wx - el.x, dy = wy - el.y;
    const lx = dx * cos - dy * sin;
    const ly = dx * sin + dy * cos;
    const hw = el.width / 2 + 6 / zoom, hh = el.height / 2 + 6 / zoom;
    const handles = [
      { name: 'tl', x: -hw, y: -hh }, { name: 'tr', x: hw, y: -hh },
      { name: 'bl', x: -hw, y: hh }, { name: 'br', x: hw, y: hh },
      { name: 'tm', x: 0, y: -hh }, { name: 'bm', x: 0, y: hh },
      { name: 'ml', x: -hw, y: 0 }, { name: 'mr', x: hw, y: 0 }
    ];
    const thr = 8 / zoom;
    for (const h of handles) {
      if (Math.abs(lx - h.x) < thr && Math.abs(ly - h.y) < thr) return h.name;
    }
    return null;
  }

  function drawElement(el) {
    ctx.save();
    ctx.translate(el.x, el.y);
    ctx.rotate(Utils.deg2rad(el.rotation || 0));
    ctx.scale(el.scaleX || 1, el.scaleY || 1);
    ctx.globalAlpha = el.opacity;
    ctx.fillStyle = el.fill || '#6366F1';
    ctx.strokeStyle = el.stroke || 'transparent';
    ctx.lineWidth = el.strokeWidth || 0;

    const hw = el.width / 2, hh = el.height / 2;
    switch (el.type) {
      case 'rect':
        ctx.beginPath();
        const r = Math.min(8, el.width / 4, el.height / 4);
        ctx.moveTo(-hw + r, -hh);
        ctx.lineTo(hw - r, -hh);
        ctx.quadraticCurveTo(hw, -hh, hw, -hh + r);
        ctx.lineTo(hw, hh - r);
        ctx.quadraticCurveTo(hw, hh, hw - r, hh);
        ctx.lineTo(-hw + r, hh);
        ctx.quadraticCurveTo(-hw, hh, -hw, hh - r);
        ctx.lineTo(-hw, -hh + r);
        ctx.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
        ctx.closePath();
        ctx.fill();
        if (el.strokeWidth > 0) ctx.stroke();
        break;
      case 'circle':
        ctx.beginPath();
        ctx.ellipse(0, 0, hw, hh, 0, 0, Math.PI * 2);
        ctx.fill();
        if (el.strokeWidth > 0) ctx.stroke();
        break;
      case 'star':
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const ang = (Math.PI * 2 * i) / 10 - Math.PI / 2;
          const rad2 = i % 2 === 0 ? Math.min(hw, hh) : Math.min(hw, hh) * 0.4;
          const method = i === 0 ? 'moveTo' : 'lineTo';
          ctx[method](Math.cos(ang) * rad2, Math.sin(ang) * rad2);
        }
        ctx.closePath();
        ctx.fill();
        if (el.strokeWidth > 0) ctx.stroke();
        break;
      case 'text':
        ctx.font = `${el.fontSize || 24}px ${el.fontFamily || 'sans-serif'}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(el.text || 'Text', 0, 0);
        break;
      case 'particle':
        ctx.fillStyle = el.fill || '#6366F1';
        ctx.globalAlpha = 0.3;
        ctx.beginPath();
        ctx.arc(0, 0, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = el.fill || '#6366F1';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.font = '10px sans-serif';
        ctx.fillStyle = el.fill || '#6366F1';
        ctx.textAlign = 'center';
        ctx.fillText('P', 0, 4);
        break;
    }
    ctx.restore();
  }

  function drawSelection(el) {
    ctx.save();
    ctx.translate(el.x, el.y);
    ctx.rotate(Utils.deg2rad(el.rotation || 0));
    const hw = el.width / 2, hh = el.height / 2;
    ctx.strokeStyle = '#6366F1';
    ctx.lineWidth = 1.5 / zoom;
    ctx.setLineDash([4 / zoom, 4 / zoom]);
    ctx.strokeRect(-hw, -hh, el.width, el.height);
    ctx.setLineDash([]);
    const handleSize = 7 / zoom;
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#6366F1';
    ctx.lineWidth = 1.5 / zoom;
    const handles = [[-hw, -hh], [hw, -hh], [-hw, hh], [hw, hh], [0, -hh], [0, hh], [-hw, 0], [hw, 0]];
    for (const [hx, hy] of handles) {
      ctx.beginPath();
      ctx.arc(hx, hy, handleSize, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawGrid() {
    if (!showGrid) return;
    const gridSize = 20;
    ctx.save();
    ctx.strokeStyle = Utils.isDark() ? 'rgba(30,34,64,0.5)' : 'rgba(200,210,230,0.5)';
    ctx.lineWidth = 0.5;
    const startX = (-panX / zoom) % gridSize - gridSize;
    const startY = (-panY / zoom) % gridSize - gridSize;
    const endX = startX + w / zoom + gridSize * 2;
    const endY = startY + h / zoom + gridSize * 2;
    ctx.beginPath();
    for (let x = startX; x < endX; x += gridSize) {
      const sx = x * zoom + panX;
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, h);
    }
    for (let y = startY; y < endY; y += gridSize) {
      const sy = y * zoom + panY;
      ctx.moveTo(0, sy);
      ctx.lineTo(w, sy);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawAlignGuides(el) {
    const guides = [];
    const cx = el.x, cy = el.y;
    const cw = w / zoom / 2 - panX / zoom;
    const ch = h / zoom / 2 - panY / zoom;
    if (Math.abs(cx - cw) < 5 / zoom) guides.push({ type: 'v', pos: cw });
    if (Math.abs(cy - ch) < 5 / zoom) guides.push({ type: 'h', pos: ch });
    ctx.save();
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 1 / zoom;
    ctx.setLineDash([3 / zoom, 3 / zoom]);
    for (const g of guides) {
      ctx.beginPath();
      if (g.type === 'v') { const sx = g.pos * zoom + panX; ctx.moveTo(sx, 0); ctx.lineTo(sx, h); }
      else { const sy = g.pos * zoom + panY; ctx.moveTo(0, sy); ctx.lineTo(w, sy); }
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();
  }

  function render() {
    ctx.clearRect(0, 0, w, h);
    drawGrid();
    ctx.save();
    ctx.translate(panX, panY);
    ctx.scale(zoom, zoom);
    for (const el of elements) {
      if (el.hidden) continue;
      drawElement(el);
    }
    const sel = elements.find(e => e.id === selectedId);
    if (sel && !sel.hidden) {
      drawSelection(sel);
      drawAlignGuides(sel);
    }
    ctx.restore();
    EventBus.emit('canvas:rendered', { zoom, panX, panY, elements, selectedId });
  }

  function hitTest(sx, sy) {
    const wp = screenToWorld(sx, sy);
    const handle = getHandleAt(wp.x, wp.y);
    if (handle) return { type: 'handle', handle };
    const el = getElementAt(wp.x, wp.y);
    if (el) return { type: 'element', element: el };
    return { type: 'empty' };
  }

  function onPointerDown(e) {
    if (e.button === 2) return;
    const hit = hitTest(e.clientX, e.clientY);
    const wp = screenToWorld(e.clientX, e.clientY);

    if (e.button === 1 || (e.button === 0 && e.altKey)) {
      panning = true;
      panStartX = e.clientX; panStartY = e.clientY;
      panStartPanX = panX; panStartPanY = panY;
      canvas.parentElement.classList.add('panning');
      e.preventDefault();
      return;
    }

    if (activeTool === 'move' || (activeTool === 'select' && hit.type === 'element')) {
      if (hit.type === 'handle') {
        resizing = true;
        resizeHandle = hit.handle;
        dragStartX = e.clientX; dragStartY = e.clientY;
        const el = elements.find(e2 => e2.id === selectedId);
        if (el) { resizeStartW = el.width; resizeStartH = el.height; dragElStartX = el.x; dragElStartY = el.y; }
        return;
      }
      if (hit.type === 'element') {
        selectedId = hit.element.id;
        dragging = true;
        dragStartX = e.clientX; dragStartY = e.clientY;
        dragElStartX = hit.element.x; dragElStartY = hit.element.y;
        render();
        EventBus.emit('selection:change', selectedId);
        return;
      }
    }

    if (activeTool === 'rotate' && hit.type === 'element') {
      selectedId = hit.element.id;
      rotating = true;
      const el = hit.element;
      rotateStart = Math.atan2(e.clientY - el.y * zoom - panY, e.clientX - el.x * zoom - panX);
      rotateElStart = el.rotation || 0;
      render();
      EventBus.emit('selection:change', selectedId);
      return;
    }

    selectedId = null;
    dragging = false;
    render();
    EventBus.emit('selection:change', null);
  }

  function onPointerMove(e) {
    const wp = screenToWorld(e.clientX, e.clientY);
    EventBus.emit('canvas:mouse', { x: wp.x, y: wp.y, sx: e.clientX, sy: e.clientY });
    document.getElementById('cCoords').textContent = `X: ${Math.round(wp.x)} Y: ${Math.round(wp.y)}`;

    if (panning) {
      panX = panStartPanX + (e.clientX - panStartX);
      panY = panStartPanY + (e.clientY - panStartY);
      render();
      return;
    }

    if (dragging && selectedId) {
      const el = elements.find(e2 => e2.id === selectedId);
      if (el) {
        const dx = (e.clientX - dragStartX) / zoom;
        const dy = (e.clientY - dragStartY) / zoom;
        el.x = dragElStartX + dx;
        el.y = dragElStartY + dy;
        render();
      }
      return;
    }

    if (resizing && selectedId) {
      const el = elements.find(e2 => e2.id === selectedId);
      if (el) {
        const dx = (e.clientX - dragStartX) / zoom;
        const dy = (e.clientY - dragStartY) / zoom;
        if (resizeHandle.includes('r')) el.width = Math.max(10, resizeStartW + dx * 2);
        if (resizeHandle.includes('l')) el.width = Math.max(10, resizeStartW - dx * 2);
        if (resizeHandle.includes('b')) el.height = Math.max(10, resizeStartH + dy * 2);
        if (resizeHandle.includes('t')) el.height = Math.max(10, resizeStartH - dy * 2);
        if (resizeHandle === 'tm' || resizeHandle === 'bm') el.width = resizeStartW;
        if (resizeHandle === 'ml' || resizeHandle === 'mr') el.height = resizeStartH;
        render();
      }
      return;
    }

    if (rotating && selectedId) {
      const el = elements.find(e2 => e2.id === selectedId);
      if (el) {
        const angle = Math.atan2(e.clientY - el.y * zoom - panY, e.clientX - el.x * zoom - panX);
        el.rotation = rotateElStart + Utils.rad2deg(angle - rotateStart);
        render();
      }
      return;
    }
  }

  function onPointerUp() {
    if (dragging || resizing || rotating) {
      StateManager.push(s => { s.elements = Utils.deepClone(elements); });
    }
    dragging = false; resizing = false; rotating = false; panning = false;
    canvas.parentElement.classList.remove('panning');
  }

  function onWheel(e) {
    e.preventDefault();
    const delta = e.deltaY > 0 ? 0.9 : 1.1;
    const newZoom = Utils.clamp(zoom * delta, 0.1, 10);
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    panX = mx - (mx - panX) * (newZoom / zoom);
    panY = my - (my - panY) * (newZoom / zoom);
    zoom = newZoom;
    document.getElementById('zoomLvl').textContent = Math.round(zoom * 100) + '%';
    document.getElementById('cZoom').textContent = `Zoom: ${Math.round(zoom * 100)}%`;
    render();
  }

  function onContextMenu(e) {
    e.preventDefault();
    const hit = hitTest(e.clientX, e.clientY);
    if (hit.type === 'element') {
      selectedId = hit.element.id;
      render();
      EventBus.emit('selection:change', selectedId);
    }
    EventBus.emit('context:show', { x: e.clientX, y: e.clientY, target: hit });
  }

  function onDblClick(e) {
    const hit = hitTest(e.clientX, e.clientY);
    if (hit.type === 'element' && hit.element.type === 'text') {
      const newText = prompt('编辑文本:', hit.element.text);
      if (newText !== null) {
        hit.element.text = newText;
        StateManager.push(s => { s.elements = Utils.deepClone(elements); });
        render();
      }
    }
  }

  return {
    init(canvasEl) {
      canvas = canvasEl;
      ctx = canvas.getContext('2d');
      this.resize();
      canvas.addEventListener('pointerdown', onPointerDown);
      canvas.addEventListener('pointermove', onPointerMove);
      canvas.addEventListener('pointerup', onPointerUp);
      canvas.addEventListener('pointerleave', onPointerUp);
      canvas.addEventListener('wheel', onWheel, { passive: false });
      canvas.addEventListener('contextmenu', onContextMenu);
      canvas.addEventListener('dblclick', onDblClick);

      EventBus.on('state:change', s => {
        elements = s.elements || [];
        selectedId = s.selectedId;
        render();
      });
    },
    resize() {
      const wrap = canvas.parentElement;
      w = wrap.clientWidth; h = wrap.clientHeight;
      canvas.width = w; canvas.height = h;
      render();
    },
    render,
    addElement(type, opts) {
      const el = createElement(type, opts);
      elements.push(el);
      selectedId = el.id;
      StateManager.push(s => { s.elements = Utils.deepClone(elements); s.selectedId = selectedId; });
      render();
      EventBus.emit('selection:change', selectedId);
      EventBus.emit('element:add', el);
      return el;
    },
    removeElement(id) {
      elements = elements.filter(e => e.id !== id);
      if (selectedId === id) selectedId = null;
      StateManager.push(s => { s.elements = Utils.deepClone(elements); s.selectedId = selectedId; });
      render();
      EventBus.emit('selection:change', selectedId);
    },
    duplicateElement(id) {
      const el = elements.find(e => e.id === id);
      if (!el) return;
      const clone = { ...Utils.deepClone(el), id: Utils.uid(), x: el.x + 20, y: el.y + 20 };
      elements.push(clone);
      selectedId = clone.id;
      StateManager.push(s => { s.elements = Utils.deepClone(elements); s.selectedId = selectedId; });
      render();
    },
    copyElement(id) { clipboard = Utils.deepClone(elements.find(e => e.id === id)); },
    pasteElement() {
      if (!clipboard) return;
      const clone = { ...Utils.deepClone(clipboard), id: Utils.uid(), x: clipboard.x + 20, y: clipboard.y + 20 };
      elements.push(clone);
      selectedId = clone.id;
      clipboard = clone;
      StateManager.push(s => { s.elements = Utils.deepClone(elements); s.selectedId = selectedId; });
      render();
    },
    moveLayer(id, dir) {
      const idx = elements.findIndex(e => e.id === id);
      if (idx < 0) return;
      const newIdx = dir === 'up' ? Math.min(elements.length - 1, idx + 1) : Math.max(0, idx - 1);
      const [el] = elements.splice(idx, 1);
      elements.splice(newIdx, 0, el);
      StateManager.push(s => { s.elements = Utils.deepClone(elements); });
      render();
    },
    setTool(t) { activeTool = t; },
    setGrid(v) { showGrid = v; render(); },
    getSelected: () => elements.find(e => e.id === selectedId),
    getElements: () => elements,
    getSelectedId: () => selectedId,
    setSelectedId: (id) => { selectedId = id; render(); EventBus.emit('selection:change', id); },
    getZoom: () => zoom,
    setZoom(z) {
      zoom = Utils.clamp(z, 0.1, 10);
      document.getElementById('zoomLvl').textContent = Math.round(zoom * 100) + '%';
      document.getElementById('cZoom').textContent = `Zoom: ${Math.round(zoom * 100)}%`;
      render();
    },
    updateElement(id, props) {
      const el = elements.find(e => e.id === id);
      if (el) { Object.assign(el, props); render(); }
    },
    fitView() {
      if (!elements.length) { zoom = 1; panX = 0; panY = 0; render(); return; }
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const el of elements) {
        minX = Math.min(minX, el.x - el.width / 2);
        minY = Math.min(minY, el.y - el.height / 2);
        maxX = Math.max(maxX, el.x + el.width / 2);
        maxY = Math.max(maxY, el.y + el.height / 2);
      }
      const pw = maxX - minX + 80, ph = maxY - minY + 80;
      zoom = Math.min(w / pw, h / ph, 2);
      panX = (w - (minX + maxX) * zoom) / 2;
      panY = (h - (minY + maxY) * zoom) / 2;
      document.getElementById('zoomLvl').textContent = Math.round(zoom * 100) + '%';
      document.getElementById('cZoom').textContent = `Zoom: ${Math.round(zoom * 100)}%`;
      render();
    },
    getSnapshot: () => Utils.deepClone(elements),
    restoreSnapshot(s) { elements = Utils.deepClone(s); render(); }
  };
})();
