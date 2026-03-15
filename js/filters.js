/**
 * filters.js - 增强版滤镜系统 (Task5)
 * 功能：
 *   1. 画布整体CSS滤镜（20+预设）
 *   2. 对选中图片对象应用 Fabric.js 原生图像滤镜
 *   3. 滤镜收藏与自定义参数
 */

const FilterSystem = {

  // ─────────────────────────────────────────
  // 20+ 滤镜预设定义
  // brightness/contrast/saturation: -100~100
  // temperature: -100~100 (暖冷)
  // hue: -180~180 (色相)
  // blur: 0~20 (CSS px)
  // sharpen: 0~100
  // noise: 0~100
  // sepia: 0~100
  // invert: 0/1
  // vignette: 0~100 (暗角强度)
  // ─────────────────────────────────────────
  presets: {
    none:        { label: '原图',    emoji: '🔲', brightness: 0,   contrast: 0,   saturation: 0,   temperature: 0,  hue: 0,   blur: 0,  sharpen: 0,  noise: 0,  sepia: 0,  invert: 0, vignette: 0 },
    // 影视类
    cinema:      { label: '电影',    emoji: '🎬', brightness: -10, contrast: 25,  saturation: -25, temperature: -10,hue: 0,   blur: 0,  sharpen: 20, noise: 5,  sepia: 0,  invert: 0, vignette: 30 },
    noir:        { label: '黑白',    emoji: '🖤', brightness: 0,   contrast: 20,  saturation: -100,temperature: 0,  hue: 0,   blur: 0,  sharpen: 15, noise: 10, sepia: 0,  invert: 0, vignette: 40 },
    vintage:     { label: '复古',    emoji: '📷', brightness: -5,  contrast: 10,  saturation: -30, temperature: 35, hue: 15,  blur: 0,  sharpen: 0,  noise: 15, sepia: 30, invert: 0, vignette: 25 },
    retro80s:    { label: '80年代',  emoji: '🕹', brightness: 5,   contrast: 15,  saturation: 30,  temperature: 20, hue: -20, blur: 0,  sharpen: 0,  noise: 20, sepia: 10, invert: 0, vignette: 20 },
    // 风格类
    fresh:       { label: '清新',    emoji: '🌿', brightness: 12,  contrast: 5,   saturation: 20,  temperature: -15,hue: 5,   blur: 0,  sharpen: 10, noise: 0,  sepia: 0,  invert: 0, vignette: 0 },
    warm:        { label: '暖调',    emoji: '☀️', brightness: 8,   contrast: 5,   saturation: 15,  temperature: 40, hue: 5,   blur: 0,  sharpen: 0,  noise: 0,  sepia: 10, invert: 0, vignette: 10 },
    cool:        { label: '冷调',    emoji: '❄️', brightness: 5,   contrast: 8,   saturation: 5,   temperature: -40,hue: -10, blur: 0,  sharpen: 10, noise: 0,  sepia: 0,  invert: 0, vignette: 10 },
    dramatic:    { label: '戏剧',    emoji: '⚡', brightness: -15, contrast: 40,  saturation: -10, temperature: -5, hue: 0,   blur: 0,  sharpen: 30, noise: 0,  sepia: 0,  invert: 0, vignette: 50 },
    // 电商类
    ecom:        { label: '电商',    emoji: '🛒', brightness: 18,  contrast: 18,  saturation: 28,  temperature: 8,  hue: 0,   blur: 0,  sharpen: 20, noise: 0,  sepia: 0,  invert: 0, vignette: 0 },
    clean:       { label: '简洁',    emoji: '✨', brightness: 20,  contrast: 10,  saturation: -10, temperature: 5,  hue: 0,   blur: 0,  sharpen: 15, noise: 0,  sepia: 0,  invert: 0, vignette: 0 },
    vivid:       { label: '鲜艳',    emoji: '🌈', brightness: 5,   contrast: 20,  saturation: 50,  temperature: 10, hue: 0,   blur: 0,  sharpen: 10, noise: 0,  sepia: 0,  invert: 0, vignette: 0 },
    // 艺术类
    dreamy:      { label: '梦幻',    emoji: '💫', brightness: 15,  contrast: -5,  saturation: 10,  temperature: 5,  hue: 10,  blur: 3,  sharpen: 0,  noise: 0,  sepia: 5,  invert: 0, vignette: 15 },
    faded:       { label: '褪色',    emoji: '🌫', brightness: 20,  contrast: -15, saturation: -20, temperature: 10, hue: 0,   blur: 0,  sharpen: 0,  noise: 5,  sepia: 20, invert: 0, vignette: 5 },
    matte:       { label: '哑光',    emoji: '🎨', brightness: 10,  contrast: -10, saturation: -15, temperature: 5,  hue: 0,   blur: 0,  sharpen: 0,  noise: 0,  sepia: 0,  invert: 0, vignette: 20 },
    lomo:        { label: 'Lomo',    emoji: '📸', brightness: 5,   contrast: 25,  saturation: 20,  temperature: 15, hue: 0,   blur: 0,  sharpen: 0,  noise: 25, sepia: 0,  invert: 0, vignette: 50 },
    // 特效类
    neon:        { label: '霓虹',    emoji: '💜', brightness: -10, contrast: 30,  saturation: 80,  temperature: -20,hue: -30, blur: 0,  sharpen: 0,  noise: 0,  sepia: 0,  invert: 0, vignette: 30 },
    sepia:       { label: '棕褐',    emoji: '🟫', brightness: 5,   contrast: 5,   saturation: -80, temperature: 30, hue: 0,   blur: 0,  sharpen: 0,  noise: 0,  sepia: 80, invert: 0, vignette: 15 },
    blueprint:   { label: '蓝图',    emoji: '🔵', brightness: -5,  contrast: 15,  saturation: -60, temperature: -50,hue: -180,blur: 0,  sharpen: 10, noise: 0,  sepia: 0,  invert: 0, vignette: 20 },
    negative:    { label: '负片',    emoji: '🌑', brightness: 0,   contrast: 0,   saturation: 0,   temperature: 0,  hue: 0,   blur: 0,  sharpen: 0,  noise: 0,  sepia: 0,  invert: 1, vignette: 0 },
    infrared:    { label: '红外',    emoji: '🔴', brightness: 10,  contrast: 20,  saturation: -50, temperature: 50, hue: 120, blur: 0,  sharpen: 0,  noise: 5,  sepia: 0,  invert: 0, vignette: 20 },
    // 社媒类
    instagram:   { label: 'Ins风',   emoji: '📱', brightness: 10,  contrast: 10,  saturation: 15,  temperature: 10, hue: 0,   blur: 0,  sharpen: 15, noise: 0,  sepia: 5,  invert: 0, vignette: 10 },
    tiktok:      { label: '抖音',    emoji: '🎵', brightness: 5,   contrast: 20,  saturation: 30,  temperature: -5, hue: 5,   blur: 0,  sharpen: 20, noise: 0,  sepia: 0,  invert: 0, vignette: 5 },
  },

  // 当前激活的预设名
  _currentPreset: 'none',
  // 自定义参数（用于滑块修改）
  _customValues: {},
  // 是否对选中对象应用Fabric滤镜
  _applyToObject: false,

  // ─────────────────────────────────────────
  // 初始化
  // ─────────────────────────────────────────
  init() {
    this._customValues = { ...this.presets.none };
    this._renderPresetGrid();
    this._bindSliders();
  },

  // ─────────────────────────────────────────
  // 渲染预设网格（替换静态HTML）
  // ─────────────────────────────────────────
  _renderPresetGrid() {
    const container = document.getElementById('filterPresetGrid');
    if (!container) return;

    container.innerHTML = '';

    // 分组渲染
    const groups = [
      { label: '🎬 影视', keys: ['none', 'cinema', 'noir', 'vintage', 'retro80s'] },
      { label: '🎨 风格', keys: ['fresh', 'warm', 'cool', 'dramatic', 'matte'] },
      { label: '🛒 电商', keys: ['ecom', 'clean', 'vivid', 'instagram', 'tiktok'] },
      { label: '✨ 艺术', keys: ['dreamy', 'faded', 'lomo', 'neon', 'sepia', 'blueprint', 'negative', 'infrared'] },
    ];

    groups.forEach(group => {
      const groupEl = document.createElement('div');
      groupEl.className = 'filter-group';

      const titleEl = document.createElement('div');
      titleEl.className = 'filter-group-title';
      titleEl.textContent = group.label;
      groupEl.appendChild(titleEl);

      const grid = document.createElement('div');
      grid.className = 'filter-preset-row';

      group.keys.forEach(key => {
        const preset = this.presets[key];
        if (!preset) return;

        const item = document.createElement('div');
        item.className = 'filter-item' + (key === 'none' ? ' active' : '');
        item.dataset.filter = key;

        // 预览缩略图（纯CSS模拟）
        const preview = document.createElement('div');
        preview.className = 'filter-preview-thumb';
        preview.style.cssText = this._getPreviewCSS(key);

        const emoji = document.createElement('div');
        emoji.className = 'filter-emoji';
        emoji.textContent = preset.emoji;

        const label = document.createElement('span');
        label.className = 'filter-item-label';
        label.textContent = preset.label;

        item.appendChild(preview);
        item.appendChild(emoji);
        item.appendChild(label);

        item.addEventListener('click', () => this.applyPreset(key));
        grid.appendChild(item);
      });

      groupEl.appendChild(grid);
      container.appendChild(groupEl);
    });
  },

  // 生成预览缩略图的CSS（用于滤镜卡片的小方块）
  _getPreviewCSS(key) {
    const p = this.presets[key];
    if (!p) return '';
    const bv = 1 + p.brightness / 100;
    const cv = 1 + p.contrast / 100;
    const sv = 1 + p.saturation / 100;
    const hv = p.hue || 0;
    const sepV = p.sepia / 100;
    const invV = p.invert;
    const blurV = p.blur || 0;
    return `filter: brightness(${bv}) contrast(${cv}) saturate(${sv}) hue-rotate(${hv}deg) sepia(${sepV}) invert(${invV}) blur(${blurV}px);`;
  },

  // ─────────────────────────────────────────
  // 应用预设滤镜
  // ─────────────────────────────────────────
  applyPreset(name) {
    const preset = this.presets[name];
    if (!preset) return;
    this._currentPreset = name;
    this._customValues = { ...preset };

    // 更新滑块 UI
    const sliderMap = {
      filterBrightness: 'brightness',
      filterContrast:   'contrast',
      filterSaturation: 'saturation',
      filterTemperature:'temperature',
      filterHue:        'hue',
      filterBlur:       'blur',
      filterSharpen:    'sharpen',
      filterNoise:      'noise',
      filterSepia:      'sepia',
      filterVignette:   'vignette',
    };
    Object.entries(sliderMap).forEach(([elId, key]) => {
      const el = document.getElementById(elId);
      if (el) el.value = preset[key] !== undefined ? preset[key] : 0;
      const valEl = document.getElementById(elId + 'Val');
      if (valEl) valEl.textContent = preset[key] !== undefined ? preset[key] : 0;
    });

    // 惰性切换checkbox
    const invertCheck = document.getElementById('filterInvert');
    if (invertCheck) invertCheck.checked = !!preset.invert;

    this._applyCSS();
    this._applyFabricFilters();

    // 高亮当前
    document.querySelectorAll('.filter-item').forEach(el => {
      el.classList.toggle('active', el.dataset.filter === name);
    });
  },

  // ─────────────────────────────────────────
  // 读取滑块值并应用
  // ─────────────────────────────────────────
  applyCurrentValues() {
    const read = (id, def = 0) => parseInt(document.getElementById(id)?.value ?? def);
    this._customValues = {
      brightness:  read('filterBrightness'),
      contrast:    read('filterContrast'),
      saturation:  read('filterSaturation'),
      temperature: read('filterTemperature'),
      hue:         read('filterHue'),
      blur:        parseFloat(document.getElementById('filterBlur')?.value ?? 0),
      sharpen:     read('filterSharpen'),
      noise:       read('filterNoise'),
      sepia:       read('filterSepia'),
      vignette:    read('filterVignette'),
      invert:      document.getElementById('filterInvert')?.checked ? 1 : 0,
    };
    this._applyCSS();
    this._applyFabricFilters();
    // 失配预设时取消高亮
    document.querySelectorAll('.filter-item').forEach(el => el.classList.remove('active'));
  },

  // ─────────────────────────────────────────
  // 应用 CSS filter 到画布容器（整体效果）
  // ─────────────────────────────────────────
  _applyCSS() {
    const v = this._customValues;
    const brightnessVal  = 1 + v.brightness  / 100;
    const contrastVal    = 1 + v.contrast    / 100;
    const saturationVal  = 1 + v.saturation  / 100;
    const hueRotate      = (v.temperature || 0) * 0.3 + (v.hue || 0);
    const blurVal        = v.blur || 0;
    const sepiaVal       = (v.sepia || 0) / 100;
    const invertVal      = v.invert ? 1 : 0;

    let filterStr = [
      `brightness(${brightnessVal.toFixed(3)})`,
      `contrast(${contrastVal.toFixed(3)})`,
      `saturate(${saturationVal.toFixed(3)})`,
      `hue-rotate(${hueRotate}deg)`,
      `sepia(${sepiaVal.toFixed(3)})`,
    ].join(' ');

    if (blurVal > 0)   filterStr += ` blur(${blurVal}px)`;
    if (invertVal > 0) filterStr += ` invert(${invertVal})`;

    const container = document.getElementById('canvasContainer');
    if (container) container.style.filter = filterStr;

    // 暗角覆盖层
    this._applyVignette(v.vignette || 0);
  },

  // 暗角：用绝对定位的div覆盖画布
  _vignetteEl: null,
  _applyVignette(strength) {
    const container = document.getElementById('canvasContainer');
    if (!container) return;
    if (!this._vignetteEl) {
      this._vignetteEl = document.createElement('div');
      this._vignetteEl.id = 'vignetteOverlay';
      this._vignetteEl.style.cssText = `
        position:absolute;top:0;left:0;width:100%;height:100%;
        pointer-events:none;border-radius:inherit;z-index:10;`;
      container.appendChild(this._vignetteEl);
    }
    if (strength <= 0) {
      this._vignetteEl.style.background = 'none';
    } else {
      const op = (strength / 100) * 0.9;
      this._vignetteEl.style.background =
        `radial-gradient(ellipse at center, transparent 40%, rgba(0,0,0,${op.toFixed(3)}) 100%)`;
    }
  },

  // ─────────────────────────────────────────
  // 应用 Fabric.js 原生图像滤镜到选中对象
  // ─────────────────────────────────────────
  _applyFabricFilters() {
    if (!window.CanvasManager?.canvas) return;
    const obj = CanvasManager.canvas.getActiveObject();
    if (!obj || obj.type !== 'image') return;
    const v = this._customValues;

    const filters = [];

    // Brightness
    if (v.brightness !== 0) {
      filters.push(new fabric.Image.filters.Brightness({ brightness: v.brightness / 100 }));
    }
    // Contrast
    if (v.contrast !== 0) {
      filters.push(new fabric.Image.filters.Contrast({ contrast: v.contrast / 100 }));
    }
    // Saturation
    if (v.saturation !== 0) {
      filters.push(new fabric.Image.filters.Saturation({ saturation: v.saturation / 100 }));
    }
    // HueRotation
    if (v.hue !== 0) {
      filters.push(new fabric.Image.filters.HueRotation({ rotation: (v.hue / 180) * Math.PI }));
    }
    // Blur
    if (v.blur > 0) {
      filters.push(new fabric.Image.filters.Blur({ blur: v.blur / 40 }));
    }
    // Noise
    if (v.noise > 0) {
      filters.push(new fabric.Image.filters.Noise({ noise: v.noise * 2 }));
    }
    // Sepia
    if (v.sepia > 0) {
      filters.push(new fabric.Image.filters.Sepia());
    }
    // Invert
    if (v.invert) {
      filters.push(new fabric.Image.filters.Invert());
    }
    // Sharpen (via Convolute)
    if (v.sharpen > 0) {
      const s = v.sharpen / 100;
      filters.push(new fabric.Image.filters.Convolute({
        matrix: [
           0,    -s,     0,
          -s,  4*s+1,   -s,
           0,    -s,     0,
        ]
      }));
    }

    obj.filters = filters;
    obj.applyFilters();
    CanvasManager.canvas.requestRenderAll();
  },

  // ─────────────────────────────────────────
  // 绑定右侧面板的滑块事件
  // ─────────────────────────────────────────
  _bindSliders() {
    const sliders = [
      'filterBrightness','filterContrast','filterSaturation',
      'filterTemperature','filterHue','filterBlur',
      'filterSharpen','filterNoise','filterSepia','filterVignette',
    ];
    sliders.forEach(id => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('input', (e) => {
        const valEl = document.getElementById(id + 'Val');
        if (valEl) valEl.textContent = e.target.value;
        this.applyCurrentValues();
      });
    });

    // 反转checkbox
    document.getElementById('filterInvert')?.addEventListener('change', () => {
      this.applyCurrentValues();
    });

    // 应用到对象 toggle
    document.getElementById('filterApplyToObj')?.addEventListener('change', (e) => {
      this._applyToObject = e.target.checked;
      if (this._applyToObject) this._applyFabricFilters();
    });

    // 重置按钮
    document.getElementById('filterResetBtn')?.addEventListener('click', () => this.reset());

    // 复制滤镜参数
    document.getElementById('filterCopyBtn')?.addEventListener('click', () => this._copyParams());
  },

  // ─────────────────────────────────────────
  // 重置
  // ─────────────────────────────────────────
  reset() {
    const container = document.getElementById('canvasContainer');
    if (container) container.style.filter = '';
    this._applyVignette(0);
    this.applyPreset('none');

    // 清除选中图片的Fabric滤镜
    if (window.CanvasManager?.canvas) {
      const obj = CanvasManager.canvas.getActiveObject();
      if (obj?.type === 'image') {
        obj.filters = [];
        obj.applyFilters();
        CanvasManager.canvas.requestRenderAll();
      }
    }
  },

  // 复制当前滤镜参数（调试/分享用）
  _copyParams() {
    const text = JSON.stringify(this._customValues, null, 2);
    navigator.clipboard?.writeText(text).then(() => {
      if (window.Notify) Notify.success('滤镜参数已复制到剪贴板');
    });
  },

  // ─────────────────────────────────────────
  // 获取当前参数（供外部使用）
  // ─────────────────────────────────────────
  getCurrentValues() {
    return { ...this._customValues };
  },

  // ─────────────────────────────────────────
  // 将滤镜烘焙进当前图层（导出用）
  // ─────────────────────────────────────────
  bakeToObject() {
    const obj = CanvasManager.canvas?.getActiveObject();
    if (!obj || obj.type !== 'image') {
      Notify.warning('请先选中一个图片图层');
      return;
    }
    this._applyFabricFilters();
    Notify.success('滤镜已烘焙到图片');
  },
};
