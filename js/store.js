/**
 * store.js - 全局状态管理
 * 管理：项目、模板、历史记录、设置
 */

const Store = {
  // ===== 应用状态 =====
  state: {
    currentProject: null,
    projects: [],
    templates: [],
    materials: [],
    history: [],
    historyIndex: -1,
    selectedObject: null,
    canvasWidth: 1280,
    canvasHeight: 720,
    zoom: 1,
    activeTool: 'select',
    activeLeftPanel: 'projects',
    activeRightPanel: 'design',
    exportFormat: 'png',
    exportQuality: 1,
    exportScale: 1,
    autoSaveEnabled: true,
  },

  MAX_HISTORY: 50,
  _autoSaveTimer: null,

  // ===== 监听器 =====
  _listeners: {},

  on(event, callback) {
    if (!this._listeners[event]) this._listeners[event] = [];
    this._listeners[event].push(callback);
  },

  emit(event, data) {
    (this._listeners[event] || []).forEach(cb => cb(data));
  },

  // ===== 状态更新 =====
  update(key, value) {
    this.state[key] = value;
    this.emit('change', { key, value });
    this.emit(`change:${key}`, value);
  },

  get(key) { return this.state[key]; },

  // ===== 项目管理 =====
  createProject(name = '未命名项目', canvasWidth, canvasHeight) {
    const project = {
      id: Date.now(),
      name,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      canvasWidth:  canvasWidth  || this.state.canvasWidth,
      canvasHeight: canvasHeight || this.state.canvasHeight,
      canvasData: null,
      thumbnail: null,
      tags: [],
    };
    this.state.projects.unshift(project);
    this.state.currentProject = project;
    this.saveToLocalStorage();
    this.emit('projectCreated', project);
    this.emit('projectsChanged', this.state.projects);
    return project;
  },

  saveCurrentProject(canvasData, thumbnail) {
    if (!this.state.currentProject) {
      this.createProject();
    }
    const p = this.state.currentProject;
    p.canvasData = canvasData;
    p.thumbnail  = thumbnail;
    p.updatedAt  = new Date().toISOString();
    p.canvasWidth  = this.state.canvasWidth;
    p.canvasHeight = this.state.canvasHeight;
    this.saveToLocalStorage();
    this.emit('projectSaved', p);
    this.emit('projectsChanged', this.state.projects);
    return p;
  },

  renameProject(id, newName) {
    const p = this.state.projects.find(p => p.id === id);
    if (p) {
      p.name = newName;
      p.updatedAt = new Date().toISOString();
      this.saveToLocalStorage();
      this.emit('projectsChanged', this.state.projects);
    }
  },

  duplicateProject(id) {
    const src = this.state.projects.find(p => p.id === id);
    if (!src) return null;
    const copy = JSON.parse(JSON.stringify(src));
    copy.id = Date.now();
    copy.name = src.name + ' (副本)';
    copy.createdAt = new Date().toISOString();
    copy.updatedAt = new Date().toISOString();
    const idx = this.state.projects.findIndex(p => p.id === id);
    this.state.projects.splice(idx + 1, 0, copy);
    this.saveToLocalStorage();
    this.emit('projectsChanged', this.state.projects);
    return copy;
  },

  loadProject(id) {
    const p = this.state.projects.find(p => p.id === id);
    if (p) {
      this.state.currentProject = p;
      this.emit('projectLoaded', p);
    }
    return p;
  },

  deleteProject(id) {
    this.state.projects = this.state.projects.filter(p => p.id !== id);
    if (this.state.currentProject?.id === id) {
      this.state.currentProject = this.state.projects[0] || null;
    }
    this.saveToLocalStorage();
    this.emit('projectsChanged', this.state.projects);
  },

  // 触发自动保存（防抖 2s）
  scheduleAutoSave() {
    if (!this.state.autoSaveEnabled) return;
    if (this._autoSaveTimer) clearTimeout(this._autoSaveTimer);
    this._autoSaveTimer = setTimeout(() => {
      if (typeof CanvasManager !== 'undefined' && CanvasManager.canvas) {
        const data  = CanvasManager.getCanvasJSON();
        const thumb = CanvasManager.getThumbnail(200, 150);
        this.saveCurrentProject(data, thumb);
        // 更新顶部保存指示
        const indicator = document.getElementById('autoSaveIndicator');
        if (indicator) {
          indicator.textContent = '已自动保存';
          indicator.classList.add('saved');
          setTimeout(() => indicator.classList.remove('saved'), 2000);
        }
      }
    }, 2000);
  },

  // ===== 模板管理 =====
  saveTemplate(name, data) {
    const template = {
      id: Date.now(),
      name,
      category: data.category || 'custom',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      canvasData: data.canvasData,
      thumbnail: data.thumbnail,
      builtin: false,
      settings: {
        canvasWidth:  data.canvasWidth,
        canvasHeight: data.canvasHeight,
        bgType: data.bgType,
      }
    };
    this.state.templates.unshift(template);
    this.saveToLocalStorage();
    this.emit('templatesChanged', this.state.templates);
    return template;
  },

  renameTemplate(id, newName) {
    const t = this.state.templates.find(t => t.id === id);
    if (t && !t.builtin) {
      t.name = newName;
      t.updatedAt = new Date().toISOString();
      this.saveToLocalStorage();
      this.emit('templatesChanged', this.state.templates);
    }
  },

  updateTemplate(id, data) {
    const t = this.state.templates.find(t => t.id === id);
    if (t && !t.builtin) {
      Object.assign(t, data);
      t.updatedAt = new Date().toISOString();
      this.saveToLocalStorage();
      this.emit('templatesChanged', this.state.templates);
    }
  },

  deleteTemplate(id) {
    this.state.templates = this.state.templates.filter(t => t.id !== id);
    this.saveToLocalStorage();
    this.emit('templatesChanged', this.state.templates);
  },

  // ===== 历史记录 =====
  pushHistory(action, canvasData) {
    // 截断未来历史
    this.state.history = this.state.history.slice(0, this.state.historyIndex + 1);
    this.state.history.push({
      id: Date.now(),
      action,
      canvasData,
      timestamp: new Date().toISOString(),
    });
    if (this.state.history.length > this.MAX_HISTORY) {
      this.state.history.shift();
    }
    this.state.historyIndex = this.state.history.length - 1;
    this.emit('historyChanged', this.state.history);
    // 触发自动保存
    this.scheduleAutoSave();
  },

  undo() {
    if (this.state.historyIndex > 0) {
      this.state.historyIndex--;
      const h = this.state.history[this.state.historyIndex];
      this.emit('historyRestore', h);
      return h;
    }
    return null;
  },

  redo() {
    if (this.state.historyIndex < this.state.history.length - 1) {
      this.state.historyIndex++;
      const h = this.state.history[this.state.historyIndex];
      this.emit('historyRestore', h);
      return h;
    }
    return null;
  },

  restoreHistory(id) {
    const idx = this.state.history.findIndex(h => h.id === id);
    if (idx >= 0) {
      this.state.historyIndex = idx;
      const h = this.state.history[idx];
      this.emit('historyRestore', h);
      return h;
    }
    return null;
  },

  clearHistory() {
    this.state.history = [];
    this.state.historyIndex = -1;
    this.emit('historyChanged', this.state.history);
  },

  // ===== 素材管理 =====
  addMaterial(material) {
    this.state.materials.unshift(material);
    this.saveToLocalStorage();
    this.emit('materialsChanged', this.state.materials);
  },

  deleteMaterial(id) {
    this.state.materials = this.state.materials.filter(m => m.id !== id);
    this.saveToLocalStorage();
    this.emit('materialsChanged', this.state.materials);
  },

  // ===== 本地存储 =====
  saveToLocalStorage() {
    try {
      // 保存项目时，只存储元数据 + canvasData（不存缩略图到 localStorage 避免超限）
      const projectsMeta = this.state.projects.map(p => ({
        ...p,
        thumbnail: null, // 缩略图不存 localStorage，从 IndexedDB 取
      }));
      localStorage.setItem('aicg_projects', JSON.stringify(projectsMeta));
      localStorage.setItem('aicg_templates_meta', JSON.stringify(
        this.state.templates.filter(t => !t.builtin).map(t => ({
          id: t.id, name: t.name, category: t.category,
          createdAt: t.createdAt, updatedAt: t.updatedAt,
          settings: t.settings, thumbnail: t.thumbnail,
          canvasData: t.canvasData,
        }))
      ));
      // 素材只存元数据（dataUrl 通过 IndexedDB 存储）
      const materialsMeta = this.state.materials.map(m => {
        const meta = { ...m };
        if (meta.dataUrl && meta.dataUrl.length > 5000) {
          meta._hasData = true;
          delete meta.dataUrl;
        }
        return meta;
      });
      localStorage.setItem('aicg_materials', JSON.stringify(materialsMeta));
    } catch(e) {
      console.warn('localStorage save failed:', e);
    }
    // 同时使用 IndexedDB 保存完整数据（含缩略图和大图）
    this._saveToIndexedDB();
  },

  loadFromLocalStorage() {
    try {
      const projects  = localStorage.getItem('aicg_projects');
      const templates = localStorage.getItem('aicg_templates_meta');
      const materials = localStorage.getItem('aicg_materials');
      if (projects) this.state.projects = JSON.parse(projects);
      if (templates) {
        const userTemplates = JSON.parse(templates);
        this.state.templates = [...BUILTIN_TEMPLATES, ...userTemplates];
      } else {
        this.state.templates = [...BUILTIN_TEMPLATES];
      }
      if (materials) {
        this.state.materials = JSON.parse(materials);
      }
    } catch(e) {
      console.warn('localStorage load failed:', e);
      this.state.templates = [...BUILTIN_TEMPLATES];
    }
    // 尝试从 IndexedDB 补充完整数据
    this._loadFromIndexedDB();
  },

  // ===== IndexedDB（保存完整数据含大图） =====
  _db: null,

  _openDB() {
    return new Promise((resolve, reject) => {
      if (this._db) { resolve(this._db); return; }
      const req = indexedDB.open('aicg_db', 2);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains('projects'))  db.createObjectStore('projects',  { keyPath: 'id' });
        if (!db.objectStoreNames.contains('templates')) db.createObjectStore('templates', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('materials')) db.createObjectStore('materials', { keyPath: 'id' });
      };
      req.onsuccess = (e) => { this._db = e.target.result; resolve(this._db); };
      req.onerror   = (e) => reject(e.target.error);
    });
  },

  async _saveToIndexedDB() {
    try {
      const db = await this._openDB();
      const tx = db.transaction(['projects', 'templates', 'materials'], 'readwrite');
      // 清除旧数据再写入
      tx.objectStore('projects').clear();
      this.state.projects.forEach(p => tx.objectStore('projects').put(p));
      tx.objectStore('templates').clear();
      this.state.templates.filter(t => !t.builtin).forEach(t => tx.objectStore('templates').put(t));
      tx.objectStore('materials').clear();
      this.state.materials.forEach(m => tx.objectStore('materials').put(m));
    } catch(e) {
      console.warn('IndexedDB save failed:', e);
    }
  },

  async _loadFromIndexedDB() {
    try {
      const db = await this._openDB();

      // 补充项目缩略图
      const tx1 = db.transaction('projects', 'readonly');
      const projectsReq = tx1.objectStore('projects').getAll();
      projectsReq.onsuccess = (e) => {
        const dbProjects = e.target.result;
        if (dbProjects.length > 0) {
          // 合并缩略图和完整 canvasData
          this.state.projects = this.state.projects.map(p => {
            const dbP = dbProjects.find(dp => dp.id === p.id);
            return dbP ? { ...p, thumbnail: dbP.thumbnail, canvasData: dbP.canvasData } : p;
          });
          this.emit('projectsChanged', this.state.projects);
        }
      };

      // 补充素材 dataUrl
      const tx2 = db.transaction('materials', 'readonly');
      const matsReq = tx2.objectStore('materials').getAll();
      matsReq.onsuccess = (e) => {
        const dbMats = e.target.result;
        if (dbMats.length > 0) {
          this.state.materials = this.state.materials.map(m => {
            const dbM = dbMats.find(dm => dm.id === m.id);
            return (dbM && dbM.dataUrl) ? { ...m, dataUrl: dbM.dataUrl } : m;
          });
        }
      };
    } catch(e) {
      console.warn('IndexedDB load failed:', e);
    }
  },
};

