<div align="center">

# ParticleFlow

### 3D Particle Animation Editor

A lightweight, zero-dependency particle animation editor built entirely with native HTML5, Canvas 2D, and WebGL.

[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=flat&logo=html5&logoColor=white)]()
[![WebGL](https://img.shields.io/badge/WebGL-990000?style=flat&logo=webgl&logoColor=white)]()

[Live Demo](#quick-start) | [Features](#features) | [Architecture](#architecture) | [Shortcuts](#keyboard-shortcuts)

</div>

---

## Overview

ParticleFlow is a browser-based particle animation editor that runs entirely client-side. No build tools, no frameworks, no server — just open `index.html` and start creating.

It combines a **WebGL-powered particle engine** with a **full keyframe animation timeline**, **real-time property editing**, and a **GIF/HTML export pipeline** — all in ~2800 lines of vanilla JavaScript.

## Features

### Particle Engine
- WebGL-accelerated rendering with automatic Canvas 2D fallback
- Configurable gravity, wind, friction, bounce, and mouse interaction (attraction/repulsion)
- 10 built-in presets: Fire Burst, Ocean Wave, Neon Glow, Snowfall, Starfield, Explosion, Galaxy Vortex, Rain, Magic Dust, Matrix Code

### Canvas Editor
- Vector shape tools: Rectangle, Circle, Star, Text
- Transform controls: move, resize (8-handle), rotate
- Smart alignment guides with center-snapping
- Per-element opacity, fill, stroke, and font settings

### Animation Timeline
- Multi-track keyframe system with drag-to-reposition
- 9 easing functions: linear, easeInQuad, easeOutQuad, easeInOutQuad, easeInCubic, easeOutCubic, easeInOutCubic, easeOutBack, easeOutElastic
- Play / pause / stop / loop with adjustable speed (0.1x – 4.0x)
- Resizable timeline panel

### Project Management
- IndexedDB-backed auto-save (every 30s) and manual save (Ctrl+S)
- JSON import/export for portability
- Multiple project support with create / load / delete

### Export
- **GIF** — native LZW encoder, no external libraries
- **HTML** — standalone animated file
- **JSON** — full project state for round-trip editing

### UI
- Dark / Light theme toggle
- Collapsible sidebar navigation
- Properties panel with live preview
- Context menu, toast notifications, modal dialogs
- Status bar with FPS counter, particle count, and selection info

## Quick Start

```bash
# Clone the repository
git clone https://github.com/artmanparcell-oss/Partix.git

# Navigate to the project
cd particleflow/site

# Open in browser (no server required)
open index.html        # macOS
xdg-open index.html    # Linux
start index.html       # Windows
```

> **Note:** This is a fully static site. Any HTTP server works too:
> ```bash
> npx serve .
> # or
> python3 -m http.server 8080
> ```

## Architecture

```
site/
├── index.html                 Entry point — HTML structure only
├── css/
│   └── style.css              All styles (CSS custom properties, responsive)
└── js/
    ├── core.js                EventBus, Utils, Easing, default configs
    ├── state.js               StateManager — immutable snapshots, undo/redo
    ├── workers.js             Web Workers — physics & animation (inline blob)
    ├── particle-engine.js     WebGL particle renderer + CPU fallback
    ├── canvas-editor.js       2D canvas — shapes, transforms, selection
    ├── timeline.js            Keyframe timeline — tracks, playhead, easing
    ├── storage.js             IndexedDB — project CRUD, auto-save
    ├── exporter.js            GIF encoder (LZW), HTML export, file download
    ├── ui.js                  Theme, sidebar, properties panel, modals
    ├── shortcuts.js           Keyboard shortcut handler
    └── main.js                Initialization & event wiring
```

### Dependency Graph

```
core.js  ─────────────────────────────────────┐
  ├── state.js                                 │
  ├── workers.js                               │
  ├── particle-engine.js  ← state, workers     │
  ├── canvas-editor.js    ← state              │
  ├── timeline.js         ← state              │
  ├── storage.js          ← state              │
  ├── exporter.js         ← state, core        │
  ├── ui.js               ← all above          │
  ├── shortcuts.js        ← state, canvas, tl  │
  └── main.js             ← everything         │
```

All modules communicate through a central **EventBus** — no direct cross-module coupling.

## Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `V` | Select tool |
| `M` | Move tool |
| `S` | Scale tool |
| `R` | Rotate tool |
| `T` | Add text element |
| `Space` | Play / Pause timeline |
| `Delete` | Delete selected element |
| `Ctrl + Z` | Undo |
| `Ctrl + Shift + Z` | Redo |
| `Ctrl + C` | Copy element |
| `Ctrl + V` | Paste element |
| `Ctrl + D` | Duplicate element |
| `Ctrl + S` | Save project |
| `G` | Toggle grid |
| `Escape` | Deselect / close modal |
| `Alt + Drag` | Pan canvas |
| `Middle-click Drag` | Pan canvas |
| `Scroll` | Zoom canvas |
| `Ctrl + Scroll` | Zoom timeline |

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Rendering | WebGL 1.0 + Canvas 2D fallback |
| Particles | Custom engine, Web Workers for physics |
| Animation | Keyframe interpolation with easing |
| Storage | IndexedDB |
| GIF Export | Hand-written LZW encoder |
| UI | Vanilla DOM, CSS Custom Properties |
| Dependencies | **Zero** |

## Browser Support

| Browser | Status |
|---------|--------|
| Chrome 90+ | Fully supported |
| Firefox 90+ | Fully supported |
| Safari 15+ | Fully supported |
| Edge 90+ | Fully supported |

> WebGL is required for hardware-accelerated particles. The editor gracefully falls back to Canvas 2D if WebGL is unavailable.

## License

[MIT](LICENSE) — feel free to use, modify, and distribute.

---

<div align="center">

**Built with vanilla JS. No frameworks. No build step. Just the web.**

</div>
