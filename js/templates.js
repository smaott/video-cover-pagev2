/**
 * templates.js - 模板系统（增强版）
 * 负责：内置/用户模板管理、Canvas 缩略图生成、模板预览、素材库、贴纸库
 */
const TemplateSystem = {

  currentTemplateCategory: 'all',
  _previewTpl: null,

  init() {
    this.renderTemplates();
    this.renderMaterials();
    this.renderStickers();
    this._initPreviewModal();
  },

  // ─────────────────────────────────────────
  // 模板渲染
  // ─────────────────────────────────────────
  renderTemplates(category = 'all') {
    this.currentTemplateCategory = category;
    const grid = document.getElementById('templateGrid');
    if (!grid) return;

    const userTemplates = Store.state.templates.filter(t => !t.builtin);
    const all = [...BUILTIN_TEMPLATES, ...userTemplates];
    const filtered = category === 'all'
      ? all
      : all.filter(t => t.category === category);

    grid.innerHTML = '';

    if (filtered.length === 0) {
      grid.innerHTML = '<div class="empty-state"><div class="empty-state-icon">🎨</div><div class="empty-state-text">暂无模板</div></div>';
      return;
    }

    filtered.forEach(tpl => {
      const card = this._createTemplateCard(tpl);
      grid.appendChild(card);
    });
  },

  // ─── 类别 → 显示名称 ───
  _CAT_MAP: {
    ecommerce:  '电商',
    video:      '视频',
    knowledge:  '知识',
    xianyu:     '闲鱼',
    clip:       '剪辑',
    shortVideo: '短视频',
    custom:     '自定义',
  },

  // ─── 场景标签（专业内容方向） ───
  _SCENE_MAP: {
    // 心理 / 职场 / 教育 / 生活方式…
    dy_1:  { scene: '生活科普', icon: '🧠' },
    dy_2:  { scene: '职场干货', icon: '💼' },
    dy_3:  { scene: '职场成长', icon: '📈' },
    dy_4:  { scene: '数码测评', icon: '📱' },
    dy_5:  { scene: '知识科普', icon: '💡' },
    dy_6:  { scene: '美食探店', icon: '🍜' },
    dy_7:  { scene: '旅游出行', icon: '✈️' },
    dy_8:  { scene: '探店打卡', icon: '📍' },
    dy_9:  { scene: '穿搭时尚', icon: '👗' },
    dy_10: { scene: '设计教学', icon: '🎨' },

    ks_1:  { scene: '生活记录', icon: '🎬' },
    ks_2:  { scene: '汽车测评', icon: '🚗' },
    ks_3:  { scene: '教育科普', icon: '📐' },
    ks_4:  { scene: '三农乡村', icon: '🌾' },
    ks_5:  { scene: '电商带货', icon: '🛒' },
    ks_6:  { scene: '户外运动', icon: '🏔️' },
    ks_7:  { scene: '娱乐搞笑', icon: '😂' },
    ks_8:  { scene: '剧情故事', icon: '🎭' },
    ks_9:  { scene: '美食打卡', icon: '🍕' },
    ks_10: { scene: '三农文化', icon: '🌿' },

    wx_1:  { scene: '旅行人文', icon: '🌍' },
    wx_2:  { scene: '极简生活', icon: '🕊️' },
    wx_3:  { scene: '法律常识', icon: '⚖️' },
    wx_4:  { scene: '财经商业', icon: '💰' },
    wx_5:  { scene: '职场进阶', icon: '🚀' },
    wx_6:  { scene: '搞笑日常', icon: '🎪' },
    wx_7:  { scene: '国风美学', icon: '🏮' },
    wx_8:  { scene: '品质带货', icon: '🎁' },
    wx_9:  { scene: '健身减脂', icon: '💪' },
    wx_10: { scene: '脱口秀', icon: '🎤' },

    xhs_1:  { scene: '旅行攻略', icon: '🗺️' },
    xhs_2:  { scene: '设计灵感', icon: '✏️' },
    xhs_3:  { scene: '家居改造', icon: '🏠' },
    xhs_4:  { scene: '美妆种草', icon: '💄' },
    xhs_5:  { scene: '穿搭OOTD', icon: '👘' },
    xhs_6:  { scene: '好物测评', icon: '🔍' },
    xhs_7:  { scene: '健康养生', icon: '🩺' },
    xhs_8:  { scene: '数码科技', icon: '⌨️' },
    xhs_9:  { scene: '宠物萌宠', icon: '🐾' },
    xhs_10: { scene: '极简美学', icon: '🤍' },

    extra_1: { scene: '高级美学', icon: '🎭' },
    extra_2: { scene: '视觉冲击', icon: '⚡' },
    extra_3: { scene: '情感励志', icon: '✨' },
    extra_4: { scene: '爆款引流', icon: '🔥' },
    extra_5: { scene: '科技未来', icon: '🌐' },

    // 原有内置模板（按实际 id 对应）
    bt_1:  { scene: '科技电商', icon: '💻' },
    bt_2:  { scene: '活力促销', icon: '🔥' },
    bt_3:  { scene: '清新视频', icon: '🌿' },
    bt_4:  { scene: '知识深度', icon: '🎓' },
    bt_5:  { scene: '极简视频', icon: '🤍' },
    bt_6:  { scene: '暖橙电商', icon: '🛒' },
    bt_7:  { scene: '极简电商', icon: '✨' },
    bt_8:  { scene: '奢华电商', icon: '👑' },
    bt_9:  { scene: '宇宙视频', icon: '🌌' },
    bt_10: { scene: '赛博视频', icon: '⚡' },
    bt_11: { scene: '知识橙系', icon: '📚' },
    bt_12: { scene: '蓝系课程', icon: '📖' },
    bt_13: { scene: '少女短视频', icon: '🌸' },
    bt_14: { scene: '暗夜氛围', icon: '🌙' },
    bt_15: { scene: '闲鱼清新', icon: '🐟' },
    bt_16: { scene: '闲鱼简约', icon: '♻️' },
    bt_17: { scene: '剪辑红黑', icon: '✂️' },
    bt_18: { scene: '剪辑霓光', icon: '🎬' },
    bt_19: { scene: '剪辑暖阳', icon: '🌅' },
    bt_20: { scene: '黑金大片', icon: '🏆' },
  },

  // ─── 尺寸 → 比例字符串 ───
  _getRatio(w, h) {
    if (!w || !h) return '';
    const gcd = (a, b) => b === 0 ? a : gcd(b, a % b);
    const g = gcd(w, h);
    return `${w/g}:${h/g}`;
  },

  _createTemplateCard(tpl) {
    const card = document.createElement('div');
    card.className = 'template-card';
    card.title = tpl.name;

    const w = tpl.settings?.canvasWidth  || 1280;
    const h = tpl.settings?.canvasHeight || 720;

    // ── 缩略图容器 ──
    const thumbWrap = document.createElement('div');
    thumbWrap.className = 'template-thumb-wrap';

    // 按真实比例撑高缩略图区域（最高 120px，竖版最高 130px）
    const isPortrait = h > w;
    const maxH = isPortrait ? 130 : 90;
    // 计算等比高度
    const gridW = 100; // 近似列宽（百分比单位，用于比例计算）
    // 使用 aspect-ratio 让容器自动撑高，但限制最大高度
    thumbWrap.style.aspectRatio = `${w}/${h}`;
    thumbWrap.style.maxHeight   = `${maxH}px`;

    if (tpl.thumbnail) {
      const img = document.createElement('img');
      img.src = tpl.thumbnail;
      img.className = 'template-thumb-img';
      img.style.objectFit = 'contain';
      thumbWrap.appendChild(img);
    } else {
      // 动态计算缩略图 canvas 尺寸，保持比例
      const tH = maxH;
      const tW = Math.round(maxH * w / h);
      const cvs = this._renderBuiltinThumb(tpl, tW, tH);
      cvs.style.width  = '100%';
      cvs.style.height = '100%';
      cvs.style.objectFit = 'contain';
      thumbWrap.appendChild(cvs);
    }

    // 比例角标（右上角）
    const ratioBadge = document.createElement('span');
    ratioBadge.className = 'tpl-ratio-badge';
    ratioBadge.textContent = this._getRatio(w, h);
    thumbWrap.appendChild(ratioBadge);

    // 悬浮操作层（只保留"使用"按钮，去掉"预览"）
    const overlay = document.createElement('div');
    overlay.className = 'template-overlay';

    const useBtn = document.createElement('button');
    useBtn.className = 'tpl-use-btn';
    useBtn.textContent = '使用';
    useBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.loadTemplate(tpl);
    });
    overlay.appendChild(useBtn);
    thumbWrap.appendChild(overlay);

    // 用户模板的菜单按钮
    if (!tpl.builtin) {
      const menuBtn = document.createElement('button');
      menuBtn.className = 'tpl-menu-btn';
      menuBtn.textContent = '⋮';
      menuBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this._showTemplateMenu(e, tpl, card);
      });
      thumbWrap.appendChild(menuBtn);
    }

    // ── 卡片底部信息区（文字在图片下方，清晰可见）──
    const info = document.createElement('div');
    info.className = 'template-card-info';

    // 模板名称
    const label = document.createElement('div');
    label.className = 'template-label';
    label.textContent = tpl.name;
    label.title = tpl.name;

    // meta 行：场景标签 + 分类角标
    const metaRow = document.createElement('div');
    metaRow.className = 'tpl-meta-row';

    const sceneInfo = this._SCENE_MAP[tpl.id];
    if (sceneInfo) {
      const sceneBadge = document.createElement('span');
      sceneBadge.className = 'tpl-scene-badge';
      sceneBadge.textContent = `${sceneInfo.icon} ${sceneInfo.scene}`;
      metaRow.appendChild(sceneBadge);
    }

    const catLabel = document.createElement('span');
    catLabel.className = 'template-cat-badge';
    catLabel.textContent = this._CAT_MAP[tpl.category] || tpl.category;
    metaRow.appendChild(catLabel);

    info.appendChild(label);
    info.appendChild(metaRow);

    card.appendChild(thumbWrap);
    card.appendChild(info);

    card.addEventListener('click', () => this.loadTemplate(tpl));
    return card;
  },

  // 用纯 Canvas 2D 渲染内置模板缩略图
  _renderBuiltinThumb(tpl, w, h) {
    const cvs = document.createElement('canvas');
    cvs.width = w;
    cvs.height = h;
    cvs.className = 'template-thumb-canvas';
    const ctx = cvs.getContext('2d');
    const d = tpl.design || {};
    const s = tpl.settings || {};

    // 计算宽高比例（模板原始比 vs 缩略图）
    const srcW = s.canvasWidth  || 1280;
    const srcH = s.canvasHeight || 720;
    const ratioX = w / srcW;
    const ratioY = h / srcH;

    // 背景
    if (d.bg) {
      if (d.bg.type === 'gradient') {
        let grad;
        if (d.bg.dir === 'radial') {
          grad = ctx.createRadialGradient(w/2, h/2, 0, w/2, h/2, Math.max(w,h)/1.5);
        } else {
          const angle = d.bg.dir === 'to-right' ? [0,0,w,0]
                      : d.bg.dir === 'to-bottom' ? [0,0,0,h]
                      : [0,0,w,h]; // to-bottom-right
          grad = ctx.createLinearGradient(...angle);
        }
        grad.addColorStop(0, d.bg.start || '#1a1a2e');
        grad.addColorStop(1, d.bg.end   || '#0f3460');
        ctx.fillStyle = grad;
      } else {
        ctx.fillStyle = d.bg.color || '#1a1a2e';
      }
    } else if (s.bgType === 'gradient') {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, s.bgStart || '#1a1a2e');
      grad.addColorStop(1, s.bgEnd   || '#0f3460');
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = s.color || '#1a1a2e';
    }
    ctx.fillRect(0, 0, w, h);

    // 装饰线（细节）
    ctx.save();
    ctx.globalAlpha = 0.12;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 0.5;
    ctx.beginPath(); ctx.moveTo(w * 0.08, h * 0.08); ctx.lineTo(w * 0.92, h * 0.08); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(w * 0.08, h * 0.92); ctx.lineTo(w * 0.92, h * 0.92); ctx.stroke();
    ctx.restore();

    // 标题文字
    if (d.title) {
      const fontSize = Math.round((d.title.fontSize || 0.07) * srcH * ratioY);
      ctx.save();
      ctx.fillStyle = d.title.color || '#ffffff';
      ctx.font = `bold ${Math.max(fontSize, 8)}px "Microsoft YaHei", Arial, sans-serif`;
      ctx.textAlign = d.title.align || 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(0,0,0,0.5)';
      ctx.shadowBlur = 3;
      const tx = (d.title.x || 0.5) * w;
      const ty = (d.title.y || 0.4) * h;
      ctx.fillText(d.title.text || tpl.name, tx, ty);
      ctx.restore();
    }

    // 副标题文字
    if (d.subtitle) {
      const fontSize = Math.round((d.subtitle.fontSize || 0.03) * srcH * ratioY);
      ctx.save();
      ctx.fillStyle = d.subtitle.color || 'rgba(255,255,255,0.7)';
      ctx.font = `${Math.max(fontSize, 6)}px "Microsoft YaHei", Arial, sans-serif`;
      ctx.textAlign = d.subtitle.align || 'center';
      ctx.textBaseline = 'middle';
      const sx = (d.subtitle.x || 0.5) * w;
      const sy = (d.subtitle.y || 0.56) * h;
      ctx.fillText(d.subtitle.text || '', sx, sy);
      ctx.restore();
    }

    return cvs;
  },

  // ─────────────────────────────────────────
  // 模板加载
  // ─────────────────────────────────────────
  loadTemplate(tpl) {
    // 用户保存的模板：有完整 canvasData
    if (tpl.canvasData) {
      // 设置尺寸
      if (tpl.settings?.canvasWidth) {
        CanvasManager.setSize(tpl.settings.canvasWidth, tpl.settings.canvasHeight);
      }
      CanvasManager.loadCanvasJSON(tpl.canvasData);
      Store.pushHistory(`加载模板:${tpl.name}`, tpl.canvasData);
      Notify.success(`已加载模板「${tpl.name}」`);
      return;
    }

    // 内置模板：用设计描述重建
    if (tpl.builtin && tpl.design) {
      this._applyBuiltinTemplate(tpl);
    }
  },

  _applyBuiltinTemplate(tpl) {
    const d  = tpl.design;
    const cm = CanvasManager;

    // 设置尺寸
    const w = tpl.settings?.canvasWidth  || 1280;
    const h = tpl.settings?.canvasHeight || 720;
    cm.setSize(w, h);

    // 应用背景
    if (d.bg.type === 'gradient') {
      cm.setBackground({ type: 'gradient', start: d.bg.start, end: d.bg.end, dir: d.bg.dir || 'to-bottom-right' });
    } else {
      cm.setBackground({ type: 'color', color: d.bg.color });
    }

    // 清除旧对象
    cm.canvas.getObjects().slice().forEach(o => cm.canvas.remove(o));

    // 添加标题
    cm.addText({
      text: d.title.text,
      x: w * d.title.x,
      y: h * d.title.y,
      fontSize:   Math.round(h * d.title.fontSize),
      color:      d.title.color,
      fontWeight: d.title.fontWeight || 'bold',
      align:      d.title.align || 'center',
      shadow: true,
      _layerName: '主标题',
    });

    // 添加副标题
    cm.addText({
      text: d.subtitle.text,
      x: w * d.subtitle.x,
      y: h * d.subtitle.y,
      fontSize:   Math.round(h * d.subtitle.fontSize),
      color:      d.subtitle.color,
      fontWeight: 'normal',
      align:      d.subtitle.align || 'center',
      _layerName: '副标题',
    });

    // 装饰线
    const line1 = new fabric.Line([w * 0.2, h * 0.28, w * 0.8, h * 0.28], {
      stroke: 'rgba(255,255,255,0.25)', strokeWidth: 1,
      selectable: false, evented: false,
      _layerName: '装饰线',
    });
    const line2 = new fabric.Line([w * 0.2, h * 0.68, w * 0.8, h * 0.68], {
      stroke: 'rgba(255,255,255,0.25)', strokeWidth: 1,
      selectable: false, evented: false,
      _layerName: '装饰线',
    });
    cm.canvas.add(line1, line2);

    cm.canvas.requestRenderAll();
    Store.pushHistory(`加载模板:${tpl.name}`, cm.getCanvasJSON());
    if (typeof LayerManager !== 'undefined') LayerManager.renderLayers();
    Notify.success(`已加载模板「${tpl.name}」`);
  },

  // ─────────────────────────────────────────
  // 保存当前画布为模板
  // ─────────────────────────────────────────
  saveCurrentAsTemplate(name, category = 'custom') {
    const cm = CanvasManager;
    Store.saveTemplate(name, {
      canvasData:   cm.getCanvasJSON(),
      thumbnail:    cm.getThumbnail(200, 150),
      canvasWidth:  cm.currentWidth,
      canvasHeight: cm.currentHeight,
      category,
    });
    this.renderTemplates(this.currentTemplateCategory);
    Notify.success(`模板「${name}」已保存`);
  },

  // ─────────────────────────────────────────
  // 模板右键菜单（用户模板）
  // ─────────────────────────────────────────
  _activeMenu: null,

  _showTemplateMenu(e, tpl, card) {
    // 关闭旧菜单
    if (this._activeMenu) { this._activeMenu.remove(); this._activeMenu = null; }

    const menu = document.createElement('div');
    menu.className = 'context-menu';
    menu.style.cssText = `left:${e.clientX}px;top:${e.clientY}px`;

    const items = [
      { label: '使用此模板', action: () => this.loadTemplate(tpl) },
      { label: '重命名',     action: () => {
        const newName = prompt('新模板名称：', tpl.name);
        if (newName && newName.trim()) {
          Store.renameTemplate(tpl.id, newName.trim());
          this.renderTemplates(this.currentTemplateCategory);
          Notify.info('模板已重命名');
        }
      }},
      { label: '更新（用当前画布覆盖）', action: () => {
        const cm = CanvasManager;
        Store.updateTemplate(tpl.id, {
          canvasData:   cm.getCanvasJSON(),
          thumbnail:    cm.getThumbnail(200, 150),
          canvasWidth:  cm.currentWidth,
          canvasHeight: cm.currentHeight,
        });
        this.renderTemplates(this.currentTemplateCategory);
        Notify.success(`模板「${tpl.name}」已更新`);
      }},
      { label: '删除', danger: true, action: () => {
        if (confirm(`确认删除模板「${tpl.name}」？`)) {
          Store.deleteTemplate(tpl.id);
          this.renderTemplates(this.currentTemplateCategory);
          Notify.info('模板已删除');
        }
      }},
    ];

    items.forEach(item => {
      const li = document.createElement('div');
      li.className = 'context-menu-item' + (item.danger ? ' danger' : '');
      li.textContent = item.label;
      li.addEventListener('click', () => {
        item.action();
        menu.remove();
        this._activeMenu = null;
      });
      menu.appendChild(li);
    });

    document.body.appendChild(menu);
    this._activeMenu = menu;

    // 点击外部关闭
    const closeMenu = (ev) => {
      if (!menu.contains(ev.target)) {
        menu.remove();
        this._activeMenu = null;
        document.removeEventListener('click', closeMenu, true);
      }
    };
    setTimeout(() => document.addEventListener('click', closeMenu, true), 0);
  },

  // ─────────────────────────────────────────
  // 模板预览弹窗
  // ─────────────────────────────────────────
  _initPreviewModal() {
    // 动态创建预览弹窗（如果不存在）
    if (document.getElementById('templatePreviewModal')) return;
    const modal = document.createElement('div');
    modal.id = 'templatePreviewModal';
    modal.className = 'modal-overlay';
    modal.style.display = 'none';
    modal.innerHTML = `
      <div class="modal tpl-preview-modal">
        <div class="modal-header">
          <h3 id="tplPreviewTitle">模板预览</h3>
          <button class="modal-close" id="closeTplPreview">×</button>
        </div>
        <div class="modal-body tpl-preview-body">
          <div class="tpl-preview-canvas-wrap" id="tplPreviewWrap"></div>
          <div class="tpl-preview-info">
            <div class="tpl-info-row"><span class="tpl-info-label">场景</span><span id="tplInfoScene">-</span></div>
            <div class="tpl-info-row"><span class="tpl-info-label">分类</span><span id="tplInfoCat">-</span></div>
            <div class="tpl-info-row"><span class="tpl-info-label">尺寸</span><span id="tplInfoSize">-</span></div>
            <div class="tpl-info-row"><span class="tpl-info-label">比例</span><span id="tplInfoRatio">-</span></div>
          </div>
        </div>
        <div class="modal-footer">
          <button class="modal-btn secondary" id="closeTplPreview2">取消</button>
          <button class="modal-btn primary" id="useTplPreviewBtn">使用此模板</button>
        </div>
      </div>`;
    document.body.appendChild(modal);

    document.getElementById('closeTplPreview')?.addEventListener('click', () => this._hidePreview());
    document.getElementById('closeTplPreview2')?.addEventListener('click', () => this._hidePreview());
    document.getElementById('useTplPreviewBtn')?.addEventListener('click', () => {
      if (this._previewTpl) {
        this.loadTemplate(this._previewTpl);
        this._hidePreview();
      }
    });
    modal.addEventListener('click', (e) => { if (e.target === modal) this._hidePreview(); });
  },

  _showPreview(tpl) {
    this._previewTpl = tpl;
    const modal = document.getElementById('templatePreviewModal');
    if (!modal) return;

    document.getElementById('tplPreviewTitle').textContent = tpl.name;

    const w = tpl.settings?.canvasWidth  || 0;
    const h = tpl.settings?.canvasHeight || 0;
    document.getElementById('tplInfoCat').textContent  = this._CAT_MAP[tpl.category] || tpl.category;
    document.getElementById('tplInfoSize').textContent = w && h ? `${w} × ${h} px` : '-';

    // 比例
    const ratioEl = document.getElementById('tplInfoRatio');
    if (ratioEl) ratioEl.textContent = w && h ? this._getRatio(w, h) : '-';

    // 场景
    const sceneEl = document.getElementById('tplInfoScene');
    const sceneInfo = this._SCENE_MAP[tpl.id];
    if (sceneEl) sceneEl.textContent = sceneInfo ? `${sceneInfo.icon} ${sceneInfo.scene}` : '-';

    const wrap = document.getElementById('tplPreviewWrap');
    wrap.innerHTML = '';

    if (tpl.thumbnail) {
      const img = document.createElement('img');
      img.src = tpl.thumbnail;
      img.style.cssText = 'max-width:100%;max-height:320px;border-radius:6px;';
      wrap.appendChild(img);
    } else if (tpl.builtin && tpl.design) {
      // 渲染较大预览
      const srcW = tpl.settings?.canvasWidth  || 1280;
      const srcH = tpl.settings?.canvasHeight || 720;
      const maxW = 480, maxH = 320;
      const scale = Math.min(maxW / srcW, maxH / srcH);
      const cvs = this._renderBuiltinThumb(tpl, Math.round(srcW * scale), Math.round(srcH * scale));
      cvs.style.borderRadius = '6px';
      wrap.appendChild(cvs);
    }

    modal.style.display = 'flex';
  },

  _hidePreview() {
    const modal = document.getElementById('templatePreviewModal');
    if (modal) modal.style.display = 'none';
    this._previewTpl = null;
  },

  // ─────────────────────────────────────────
  // 素材库
  // ─────────────────────────────────────────
  renderMaterials(category = 'backgrounds') {
    const grid = document.getElementById('materialGrid');
    if (!grid) return;

    const items = MATERIAL_DATA[category] || [];
    grid.innerHTML = '';

    items.forEach(mat => {
      const thumb = document.createElement('div');
      thumb.className = 'material-thumb';
      if (mat.css) thumb.style.background = mat.css;

      const label = document.createElement('div');
      label.className = 'template-label';
      label.textContent = mat.name;
      thumb.appendChild(label);

      thumb.addEventListener('click', () => {
        if (mat.type === 'gradient') {
          const match = mat.css.match(/#[0-9a-fA-F]{3,6}/g);
          if (match && match.length >= 2) {
            CanvasManager.setBackground({ type: 'gradient', start: match[0], end: match[match.length - 1], dir: 'to-bottom-right' });
          }
        }
        Notify.success(`已应用背景「${mat.name}」`);
      });

      grid.appendChild(thumb);
    });

    // 用户上传的素材
    const userMaterials = Store.state.materials.filter(m => {
      if (category === 'backgrounds') return true;
      return m.category === category;
    });

    userMaterials.forEach(mat => {
      const thumb = document.createElement('div');
      thumb.className = 'material-thumb uploaded-material';
      thumb.style.position = 'relative';

      if (mat.dataUrl) {
        const img = document.createElement('img');
        img.src = mat.dataUrl;
        img.style.cssText = 'width:100%;height:100%;object-fit:cover;border-radius:4px;';
        thumb.appendChild(img);
      } else {
        thumb.style.background = '#333';
      }

      const label = document.createElement('div');
      label.className = 'template-label';
      label.textContent = mat.name || '素材';
      thumb.appendChild(label);

      // 删除按钮
      const delBtn = document.createElement('button');
      delBtn.style.cssText = 'position:absolute;top:3px;right:3px;background:rgba(244,67,54,0.85);color:#fff;border:none;border-radius:3px;width:16px;height:16px;font-size:9px;cursor:pointer;display:none;align-items:center;justify-content:center;line-height:1;';
      delBtn.textContent = '×';
      delBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        Store.deleteMaterial(mat.id);
        this.renderMaterials(category);
        Notify.info('素材已删除');
      });
      thumb.appendChild(delBtn);
      thumb.addEventListener('mouseenter', () => delBtn.style.display = 'flex');
      thumb.addEventListener('mouseleave', () => delBtn.style.display = 'none');

      thumb.addEventListener('click', () => {
        if (mat.dataUrl) {
          CanvasManager.addImage(mat.dataUrl, { _layerName: mat.name || '图片层' });
        }
      });

      grid.appendChild(thumb);
    });

    if (items.length === 0 && userMaterials.length === 0) {
      grid.innerHTML = '<div class="empty-state"><div class="empty-state-icon">🖼️</div><div class="empty-state-text">暂无素材<br>点击上传按钮添加</div></div>';
    }
  },

  // ─────────────────────────────────────────
  // 贴纸库
  // ─────────────────────────────────────────
  renderStickers(category = 'labels') {
    const grid = document.getElementById('stickerGrid');
    if (!grid) return;

    const stickers = STICKER_DATA[category] || [];
    grid.innerHTML = '';

    if (stickers.length === 0) {
      grid.innerHTML = '<div class="empty-state"><div class="empty-state-icon">⭐</div><div class="empty-state-text">暂无贴纸</div></div>';
      return;
    }

    stickers.forEach(sticker => {
      const thumb = document.createElement('div');
      thumb.className = 'sticker-thumb';
      thumb.textContent = sticker.emoji || sticker.text;
      thumb.title = sticker.name;

      thumb.addEventListener('click', () => {
        CanvasManager.addSticker(sticker);
        Notify.info(`已添加贴纸「${sticker.name}」`);
      });

      grid.appendChild(thumb);
    });
  },
};
