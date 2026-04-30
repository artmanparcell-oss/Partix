"use strict";
/* ============================================================
   IndexedDB Storage — Projects & Auto-save
   ============================================================ */
const Storage = (() => {
  const DB_NAME = 'ParticleFlowDB';
  const DB_VERSION = 1;
  let db = null;

  function open() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = e => {
        const d = e.target.result;
        if (!d.objectStoreNames.contains('projects')) {
          const store = d.createObjectStore('projects', { keyPath: 'id' });
          store.createIndex('createdAt', 'createdAt');
          store.createIndex('updatedAt', 'updatedAt');
        }
      };
      req.onsuccess = e => { db = e.target.result; resolve(db); };
      req.onerror = e => reject(e.target.error);
    });
  }

  function tx(mode) {
    return db.transaction('projects', mode).objectStore('projects');
  }

  return {
    async init() { try { await open(); } catch(e) { console.error('IndexedDB init failed:', e); } },
    async saveProject(project) {
      if (!db) return;
      project.updatedAt = Date.now();
      if (!project.createdAt) project.createdAt = Date.now();
      return new Promise((resolve, reject) => {
        const req = tx('readwrite').put(project);
        req.onsuccess = () => resolve();
        req.onerror = e => reject(e.target.error);
      });
    },
    async getProject(id) {
      if (!db) return null;
      return new Promise((resolve, reject) => {
        const req = tx('readonly').get(id);
        req.onsuccess = () => resolve(req.result);
        req.onerror = e => reject(e.target.error);
      });
    },
    async listProjects() {
      if (!db) return [];
      return new Promise((resolve, reject) => {
        const req = tx('readonly').index('updatedAt').openCursor(null, 'prev');
        const results = [];
        req.onsuccess = e => {
          const cursor = e.target.result;
          if (cursor) { results.push(cursor.value); cursor.continue(); }
          else resolve(results);
        };
        req.onerror = e => reject(e.target.error);
      });
    },
    async deleteProject(id) {
      if (!db) return;
      return new Promise((resolve, reject) => {
        const req = tx('readwrite').delete(id);
        req.onsuccess = () => resolve();
        req.onerror = e => reject(e.target.error);
      });
    },
    async exportJSON() {
      const state = StateManager.getSnapshot();
      const project = {
        version: '1.0',
        name: '未命名项目',
        exportedAt: Date.now(),
        state
      };
      return JSON.stringify(project, null, 2);
    },
    async importJSON(jsonStr) {
      try {
        const project = JSON.parse(jsonStr);
        if (project.state) {
          StateManager.restoreSnapshot(project.state);
          return true;
        }
      } catch(e) { console.error('Import failed:', e); }
      return false;
    }
  };
})();
