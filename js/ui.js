"use strict";
/* ============================================================
   UI Controller — Theme, sidebar, properties, shortcuts
   ============================================================ */
const UI = (() => {
  let propsPanelOpen = false;

  function setTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    const track = document.getElementById('themeTrack');
    const label = document.querySelector('#themeSwitch .nl');
    if (theme === 'dark') {
      track.classList.add('on');
      if (label) label.textContent = '深色模式';
    } else {
      track.classList.remove('on');
      if (label) label.textContent = '浅色模式';
    }
    StateManager.push(s => { s.theme = theme; });
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme');
    setTheme(current === 'dark' ? 'light' : 'dark');
  }

  function toggleSidebar() {
    document.getElementById('app').classList.toggle('expanded');
  }

  function togglePropsPanel() {
    propsPanelOpen = !propsPanelOpen;
    document.getElementById('propsPanel').classList.toggle('open', propsPanelOpen);
  }

  function showPropsPanel() {
    propsPanelOpen = true;
    document.getElementById('propsPanel').classList.add('open');
  }

  function updateProperties(el) {
    const container = document.getElementById('propsContent');
    const title = document.getElementById('propsTitle');
    if (!el) {
      title.textContent = '属性';
      container.innerHTML = '<div class="empty-state"><p>选择元素查看属性</p></div>';
      return;
    }
    title.textContent = el.name || el.type;
    let html = `
      <div class="prop-sec">
        <h4>变换</h4>
        <div class="pr"><label>X</label><input type="number" data-prop="x" value="${Math.round(el.x)}" step="1"><label>Y</label><input type="number" data-prop="y" value="${Math.round(el.y)}" step="1"></div>
        <div class="pr"><label>宽</label><input type="number" data-prop="width" value="${Math.round(el.width)}" min="1" step="1"><label>高</label><input type="number" data-prop="height" value="${Math.round(el.height)}" min="1" step="1"></div>
        <div class="pr"><label>旋转</label><input type="number" data-prop="rotation" value="${Math.round(el.rotation || 0)}" step="1"><label>°</label></div>
        <div class="pr"><label>透明度</label><input type="range" data-prop="opacity" value="${el.opacity}" min="0" max="1" step="0.01"><span class="val">${(el.opacity * 100).toFixed(0)}%</span></div>
      </div>
      <div class="prop-sec">
        <h4>外观</h4>
        <div class="pr"><label>填充</label><input type="color" data-prop="fill" value="${el.fill || '#6366F1'}"><span class="val" style="width:auto">${el.fill || '#6366F1'}</span></div>
        <div class="pr"><label>描边</label><input type="color" data-prop="stroke" value="${el.stroke === 'transparent' ? '#000000' : el.stroke}"><input type="number" data-prop="strokeWidth" value="${el.strokeWidth || 0}" min="0" step="1" style="width:50px"></div>
      </div>`;
    if (el.type === 'text') {
      html += `
      <div class="prop-sec">
        <h4>文本</h4>
        <div class="pr"><label>内容</label><input type="text" data-prop="text" value="${el.text || ''}" style="flex:1"></div>
        <div class="pr"><label>字号</label><input type="number" data-prop="fontSize" value="${el.fontSize || 24}" min="8" step="1"></div>
      </div>`;
    }
    if (el.type === 'particle') {
      const pc = el.particleConfig || DEFAULT_PARTICLE;
      html += `
      <div class="prop-sec">
        <h4>粒子配置</h4>
        <div class="pr"><label>数量</label><input type="number" data-prop="p-count" value="${pc.count}" min="100" max="50000" step="100"></div>
        <div class="pr"><label>大小</label><input type="range" data-prop="p-size" value="${pc.size}" min="0.5" max="20" step="0.5"><span class="val">${pc.size}</span></div>
        <div class="pr"><label>寿命</label><input type="number" data-prop="p-lifetime" value="${pc.lifetime}" min="100" max="10000" step="100" style="width:70px">ms</div>
        <div class="pr"><label>速度</label><input type="range" data-prop="p-speed" value="${pc.speed}" min="0" max="200" step="1"><span class="val">${pc.speed}</span></div>
        <div class="pr"><label>重力</label><input type="range" data-prop="p-gravity" value="${pc.gravity}" min="-20" max="20" step="0.1"><span class="val">${pc.gravity}</span></div>
        <div class="pr"><label>摩擦</label><input type="range" data-prop="p-friction" value="${pc.friction}" min="0" max="1" step="0.01"><span class="val">${pc.friction}</span></div>
        <div class="pr"><label>反弹</label><input type="range" data-prop="p-bounce" value="${pc.bounce}" min="0" max="1" step="0.01"><span class="val">${pc.bounce}</span></div>
        <div class="pr"><label>风力</label><input type="range" data-prop="p-wind" value="${pc.wind}" min="-10" max="10" step="0.1"><span class="val">${pc.wind}</span></div>
        <div class="pr"><label>吸引</label><input type="range" data-prop="p-attraction" value="${pc.attraction}" min="0" max="10" step="0.1"><span class="val">${pc.attraction}</span></div>
      </div>`;
    }
    html += `
      <div class="prop-sec">
        <h4>图层</h4>
        <div style="display:flex;gap:4px">
          <button class="btn btn-s" onclick="CanvasEditor.moveLayer('${el.id}','up')" style="flex:1">↑ 上移</button>
          <button class="btn btn-s" onclick="CanvasEditor.moveLayer('${el.id}','down')" style="flex:1">↓ 下移</button>
        </div>
        <div style="display:flex;gap:4px;margin-top:6px">
          <button class="btn btn-s" onclick="CanvasEditor.updateElement('${el.id}',{locked:true})" style="flex:1">锁定</button>
          <button class="btn btn-s" onclick="CanvasEditor.updateElement('${el.id}',{hidden:true})" style="flex:1">隐藏</button>
          <button class="btn btn-d" onclick="CanvasEditor.removeElement('${el.id}')" style="flex:1">删除</button>
        </div>
      </div>`;
    container.innerHTML = html;

    // Bind prop inputs
    container.querySelectorAll('[data-prop]').forEach(input => {
      const prop = input.dataset.prop;
      const handler = Utils.debounce(() => {
        let val = input.type === 'range' || input.type === 'number' ? parseFloat(input.value) : input.value;
        if (prop.startsWith('p-')) {
          const key = prop.slice(2);
          const el2 = CanvasEditor.getSelected();
          if (el2 && el2.particleConfig) {
            el2.particleConfig[key] = val;
            ParticleEngine.setConfig(el2.particleConfig);
            EventBus.emit('particle:config', el2.particleConfig);
          }
        } else {
          CanvasEditor.updateElement(el.id, { [prop]: val });
        }
        StateManager.push(s => { s.elements = CanvasEditor.getSnapshot(); });
        updateProperties(CanvasEditor.getSelected());
      }, 150);
      input.addEventListener('input', handler);
      input.addEventListener('change', handler);
    });
  }

  function toast(msg, type = 'inf') {
    const container = document.getElementById('toasts');
    const t = document.createElement('div');
    t.className = `toast ${type}`;
    t.textContent = msg;
    container.appendChild(t);
    setTimeout(() => { t.style.opacity = '0'; t.style.transform = 'translateX(20px)'; setTimeout(() => t.remove(), 300); }, 3000);
  }

  function showModal(title, bodyHTML, buttons) {
    document.getElementById('modalTitle').textContent = title;
    document.getElementById('modalBody').innerHTML = bodyHTML;
    const footer = document.getElementById('modalFooter');
    footer.innerHTML = '';
    buttons.forEach(b => {
      const btn = document.createElement('button');
      btn.className = `btn ${b.class || 'btn-s'}`;
      btn.textContent = b.label;
      btn.onclick = () => { b.action(); hideModal(); };
      footer.appendChild(btn);
    });
    document.getElementById('modalOverlay').classList.add('show');
  }

  function hideModal() {
    document.getElementById('modalOverlay').classList.remove('show');
  }

  // Status bar FPS counter
  let fpsFrames = 0, fpsLast = performance.now();
  function updateFPS() {
    fpsFrames++;
    const now = performance.now();
    if (now - fpsLast >= 1000) {
      document.getElementById('stFps').textContent = fpsFrames;
      fpsFrames = 0;
      fpsLast = now;
    }
    requestAnimationFrame(updateFPS);
  }

  return {
    init() {
      // Theme switch
      document.getElementById('themeSwitch').onclick = toggleTheme;
      document.getElementById('themeSwitch').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleTheme(); } };

      // Sidebar toggle
      document.getElementById('sidebarToggle').onclick = toggleSidebar;

      // Nav items
      document.querySelectorAll('.nav-item').forEach(item => {
        item.onclick = () => {
          document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
          item.classList.add('active');
          const page = item.dataset.page;
          if (page === 'presets') UI.showPresets();
          else if (page === 'projects') UI.showProjects();
          else if (page === 'export') UI.showExport();
          else if (page === 'settings') UI.showSettings();
        };
      });

      // Toolbar tools
      const toolBtns = { toolSel: 'select', toolMove: 'move', toolScale: 'scale', toolRotate: 'rotate' };
      Object.entries(toolBtns).forEach(([id, tool]) => {
        document.getElementById(id).onclick = () => {
          Object.keys(toolBtns).forEach(k => document.getElementById(k).classList.remove('active'));
          document.getElementById(id).classList.add('active');
          CanvasEditor.setTool(tool);
        };
      });

      // Add elements
      document.getElementById('addText').onclick = () => CanvasEditor.addElement('text', { text: '文本' });
      document.getElementById('addRect').onclick = () => CanvasEditor.addElement('rect');
      document.getElementById('addCircle').onclick = () => CanvasEditor.addElement('circle');
      document.getElementById('addStar').onclick = () => CanvasEditor.addElement('star');
      document.getElementById('addParticle').onclick = () => {
        const el = CanvasEditor.addElement('particle', { width: 40, height: 40 });
        Timeline.addTrack('Particles ' + el.name.slice(-4), el.id, { count: 5000, size: 3 });
        ParticleEngine.start();
      };

      // Layer controls
      document.getElementById('layerUp').onclick = () => { const id = CanvasEditor.getSelectedId(); if (id) CanvasEditor.moveLayer(id, 'up'); };
      document.getElementById('layerDown').onclick = () => { const id = CanvasEditor.getSelectedId(); if (id) CanvasEditor.moveLayer(id, 'down'); };

      // Grid & Props toggles
      document.getElementById('toggleGrid').onclick = () => {
        const grid = document.getElementById('canvasGrid');
        const visible = grid.style.display !== 'none';
        grid.style.display = visible ? 'none' : '';
        document.getElementById('toggleGrid').classList.toggle('active', !visible);
        CanvasEditor.setGrid(!visible);
      };
      document.getElementById('toggleProps').onclick = togglePropsPanel;
      document.getElementById('closeProps').onclick = () => { propsPanelOpen = false; document.getElementById('propsPanel').classList.remove('open'); };

      // Zoom controls
      document.getElementById('zoomIn').onclick = () => CanvasEditor.setZoom(CanvasEditor.getZoom() * 1.2);
      document.getElementById('zoomOut').onclick = () => CanvasEditor.setZoom(CanvasEditor.getZoom() / 1.2);
      document.getElementById('zoomFit').onclick = () => CanvasEditor.fitView();

      // Context menu
      document.getElementById('ctxMenu').onclick = e => {
        const item = e.target.closest('.ctx-i');
        if (!item) return;
        const action = item.dataset.action;
        const id = CanvasEditor.getSelectedId();
        if (!id && action !== 'paste') return;
        switch(action) {
          case 'copy': CanvasEditor.copyElement(id); toast('已复制', 'ok'); break;
          case 'paste': CanvasEditor.pasteElement(); toast('已粘贴', 'ok'); break;
          case 'dup': CanvasEditor.duplicateElement(id); break;
          case 'forward': CanvasEditor.moveLayer(id, 'up'); break;
          case 'back': CanvasEditor.moveLayer(id, 'down'); break;
          case 'lock': CanvasEditor.updateElement(id, { locked: true }); break;
          case 'hide': CanvasEditor.updateElement(id, { hidden: true }); break;
          case 'delete': CanvasEditor.removeElement(id); toast('已删除', 'warn'); break;
        }
        document.getElementById('ctxMenu').classList.remove('show');
      };

      // Selection change → update properties
      EventBus.on('selection:change', id => {
        const el = id ? CanvasEditor.getElements().find(e => e.id === id) : null;
        updateProperties(el);
        document.getElementById('stSel').textContent = el ? `${el.type}: ${el.name}` : '未选中';
        document.getElementById('stElem').textContent = CanvasEditor.getElements().length;
        if (el && !propsPanelOpen) showPropsPanel();
      });

      // Particle count update
      EventBus.on('particle:count', count => {
        document.getElementById('stPart').textContent = count;
      });

      // FPS counter
      updateFPS();

      // Hide context menu on click elsewhere
      document.addEventListener('click', e => {
        if (!e.target.closest('.ctx-menu')) document.getElementById('ctxMenu').classList.remove('show');
      });

      // Hide modal on overlay click
      document.getElementById('modalOverlay').onclick = e => { if (e.target === e.currentTarget) hideModal(); };
      document.getElementById('modalClose').onclick = hideModal;

      // Auto-save every 30s
      setInterval(async () => {
        try {
          const state = StateManager.getSnapshot();
          await Storage.saveProject({ id: 'autosave', name: '自动保存', state });
        } catch(e) {}
      }, 30000);
    },
    showPresets() {
      const presets = [
        { name: '烈焰爆发', config: { ...DEFAULT_PARTICLE, colors: ['#EF4444','#F59E0B','#F97316'], gravity: -2, speed: 80, lifetime: 1500, count: 3000 } },
        { name: '海洋波浪', config: { ...DEFAULT_PARTICLE, colors: ['#22D3EE','#3B82F6','#6366F1'], gravity: 0, wind: 2, speed: 30, lifetime: 4000, count: 5000 } },
        { name: '霓虹辉光', config: { ...DEFAULT_PARTICLE, colors: ['#6366F1','#818CF8','#C084FC'], speed: 20, lifetime: 3000, count: 2000, size: 4 } },
        { name: '雪花飘落', config: { ...DEFAULT_PARTICLE, colors: ['#F8FAFC','#E2E8F0'], gravity: 1.5, speed: 10, lifetime: 6000, count: 4000, size: 3, wind: 0.5 } },
        { name: '星空背景', config: { ...DEFAULT_PARTICLE, colors: ['#F8FAFC','#FDE68A'], speed: 0, lifetime: 8000, count: 10000, size: 1.5, spread: 360, direction: 0 } },
        { name: '爆炸特效', config: { ...DEFAULT_PARTICLE, colors: ['#EF4444','#F59E0B','#FBBF24'], speed: 150, lifetime: 800, count: 5000, gravity: 3, spread: 360 } },
        { name: '银河旋涡', config: { ...DEFAULT_PARTICLE, colors: ['#6366F1','#818CF8','#22D3EE','#A855F7'], speed: 15, lifetime: 5000, count: 8000, size: 2, attraction: 0.5 } },
        { name: '雨滴效果', config: { ...DEFAULT_PARTICLE, colors: ['#94A3B8','#CBD5E1'], gravity: 5, speed: 100, lifetime: 2000, count: 3000, size: 1.5, direction: 270, spread: 10 } },
        { name: '魔法粉尘', config: { ...DEFAULT_PARTICLE, colors: ['#FDE68A','#F59E0B','#EC4899'], speed: 25, lifetime: 3000, count: 2000, size: 2.5, attraction: 0.3 } },
        { name: '矩阵代码', config: { ...DEFAULT_PARTICLE, colors: ['#10B981','#059669'], gravity: 3, speed: 80, lifetime: 2000, count: 6000, size: 2, direction: 90, spread: 5 } }
      ];
      let html = '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:8px">';
      presets.forEach((p, i) => {
        html += `<div class="preset-card" data-idx="${i}" style="background:var(--bg-tertiary);border:1px solid var(--border);border-radius:8px;padding:12px;cursor:pointer;text-align:center;transition:all 0.15s" onmouseover="this.style.borderColor='var(--accent)';this.style.boxShadow='0 0 20px rgba(99,102,241,0.2)'" onmouseout="this.style.borderColor='var(--border)';this.style.boxShadow='none'">
          <div style="height:60px;background:linear-gradient(135deg,${p.config.colors[0]}33,${p.config.colors[1] || p.config.colors[0]}33);border-radius:6px;margin-bottom:8px;display:flex;align-items:center;justify-content:center">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${p.config.colors[0]}" stroke-width="1.5"><circle cx="12" cy="12" r="3"/><circle cx="5" cy="6" r="1"/><circle cx="19" cy="7" r="1.2"/><circle cx="4" cy="17" r="0.8"/><circle cx="20" cy="15" r="1"/></svg>
          </div>
          <div style="font-size:12px;color:var(--text-secondary)">${p.name}</div>
        </div>`;
      });
      html += '</div>';
      showModal('预设库', html, [{ label: '关闭', class: 'btn-s', action: () => {} }]);

      setTimeout(() => {
        document.querySelectorAll('.preset-card').forEach(card => {
          card.onclick = () => {
            const idx = parseInt(card.dataset.idx);
            const preset = presets[idx];
            ParticleEngine.setConfig(preset.config);
            EventBus.emit('particle:config', preset.config);
            if (!ParticleEngine.isRunning()) ParticleEngine.start();
            toast(`已应用: ${preset.name}`, 'ok');
          };
        });
      }, 100);
    },
    async showProjects() {
      const projects = await Storage.listProjects();
      let html = '<div style="display:flex;flex-direction:column;gap:8px">';
      if (projects.length === 0) {
        html += '<div class="empty-state" style="height:auto;padding:20px"><p>暂无保存的项目</p></div>';
      } else {
        projects.forEach(p => {
          const date = new Date(p.updatedAt || p.createdAt).toLocaleString();
          html += `<div style="display:flex;align-items:center;justify-content:space-between;padding:10px 12px;background:var(--bg-tertiary);border:1px solid var(--border);border-radius:8px">
            <div><div style="font-size:13px;font-weight:500">${p.name || '未命名'}</div><div style="font-size:11px;color:var(--text-tertiary)">${date}</div></div>
            <div style="display:flex;gap:4px">
              <button class="btn btn-p" onclick="UI.loadProject('${p.id}')" style="padding:4px 10px;font-size:11px">加载</button>
              <button class="btn btn-d" onclick="UI.deleteProject('${p.id}')" style="padding:4px 10px;font-size:11px">删除</button>
            </div>
          </div>`;
        });
      }
      html += '</div>';
      showModal('项目管理', html, [
        { label: '新建项目', class: 'btn-p', action: () => { StateManager.clear(); toast('已创建新项目', 'ok'); } },
        { label: '关闭', class: 'btn-s', action: () => {} }
      ]);
    },
    async loadProject(id) {
      const project = await Storage.getProject(id);
      if (project && project.state) {
        StateManager.restoreSnapshot(project.state);
        toast('项目已加载', 'ok');
      }
    },
    async deleteProject(id) {
      await Storage.deleteProject(id);
      this.showProjects();
      toast('项目已删除', 'warn');
    },
    showExport() {
      const html = `
        <div style="display:flex;flex-direction:column;gap:12px">
          <div style="padding:12px;background:var(--bg-tertiary);border:1px solid var(--border);border-radius:8px;cursor:pointer;transition:border-color 0.15s" onmouseover="this.style.borderColor='var(--accent)'" onmouseout="this.style.borderColor='var(--border)'" onclick="UI.doExportJSON()">
            <div style="font-size:14px;font-weight:500;margin-bottom:4px">导出 JSON</div>
            <div style="font-size:12px;color:var(--text-tertiary)">将项目配置保存为 JSON 文件</div>
          </div>
          <div style="padding:12px;background:var(--bg-tertiary);border:1px solid var(--border);border-radius:8px;cursor:pointer;transition:border-color 0.15s" onmouseover="this.style.borderColor='var(--accent)'" onmouseout="this.style.borderColor='var(--border)'" onclick="UI.doExportGIF()">
            <div style="font-size:14px;font-weight:500;margin-bottom:4px">导出 GIF</div>
            <div style="font-size:12px;color:var(--text-tertiary)">将动画导出为 GIF 图片</div>
          </div>
          <div style="padding:12px;background:var(--bg-tertiary);border:1px solid var(--border);border-radius:8px;cursor:pointer;transition:border-color 0.15s" onmouseover="this.style.borderColor='var(--accent)'" onmouseout="this.style.borderColor='var(--border)'" onclick="UI.doExportHTML()">
            <div style="font-size:14px;font-weight:500;margin-bottom:4px">导出 HTML</div>
            <div style="font-size:12px;color:var(--text-tertiary)">导出为独立 HTML 文件</div>
          </div>
          <div style="padding:12px;background:var(--bg-tertiary);border:1px solid var(--border);border-radius:8px">
            <div style="font-size:14px;font-weight:500;margin-bottom:8px">导入 JSON</div>
            <input type="file" id="importFile" accept=".json" style="width:100%;font-size:12px">
          </div>
        </div>`;
      showModal('导出中心', html, [
        { label: '导入', class: 'btn-p', action: async () => {
          const fileInput = document.getElementById('importFile');
          if (fileInput && fileInput.files[0]) {
            const text = await fileInput.files[0].text();
            if (await Storage.importJSON(text)) toast('项目已导入', 'ok');
            else toast('导入失败', 'err');
          }
        }},
        { label: '关闭', class: 'btn-s', action: () => {} }
      ]);
    },
    async doExportJSON() {
      const json = await Storage.exportJSON();
      Exporter.downloadFile(json, 'particleflow-project.json', 'application/json');
      toast('JSON 已导出', 'ok');
    },
    async doExportGIF() {
      toast('正在生成 GIF...', 'inf');
      try {
        const state = StateManager.getSnapshot();
        const gif = await Exporter.exportGIF(state, { width: 800, height: 600, fps: 15, duration: 3000 });
        Exporter.downloadFile(gif, 'particleflow-animation.gif', 'image/gif');
        toast('GIF 已导出', 'ok');
      } catch(e) {
        toast('GIF 导出失败: ' + e.message, 'err');
      }
    },
    doExportHTML() {
      const state = StateManager.getSnapshot();
      const html = Exporter.exportHTML(state);
      Exporter.downloadFile(html, 'particleflow-export.html', 'text/html');
      toast('HTML 已导出', 'ok');
    },
    showSettings() {
      const html = `
        <div style="display:flex;flex-direction:column;gap:16px">
          <div class="prop-sec"><h4>快捷键</h4>
            <div style="font-size:12px;color:var(--text-secondary);line-height:2">
              <div><kbd style="background:var(--bg-tertiary);padding:2px 6px;border-radius:3px;font-family:var(--font-mono);font-size:11px">Ctrl+Z</kbd> 撤销</div>
              <div><kbd style="background:var(--bg-tertiary);padding:2px 6px;border-radius:3px;font-family:var(--font-mono);font-size:11px">Ctrl+Shift+Z</kbd> 重做</div>
              <div><kbd style="background:var(--bg-tertiary);padding:2px 6px;border-radius:3px;font-family:var(--font-mono);font-size:11px">V</kbd> 选择工具</div>
              <div><kbd style="background:var(--bg-tertiary);padding:2px 6px;border-radius:3px;font-family:var(--font-mono);font-size:11px">M</kbd> 移动工具</div>
              <div><kbd style="background:var(--bg-tertiary);padding:2px 6px;border-radius:3px;font-family:var(--font-mono);font-size:11px">S</kbd> 缩放工具</div>
              <div><kbd style="background:var(--bg-tertiary);padding:2px 6px;border-radius:3px;font-family:var(--font-mono);font-size:11px">R</kbd> 旋转工具</div>
              <div><kbd style="background:var(--bg-tertiary);padding:2px 6px;border-radius:3px;font-family:var(--font-mono);font-size:11px">空格</kbd> 播放/暂停</div>
              <div><kbd style="background:var(--bg-tertiary);padding:2px 6px;border-radius:3px;font-family:var(--font-mono);font-size:11px">Delete</kbd> 删除选中</div>
              <div><kbd style="background:var(--bg-tertiary);padding:2px 6px;border-radius:3px;font-family:var(--font-mono);font-size:11px">Ctrl+D</kbd> 复制元素</div>
              <div><kbd style="background:var(--bg-tertiary);padding:2px 6px;border-radius:3px;font-family:var(--font-mono);font-size:11px">Ctrl+S</kbd> 保存项目</div>
            </div>
          </div>
        </div>`;
      showModal('设置', html, [{ label: '关闭', class: 'btn-s', action: () => {} }]);
    },
    toast,
    showModal,
    hideModal
  };
})();