// ===== 内置模板数据（20套）=====
const BUILTIN_TEMPLATES = [
  // ── 电商封面 ──
  {
    id: 'bt_1', name: '科技蓝·电商爆款', category: 'ecommerce',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 800, canvasHeight: 800, bgType: 'gradient', bgStart: '#0f3460', bgEnd: '#16213e' },
    design: {
      bg: { type: 'gradient', start: '#0f3460', end: '#16213e', dir: 'to-bottom-right' },
      title:    { text: '年度爆款\n正品直发',   x: 0.5, y: 0.38, fontSize: 0.08,  color: '#ffffff', fontWeight: 'bold',   align: 'center' },
      subtitle: { text: '品质保障 · 7天无理由退换', x: 0.5, y: 0.56, fontSize: 0.033, color: 'rgba(255,255,255,0.7)', align: 'center' },
      badge:    { text: '爆款', x: 0.15, y: 0.18 },
    }
  },
  {
    id: 'bt_2', name: '活力橙·限时促销', category: 'ecommerce',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 800, canvasHeight: 800, bgType: 'gradient', bgStart: '#f093fb', bgEnd: '#f5576c' },
    design: {
      bg: { type: 'gradient', start: '#f093fb', end: '#f5576c', dir: 'to-bottom' },
      title:    { text: '限时特惠\n今天最低价',   x: 0.5, y: 0.35, fontSize: 0.085,  color: '#ffffff', fontWeight: 'bold',   align: 'center' },
      subtitle: { text: '满199减50 · 今日截止', x: 0.5, y: 0.54, fontSize: 0.037,  color: 'rgba(255,255,255,0.9)', align: 'center' },
      badge:    { text: '热卖', x: 0.15, y: 0.15 },
    }
  },
  {
    id: 'bt_6', name: '暖橙粉·4:5详情', category: 'ecommerce',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 800, canvasHeight: 1000, bgType: 'gradient', bgStart: '#fa709a', bgEnd: '#fee140' },
    design: {
      bg: { type: 'gradient', start: '#fa709a', end: '#fee140', dir: 'to-bottom-right' },
      title:    { text: '新品首发\n限量预售',   x: 0.5, y: 0.32, fontSize: 0.07,  color: '#ffffff', fontWeight: 'bold',   align: 'center' },
      subtitle: { text: '先抢先得 · 数量有限', x: 0.5, y: 0.48, fontSize: 0.034, color: 'rgba(255,255,255,0.9)', align: 'center' },
    }
  },
  {
    id: 'bt_7', name: '极简白底·精选好物', category: 'ecommerce',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 800, canvasHeight: 800, bgType: 'color', color: '#f8f8f8' },
    design: {
      bg: { type: 'color', color: '#f8f8f8' },
      title:    { text: '精选好物',   x: 0.5, y: 0.38, fontSize: 0.085, color: '#1a1a2e', fontWeight: 'bold',   align: 'center' },
      subtitle: { text: '甄选品质 · 只推荐真好用的', x: 0.5, y: 0.54, fontSize: 0.034, color: '#666666',                align: 'center' },
    }
  },
  {
    id: 'bt_8', name: '黑金奢华·高端定制', category: 'ecommerce',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 800, canvasHeight: 800, bgType: 'color', color: '#0d0d0d' },
    design: {
      bg: { type: 'gradient', start: '#1a1a1a', end: '#000000', dir: 'to-bottom' },
      title:    { text: '高端定制\n匠心出品',   x: 0.5, y: 0.38, fontSize: 0.082, color: '#d4af37', fontWeight: 'bold',   align: 'center' },
      subtitle: { text: '稀有材质 · 专属定制 · 礼赠之选', x: 0.5, y: 0.56, fontSize: 0.033, color: 'rgba(212,175,55,0.7)', align: 'center' },
    }
  },

  // ── 视频封面 ──
  {
    id: 'bt_3', name: '清新绿·生活Vlog', category: 'video',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 1280, canvasHeight: 720, bgType: 'gradient', bgStart: '#43e97b', bgEnd: '#38f9d7' },
    design: {
      bg: { type: 'gradient', start: '#43e97b', end: '#38f9d7', dir: 'to-right' },
      title:    { text: '今天过得很好',   x: 0.5, y: 0.40, fontSize: 0.075, color: '#ffffff', fontWeight: 'bold',   align: 'center' },
      subtitle: { text: '生活记录 · 一起看看我的日常', x: 0.5, y: 0.58, fontSize: 0.034, color: 'rgba(255,255,255,0.8)', align: 'center' },
    }
  },
  {
    id: 'bt_5', name: '极简黑白·纪录片感', category: 'video',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 1280, canvasHeight: 720, bgType: 'color', color: '#0d0d0d' },
    design: {
      bg: { type: 'color', color: '#0d0d0d' },
      title:    { text: '记录 · 当下',   x: 0.5, y: 0.40, fontSize: 0.08,  color: '#ffffff', fontWeight: 'bold',   align: 'center' },
      subtitle: { text: '每一个瞬间都值得被记住', x: 0.5, y: 0.57, fontSize: 0.036, color: '#888888',                align: 'center' },
    }
  },
  {
    id: 'bt_9', name: '宇宙深蓝·科普视频', category: 'video',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 1280, canvasHeight: 720, bgType: 'gradient', bgStart: '#0c0c1e', bgEnd: '#1a237e' },
    design: {
      bg: { type: 'gradient', start: '#0c0c1e', end: '#1a237e', dir: 'to-bottom-right' },
      title:    { text: '宇宙有多大？\n看完颠覆认知',   x: 0.5, y: 0.38, fontSize: 0.068,  color: '#ffffff', fontWeight: 'bold',   align: 'center' },
      subtitle: { text: '硬核科普 · 震撼视效', x: 0.5, y: 0.60, fontSize: 0.034, color: 'rgba(100,180,255,0.85)', align: 'center' },
    }
  },
  {
    id: 'bt_10', name: '霓虹赛博·科技感', category: 'video',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 1280, canvasHeight: 720, bgType: 'gradient', bgStart: '#0f0f0f', bgEnd: '#1a0033' },
    design: {
      bg: { type: 'gradient', start: '#0f0f0f', end: '#1a0033', dir: 'to-bottom-right' },
      title:    { text: '赛博朋克\n2077式未来',   x: 0.5, y: 0.38, fontSize: 0.075, color: '#00ffff', fontWeight: 'bold',   align: 'center' },
      subtitle: { text: 'THE FUTURE IS NOW · 未来已来', x: 0.5, y: 0.58, fontSize: 0.032, color: '#ff00ff',                align: 'center' },
    }
  },

  // ── 知识封面 ──
  {
    id: 'bt_4', name: '深紫·知识竖版', category: 'knowledge',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 720, canvasHeight: 1280, bgType: 'gradient', bgStart: '#667eea', bgEnd: '#764ba2' },
    design: {
      bg: { type: 'gradient', start: '#667eea', end: '#764ba2', dir: 'to-bottom' },
      title:    { text: '这个知识点\n你一定要知道',   x: 0.5, y: 0.40, fontSize: 0.062, color: '#ffffff', fontWeight: 'bold',   align: 'center' },
      subtitle: { text: '知识分享 · 每天进步一点点', x: 0.5, y: 0.56, fontSize: 0.030, color: 'rgba(255,255,255,0.8)', align: 'center' },
    }
  },
  {
    id: 'bt_11', name: '暖橙·知识干货', category: 'knowledge',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 720, canvasHeight: 1280, bgType: 'gradient', bgStart: '#f7971e', bgEnd: '#ffd200' },
    design: {
      bg: { type: 'gradient', start: '#f7971e', end: '#ffd200', dir: 'to-bottom' },
      title:    { text: '每日一课\n学到就是赚到',   x: 0.5, y: 0.40, fontSize: 0.065, color: '#fff',    fontWeight: 'bold',   align: 'center' },
      subtitle: { text: '碎片化学习 · 每天进步', x: 0.5, y: 0.56, fontSize: 0.030, color: 'rgba(255,255,255,0.9)', align: 'center' },
    }
  },
  {
    id: 'bt_12', name: '清蓝·职场成长', category: 'knowledge',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 720, canvasHeight: 1280, bgType: 'gradient', bgStart: '#2193b0', bgEnd: '#6dd5ed' },
    design: {
      bg: { type: 'gradient', start: '#2193b0', end: '#6dd5ed', dir: 'to-bottom' },
      title:    { text: '职场必备技能\n升职加薪必看',   x: 0.5, y: 0.38, fontSize: 0.060, color: '#ffffff', fontWeight: 'bold',   align: 'center' },
      subtitle: { text: '职场干货 · 高效工作法则', x: 0.5, y: 0.56, fontSize: 0.030, color: 'rgba(255,255,255,0.85)', align: 'center' },
    }
  },

  // ── 短视频竖版 ──
  {
    id: 'bt_13', name: '粉嫩·生活分享', category: 'shortVideo',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 720, canvasHeight: 1280, bgType: 'gradient', bgStart: '#f9c5d1', bgEnd: '#fce4ec' },
    design: {
      bg: { type: 'gradient', start: '#f9c5d1', end: '#fce4ec', dir: 'to-bottom' },
      title:    { text: '今天超开心！\n分享给你看',   x: 0.5, y: 0.40, fontSize: 0.068,  color: '#c2185b', fontWeight: 'bold',   align: 'center' },
      subtitle: { text: '生活记录 · 美好瞬间', x: 0.5, y: 0.56, fontSize: 0.032, color: 'rgba(194,24,91,0.7)',  align: 'center' },
    }
  },
  {
    id: 'bt_14', name: '深夜蓝紫·情感故事', category: 'shortVideo',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 720, canvasHeight: 1280, bgType: 'gradient', bgStart: '#1c1c2e', bgEnd: '#2d1b69' },
    design: {
      bg: { type: 'gradient', start: '#1c1c2e', end: '#2d1b69', dir: 'to-bottom' },
      title:    { text: '深夜说真话\n这件事让我想通了',   x: 0.5, y: 0.40, fontSize: 0.058,  color: '#e0e0ff', fontWeight: 'bold',   align: 'center' },
      subtitle: { text: '情感 · 成长 · 真实故事', x: 0.5, y: 0.57, fontSize: 0.031, color: 'rgba(160,160,255,0.8)', align: 'center' },
    }
  },

  // ── 闲鱼/二手 ──
  {
    id: 'bt_15', name: '清新绿·二手好物', category: 'xianyu',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 750, canvasHeight: 750, bgType: 'gradient', bgStart: '#c8f5e2', bgEnd: '#a8e6cf' },
    design: {
      bg: { type: 'gradient', start: '#c8f5e2', end: '#a8e6cf', dir: 'to-bottom-right' },
      title:    { text: '九成新出售\n原价一半价',  x: 0.5, y: 0.35, fontSize: 0.078,  color: '#1b5e20', fontWeight: 'bold',   align: 'center' },
      subtitle: { text: '爱惜使用 · 可小刀 · 支持验货', x: 0.5, y: 0.54, fontSize: 0.034, color: 'rgba(27,94,32,0.75)',  align: 'center' },
    }
  },
  {
    id: 'bt_16', name: '极简白·诚意出售', category: 'xianyu',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 750, canvasHeight: 750, bgType: 'color', color: '#ffffff' },
    design: {
      bg: { type: 'color', color: '#ffffff' },
      title:    { text: '诚意出售\n非急不联',   x: 0.5, y: 0.35, fontSize: 0.082, color: '#333333', fontWeight: 'bold',   align: 'center' },
      subtitle: { text: '实物拍摄 · 所见即所得 · 非诚勿扰', x: 0.5, y: 0.54, fontSize: 0.030, color: '#999999',                align: 'center' },
    }
  },

  // ── 视频剪辑封面 ──
  {
    id: 'bt_17', name: '红黑燃爆·剪辑封面', category: 'clip',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 1280, canvasHeight: 720, bgType: 'gradient', bgStart: '#1a0000', bgEnd: '#4a0000' },
    design: {
      bg: { type: 'gradient', start: '#1a0000', end: '#4a0000', dir: 'to-right' },
      title:    { text: '高燃剪辑\n看了就上头！',   x: 0.5, y: 0.38, fontSize: 0.082, color: '#ff1744', fontWeight: 'bold',   align: 'center' },
      subtitle: { text: '热血混剪 · 燃起来了', x: 0.5, y: 0.58, fontSize: 0.035, color: 'rgba(255,100,100,0.8)', align: 'center' },
    }
  },
  {
    id: 'bt_18', name: '霓虹青·电影剪辑', category: 'clip',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 1280, canvasHeight: 720, bgType: 'gradient', bgStart: '#0d0d0d', bgEnd: '#003333' },
    design: {
      bg: { type: 'gradient', start: '#0d0d0d', end: '#003333', dir: 'to-bottom-right' },
      title:    { text: '年度最佳混剪\n每一帧都是名场面',   x: 0.5, y: 0.38, fontSize: 0.065, color: '#00e5ff', fontWeight: 'bold',   align: 'center' },
      subtitle: { text: 'EPIC MOMENTS · BEST CUTS · 强烈推荐', x: 0.5, y: 0.60, fontSize: 0.028, color: 'rgba(0,229,255,0.7)', align: 'center' },
    }
  },
  {
    id: 'bt_19', name: '暖阳橙·温情记录', category: 'clip',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 1280, canvasHeight: 720, bgType: 'gradient', bgStart: '#ff6b35', bgEnd: '#f7c59f' },
    design: {
      bg: { type: 'gradient', start: '#ff6b35', end: '#f7c59f', dir: 'to-right' },
      title:    { text: '那些值得被记住的\n温暖瞬间',   x: 0.5, y: 0.38, fontSize: 0.065, color: '#ffffff', fontWeight: 'bold',   align: 'center' },
      subtitle: { text: '温情记录 · 每一帧都是回忆', x: 0.5, y: 0.60, fontSize: 0.032, color: 'rgba(255,255,255,0.9)', align: 'center' },
    }
  },
  {
    id: 'bt_20', name: '黑金·大片质感', category: 'clip',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 1280, canvasHeight: 720, bgType: 'gradient', bgStart: '#0a0a0a', bgEnd: '#1a1200' },
    design: {
      bg: { type: 'gradient', start: '#0a0a0a', end: '#1a1200', dir: 'to-bottom-right' },
      title:    { text: '黑金质感\n大片来袭',   x: 0.5, y: 0.38, fontSize: 0.082, color: '#d4af37', fontWeight: 'bold',   align: 'center' },
      subtitle: { text: 'LUXURY STYLE · CINEMATIC QUALITY', x: 0.5, y: 0.57, fontSize: 0.030, color: 'rgba(212,175,55,0.75)', align: 'center' },
    }
  },

  // ══════════════════════════════════════════
  // 抖音风格模板（仿头部博主排版）
  // ══════════════════════════════════════════

  // 打工仔风格：大字+纯色底（生活科普）
  {
    id: 'dy_1', name: '大字纯色·生活科普', category: 'shortVideo',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 720, canvasHeight: 1280, bgType: 'color', color: '#FF6B35' },
    design: {
      bg: { type: 'color', color: '#FF6B35' },
      title:    { text: '你不知道的\n冷知识！',  x: 0.5, y: 0.38, fontSize: 0.085, color: '#ffffff', fontWeight: 'bold', align: 'center' },
      subtitle: { text: '点赞收藏 · 下次不迷路', x: 0.5, y: 0.60, fontSize: 0.033, color: 'rgba(255,255,255,0.85)', align: 'center' },
    }
  },

  // 打工仔风格：大字+黄底（高对比）
  {
    id: 'dy_2', name: '大字黄底·高对比', category: 'shortVideo',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 720, canvasHeight: 1280, bgType: 'color', color: '#FFD600' },
    design: {
      bg: { type: 'color', color: '#FFD600' },
      title:    { text: '打工人必看！',  x: 0.5, y: 0.37, fontSize: 0.088, color: '#1a1a1a', fontWeight: 'bold', align: 'center' },
      subtitle: { text: '职场生存指南', x: 0.5, y: 0.57, fontSize: 0.042, color: 'rgba(0,0,0,0.65)', align: 'center' },
    }
  },

  // 职场干货：黑底白字+数字（崔催cui风）
  {
    id: 'dy_3', name: '黑底白字·职场数字', category: 'shortVideo',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 720, canvasHeight: 1280, bgType: 'color', color: '#111111' },
    design: {
      bg: { type: 'color', color: '#111111' },
      title:    { text: '3个方法\n让你薪资翻倍', x: 0.5, y: 0.38, fontSize: 0.075, color: '#ffffff', fontWeight: 'bold', align: 'center' },
      subtitle: { text: '职场必备 · 建议收藏', x: 0.5, y: 0.60, fontSize: 0.035, color: 'rgba(255,255,255,0.6)', align: 'center' },
    }
  },

  // 数码科技：统一科技风边框（阿婆主风）
  {
    id: 'dy_4', name: '科技边框·数码评测', category: 'shortVideo',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 720, canvasHeight: 1280, bgType: 'gradient', bgStart: '#0a0a1e', bgEnd: '#001a3e' },
    design: {
      bg: { type: 'gradient', start: '#0a0a1e', end: '#001a3e', dir: 'to-bottom' },
      title:    { text: '年度最强\n数码神器', x: 0.5, y: 0.38, fontSize: 0.075, color: '#00d4ff', fontWeight: 'bold', align: 'center' },
      subtitle: { text: '深度测评 · 良心推荐', x: 0.5, y: 0.60, fontSize: 0.035, color: 'rgba(0,212,255,0.75)', align: 'center' },
    }
  },

  // 知识科普：大字+图标（小透明明风）
  {
    id: 'dy_5', name: '大字图标·知识科普', category: 'shortVideo',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 720, canvasHeight: 1280, bgType: 'gradient', bgStart: '#1565C0', bgEnd: '#0D47A1' },
    design: {
      bg: { type: 'gradient', start: '#1565C0', end: '#0D47A1', dir: 'to-bottom' },
      title:    { text: '💡 这件事\n99%的人不知道', x: 0.5, y: 0.37, fontSize: 0.068, color: '#ffffff', fontWeight: 'bold', align: 'center' },
      subtitle: { text: '科普 · 冷知识 · 长见识', x: 0.5, y: 0.61, fontSize: 0.033, color: 'rgba(255,255,255,0.8)', align: 'center' },
    }
  },

  // 美食暖色调：固定排版（菜男风）
  {
    id: 'dy_6', name: '暖色美食·诱人排版', category: 'shortVideo',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 720, canvasHeight: 1280, bgType: 'gradient', bgStart: '#FF8C00', bgEnd: '#FF4500' },
    design: {
      bg: { type: 'gradient', start: '#FF8C00', end: '#FF4500', dir: 'to-bottom' },
      title:    { text: '🍜 今天吃什么\n超下饭！', x: 0.5, y: 0.37, fontSize: 0.072, color: '#ffffff', fontWeight: 'bold', align: 'center' },
      subtitle: { text: '家常菜 · 简单美味', x: 0.5, y: 0.60, fontSize: 0.038, color: 'rgba(255,255,255,0.9)', align: 'center' },
    }
  },

  // 旅行风景+大字（邵约伦风）
  {
    id: 'dy_7', name: '旅行大字·风景封面', category: 'shortVideo',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 720, canvasHeight: 1280, bgType: 'gradient', bgStart: '#1a6b3c', bgEnd: '#2e8b57' },
    design: {
      bg: { type: 'gradient', start: '#1a6b3c', end: '#2e8b57', dir: 'to-bottom' },
      title:    { text: '🌍 这里太美了\n一生必去一次！', x: 0.5, y: 0.37, fontSize: 0.068, color: '#ffffff', fontWeight: 'bold', align: 'center' },
      subtitle: { text: '旅行日记 · 打卡攻略', x: 0.5, y: 0.61, fontSize: 0.034, color: 'rgba(255,255,255,0.85)', align: 'center' },
    }
  },

  // 探店人物+地点大字（大logo风）
  {
    id: 'dy_8', name: '探店地点·人物大字', category: 'shortVideo',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 720, canvasHeight: 1280, bgType: 'gradient', bgStart: '#2C1810', bgEnd: '#5D2E0C' },
    design: {
      bg: { type: 'gradient', start: '#2C1810', end: '#5D2E0C', dir: 'to-bottom' },
      title:    { text: '🍖 北京这家店\n我吃了50次！', x: 0.5, y: 0.37, fontSize: 0.068, color: '#FFD700', fontWeight: 'bold', align: 'center' },
      subtitle: { text: '探店实测 · 不踩雷指南', x: 0.5, y: 0.61, fontSize: 0.033, color: 'rgba(255,215,0,0.8)', align: 'center' },
    }
  },

  // 穿搭人物+关键词（一栗小莎子风）
  {
    id: 'dy_9', name: '穿搭关键词·时尚竖版', category: 'shortVideo',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 720, canvasHeight: 1280, bgType: 'gradient', bgStart: '#F8F0E3', bgEnd: '#EDD9B5' },
    design: {
      bg: { type: 'gradient', start: '#F8F0E3', end: '#EDD9B5', dir: 'to-bottom' },
      title:    { text: '今日穿搭\n超显瘦！',  x: 0.5, y: 0.38, fontSize: 0.075, color: '#3E2723', fontWeight: 'bold', align: 'center' },
      subtitle: { text: '穿搭 · 显高显瘦', x: 0.5, y: 0.60, fontSize: 0.038, color: 'rgba(62,39,35,0.7)', align: 'center' },
    }
  },

  // PPT日记：统一左字右图横版
  {
    id: 'dy_10', name: '左字右图·PPT横版', category: 'video',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 1280, canvasHeight: 720, bgType: 'color', color: '#F5F5F5' },
    design: {
      bg: { type: 'color', color: '#F5F5F5' },
      title:    { text: '一页PPT讲清楚\n这个问题', x: 0.28, y: 0.38, fontSize: 0.075, color: '#1a1a1a', fontWeight: 'bold', align: 'left' },
      subtitle: { text: '设计干货 · 提升效率', x: 0.28, y: 0.63, fontSize: 0.036, color: '#666666', align: 'left' },
    }
  },

  // ══════════════════════════════════════════
  // 快手风格模板
  // ══════════════════════════════════════════

  // 大脸妹风：生活大字+纯色
  {
    id: 'ks_1', name: '纯色大字·生活vlog', category: 'shortVideo',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 720, canvasHeight: 1280, bgType: 'color', color: '#E91E63' },
    design: {
      bg: { type: 'color', color: '#E91E63' },
      title:    { text: '我的日常生活\n分享给你看～', x: 0.5, y: 0.38, fontSize: 0.072, color: '#ffffff', fontWeight: 'bold', align: 'center' },
      subtitle: { text: '生活 · 记录 · 分享', x: 0.5, y: 0.61, fontSize: 0.038, color: 'rgba(255,255,255,0.85)', align: 'center' },
    }
  },

  // 汽车评测：车图+大字参数（阿哲说车风）
  {
    id: 'ks_2', name: '汽车参数·大字测评', category: 'video',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 1280, canvasHeight: 720, bgType: 'gradient', bgStart: '#0d0d0d', bgEnd: '#1a1a2e' },
    design: {
      bg: { type: 'gradient', start: '#0d0d0d', end: '#1a1a2e', dir: 'to-right' },
      title:    { text: '这台车值不值\n50万买吗？', x: 0.5, y: 0.38, fontSize: 0.078, color: '#ffffff', fontWeight: 'bold', align: 'center' },
      subtitle: { text: '汽车深测 · 真实体验', x: 0.5, y: 0.58, fontSize: 0.036, color: '#FF6B00', align: 'center' },
    }
  },

  // 李永乐风：白底黑字+公式
  {
    id: 'ks_3', name: '白底黑字·科普讲解', category: 'knowledge',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 1280, canvasHeight: 720, bgType: 'color', color: '#FAFAFA' },
    design: {
      bg: { type: 'color', color: '#FAFAFA' },
      title:    { text: '为什么1+1=2？\n数学家也争了100年', x: 0.5, y: 0.37, fontSize: 0.065, color: '#1a1a1a', fontWeight: 'bold', align: 'center' },
      subtitle: { text: '科普 · 数学 · 知识', x: 0.5, y: 0.63, fontSize: 0.034, color: '#555555', align: 'center' },
    }
  },

  // 张同学：乡村纪实+大字标题
  {
    id: 'ks_4', name: '乡村纪实·田园大字', category: 'shortVideo',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 720, canvasHeight: 1280, bgType: 'gradient', bgStart: '#3E2723', bgEnd: '#5D4037' },
    design: {
      bg: { type: 'gradient', start: '#3E2723', end: '#5D4037', dir: 'to-bottom' },
      title:    { text: '农村的一天\n从凌晨5点开始', x: 0.5, y: 0.38, fontSize: 0.070, color: '#FFF8E1', fontWeight: 'bold', align: 'center' },
      subtitle: { text: '三农 · 乡村 · 真实记录', x: 0.5, y: 0.61, fontSize: 0.034, color: 'rgba(255,248,225,0.75)', align: 'center' },
    }
  },

  // 带货产品+大字卖点（小影夫妇风）
  {
    id: 'ks_5', name: '带货卖点·产品大字', category: 'ecommerce',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 720, canvasHeight: 1280, bgType: 'gradient', bgStart: '#FF3D00', bgEnd: '#FF6D00' },
    design: {
      bg: { type: 'gradient', start: '#FF3D00', end: '#FF6D00', dir: 'to-bottom' },
      title:    { text: '🔥 这个东西\n用了就离不开！', x: 0.5, y: 0.37, fontSize: 0.072, color: '#ffffff', fontWeight: 'bold', align: 'center' },
      subtitle: { text: '限时特惠 · 点击抢购', x: 0.5, y: 0.61, fontSize: 0.038, color: '#FFE082', align: 'center' },
    }
  },

  // 户外风景+大字（户外平头哥风）
  {
    id: 'ks_6', name: '户外风景·大字磅礴', category: 'shortVideo',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 720, canvasHeight: 1280, bgType: 'gradient', bgStart: '#1B5E20', bgEnd: '#4CAF50' },
    design: {
      bg: { type: 'gradient', start: '#1B5E20', end: '#4CAF50', dir: 'to-bottom' },
      title:    { text: '徒步30公里\n终于到了顶！', x: 0.5, y: 0.38, fontSize: 0.072, color: '#ffffff', fontWeight: 'bold', align: 'center' },
      subtitle: { text: '户外 · 挑战 · 自我突破', x: 0.5, y: 0.61, fontSize: 0.034, color: 'rgba(255,255,255,0.85)', align: 'center' },
    }
  },

  // 娱乐人物+大字话题（散打哥风）
  {
    id: 'ks_7', name: '娱乐话题·人物大字', category: 'shortVideo',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 720, canvasHeight: 1280, bgType: 'gradient', bgStart: '#880E4F', bgEnd: '#C2185B' },
    design: {
      bg: { type: 'gradient', start: '#880E4F', end: '#C2185B', dir: 'to-bottom' },
      title:    { text: '😱 这件事\n让我笑了三天！', x: 0.5, y: 0.38, fontSize: 0.070, color: '#ffffff', fontWeight: 'bold', align: 'center' },
      subtitle: { text: '娱乐 · 搞笑 · 今日话题', x: 0.5, y: 0.61, fontSize: 0.034, color: 'rgba(255,255,255,0.85)', align: 'center' },
    }
  },

  // 短剧人物+标题（陈翔六点半风）
  {
    id: 'ks_8', name: '短剧人物·剧情悬念', category: 'shortVideo',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 720, canvasHeight: 1280, bgType: 'gradient', bgStart: '#1A1A1A', bgEnd: '#3D2B1F' },
    design: {
      bg: { type: 'gradient', start: '#1A1A1A', end: '#3D2B1F', dir: 'to-bottom' },
      title:    { text: '当他发现真相\n那一刻沉默了…', x: 0.5, y: 0.38, fontSize: 0.068, color: '#FFE57F', fontWeight: 'bold', align: 'center' },
      subtitle: { text: '短剧 · 情感 · 反转故事', x: 0.5, y: 0.62, fontSize: 0.033, color: 'rgba(255,229,127,0.75)', align: 'center' },
    }
  },

  // 吃货美食暖色调（吃货欧弟风）
  {
    id: 'ks_9', name: '吃货暖色·美食打卡', category: 'shortVideo',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 720, canvasHeight: 1280, bgType: 'gradient', bgStart: '#BF360C', bgEnd: '#E64A19' },
    design: {
      bg: { type: 'gradient', start: '#BF360C', end: '#E64A19', dir: 'to-bottom' },
      title:    { text: '🍕 这家店排队\n排到了凌晨！', x: 0.5, y: 0.38, fontSize: 0.070, color: '#ffffff', fontWeight: 'bold', align: 'center' },
      subtitle: { text: '美食 · 打卡 · 吃货必看', x: 0.5, y: 0.61, fontSize: 0.035, color: '#FFE0B2', align: 'center' },
    }
  },

  // 三农场景+大字（农村四哥风）
  {
    id: 'ks_10', name: '三农大字·乡村场景', category: 'shortVideo',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 720, canvasHeight: 1280, bgType: 'gradient', bgStart: '#33691E', bgEnd: '#558B2F' },
    design: {
      bg: { type: 'gradient', start: '#33691E', end: '#558B2F', dir: 'to-bottom' },
      title:    { text: '🌾 农村腌制\n三十年老手艺', x: 0.5, y: 0.38, fontSize: 0.072, color: '#F1F8E9', fontWeight: 'bold', align: 'center' },
      subtitle: { text: '三农 · 传统手艺 · 记录', x: 0.5, y: 0.62, fontSize: 0.034, color: 'rgba(241,248,233,0.8)', align: 'center' },
    }
  },

  // ══════════════════════════════════════════
  // 视频号风格模板
  // ══════════════════════════════════════════

  // 房琪风：旅行风景+金句
  {
    id: 'wx_1', name: '旅行金句·诗意横版', category: 'video',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 1280, canvasHeight: 720, bgType: 'gradient', bgStart: '#1A237E', bgEnd: '#283593' },
    design: {
      bg: { type: 'gradient', start: '#1A237E', end: '#283593', dir: 'to-bottom-right' },
      title:    { text: '「去远方，去看见\n去成为更好的自己」', x: 0.5, y: 0.38, fontSize: 0.060, color: '#ffffff', fontWeight: 'bold', align: 'center' },
      subtitle: { text: '旅行 · 人文 · 生活方式', x: 0.5, y: 0.62, fontSize: 0.034, color: 'rgba(255,255,255,0.7)', align: 'center' },
    }
  },

  // 极简生活：一条视频风
  {
    id: 'wx_2', name: '极简生活·大字留白', category: 'video',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 1280, canvasHeight: 720, bgType: 'color', color: '#FAFAFA' },
    design: {
      bg: { type: 'color', color: '#FAFAFA' },
      title:    { text: '极简的生活\n是一种修行', x: 0.5, y: 0.38, fontSize: 0.072, color: '#1A1A1A', fontWeight: 'bold', align: 'center' },
      subtitle: { text: '生活 · 极简 · 美学', x: 0.5, y: 0.62, fontSize: 0.034, color: '#888888', align: 'center' },
    }
  },

  // 法律讲解：人物+大字（罗翔风）
  {
    id: 'wx_3', name: '知识干货·权威大字', category: 'knowledge',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 1280, canvasHeight: 720, bgType: 'gradient', bgStart: '#1C1C1C', bgEnd: '#2D2D2D' },
    design: {
      bg: { type: 'gradient', start: '#1C1C1C', end: '#2D2D2D', dir: 'to-bottom-right' },
      title:    { text: '这个法律知识\n真的很重要！', x: 0.5, y: 0.38, fontSize: 0.075, color: '#ffffff', fontWeight: 'bold', align: 'center' },
      subtitle: { text: '法律 · 常识 · 人人必知', x: 0.5, y: 0.60, fontSize: 0.036, color: '#FFC107', align: 'center' },
    }
  },

  // 财经大字+图标（半佛仙人风）
  {
    id: 'wx_4', name: '财经大字·商业干货', category: 'knowledge',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 1280, canvasHeight: 720, bgType: 'gradient', bgStart: '#0D1B2A', bgEnd: '#1B2838' },
    design: {
      bg: { type: 'gradient', start: '#0D1B2A', end: '#1B2838', dir: 'to-right' },
      title:    { text: '💰 这个行业\n正在悄悄暴富', x: 0.5, y: 0.37, fontSize: 0.072, color: '#FFD700', fontWeight: 'bold', align: 'center' },
      subtitle: { text: '财经 · 商业洞察 · 趋势', x: 0.5, y: 0.62, fontSize: 0.035, color: 'rgba(255,215,0,0.7)', align: 'center' },
    }
  },

  // 职场干货（何运晨风）
  {
    id: 'wx_5', name: '职场干货·专业感', category: 'knowledge',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 1280, canvasHeight: 720, bgType: 'gradient', bgStart: '#002171', bgEnd: '#1565C0' },
    design: {
      bg: { type: 'gradient', start: '#002171', end: '#1565C0', dir: 'to-bottom-right' },
      title:    { text: '升职加薪的5个\n底层逻辑', x: 0.5, y: 0.38, fontSize: 0.070, color: '#ffffff', fontWeight: 'bold', align: 'center' },
      subtitle: { text: '职场 · 成长 · 干货分享', x: 0.5, y: 0.62, fontSize: 0.034, color: 'rgba(255,255,255,0.75)', align: 'center' },
    }
  },

  // 搞笑人物+大字（papi酱风）
  {
    id: 'wx_6', name: '搞笑人物·魔性大字', category: 'shortVideo',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 720, canvasHeight: 1280, bgType: 'gradient', bgStart: '#FF6F00', bgEnd: '#FFA000' },
    design: {
      bg: { type: 'gradient', start: '#FF6F00', end: '#FFA000', dir: 'to-bottom' },
      title:    { text: '😂 这种人\n你身边一定有！', x: 0.5, y: 0.38, fontSize: 0.072, color: '#ffffff', fontWeight: 'bold', align: 'center' },
      subtitle: { text: '搞笑 · 日常 · 你能懂', x: 0.5, y: 0.61, fontSize: 0.036, color: 'rgba(255,255,255,0.9)', align: 'center' },
    }
  },

  // 国风场景+小字（李子柒风）
  {
    id: 'wx_7', name: '国风田园·古典意境', category: 'video',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 1280, canvasHeight: 720, bgType: 'gradient', bgStart: '#2E7D32', bgEnd: '#1B5E20' },
    design: {
      bg: { type: 'gradient', start: '#2E7D32', end: '#1B5E20', dir: 'to-bottom-right' },
      title:    { text: '一岁一枯荣\n四季有归处', x: 0.5, y: 0.38, fontSize: 0.068, color: '#FFF9C4', fontWeight: 'bold', align: 'center' },
      subtitle: { text: '国风 · 田园 · 东方生活美学', x: 0.5, y: 0.62, fontSize: 0.032, color: 'rgba(255,249,196,0.8)', align: 'center' },
    }
  },

  // 带货金句（董宇辉风）
  {
    id: 'wx_8', name: '带货金句·文化感', category: 'ecommerce',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 1280, canvasHeight: 720, bgType: 'gradient', bgStart: '#0A0E1A', bgEnd: '#1A2744' },
    design: {
      bg: { type: 'gradient', start: '#0A0E1A', end: '#1A2744', dir: 'to-bottom-right' },
      title:    { text: '「每一件好物\n都是生活的注脚」', x: 0.5, y: 0.38, fontSize: 0.060, color: '#ffffff', fontWeight: 'bold', align: 'center' },
      subtitle: { text: '文化带货 · 品质生活', x: 0.5, y: 0.63, fontSize: 0.034, color: '#90CAF9', align: 'center' },
    }
  },

  // 健身动作大字（刘畊宏风）
  {
    id: 'wx_9', name: '健身大字·能量感', category: 'shortVideo',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 720, canvasHeight: 1280, bgType: 'gradient', bgStart: '#B71C1C', bgEnd: '#D32F2F' },
    design: {
      bg: { type: 'gradient', start: '#B71C1C', end: '#D32F2F', dir: 'to-bottom' },
      title:    { text: '🏋️ 30天打卡\n肉眼可见的变化！', x: 0.5, y: 0.37, fontSize: 0.068, color: '#ffffff', fontWeight: 'bold', align: 'center' },
      subtitle: { text: '健身 · 减脂 · 跟我一起动', x: 0.5, y: 0.61, fontSize: 0.034, color: '#FFCDD2', align: 'center' },
    }
  },

  // 脱口秀人物+标题（李诞风）
  {
    id: 'wx_10', name: '脱口秀·幽默感', category: 'video',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 1280, canvasHeight: 720, bgType: 'color', color: '#212121' },
    design: {
      bg: { type: 'color', color: '#212121' },
      title:    { text: '人生最大的笑话\n就是认真', x: 0.5, y: 0.38, fontSize: 0.070, color: '#ffffff', fontWeight: 'bold', align: 'center' },
      subtitle: { text: '脱口秀 · 人生哲学 · 幽默', x: 0.5, y: 0.62, fontSize: 0.034, color: '#BDBDBD', align: 'center' },
    }
  },

  // ══════════════════════════════════════════
  // 小红书风格模板
  // ══════════════════════════════════════════

  // 旅行金句（房琪kiki风）
  {
    id: 'xhs_1', name: '小红书旅行·金句卡', category: 'shortVideo',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 720, canvasHeight: 900, bgType: 'gradient', bgStart: '#E8EAF6', bgEnd: '#C5CAE9' },
    design: {
      bg: { type: 'gradient', start: '#E8EAF6', end: '#C5CAE9', dir: 'to-bottom' },
      title:    { text: '✈️ 去旅行吧\n趁还年轻', x: 0.5, y: 0.36, fontSize: 0.088, color: '#283593', fontWeight: 'bold', align: 'center' },
      subtitle: { text: '旅行 | 生活方式 | 打卡攻略', x: 0.5, y: 0.61, fontSize: 0.036, color: 'rgba(40,53,147,0.7)', align: 'center' },
    }
  },

  // 设计极简+大字（这个设计有点贵风）
  {
    id: 'xhs_2', name: '极简设计·白底大字', category: 'shortVideo',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 720, canvasHeight: 900, bgType: 'color', color: '#FFFFFF' },
    design: {
      bg: { type: 'color', color: '#FFFFFF' },
      title:    { text: '这个设计\n真的绝了！', x: 0.5, y: 0.35, fontSize: 0.090, color: '#000000', fontWeight: 'bold', align: 'center' },
      subtitle: { text: '设计 | 灵感 | UI/UX', x: 0.5, y: 0.60, fontSize: 0.038, color: '#9E9E9E', align: 'center' },
    }
  },

  // 家居氛围感+大字（阿水水风）
  {
    id: 'xhs_3', name: '家居氛围·莫兰迪', category: 'shortVideo',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 720, canvasHeight: 900, bgType: 'gradient', bgStart: '#D7CCC8', bgEnd: '#BCAAA4' },
    design: {
      bg: { type: 'gradient', start: '#D7CCC8', end: '#BCAAA4', dir: 'to-bottom' },
      title:    { text: '我把家改造成了\n杂志里的样子', x: 0.5, y: 0.36, fontSize: 0.075, color: '#3E2723', fontWeight: 'bold', align: 'center' },
      subtitle: { text: '家居 | 改造 | 氛围感', x: 0.5, y: 0.61, fontSize: 0.036, color: 'rgba(62,39,35,0.7)', align: 'center' },
    }
  },

  // 美妆人物+大字（原来是西门大嫂风）
  {
    id: 'xhs_4', name: '美妆大字·种草感', category: 'shortVideo',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 720, canvasHeight: 900, bgType: 'gradient', bgStart: '#FCE4EC', bgEnd: '#F8BBD0' },
    design: {
      bg: { type: 'gradient', start: '#FCE4EC', end: '#F8BBD0', dir: 'to-bottom' },
      title:    { text: '🌹 用了就后悔\n没早点发现它！', x: 0.5, y: 0.36, fontSize: 0.075, color: '#880E4F', fontWeight: 'bold', align: 'center' },
      subtitle: { text: '美妆 | 好物 | 种草必看', x: 0.5, y: 0.61, fontSize: 0.036, color: 'rgba(136,14,79,0.7)', align: 'center' },
    }
  },

  // 穿搭关键词（三木妈妈风）
  {
    id: 'xhs_5', name: '穿搭种草·关键词', category: 'shortVideo',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 720, canvasHeight: 900, bgType: 'gradient', bgStart: '#FFF8E1', bgEnd: '#FFECB3' },
    design: {
      bg: { type: 'gradient', start: '#FFF8E1', end: '#FFECB3', dir: 'to-bottom' },
      title:    { text: '今日穿搭\n显瘦10斤！', x: 0.5, y: 0.36, fontSize: 0.085, color: '#E65100', fontWeight: 'bold', align: 'center' },
      subtitle: { text: '穿搭 | 显瘦 | 日常 OOTD', x: 0.5, y: 0.61, fontSize: 0.036, color: 'rgba(230,81,0,0.75)', align: 'center' },
    }
  },

  // 测评白底+大字（老爸评测风）
  {
    id: 'xhs_6', name: '测评白底·客观大字', category: 'ecommerce',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 720, canvasHeight: 900, bgType: 'color', color: '#F5F5F5' },
    design: {
      bg: { type: 'color', color: '#F5F5F5' },
      title:    { text: '花300元买的\n和3000元的差距', x: 0.5, y: 0.36, fontSize: 0.072, color: '#212121', fontWeight: 'bold', align: 'center' },
      subtitle: { text: '真实测评 | 避坑 | 良心推荐', x: 0.5, y: 0.62, fontSize: 0.035, color: '#757575', align: 'center' },
    }
  },

  // 健康+图标（丁香医生风）
  {
    id: 'xhs_7', name: '健康科普·权威感', category: 'knowledge',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 720, canvasHeight: 900, bgType: 'gradient', bgStart: '#E3F2FD', bgEnd: '#BBDEFB' },
    design: {
      bg: { type: 'gradient', start: '#E3F2FD', end: '#BBDEFB', dir: 'to-bottom' },
      title:    { text: '🩺 医生不会告诉你\n的10个养生秘密', x: 0.5, y: 0.35, fontSize: 0.068, color: '#0D47A1', fontWeight: 'bold', align: 'center' },
      subtitle: { text: '健康 | 科普 | 医学知识', x: 0.5, y: 0.63, fontSize: 0.034, color: 'rgba(13,71,161,0.75)', align: 'center' },
    }
  },

  // 数码统一科技风（DS桌面布置风）
  {
    id: 'xhs_8', name: '数码科技·桌面感', category: 'shortVideo',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 720, canvasHeight: 900, bgType: 'gradient', bgStart: '#0D0D1A', bgEnd: '#1A1A33' },
    design: {
      bg: { type: 'gradient', start: '#0D0D1A', end: '#1A1A33', dir: 'to-bottom' },
      title:    { text: '⌨️ 我的桌面\n全部换新了！', x: 0.5, y: 0.36, fontSize: 0.078, color: '#7C4DFF', fontWeight: 'bold', align: 'center' },
      subtitle: { text: '数码 | 桌面 | 装机攻略', x: 0.5, y: 0.61, fontSize: 0.035, color: 'rgba(124,77,255,0.8)', align: 'center' },
    }
  },

  // 宠物+美食（料理猫王风）
  {
    id: 'xhs_9', name: '宠物美食·暖萌感', category: 'shortVideo',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 720, canvasHeight: 900, bgType: 'gradient', bgStart: '#FFF3E0', bgEnd: '#FFE0B2' },
    design: {
      bg: { type: 'gradient', start: '#FFF3E0', end: '#FFE0B2', dir: 'to-bottom' },
      title:    { text: '🐱 给猫咪做了\n一顿五星大餐！', x: 0.5, y: 0.36, fontSize: 0.072, color: '#E65100', fontWeight: 'bold', align: 'center' },
      subtitle: { text: '宠物 | 美食 | 猫狗日常', x: 0.5, y: 0.61, fontSize: 0.036, color: 'rgba(230,81,0,0.75)', align: 'center' },
    }
  },

  // 极简生活+大字（一条视频风）
  {
    id: 'xhs_10', name: '极简美学·竖版卡片', category: 'shortVideo',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 720, canvasHeight: 900, bgType: 'color', color: '#F9F9F9' },
    design: {
      bg: { type: 'color', color: '#F9F9F9' },
      title:    { text: '断舍离之后\n我整个人都轻了', x: 0.5, y: 0.36, fontSize: 0.078, color: '#212121', fontWeight: 'bold', align: 'center' },
      subtitle: { text: '极简 | 生活方式 | 断舍离', x: 0.5, y: 0.61, fontSize: 0.035, color: '#9E9E9E', align: 'center' },
    }
  },

  // ══════════════════════════════════════════
  // 额外通用模板（横/竖混合）
  // ══════════════════════════════════════════

  // 莫兰迪色系横版
  {
    id: 'extra_1', name: '莫兰迪·高级横版', category: 'video',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 1280, canvasHeight: 720, bgType: 'gradient', bgStart: '#B0BEC5', bgEnd: '#90A4AE' },
    design: {
      bg: { type: 'gradient', start: '#B0BEC5', end: '#90A4AE', dir: 'to-bottom-right' },
      title:    { text: '高级感来自\n克制', x: 0.5, y: 0.38, fontSize: 0.080, color: '#263238', fontWeight: 'bold', align: 'center' },
      subtitle: { text: '莫兰迪 · 高级色系 · 美学', x: 0.5, y: 0.62, fontSize: 0.034, color: 'rgba(38,50,56,0.7)', align: 'center' },
    }
  },

  // 上下分栏黑白
  {
    id: 'extra_2', name: '上下分栏·黑白撞色', category: 'video',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 1280, canvasHeight: 720, bgType: 'gradient', bgStart: '#000000', bgEnd: '#212121' },
    design: {
      bg: { type: 'gradient', start: '#000000', end: '#212121', dir: 'to-bottom' },
      title:    { text: '黑白之间\n是最锋利的对比', x: 0.5, y: 0.37, fontSize: 0.075, color: '#ffffff', fontWeight: 'bold', align: 'center' },
      subtitle: { text: 'BLACK & WHITE · CONTRAST', x: 0.5, y: 0.62, fontSize: 0.034, color: 'rgba(255,255,255,0.5)', align: 'center' },
    }
  },

  // 渐变紫竖版
  {
    id: 'extra_3', name: '渐变紫·梦幻竖版', category: 'shortVideo',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 720, canvasHeight: 1280, bgType: 'gradient', bgStart: '#4527A0', bgEnd: '#7B1FA2' },
    design: {
      bg: { type: 'gradient', start: '#4527A0', end: '#7B1FA2', dir: 'to-bottom' },
      title:    { text: '✨ 愿你所有\n期待都能实现', x: 0.5, y: 0.38, fontSize: 0.072, color: '#E1BEE7', fontWeight: 'bold', align: 'center' },
      subtitle: { text: '梦想 · 希望 · 每日能量', x: 0.5, y: 0.61, fontSize: 0.035, color: 'rgba(225,190,231,0.8)', align: 'center' },
    }
  },

  // 大字番茄红
  {
    id: 'extra_4', name: '番茄红·爆款大字', category: 'shortVideo',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 720, canvasHeight: 1280, bgType: 'color', color: '#D32F2F' },
    design: {
      bg: { type: 'color', color: '#D32F2F' },
      title:    { text: '看完这个\n你会后悔没早看！', x: 0.5, y: 0.38, fontSize: 0.070, color: '#ffffff', fontWeight: 'bold', align: 'center' },
      subtitle: { text: '爆款 · 干货 · 必看系列', x: 0.5, y: 0.62, fontSize: 0.036, color: 'rgba(255,255,255,0.85)', align: 'center' },
    }
  },

  // 暗夜霓虹竖版
  {
    id: 'extra_5', name: '霓虹暗夜·科技竖版', category: 'shortVideo',
    thumbnail: null, canvasData: null, builtin: true,
    settings: { canvasWidth: 720, canvasHeight: 1280, bgType: 'gradient', bgStart: '#0a0014', bgEnd: '#14002a' },
    design: {
      bg: { type: 'gradient', start: '#0a0014', end: '#14002a', dir: 'to-bottom' },
      title:    { text: '🌐 未来已来\n你准备好了吗？', x: 0.5, y: 0.38, fontSize: 0.070, color: '#FF00FF', fontWeight: 'bold', align: 'center' },
      subtitle: { text: 'FUTURE · TECH · NEON', x: 0.5, y: 0.62, fontSize: 0.035, color: '#00FFFF', align: 'center' },
    }
  },
];

