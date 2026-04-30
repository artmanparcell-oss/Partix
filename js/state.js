"use strict";
/* ============================================================
   State Manager — Immutable snapshots + undo/redo
   ============================================================ */
const StateManager = (() => {
  let history = [];
  let index = -1;
  const MAX = 500;
  let current = {
    elements: [], selectedId: null, camera: { ...DEFAULT_CAMERA },
    particles: [], tracks: [], duration: 5000, theme: 'dark',
    canvasZoom: 1, canvasPanX: 0, canvasPanY: 0
  };

  function snap() {
    const s = Utils.deepClone(current);
    if (index < history.length - 1) history = history.slice(0, index + 1);
    history.push(s);
    if (history.length > MAX) history.shift();
    index = history.length - 1;
    EventBus.emit('state:change', current);
  }

  return {
    get: () => current,
    init(state) { Object.assign(current, state); snap(); },
    push(mutator) { mutator(current); snap(); },
    undo() { if (index > 0) { index--; current = Utils.deepClone(history[index]); EventBus.emit('state:change', current); } },
    redo() { if (index < history.length - 1) { index++; current = Utils.deepClone(history[index]); EventBus.emit('state:change', current); } },
    canUndo: () => index > 0,
    canRedo: () => index < history.length - 1,
    getHistory: () => history.map((h, i) => ({ index: i, current: i === index })),
    jumpTo(i) { if (i >= 0 && i < history.length) { index = i; current = Utils.deepClone(history[i]); EventBus.emit('state:change', current); } },
    getSnapshot: () => Utils.deepClone(current),
    restoreSnapshot(s) { current = Utils.deepClone(s); snap(); },
    clear() { history = []; index = -1; current.elements = []; current.tracks = []; current.particles = []; snap(); }
  };
})();
