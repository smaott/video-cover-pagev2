/**
 * canvas.js - Fabric.js 画布核心管理
 * 负责：画布初始化、对象操作、缩放、历史记录
 */

const CanvasManager = {
  canvas: null,
  currentWidth: 1280,
  currentHeight: 720,
  zoom: 1,
  maskLayer: null,

  // ===== 初始化 =====
  init() {
    this.canvas = new fabric.Canvas('mainCanvas', {
      width: this.currentWidth,
      height: this.currentHeight,
      backgroundColor: '#1a1a2e',
      selection: true,
      preserveObjectStacking: true,
    });

    this._setupEvents();
    this._setupCustomControls();
    this.fitToScreen();

    // 初始背景
    this.setBackground({ type: 'gradient', start: '#1a1a2e', end: '#0f3460', dir: 'to-bottom-right' });

    // 推入初始历史
    setTimeout(() => {
      Store.pushHistory('初始化', this.getCanvasJSON());
    }, 100);
  },

  // ===== 事件绑定 =====
  _setupEvents() {
    const c = this.canvas;

    c.on('object:selected', (e) => {
      Store.update('selectedObject', e.target);
      LayerManager.renderLayers();
      PropsPanel.updateFromObject(e.target);
    });

    c.on('selection:cleared', () => {
      Store.update('selectedObject', null);
      LayerManager.renderLayers();
      PropsPanel.clearSelection();
    });

    c.on('object:modified', (e) => {
      PropsPanel.updateFromObject(e.target);
      LayerManager.renderLayers();
      Store.pushHistory('修改对象', this.getCanvasJSON());
    });

    c.on('object:added', () => {
      LayerManager.renderLayers();
    });

    c.on('object:removed', () => {
      LayerManager.renderLayers();
    });

    // 右键菜单
    c.on('mouse:down', (opt) => {
      if (opt.e.button === 2) {
        opt.e.preventDefault();
        ContextMenu.show(opt.e, opt.target);
      }
    });

    // 键盘快捷键
    document.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

      if (e.ctrlKey || e.metaKey) {
        if (e.key === 'z' && !e.shiftKey) { e.preventDefault(); this.undo(); }
        if (e.key === 'z' && e.shiftKey) { e.preventDefault(); this.redo(); }
        if (e.key === 'y') { e.preventDefault(); this.redo(); }
        if (e.key === 'd') { e.preventDefault(); this.duplicateSelected(); }
        if (e.key === 'a') { e.preventDefault(); c.selectAll(); c.requestRenderAll(); }
        if (e.key === 'c') { e._copy = true; this.copySelected(); }
        if (e.key === 'v') { this.paste(); }
        if (e.key === 's') { e.preventDefault(); this.saveProject(); }
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        this.deleteSelected();
      }

      // 方向键微移
      const obj = c.getActiveObject();
      if (obj) {
        const step = e.shiftKey ? 10 : 1;
        if (e.key === 'ArrowLeft') { obj.set('left', obj.left - step); c.requestRenderAll(); }
        if (e.key === 'ArrowRight') { obj.set('left', obj.left + step); c.requestRenderAll(); }
        if (e.key === 'ArrowUp') { obj.set('top', obj.top - step); c.requestRenderAll(); }
        if (e.key === 'ArrowDown') { obj.set('top', obj.top + step); c.requestRenderAll(); }
      }
    });
  },

  // ===== 自定义控件 =====
  _setupCustomControls() {
    // 自定义删除控件
    fabric.Object.prototype.controls.deleteControl = new fabric.Control({
      x: 0.5,
      y: -0.5,
      offsetY: -16,
      offsetX: 16,
      cursorStyle: 'pointer',
      mouseUpHandler: (eventData, transform) => {
        const target = transform.target;
        const canvas = target.canvas;
        canvas.remove(target);
        canvas.requestRenderAll();
        Store.pushHistory('删除对象', CanvasManager.getCanvasJSON());
        return true;
      },
      render: (ctx, left, top, styleOverride, fabricObject) => {
        const size = 16;
        ctx.save();
        ctx.translate(left, top);
        ctx.fillStyle = '#e74c3c';
        ctx.beginPath();
        ctx.arc(0, 0, size / 2, 0, 2 * Math.PI);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = '10px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('✕', 0, 0);
        ctx.restore();
      },
      cornerSize: 16,
    });
  },

  // ===== 画布尺寸 =====
  setSize(width, height) {
    this.currentWidth = width;
    this.currentHeight = height;
    Store.update('canvasWidth', width);
    Store.update('canvasHeight', height);
    this.canvas.setWidth(width);
    this.canvas.setHeight(height);
    this.canvas.requestRenderAll();
    this.fitToScreen();
    Notify.info(`画布已调整为 ${width} × ${height}`);
  },

  // ===== 缩放控制 =====
  setZoom(zoom) {
    this.zoom = Math.max(0.1, Math.min(5, zoom));
    Store.update('zoom', this.zoom);
    const container = document.getElementById('canvasContainer');
    container.style.transform = `scale(${this.zoom})`;
    document.getElementById('zoomLevel').textContent = Math.round(this.zoom * 100) + '%';
  },

  zoomIn() { this.setZoom(this.zoom * 1.2); },
  zoomOut() { this.setZoom(this.zoom / 1.2); },

  fitToScreen() {
    const wrapper = document.getElementById('canvasWrapper');
    const wRect = wrapper.getBoundingClientRect();
    const padding = 48;
    const scaleX = (wRect.width - padding) / this.currentWidth;
    const scaleY = (wRect.height - padding) / this.currentHeight;
    const scale = Math.min(scaleX, scaleY, 1);
    this.setZoom(scale);
  },

  // ===== 背景设置 =====
  setBackground(options) {
    const { type } = options;
    const w = this.currentWidth;
    const h = this.currentHeight;

    if (type === 'color') {
      this.canvas.setBackgroundColor(options.color || '#1a1a2e', () => {
        this.canvas.requestRenderAll();
      });
      this._clearBackgroundImage();
    } else if (type === 'gradient') {
      const gradient = this._createGradient(options, w, h);
      this.canvas.setBackgroundColor(gradient, () => {
        this.canvas.requestRenderAll();
      });
      this._clearBackgroundImage();
    } else if (type === 'image') {
      this._setBackgroundImage(options.src);
    }

    Store.pushHistory('设置背景', this.getCanvasJSON());
  },

  _createGradient(options, w, h) {
    const { start = '#667eea', end = '#764ba2', dir = 'to-bottom-right' } = options;

    let coords = { x1: 0, y1: 0, x2: w, y2: h };
    if (dir === 'to-right') coords = { x1: 0, y1: 0, x2: w, y2: 0 };
    else if (dir === 'to-bottom') coords = { x1: 0, y1: 0, x2: 0, y2: h };
    else if (dir === 'to-bottom-right') coords = { x1: 0, y1: 0, x2: w, y2: h };
    else if (dir === 'radial') {
      return new fabric.Gradient({
        type: 'radial',
        coords: { x1: w/2, y1: h/2, x2: w/2, y2: h/2, r1: 0, r2: Math.max(w,h)/2 },
        colorStops: [{ offset: 0, color: start }, { offset: 1, color: end }]
      });
    }

    return new fabric.Gradient({
      type: 'linear',
      coords,
      colorStops: [{ offset: 0, color: start }, { offset: 1, color: end }]
    });
  },

  _clearBackgroundImage() {
    this.canvas.setBackgroundImage(null, () => {});
  },

  _setBackgroundImage(src) {
    fabric.Image.fromURL(src, (img) => {
      img.set({
        scaleX: this.currentWidth / img.width,
        scaleY: this.currentHeight / img.height,
      });
      this.canvas.setBackgroundImage(img, () => {
        this.canvas.requestRenderAll();
      });
    }, { crossOrigin: 'anonymous' });
  },

  // ===== 添加文字 =====
  addText(options = {}) {
    const {
      text = '在此输入文字',
      fontSize = 60,
      color = '#ffffff',
      fontFamily = "'Microsoft YaHei', sans-serif",
      fontWeight = 'normal',
      x = null, y = null,
      align = 'center',
      shadow = false,
    } = options;

    const textObj = new fabric.IText(text, {
      left: x !== null ? x : this.currentWidth / 2,
      top: y !== null ? y : this.currentHeight / 2,
      originX: 'center',
      originY: 'center',
      fontSize,
      fill: color,
      fontFamily,
      fontWeight,
      textAlign: align,
      shadow: shadow ? new fabric.Shadow({ color: 'rgba(0,0,0,0.7)', blur: 10, offsetX: 3, offsetY: 3 }) : null,
      selectable: true,
      editable: true,
    });

    textObj._layerName = '文字层';
    textObj._layerType = 'text';

    this.canvas.add(textObj);
    this.canvas.setActiveObject(textObj);
    this.canvas.requestRenderAll();
    Store.pushHistory('添加文字', this.getCanvasJSON());
    LayerManager.renderLayers();
    return textObj;
  },

  // ===== 添加图片 =====
  addImage(src, options = {}) {
    fabric.Image.fromURL(src, (img) => {
      const maxSize = Math.min(this.currentWidth, this.currentHeight) * 0.6;
      const scale = Math.min(maxSize / img.width, maxSize / img.height, 1);
      img.set({
        left: this.currentWidth / 2,
        top: this.currentHeight / 2,
        originX: 'center',
        originY: 'center',
        scaleX: scale,
        scaleY: scale,
        ...options
      });
      img._layerName = options._layerName || '图片层';
      img._layerType = 'image';
      this.canvas.add(img);
      this.canvas.setActiveObject(img);
      this.canvas.requestRenderAll();
      Store.pushHistory('添加图片', this.getCanvasJSON());
      LayerManager.renderLayers();
    }, { crossOrigin: 'anonymous' });
  },

  // ===== 添加贴纸 =====
  addSticker(stickerData) {
    const textObj = new fabric.Text(stickerData.text || stickerData.emoji, {
      left: this.currentWidth / 2,
      top: this.currentHeight / 2,
      originX: 'center',
      originY: 'center',
      fontSize: 80,
      selectable: true,
    });
    textObj._layerName = stickerData.name || '贴纸';
    textObj._layerType = 'sticker';
    this.canvas.add(textObj);
    this.canvas.setActiveObject(textObj);
    this.canvas.requestRenderAll();
    Store.pushHistory('添加贴纸', this.getCanvasJSON());
    LayerManager.renderLayers();
  },

  // ===== 添加形状 =====
  addShape(type, options = {}) {
    let shape;
    const defaults = {
      left: this.currentWidth / 2,
      top: this.currentHeight / 2,
      originX: 'center',
      originY: 'center',
      fill: 'rgba(255,255,255,0.2)',
      stroke: '#ffffff',
      strokeWidth: 2,
    };

    if (type === 'rect') {
      shape = new fabric.Rect({ ...defaults, width: 200, height: 100, ...options });
    } else if (type === 'circle') {
      shape = new fabric.Circle({ ...defaults, radius: 60, ...options });
    } else if (type === 'triangle') {
      shape = new fabric.Triangle({ ...defaults, width: 120, height: 100, ...options });
    }

    if (shape) {
      shape._layerName = '形状层';
      shape._layerType = 'shape';
      this.canvas.add(shape);
      this.canvas.setActiveObject(shape);
      this.canvas.requestRenderAll();
      Store.pushHistory('添加形状', this.getCanvasJSON());
      LayerManager.renderLayers();
    }
    return shape;
  },

  // ===== 蒙版 =====
  applyMask(type, options = {}) {
    // 移除旧蒙版
    this.removeMask();

    const w = this.currentWidth;
    const h = this.currentHeight;
    const opacity = (options.opacity || 60) / 100;
    const color = options.color || '#000000';

    let gradient;
    const hexToRgba = (hex, a) => {
      const r = parseInt(hex.slice(1,3),16);
      const g = parseInt(hex.slice(3,5),16);
      const b = parseInt(hex.slice(5,7),16);
      return `rgba(${r},${g},${b},${a})`;
    };

    if (type === 'none') return;

    let maskRect;
    if (type === 'gradient-bottom') {
      gradient = new fabric.Gradient({
        type: 'linear',
        coords: { x1: 0, y1: 0, x2: 0, y2: h },
        colorStops: [
          { offset: 0, color: 'transparent' },
          { offset: 1, color: hexToRgba(color, opacity) }
        ]
      });
    } else if (type === 'gradient-top') {
      gradient = new fabric.Gradient({
        type: 'linear',
        coords: { x1: 0, y1: 0, x2: 0, y2: h },
        colorStops: [
          { offset: 0, color: hexToRgba(color, opacity) },
          { offset: 1, color: 'transparent' }
        ]
      });
    } else if (type === 'gradient-left') {
      gradient = new fabric.Gradient({
        type: 'linear',
        coords: { x1: 0, y1: 0, x2: w, y2: 0 },
        colorStops: [
          { offset: 0, color: hexToRgba(color, opacity) },
          { offset: 1, color: 'transparent' }
        ]
      });
    } else if (type === 'gradient-right') {
      gradient = new fabric.Gradient({
        type: 'linear',
        coords: { x1: 0, y1: 0, x2: w, y2: 0 },
        colorStops: [
          { offset: 0, color: 'transparent' },
          { offset: 1, color: hexToRgba(color, opacity) }
        ]
      });
    } else if (type === 'vignette') {
      gradient = new fabric.Gradient({
        type: 'radial',
        coords: { x1: w/2, y1: h/2, x2: w/2, y2: h/2, r1: 0, r2: Math.max(w,h)/1.5 },
        colorStops: [
          { offset: 0, color: 'transparent' },
          { offset: 1, color: hexToRgba(color, opacity) }
        ]
      });
    }

    maskRect = new fabric.Rect({
      left: 0,
      top: 0,
      width: w,
      height: h,
      fill: gradient || hexToRgba(color, opacity),
      selectable: false,
      evented: false,
      _isMask: true,
      _layerName: '蒙版层',
      _layerType: 'mask',
    });

    this.maskLayer = maskRect;
    this.canvas.add(maskRect);
    this.canvas.requestRenderAll();
    Store.pushHistory('添加蒙版', this.getCanvasJSON());
    LayerManager.renderLayers();
  },

  removeMask() {
    if (this.maskLayer) {
      this.canvas.remove(this.maskLayer);
      this.maskLayer = null;
    }
    const masks = this.canvas.getObjects().filter(o => o._isMask);
    masks.forEach(m => this.canvas.remove(m));
    this.canvas.requestRenderAll();
  },

  // ===== 对象操作 =====
  deleteSelected() {
    const active = this.canvas.getActiveObject();
    if (!active) return;
    if (active.type === 'activeSelection') {
      active.getObjects().forEach(obj => this.canvas.remove(obj));
      this.canvas.discardActiveObject();
    } else {
      this.canvas.remove(active);
    }
    this.canvas.requestRenderAll();
    Store.pushHistory('删除对象', this.getCanvasJSON());
    LayerManager.renderLayers();
  },

  duplicateSelected() {
    const active = this.canvas.getActiveObject();
    if (!active) return;
    active.clone((cloned) => {
      cloned.set({ left: active.left + 20, top: active.top + 20 });
      cloned._layerName = (active._layerName || '对象') + '副本';
      cloned._layerType = active._layerType;
      this.canvas.add(cloned);
      this.canvas.setActiveObject(cloned);
      this.canvas.requestRenderAll();
      Store.pushHistory('复制对象', this.getCanvasJSON());
      LayerManager.renderLayers();
    });
  },

  _clipboard: null,
  copySelected() {
    const active = this.canvas.getActiveObject();
    if (active) active.clone((c) => { this._clipboard = c; });
  },

  paste() {
    if (!this._clipboard) return;
    this._clipboard.clone((cloned) => {
      cloned.set({ left: (this._clipboard.left || 0) + 20, top: (this._clipboard.top || 0) + 20 });
      this.canvas.add(cloned);
      this.canvas.setActiveObject(cloned);
      this.canvas.requestRenderAll();
      Store.pushHistory('粘贴对象', this.getCanvasJSON());
      LayerManager.renderLayers();
    });
  },

  bringForward() {
    const obj = this.canvas.getActiveObject();
    if (obj) { this.canvas.bringForward(obj); this.canvas.requestRenderAll(); LayerManager.renderLayers(); }
  },

  sendBackward() {
    const obj = this.canvas.getActiveObject();
    if (obj) { this.canvas.sendBackwards(obj); this.canvas.requestRenderAll(); LayerManager.renderLayers(); }
  },

  bringToFront() {
    const obj = this.canvas.getActiveObject();
    if (obj) { this.canvas.bringToFront(obj); this.canvas.requestRenderAll(); LayerManager.renderLayers(); }
  },

  sendToBack() {
    const obj = this.canvas.getActiveObject();
    if (obj) { this.canvas.sendToBack(obj); this.canvas.requestRenderAll(); LayerManager.renderLayers(); }
  },

  // ===== 历史 =====
  undo() {
    const h = Store.undo();
    if (h) this.loadCanvasJSON(h.canvasData);
    else Notify.warning('已到最早版本');
  },

  redo() {
    const h = Store.redo();
    if (h) this.loadCanvasJSON(h.canvasData);
    else Notify.warning('已是最新版本');
  },

  // ===== 序列化 =====
  getCanvasJSON() {
    return JSON.stringify(this.canvas.toJSON(['_layerName', '_layerType', '_isMask']));
  },

  loadCanvasJSON(jsonStr) {
    if (!jsonStr) return;
    try {
      this.canvas.loadFromJSON(jsonStr, () => {
        this.canvas.requestRenderAll();
        LayerManager.renderLayers();
      });
    } catch(e) {
      console.error('Canvas load error:', e);
    }
  },

  getCanvasDataURL(format = 'png', quality = 1, multiplier = 1) {
    return this.canvas.toDataURL({
      format,
      quality,
      multiplier,
    });
  },

  getThumbnail() {
    return this.canvas.toDataURL({ format: 'jpeg', quality: 0.5, multiplier: 0.2 });
  },

  // ===== 保存项目 =====
  saveProject() {
    const data = this.getCanvasJSON();
    const thumb = this.getThumbnail();
    Store.saveCurrentProject(data, thumb);
    Notify.success('项目已保存');
  },

  // ===== 清空画布 =====
  clear() {
    this.canvas.clear();
    this.canvas.setBackgroundColor('#1a1a2e', () => {});
    this.canvas.requestRenderAll();
    LayerManager.renderLayers();
    Store.pushHistory('清空画布', this.getCanvasJSON());
  },

  // ===== 对象属性更新 =====
  updateSelectedObject(props) {
    const obj = this.canvas.getActiveObject();
    if (!obj) return;
    obj.set(props);
    this.canvas.requestRenderAll();
  },
};

