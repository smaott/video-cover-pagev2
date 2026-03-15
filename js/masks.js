/**
 * masks.js - 增强版蒙版系统 (Task5)
 * 功能：
 *   1. 渐变蒙版（上/下/左/右/径向/对角）
 *   2. 形状蒙版（矩形/圆形/菱形/三角/心形/星形裁剪）
 *   3. 图案蒙版（条纹/圆点/网格/噪点）
 *   4. 对选中对象应用 clipPath 蒙版
 *   5. 全局蒙版叠加层
 */

const MaskSystem = {

  // 蒙版类型定义
  GRADIENT_MASKS: [
    { id: 'gradient-bottom',   label: '渐变·下方',   icon: '⬇',  dir: 'bottom'    },
    { id: 'gradient-top',      label: '渐变·上方',   icon: '⬆',  dir: 'top'       },
    { id: 'gradient-left',     label: '渐变·左侧',   icon: '⬅',  dir: 'left'      },
    { id: 'gradient-right',    label: '渐变·右侧',   icon: '➡',  dir: 'right'     },
    { id: 'vignette',          label: '暗角',         icon: '◉',  dir: 'vignette'  },
    { id: 'gradient-diag',     label: '对角渐变',     icon: '↘',  dir: 'diagonal'  },
    { id: 'gradient-center',   label: '中心渐变',     icon: '⊙',  dir: 'center'    },
    { id: 'gradient-radial-in',label: '聚焦光晕',     icon: '✦',  dir: 'radial-in' },
  ],

  SHAPE_MASKS: [
    { id: 'clip-circle',   label: '圆形',   icon: '●' },
    { id: 'clip-ellipse',  label: '椭圆',   icon: '⬭' },
    { id: 'clip-diamond',  label: '菱形',   icon: '◆' },
    { id: 'clip-triangle', label: '三角',   icon: '▲' },
    { id: 'clip-hex',      label: '六边形', icon: '⬡' },
    { id: 'clip-star',     label: '星形',   icon: '★' },
    { id: 'clip-heart',    label: '心形',   icon: '♥' },
    { id: 'clip-rect-r',   label: '圆角矩形', icon: '▢' },
    { id: 'clip-arch',     label: '拱形',   icon: '⌓' },
    { id: 'clip-wave',     label: '波浪形', icon: '〜' },
  ],

  PATTERN_MASKS: [
    { id: 'pattern-dots',     label: '圆点',   icon: '··' },
    { id: 'pattern-lines-h',  label: '横线',   icon: '≡' },
    { id: 'pattern-lines-v',  label: '竖线',   icon: '|||' },
    { id: 'pattern-diagonal', label: '斜纹',   icon: '////'},
    { id: 'pattern-grid',     label: '网格',   icon: '⊞' },
    { id: 'pattern-zigzag',   label: '锯齿',   icon: '∿' },
  ],

  _activeMaskId: null,
  _maskLayer: null,

  // ─────────────────────────────────────────
  // 初始化（渲染UI）
  // ─────────────────────────────────────────
  init() {
    this._renderGradientGrid();
    this._renderShapeGrid();
    this._renderPatternGrid();
    this._bindControls();
  },

  _renderGradientGrid() {
    const grid = document.getElementById('gradientMaskGrid');
    if (!grid) return;
    grid.innerHTML = '';
    this.GRADIENT_MASKS.forEach(m => {
      const btn = this._createMaskBtn(m);
      btn.addEventListener('click', () => this._selectMask(m.id, btn));
      grid.appendChild(btn);
    });
    // 移除按钮
    const removeBtn = document.createElement('div');
    removeBtn.className = 'mask-btn-card';
    removeBtn.innerHTML = `<span class="mask-btn-icon" style="color:var(--error)">✕</span><span class="mask-btn-label">移除蒙版</span>`;
    removeBtn.addEventListener('click', () => { this.removeMask(); this._clearActiveState(); });
    grid.appendChild(removeBtn);
  },

  _renderShapeGrid() {
    const grid = document.getElementById('shapeMaskGrid');
    if (!grid) return;
    grid.innerHTML = '';
    this.SHAPE_MASKS.forEach(m => {
      const btn = this._createMaskBtn(m);
      btn.addEventListener('click', () => this._applyClipMask(m.id, btn));
      grid.appendChild(btn);
    });
  },

  _renderPatternGrid() {
    const grid = document.getElementById('patternMaskGrid');
    if (!grid) return;
    grid.innerHTML = '';
    this.PATTERN_MASKS.forEach(m => {
      const btn = this._createMaskBtn(m);
      btn.addEventListener('click', () => this._applyPatternMask(m.id, btn));
      grid.appendChild(btn);
    });
  },

  _createMaskBtn(m) {
    const btn = document.createElement('div');
    btn.className = 'mask-btn-card';
    btn.dataset.maskId = m.id;
    btn.innerHTML = `<span class="mask-btn-icon">${m.icon}</span><span class="mask-btn-label">${m.label}</span>`;
    return btn;
  },

  _clearActiveState() {
    document.querySelectorAll('.mask-btn-card').forEach(b => b.classList.remove('active'));
    this._activeMaskId = null;
  },

  _selectMask(id, btn) {
    this._clearActiveState();
    btn?.classList.add('active');
    this._activeMaskId = id;

    const opacity = parseInt(document.getElementById('maskOpacity')?.value || '60');
    const color   = document.getElementById('maskColor')?.value || '#000000';
    const feather = parseInt(document.getElementById('maskFeather')?.value || '0');

    this.applyGradientMask(id, { opacity, color, feather });
  },

  // ─────────────────────────────────────────
  // 渐变蒙版（全画布覆盖层）
  // ─────────────────────────────────────────
  applyGradientMask(type, options = {}) {
    this.removeMask();

    if (type === 'none') return;

    const w = CanvasManager.currentWidth;
    const h = CanvasManager.currentHeight;
    const opacity = (options.opacity || 60) / 100;
    const color   = options.color || '#000000';

    const hexToRgba = (hex, a) => {
      hex = hex.replace('#', '');
      if (hex.length === 3) hex = hex[0]+hex[0]+hex[1]+hex[1]+hex[2]+hex[2];
      const r = parseInt(hex.slice(0,2),16);
      const g = parseInt(hex.slice(2,4),16);
      const b = parseInt(hex.slice(4,6),16);
      return `rgba(${r},${g},${b},${a})`;
    };

    const transparent = 'rgba(0,0,0,0)';
    const solid = hexToRgba(color, opacity);

    let gradient;
    const dirMap = {
      'gradient-bottom':    () => new fabric.Gradient({ type:'linear', coords:{x1:0,y1:0,x2:0,y2:h},   colorStops:[{offset:0,color:transparent},{offset:1,color:solid}] }),
      'gradient-top':       () => new fabric.Gradient({ type:'linear', coords:{x1:0,y1:0,x2:0,y2:h},   colorStops:[{offset:0,color:solid},{offset:1,color:transparent}] }),
      'gradient-left':      () => new fabric.Gradient({ type:'linear', coords:{x1:0,y1:0,x2:w,y2:0},   colorStops:[{offset:0,color:solid},{offset:1,color:transparent}] }),
      'gradient-right':     () => new fabric.Gradient({ type:'linear', coords:{x1:0,y1:0,x2:w,y2:0},   colorStops:[{offset:0,color:transparent},{offset:1,color:solid}] }),
      'vignette':           () => new fabric.Gradient({ type:'radial', coords:{x1:w/2,y1:h/2,x2:w/2,y2:h/2,r1:0,r2:Math.max(w,h)*0.6}, colorStops:[{offset:0,color:transparent},{offset:0.5,color:'rgba(0,0,0,0)'},{offset:1,color:solid}] }),
      'gradient-diag':      () => new fabric.Gradient({ type:'linear', coords:{x1:0,y1:0,x2:w,y2:h},   colorStops:[{offset:0,color:solid},{offset:1,color:transparent}] }),
      'gradient-center':    () => new fabric.Gradient({ type:'linear', coords:{x1:0,y1:h/2,x2:w,y2:h/2},colorStops:[{offset:0,color:solid},{offset:0.5,color:transparent},{offset:1,color:solid}] }),
      'gradient-radial-in': () => new fabric.Gradient({ type:'radial', coords:{x1:w/2,y1:h/2,x2:w/2,y2:h/2,r1:0,r2:Math.min(w,h)*0.55}, colorStops:[{offset:0,color:solid},{offset:1,color:transparent}] }),
    };

    const gradFn = dirMap[type];
    if (!gradFn) return;
    gradient = gradFn();

    const maskRect = new fabric.Rect({
      left: 0, top: 0, width: w, height: h,
      fill: gradient,
      selectable: false, evented: false,
      _isMask: true, _layerName: '渐变蒙版', _layerType: 'mask',
    });

    this._maskLayer = maskRect;
    CanvasManager.canvas.add(maskRect);
    CanvasManager.canvas.requestRenderAll();
    Store.pushHistory('添加蒙版', CanvasManager.getCanvasJSON());
    if (typeof LayerManager !== 'undefined') LayerManager.renderLayers();
  },

  // ─────────────────────────────────────────
  // 形状蒙版（对选中对象应用clipPath）
  // ─────────────────────────────────────────
  _applyClipMask(shapeId, btn) {
    const canvas = CanvasManager.canvas;
    const obj = canvas?.getActiveObject();
    if (!obj) {
      Notify.warning('请先选中一个对象');
      return;
    }

    this._clearActiveState();
    btn?.classList.add('active');

    const bw = obj.getScaledWidth();
    const bh = obj.getScaledHeight();
    const cx = 0, cy = 0; // clipPath 相对于对象中心

    let clipShape = null;

    switch (shapeId) {
      case 'clip-circle':
        clipShape = new fabric.Circle({ radius: Math.min(bw, bh) / 2, originX:'center', originY:'center', left: cx, top: cy });
        break;
      case 'clip-ellipse':
        clipShape = new fabric.Ellipse({ rx: bw/2, ry: bh/2, originX:'center', originY:'center', left: cx, top: cy });
        break;
      case 'clip-diamond': {
        const hw = bw/2, hh = bh/2;
        clipShape = new fabric.Polygon([
          {x: cx, y: cy - hh}, {x: cx + hw, y: cy}, {x: cx, y: cy + hh}, {x: cx - hw, y: cy}
        ], { originX:'center', originY:'center', left: cx, top: cy });
        break;
      }
      case 'clip-triangle': {
        const hw = bw/2, hh = bh/2;
        clipShape = new fabric.Polygon([
          {x: cx, y: cy - hh}, {x: cx + hw, y: cy + hh}, {x: cx - hw, y: cy + hh}
        ], { originX:'center', originY:'center', left: cx, top: cy });
        break;
      }
      case 'clip-hex': {
        const r = Math.min(bw, bh) / 2;
        const pts = [];
        for (let i = 0; i < 6; i++) {
          const angle = (Math.PI / 180) * (60 * i - 30);
          pts.push({ x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) });
        }
        clipShape = new fabric.Polygon(pts, { originX:'center', originY:'center', left: cx, top: cy });
        break;
      }
      case 'clip-star': {
        const outerR = Math.min(bw, bh) / 2;
        const innerR = outerR * 0.45;
        const pts = [];
        for (let i = 0; i < 10; i++) {
          const angle = (Math.PI / 180) * (36 * i - 90);
          const r = i % 2 === 0 ? outerR : innerR;
          pts.push({ x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) });
        }
        clipShape = new fabric.Polygon(pts, { originX:'center', originY:'center', left: cx, top: cy });
        break;
      }
      case 'clip-heart': {
        const scale = Math.min(bw, bh) / 120;
        const path = `M 0 -30 C 0 -60, -60 -60, -60 -20 C -60 15, 0 55, 0 55 C 0 55, 60 15, 60 -20 C 60 -60, 0 -60, 0 -30 Z`;
        clipShape = new fabric.Path(path, {
          scaleX: scale, scaleY: scale,
          originX:'center', originY:'center', left: cx, top: cy
        });
        break;
      }
      case 'clip-rect-r':
        clipShape = new fabric.Rect({
          width: bw, height: bh, rx: 20, ry: 20,
          originX:'center', originY:'center', left: cx, top: cy
        });
        break;
      case 'clip-arch': {
        const hw = bw / 2, hh = bh / 2;
        const path = `M ${cx-hw} ${cy+hh} L ${cx-hw} ${cy} A ${hw} ${hh} 0 0 1 ${cx+hw} ${cy} L ${cx+hw} ${cy+hh} Z`;
        clipShape = new fabric.Path(path, { originX:'center', originY:'center', left: cx, top: cy });
        break;
      }
      case 'clip-wave': {
        const hw = bw/2, hh = bh/2;
        const amp = hh * 0.15;
        const path = `M ${cx-hw} ${cy-hh} Q ${cx-hw/2} ${cy-hh+amp}, ${cx} ${cy-hh} Q ${cx+hw/2} ${cy-hh-amp}, ${cx+hw} ${cy-hh} L ${cx+hw} ${cy+hh} L ${cx-hw} ${cy+hh} Z`;
        clipShape = new fabric.Path(path, { originX:'center', originY:'center', left: cx, top: cy });
        break;
      }
      default:
        return;
    }

    if (clipShape) {
      obj.clipPath = clipShape;
      canvas.requestRenderAll();
      Store.pushHistory('形状蒙版', CanvasManager.getCanvasJSON());
      Notify.success('已应用形状蒙版');
    }
  },

  // 移除选中对象的 clipPath
  removeClipMask() {
    const obj = CanvasManager.canvas?.getActiveObject();
    if (!obj) return;
    obj.clipPath = null;
    CanvasManager.canvas.requestRenderAll();
    Notify.info('已移除形状蒙版');
  },

  // ─────────────────────────────────────────
  // 图案蒙版（叠加纹理层）
  // ─────────────────────────────────────────
  _applyPatternMask(patternId, btn) {
    this.removeMask(); // 先清除旧的
    this._clearActiveState();
    btn?.classList.add('active');

    const w = CanvasManager.currentWidth;
    const h = CanvasManager.currentHeight;
    const opacity = (parseInt(document.getElementById('maskOpacity')?.value || '40')) / 100;
    const color   = document.getElementById('maskColor')?.value || '#ffffff';

    // 用离屏Canvas生成Pattern
    const patCanvas = document.createElement('canvas');
    const patCtx = patCanvas.getContext('2d');

    switch (patternId) {
      case 'pattern-dots':
        patCanvas.width = patCanvas.height = 16;
        patCtx.fillStyle = 'transparent';
        patCtx.fillRect(0, 0, 16, 16);
        patCtx.fillStyle = color;
        patCtx.globalAlpha = opacity;
        patCtx.beginPath();
        patCtx.arc(8, 8, 2, 0, Math.PI * 2);
        patCtx.fill();
        break;
      case 'pattern-lines-h':
        patCanvas.width = 4; patCanvas.height = 8;
        patCtx.fillStyle = color;
        patCtx.globalAlpha = opacity;
        patCtx.fillRect(0, 0, 4, 1.5);
        break;
      case 'pattern-lines-v':
        patCanvas.width = 8; patCanvas.height = 4;
        patCtx.fillStyle = color;
        patCtx.globalAlpha = opacity;
        patCtx.fillRect(0, 0, 1.5, 4);
        break;
      case 'pattern-diagonal':
        patCanvas.width = patCanvas.height = 8;
        patCtx.strokeStyle = color;
        patCtx.globalAlpha = opacity;
        patCtx.lineWidth = 1;
        patCtx.beginPath();
        patCtx.moveTo(0, 8); patCtx.lineTo(8, 0);
        patCtx.stroke();
        break;
      case 'pattern-grid':
        patCanvas.width = patCanvas.height = 16;
        patCtx.strokeStyle = color;
        patCtx.globalAlpha = opacity;
        patCtx.lineWidth = 0.8;
        patCtx.beginPath();
        patCtx.moveTo(16, 0); patCtx.lineTo(16, 16);
        patCtx.moveTo(0, 16); patCtx.lineTo(16, 16);
        patCtx.stroke();
        break;
      case 'pattern-zigzag':
        patCanvas.width = 16; patCanvas.height = 8;
        patCtx.strokeStyle = color;
        patCtx.globalAlpha = opacity;
        patCtx.lineWidth = 1;
        patCtx.beginPath();
        patCtx.moveTo(0, 8); patCtx.lineTo(4, 0); patCtx.lineTo(8, 8);
        patCtx.lineTo(12, 0); patCtx.lineTo(16, 8);
        patCtx.stroke();
        break;
      default:
        return;
    }

    // 用 Fabric.js Pattern 填充矩形
    const fabricPattern = new fabric.Pattern({
      source: patCanvas,
      repeat: 'repeat',
    });

    const patternRect = new fabric.Rect({
      left: 0, top: 0, width: w, height: h,
      fill: fabricPattern,
      selectable: false, evented: false,
      _isMask: true, _layerName: '图案蒙版', _layerType: 'mask',
    });

    this._maskLayer = patternRect;
    CanvasManager.canvas.add(patternRect);
    CanvasManager.canvas.requestRenderAll();
    Store.pushHistory('添加图案蒙版', CanvasManager.getCanvasJSON());
    if (typeof LayerManager !== 'undefined') LayerManager.renderLayers();
    Notify.success('图案蒙版已应用');
  },

  // ─────────────────────────────────────────
  // 移除全局蒙版层
  // ─────────────────────────────────────────
  removeMask() {
    if (this._maskLayer) {
      CanvasManager.canvas.remove(this._maskLayer);
      this._maskLayer = null;
    }
    const masks = CanvasManager.canvas?.getObjects().filter(o => o._isMask) || [];
    masks.forEach(m => CanvasManager.canvas.remove(m));
    CanvasManager.canvas?.requestRenderAll();
  },

  // ─────────────────────────────────────────
  // 绑定面板控件
  // ─────────────────────────────────────────
  _bindControls() {
    // 蒙版不透明度/颜色实时更新
    document.getElementById('maskOpacity')?.addEventListener('input', (e) => {
      document.getElementById('maskOpacityVal').textContent = e.target.value;
      if (this._activeMaskId) {
        const opacity = parseInt(e.target.value);
        const color   = document.getElementById('maskColor')?.value || '#000000';
        this.applyGradientMask(this._activeMaskId, { opacity, color });
      }
    });

    document.getElementById('maskColor')?.addEventListener('input', () => {
      if (this._activeMaskId) {
        const opacity = parseInt(document.getElementById('maskOpacity')?.value || '60');
        const color   = document.getElementById('maskColor')?.value || '#000000';
        this.applyGradientMask(this._activeMaskId, { opacity, color });
      }
    });

    // 移除clipPath
    document.getElementById('removeClipMaskBtn')?.addEventListener('click', () => {
      this.removeClipMask();
      this._clearActiveState();
    });

    // 移除全局蒙版
    document.getElementById('removeMaskBtn')?.addEventListener('click', () => {
      this.removeMask();
      this._clearActiveState();
    });
  },
};
