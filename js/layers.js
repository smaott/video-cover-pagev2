/**
 * layers.js - 图层管理系统
 * 负责：图层列表渲染、选中同步、可见性、排序
 */
const LayerManager = {

  renderLayers() {
    const list = document.getElementById('layerList');
    if (!list || !CanvasManager.canvas) return;

    const objects = CanvasManager.canvas.getObjects();
    list.innerHTML = '';

    if (objects.length === 0) {
      list.innerHTML = '<div class="empty-state" style="padding:8px 12px"><span style="font-size:11px;color:#606060">暂无图层，开始添加元素</span></div>';
      return;
    }

    // 倒序显示（顶层在前）
    [...objects].reverse().forEach((obj, revIdx) => {
      const idx = objects.length - 1 - revIdx;
      const item = document.createElement('div');
      item.className = 'layer-item';
      item.dataset.index = idx;

      const active = CanvasManager.canvas.getActiveObject();
      if (active === obj) item.classList.add('selected');

      // 缩略图区域
      const thumb = document.createElement('div');
      thumb.className = 'layer-thumb';

      const typeIcon = {
        text: 'T',
        sticker: '⭐',
        image: '🖼',
        shape: '⬜',
        mask: '🎭',
      }[obj._layerType] || '◎';
      thumb.textContent = typeIcon;

      const name = document.createElement('div');
      name.className = 'layer-name';
      name.textContent = obj._layerName || this._getDefaultName(obj);
      name.title = name.textContent;

      item.appendChild(thumb);
      item.appendChild(name);

      item.addEventListener('click', () => {
        CanvasManager.canvas.setActiveObject(obj);
        CanvasManager.canvas.requestRenderAll();
        this.renderLayers();
        PropsPanel.updateFromObject(obj);
      });

      list.appendChild(item);
    });
  },

  _getDefaultName(obj) {
    if (obj.type === 'i-text' || obj.type === 'text') return '文字层';
    if (obj.type === 'image') return '图片层';
    if (obj.type === 'rect') return '矩形';
    if (obj.type === 'circle') return '圆形';
    if (obj.type === 'triangle') return '三角形';
    if (obj.type === 'line') return '线条';
    return '图层';
  },

  moveSelectedUp() {
    CanvasManager.bringForward();
    this.renderLayers();
  },

  moveSelectedDown() {
    CanvasManager.sendBackward();
    this.renderLayers();
  },

  deleteSelected() {
    CanvasManager.deleteSelected();
    this.renderLayers();
  },

  duplicateSelected() {
    CanvasManager.duplicateSelected();
    this.renderLayers();
  },
};

// ===== 属性面板 =====
const PropsPanel = {

  updateFromObject(obj) {
    if (!obj) return;
    const section = document.getElementById('objectPropsSection');
    if (section) {
      section.style.display = 'block';
      document.getElementById('propX').value       = Math.round(obj.left || 0);
      document.getElementById('propY').value       = Math.round(obj.top  || 0);
      document.getElementById('propW').value       = Math.round((obj.width  || 0) * (obj.scaleX || 1));
      document.getElementById('propH').value       = Math.round((obj.height || 0) * (obj.scaleY || 1));
      document.getElementById('propRotation').value = Math.round(obj.angle  || 0);
      document.getElementById('propOpacity').value  = Math.round((obj.opacity || 1) * 100);
    }

    // 文字属性同步
    if (obj.type === 'i-text' || obj.type === 'text') {
      const tc = document.getElementById('textContent');
      if (tc) tc.value = obj.text || '';

      const ff = document.getElementById('fontFamily');
      if (ff) ff.value = obj.fontFamily || "'Microsoft YaHei', sans-serif";

      const fs = document.getElementById('fontSize');
      if (fs) fs.value = obj.fontSize || 48;

      const textColorEl = document.getElementById('textColor');
      const textColorHexEl = document.getElementById('textColorHex');
      if (textColorEl) textColorEl.value = obj.fill || '#ffffff';
      if (textColorHexEl) textColorHexEl.value = obj.fill || '#ffffff';

      const boldBtn = document.getElementById('boldBtn');
      if (boldBtn) boldBtn.classList.toggle('active', obj.fontWeight === 'bold' || obj.fontWeight === '700' || obj.fontWeight === '900' || parseInt(obj.fontWeight) >= 700);

      const italicBtn = document.getElementById('italicBtn');
      if (italicBtn) italicBtn.classList.toggle('active', obj.fontStyle === 'italic');

      // 描边
      const strokeColorEl = document.getElementById('strokeColor');
      const strokeWidthEl = document.getElementById('strokeWidth');
      if (strokeColorEl) strokeColorEl.value = obj.stroke || '#000000';
      if (strokeWidthEl) {
        strokeWidthEl.value = obj.strokeWidth || 0;
        const strokeWidthVal = document.getElementById('strokeWidthVal');
        if (strokeWidthVal) strokeWidthVal.textContent = obj.strokeWidth || 0;
      }

      // 阴影
      const shadowEnabled = document.getElementById('shadowEnabled');
      if (shadowEnabled) shadowEnabled.checked = !!obj.shadow;
    }
  },

  clearSelection() {
    const section = document.getElementById('objectPropsSection');
    if (section) section.style.display = 'none';
  },

  applyPosition() {
    const obj = CanvasManager.canvas?.getActiveObject();
    if (!obj) return;
    const x = parseFloat(document.getElementById('propX').value);
    const y = parseFloat(document.getElementById('propY').value);
    const w = parseFloat(document.getElementById('propW').value);
    const h = parseFloat(document.getElementById('propH').value);
    const rot = parseFloat(document.getElementById('propRotation').value);
    const opacity = parseFloat(document.getElementById('propOpacity').value) / 100;

    if (!isNaN(x)) obj.set('left', x);
    if (!isNaN(y)) obj.set('top', y);
    if (!isNaN(w) && obj.width) obj.set('scaleX', w / obj.width);
    if (!isNaN(h) && obj.height) obj.set('scaleY', h / obj.height);
    if (!isNaN(rot)) obj.set('angle', rot);
    if (!isNaN(opacity)) obj.set('opacity', opacity);

    CanvasManager.canvas.requestRenderAll();
    Store.pushHistory('修改属性', CanvasManager.getCanvasJSON());
  },
};