// ===== 右键菜单 =====
const ContextMenu = {
  _el: null,

  show(e, target) {
    this.hide();
    const menu = document.createElement('div');
    menu.className = 'context-menu';
    menu.style.left = e.clientX + 'px';
    menu.style.top = e.clientY + 'px';

    const items = [];
    if (target) {
      items.push({ label: '🔼 移到顶层', action: () => CanvasManager.bringToFront() });
      items.push({ label: '🔽 移到底层', action: () => CanvasManager.sendToBack() });
      items.push({ label: '⬆ 上移一层', action: () => CanvasManager.bringForward() });
      items.push({ label: '⬇ 下移一层', action: () => CanvasManager.sendBackward() });
      items.push({ divider: true });
      items.push({ label: '⊞ 复制', action: () => CanvasManager.duplicateSelected() });
      items.push({ label: '🗑 删除', action: () => CanvasManager.deleteSelected(), danger: true });
    } else {
      items.push({ label: '📋 粘贴', action: () => CanvasManager.paste() });
      items.push({ label: '🖼 适合屏幕', action: () => CanvasManager.fitToScreen() });
    }

    items.forEach(item => {
      if (item.divider) {
        const d = document.createElement('div');
        d.className = 'context-menu-divider';
        menu.appendChild(d);
      } else {
        const el = document.createElement('div');
        el.className = 'context-menu-item' + (item.danger ? ' danger' : '');
        el.textContent = item.label;
        el.addEventListener('click', () => { item.action(); this.hide(); });
        menu.appendChild(el);
      }
    });

    document.body.appendChild(menu);
    this._el = menu;

    setTimeout(() => {
      document.addEventListener('click', () => this.hide(), { once: true });
    }, 10);
  },

  hide() {
    if (this._el) { this._el.remove(); this._el = null; }
  }
};