// 贴纸数据
const STICKER_DATA = {
  labels: [
    { id: 's1', emoji: '🔥', text: '🔥', name: '火热' },
    { id: 's2', emoji: '⭐', text: '⭐', name: '星星' },
    { id: 's3', emoji: '🎁', text: '🎁', name: '礼品' },
    { id: 's4', emoji: '💯', text: '💯', name: '满分' },
    { id: 's5', emoji: '🏆', text: '🏆', name: '冠军' },
    { id: 's6', emoji: '✅', text: '✅', name: '完成' },
    { id: 's7', emoji: '🆕', text: '🆕', name: '新品' },
    { id: 's8', emoji: '🔴', text: '🔴', name: '红点' },
  ],
  arrows: [
    { id: 'a1', emoji: '➡️', text: '→', name: '右箭头' },
    { id: 'a2', emoji: '⬇️', text: '↓', name: '下箭头' },
    { id: 'a3', emoji: '⬆️', text: '↑', name: '上箭头' },
    { id: 'a4', emoji: '↗️', text: '↗', name: '右上' },
    { id: 'a5', emoji: '🔁', text: '↻', name: '循环' },
    { id: 'a6', emoji: '↩️', text: '↩', name: '返回' },
  ],
  icons: [
    { id: 'i1', emoji: '💡', text: '💡', name: '灯泡' },
    { id: 'i2', emoji: '🎯', text: '🎯', name: '目标' },
    { id: 'i3', emoji: '📱', text: '📱', name: '手机' },
    { id: 'i4', emoji: '💰', text: '💰', name: '金钱' },
    { id: 'i5', emoji: '🚀', text: '🚀', name: '火箭' },
    { id: 'i6', emoji: '🎉', text: '🎉', name: '庆祝' },
    { id: 'i7', emoji: '📊', text: '📊', name: '图表' },
    { id: 'i8', emoji: '🌟', text: '🌟', name: '发光' },
  ]
};

// 背景素材数据（渐变SVG作为背景）
const MATERIAL_DATA = {
  backgrounds: [
    { id: 'm1', name: '科技格', type: 'gradient', css: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%)' },
    { id: 'm2', name: '粒子蓝', type: 'gradient', css: 'linear-gradient(to right, #141e30, #243b55)' },
    { id: 'm3', name: '极光', type: 'gradient', css: 'linear-gradient(135deg, #11998e, #38ef7d)' },
    { id: 'm4', name: '日落', type: 'gradient', css: 'linear-gradient(135deg, #f6d365, #fda085)' },
    { id: 'm5', name: '薰衣草', type: 'gradient', css: 'linear-gradient(135deg, #e8cbf0, #c3dbe7)' },
    { id: 'm6', name: '深海', type: 'gradient', css: 'linear-gradient(135deg, #0f2027, #203a43, #2c5364)' },
    { id: 'm7', name: '玫瑰金', type: 'gradient', css: 'linear-gradient(135deg, #f5a7a7, #f9c5b8, #fce4d6)' },
    { id: 'm8', name: '墨绿', type: 'gradient', css: 'linear-gradient(135deg, #134e5e, #71b280)' },
  ],
  icons: [],
  borders: [],
};
