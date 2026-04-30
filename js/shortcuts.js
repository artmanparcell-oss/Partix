"use strict";
/* ============================================================
   Keyboard Shortcuts
   ============================================================ */
document.addEventListener('keydown', e => {
  const ctrl = e.ctrlKey || e.metaKey;
  const shift = e.shiftKey;
  const key = e.key.toLowerCase();

  if (ctrl && key === 'z' && !shift) { e.preventDefault(); StateManager.undo(); }
  else if (ctrl && key === 'z' && shift) { e.preventDefault(); StateManager.redo(); }
  else if (ctrl && key === 'y') { e.preventDefault(); StateManager.redo(); }
  else if (ctrl && key === 'c') { const id = CanvasEditor.getSelectedId(); if (id) CanvasEditor.copyElement(id); }
  else if (ctrl && key === 'v') { CanvasEditor.pasteElement(); }
  else if (ctrl && key === 'd') { const id = CanvasEditor.getSelectedId(); if (id) { CanvasEditor.duplicateElement(id); e.preventDefault(); } }
  else if (ctrl && key === 's') { e.preventDefault(); Storage.saveProject({ id: 'manual', name: '手动保存', state: StateManager.getSnapshot() }).then(() => UI.toast('已保存', 'ok')); }
  else if (key === 'delete' || key === 'backspace') {
    const id = CanvasEditor.getSelectedId();
    if (id && document.activeElement.tagName !== 'INPUT') { CanvasEditor.removeElement(id); e.preventDefault(); }
  }
  else if (key === 'v' && !ctrl) { setTool('select'); }
  else if (key === 'm' && !ctrl) { setTool('move'); }
  else if (key === 's' && !ctrl) { setTool('scale'); }
  else if (key === 'r' && !ctrl) { setTool('rotate'); }
  else if (key === 't' && !ctrl) { CanvasEditor.addElement('text', { text: '文本' }); }
  else if (key === ' ') {
    e.preventDefault();
    if (Timeline.isPlaying()) Timeline.pause(); else Timeline.play();
  }
  else if (key === 'escape') {
    CanvasEditor.setSelectedId(null);
    document.getElementById('ctxMenu').classList.remove('show');
    UI.hideModal();
  }
  else if (key === 'g' && !ctrl) {
    const grid = document.getElementById('canvasGrid');
    const visible = grid.style.display !== 'none';
    grid.style.display = visible ? 'none' : '';
    document.getElementById('toggleGrid').classList.toggle('active', !visible);
    CanvasEditor.setGrid(!visible);
  }
});

function setTool(tool) {
  const toolBtns = { toolSel: 'select', toolMove: 'move', toolScale: 'scale', toolRotate: 'rotate' };
  Object.keys(toolBtns).forEach(k => document.getElementById(k).classList.remove('active'));
  const mapping = { select: 'toolSel', move: 'toolMove', scale: 'toolScale', rotate: 'toolRotate' };
  const btnId = mapping[tool];
  if (btnId) document.getElementById(btnId).classList.add('active');
  CanvasEditor.setTool(tool);
}
