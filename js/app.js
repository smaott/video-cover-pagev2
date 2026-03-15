/**
 * app.js - 主应用入口
 * 负责：初始化所有模块、绑定全部 UI 交互事件
 */

// ───────────────────────────────────────────
// DOM Ready
// ───────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  // 1. 初始化存储
  Store.loadFromLocalStorage();

  // 2. 初始化画布
  CanvasManager.init();

  // 3. 初始化模板/素材/贴纸
  TemplateSystem.init();

  // 4. 渲染项目列表
  renderProjectList();

  // 5. 渲染历史列表（监听变化）
  Store.on('historyChanged', renderHistoryList);
  Store.on('projectsChanged', renderProjectList);

  // 6. 绑定所有 UI 事件
  bindHeaderEvents();
  bindLeftPanelEvents();
  bindCanvasToolbar();
  bindRightPanelEvents();
  bindLayerPanelEvents();
  bindExportModal();
  bindKeyboardShortcuts();

  // 7. 恢复所有持久化设置
  SettingsPersist.restore();

  // 8. 初始化水印选项区显示状态
  const wmEnabled = document.getElementById('wmEnabled');
  const wmOptions = document.getElementById('wmOptions');
  if (wmOptions) wmOptions.style.display = wmEnabled?.checked ? '' : 'none';

  // 9. 初始化项目（空项目）
  if (Store.state.projects.length === 0) {
    Store.createProject('我的第一个封面');
  }

  Notify.success('AI封面生成系统已就绪 ⚡');
});

// ───────────────────────────────────────────
// 顶部栏事件
// ───────────────────────────────────────────
function bindHeaderEvents() {
  // 主生成按钮
  const generateBtn = document.getElementById('generateBtn');
  generateBtn?.addEventListener('click', handleGenerate);

  // Enter 键触发生成
  document.getElementById('mainThemeInput')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') handleGenerate();
  });

  // 导出按钮
  document.getElementById('exportBtn')?.addEventListener('click', () => {
    ExportSystem.showModal();
  });

  // 保存项目
  document.getElementById('saveProjectBtn')?.addEventListener('click', () => {
    CanvasManager.saveProject();
    Notify.success('项目已保存');
  });

  // 历史记录按钮
  document.getElementById('historyBtn')?.addEventListener('click', () => {
    const sidebar = document.getElementById('historySidebar');
    if (sidebar) {
      const isVisible = sidebar.style.display !== 'none';
      sidebar.style.display = isVisible ? 'none' : 'flex';
      if (!isVisible) renderHistoryList();
    }
  });

  // 关闭历史面板
  document.getElementById('closeHistory')?.addEventListener('click', () => {
    const sidebar = document.getElementById('historySidebar');
    if (sidebar) sidebar.style.display = 'none';
  });

  // 清除历史
  document.getElementById('clearHistoryBtn')?.addEventListener('click', () => {
    if (confirm('确认清除全部历史记录？此操作不可恢复。')) {
      Store.clearHistory();
      Notify.info('历史记录已清除');
    }
  });

  // 关闭生成结果栏
  document.getElementById('closeResults')?.addEventListener('click', () => {
    ResultPreview.hide();
  });
}

// ───────────────────────────────────────────
// 生成流程
// ───────────────────────────────────────────
async function handleGenerate() {
  const theme     = document.getElementById('mainThemeInput')?.value?.trim() || '精彩内容';
  const coverType = document.getElementById('coverTypeSelect')?.value || 'ecommerce';
  const count     = parseInt(document.getElementById('generateCountSelect')?.value || '5');

  // 根据封面类型自动设置画布尺寸
  const sizeMap = {
    ecommerce: { w: 800,  h: 800  },
    video:     { w: 1280, h: 720  },
    knowledge: { w: 720,  h: 1280 },
    xianyu:    { w: 800,  h: 800  },
    clip:      { w: 1280, h: 720  },
  };
  const size = sizeMap[coverType] || { w: 1280, h: 720 };

  // 显示加载动画
  showLoading(`AI正在生成 ${count} 套封面方案...`);
  document.getElementById('generateBtn')?.classList.add('loading');

  try {
    const designs = await GeneratorCore.generate({
      theme,
      coverType,
      count,
      canvasW: size.w,
      canvasH: size.h,
      onProgress: (done, total) => {
        updateLoadingProgress(done, total);
        updateLoadingText(`正在生成第 ${done} / ${total} 套方案...`);
      },
    });

    hideLoading();
    document.getElementById('generateBtn')?.classList.remove('loading');

    // 显示结果预览栏
    ResultPreview.show(designs);

    Notify.success(`成功生成 ${designs.length} 套封面方案！`);

  } catch (err) {
    console.error('Generation error:', err);
    hideLoading();
    document.getElementById('generateBtn')?.classList.remove('loading');
    Notify.error('生成失败，请重试');
  }
}

// ───────────────────────────────────────────
// 加载动画控制
// ───────────────────────────────────────────
function showLoading(text = 'AI正在生成...') {
  const overlay = document.getElementById('loadingOverlay');
  const textEl  = document.getElementById('loadingText');
  if (overlay) overlay.style.display = 'flex';
  if (textEl)  textEl.textContent = text;
}

function hideLoading() {
  const overlay = document.getElementById('loadingOverlay');
  if (overlay) overlay.style.display = 'none';
}

function updateLoadingText(text) {
  const el = document.getElementById('loadingText');
  if (el) el.textContent = text;
}

function updateLoadingProgress(done, total) {
  const bar = document.getElementById('loadingBar');
  if (bar) bar.style.width = Math.round((done / total) * 100) + '%';
}

// ───────────────────────────────────────────
// 左侧面板事件
// ───────────────────────────────────────────
function bindLeftPanelEvents() {
  // Tab 切换
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.tab;
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(`panel-${tab}`)?.classList.add('active');
    });
  });

  // 新建项目
  document.getElementById('newProjectBtn')?.addEventListener('click', () => {
    const name = prompt('项目名称：', `封面项目 ${Store.state.projects.length + 1}`);
    if (name !== null) {
      CanvasManager.clear();
      Store.createProject(name || '未命名项目');
      Notify.success(`项目「${name || '未命名项目'}」已创建`);
    }
  });

  // 管理模式切换
  document.getElementById('manageProjectBtn')?.addEventListener('click', () => {
    ProjectManager.toggleManageMode();
  });

  // 全选
  document.getElementById('selectAllProjects')?.addEventListener('change', (e) => {
    ProjectManager.selectAll(e.target.checked);
  });

  // 批量删除
  document.getElementById('batchDeleteBtn')?.addEventListener('click', () => {
    ProjectManager.batchDelete();
  });

  // 保存模板
  document.getElementById('saveTemplateBtn')?.addEventListener('click', () => {
    const name = prompt('模板名称：', '我的模板');
    if (name !== null) {
      TemplateSystem.saveCurrentAsTemplate(name || '未命名模板');
    }
  });

  // 模板分类
  document.querySelectorAll('#panel-templates .cat-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#panel-templates .cat-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      TemplateSystem.renderTemplates(btn.dataset.cat);
    });
  });

  // 素材分类
  document.querySelectorAll('#panel-materials .cat-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#panel-materials .cat-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      TemplateSystem.renderMaterials(btn.dataset.cat);
    });
  });

  // 贴纸分类
  document.querySelectorAll('#panel-stickers .cat-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#panel-stickers .cat-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      TemplateSystem.renderStickers(btn.dataset.cat);
    });
  });

  // 素材上传
  document.getElementById('materialUpload')?.addEventListener('change', (e) => {
    Array.from(e.target.files).forEach(file => {
      const reader = new FileReader();
      reader.onload = (evt) => {
        Store.addMaterial({
          id: Date.now() + Math.random(),
          name: file.name.replace(/\.[^.]+$/, ''),
          category: 'backgrounds',
          dataUrl: evt.target.result,
        });
        TemplateSystem.renderMaterials('backgrounds');
        Notify.success(`素材「${file.name}」已上传`);
      };
      reader.readAsDataURL(file);
    });
  });
}

// ───────────────────────────────────────────
// 画布工具栏事件
// ───────────────────────────────────────────
function bindCanvasToolbar() {
  // 工具按钮
  document.querySelectorAll('.tool-btn[data-tool]').forEach(btn => {
    btn.addEventListener('click', () => {
      const tool = btn.dataset.tool;
      document.querySelectorAll('.tool-btn[data-tool]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      if (tool === 'text') {
        CanvasManager.addText();
      } else if (tool === 'image') {
        // 触发图片上传
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'image/*';
        input.onchange = (e) => {
          const file = e.target.files[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = (evt) => CanvasManager.addImage(evt.target.result);
          reader.readAsDataURL(file);
        };
        input.click();
      } else if (tool === 'shape') {
        CanvasManager.addShape('rect');
      }
    });
  });

  // 撤销/重做
  document.getElementById('undoBtn')?.addEventListener('click', () => CanvasManager.undo());
  document.getElementById('redoBtn')?.addEventListener('click', () => CanvasManager.redo());

  // 历史记录恢复
  Store.on('historyRestore', (h) => {
    CanvasManager.loadCanvasJSON(h.canvasData);
  });

  // 画布尺寸
  document.getElementById('canvasSizeSelect')?.addEventListener('change', (e) => {
    const val = e.target.value;
    const customInputs = document.getElementById('customSizeInputs');

    if (val === 'custom') {
      customInputs.style.display = 'flex';
      return;
    }

    customInputs.style.display = 'none';
    const sizeMap = {
      '1:1':  [800, 800],
      '4:5':  [800, 1000],
      '9:16': [720, 1280],
      '16:9': [1280, 720],
    };
    const [w, h] = sizeMap[val] || [1280, 720];
    CanvasManager.setSize(w, h);
  });

  // 自定义尺寸应用
  const applyCustomSize = () => {
    const w = parseInt(document.getElementById('customWidth').value);
    const h = parseInt(document.getElementById('customHeight').value);
    if (w >= 100 && h >= 100) CanvasManager.setSize(w, h);
  };

  document.getElementById('customWidth')?.addEventListener('blur', applyCustomSize);
  document.getElementById('customHeight')?.addEventListener('blur', applyCustomSize);
  document.getElementById('customWidth')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') applyCustomSize(); });
  document.getElementById('customHeight')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') applyCustomSize(); });

  // 缩放
  document.getElementById('zoomInBtn')?.addEventListener('click',  () => CanvasManager.zoomIn());
  document.getElementById('zoomOutBtn')?.addEventListener('click', () => CanvasManager.zoomOut());
  document.getElementById('fitScreenBtn')?.addEventListener('click', () => CanvasManager.fitToScreen());

  // 滚轮缩放
  document.getElementById('canvasWrapper')?.addEventListener('wheel', (e) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      e.deltaY < 0 ? CanvasManager.zoomIn() : CanvasManager.zoomOut();
    }
  }, { passive: false });

  // 背景图片上传
  document.getElementById('bgImageUpload')?.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      CanvasManager.setBackground({ type: 'image', src: evt.target.result });
      Notify.success('背景图片已设置');
    };
    reader.readAsDataURL(file);
  });
}

// ───────────────────────────────────────────
// 右侧属性面板事件
// ───────────────────────────────────────────
function bindRightPanelEvents() {
  // Props Tab 切换
  document.querySelectorAll('.props-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      const panel = tab.dataset.props;
      document.querySelectorAll('.props-tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.props-panel').forEach(p => p.classList.remove('active'));
      tab.classList.add('active');
      document.getElementById(`props-${panel}`)?.classList.add('active');
    });
  });

  // ── 背景类型切换 ──
  document.querySelectorAll('.bg-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.bg-tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.bg-panel').forEach(p => p.classList.remove('active'));
      tab.classList.add('active');
      const type = tab.dataset.bg;
      document.getElementById(`bg-${type}`)?.classList.add('active');
    });
  });

  // ── 纯色背景 ──
  document.getElementById('bgColorPicker')?.addEventListener('input', (e) => {
    document.getElementById('bgColorHex').value = e.target.value;
    CanvasManager.setBackground({ type: 'color', color: e.target.value });
  });

  document.getElementById('bgColorHex')?.addEventListener('change', (e) => {
    let val = e.target.value;
    if (!val.startsWith('#')) val = '#' + val;
    document.getElementById('bgColorPicker').value = val;
    CanvasManager.setBackground({ type: 'color', color: val });
  });

  // 预设颜色
  document.querySelectorAll('.preset-color').forEach(el => {
    el.addEventListener('click', () => {
      const color = el.dataset.color;
      document.getElementById('bgColorPicker').value = color;
      document.getElementById('bgColorHex').value = color;
      CanvasManager.setBackground({ type: 'color', color });
    });
  });

  // ── 渐变背景 ──
  document.getElementById('applyGradient')?.addEventListener('click', () => {
    const start = document.getElementById('gradientStart').value;
    const end   = document.getElementById('gradientEnd').value;
    const dir   = document.getElementById('gradientDir').value;
    CanvasManager.setBackground({ type: 'gradient', start, end, dir });
  });

  // 渐变预设
  document.querySelectorAll('.gradient-preset').forEach(el => {
    el.addEventListener('click', () => {
      const start = el.dataset.start;
      const end   = el.dataset.end;
      document.getElementById('gradientStart').value = start;
      document.getElementById('gradientEnd').value   = end;
      CanvasManager.setBackground({ type: 'gradient', start, end, dir: 'to-bottom-right' });
    });
  });

  // ── AI背景生成 ──
  document.querySelectorAll('.style-tag').forEach(tag => {
    tag.addEventListener('click', () => {
      document.querySelectorAll('.style-tag').forEach(t => t.classList.remove('active'));
      tag.classList.add('active');
    });
  });

  document.getElementById('generateBgBtn')?.addEventListener('click', () => {
    AIBackgroundGen.generate();
  });

  // ── 位置属性 ──
  ['propX', 'propY', 'propW', 'propH', 'propRotation', 'propOpacity'].forEach(id => {
    document.getElementById(id)?.addEventListener('change', () => PropsPanel.applyPosition());
  });

  // ── 文字属性 ──
  document.getElementById('textContent')?.addEventListener('input', (e) => {
    const obj = CanvasManager.canvas?.getActiveObject();
    if (obj && (obj.type === 'i-text' || obj.type === 'text')) {
      obj.set('text', e.target.value);
      CanvasManager.canvas.requestRenderAll();
    }
  });

  document.getElementById('fontFamily')?.addEventListener('change', (e) => {
    CanvasManager.updateSelectedObject({ fontFamily: e.target.value });
  });

  document.getElementById('fontSize')?.addEventListener('change', (e) => {
    CanvasManager.updateSelectedObject({ fontSize: parseInt(e.target.value) });
  });

  document.getElementById('textColor')?.addEventListener('input', (e) => {
    document.getElementById('textColorHex').value = e.target.value;
    CanvasManager.updateSelectedObject({ fill: e.target.value });
  });

  document.getElementById('textColorHex')?.addEventListener('change', (e) => {
    let val = e.target.value;
    if (!val.startsWith('#')) val = '#' + val;
    document.getElementById('textColor').value = val;
    CanvasManager.updateSelectedObject({ fill: val });
  });

  // 粗体/斜体
  document.getElementById('boldBtn')?.addEventListener('click', function() {
    const obj = CanvasManager.canvas?.getActiveObject();
    if (!obj) return;
    const isBold = obj.fontWeight === 'bold' || parseInt(obj.fontWeight) >= 700;
    const newWeight = isBold ? 'normal' : 'bold';
    CanvasManager.updateSelectedObject({ fontWeight: newWeight });
    this.classList.toggle('active', !isBold);
  });

  document.getElementById('italicBtn')?.addEventListener('click', function() {
    const obj = CanvasManager.canvas?.getActiveObject();
    if (!obj) return;
    const isItalic = obj.fontStyle === 'italic';
    CanvasManager.updateSelectedObject({ fontStyle: isItalic ? 'normal' : 'italic' });
    this.classList.toggle('active', !isItalic);
  });

  // 描边
  document.getElementById('strokeColor')?.addEventListener('input', (e) => {
    CanvasManager.updateSelectedObject({ stroke: e.target.value });
  });

  document.getElementById('strokeWidth')?.addEventListener('input', (e) => {
    const val = parseInt(e.target.value);
    document.getElementById('strokeWidthVal').textContent = val;
    CanvasManager.updateSelectedObject({ strokeWidth: val });
  });

  // 阴影
  document.getElementById('shadowEnabled')?.addEventListener('change', (e) => {
    const obj = CanvasManager.canvas?.getActiveObject();
    if (!obj) return;
    if (e.target.checked) {
      const color = document.getElementById('shadowColor').value;
      const blur  = parseInt(document.getElementById('shadowBlur').value);
      const offX  = parseInt(document.getElementById('shadowOffX').value);
      const offY  = parseInt(document.getElementById('shadowOffY').value);
      obj.set('shadow', new fabric.Shadow({ color, blur, offsetX: offX, offsetY: offY }));
    } else {
      obj.set('shadow', null);
    }
    CanvasManager.canvas.requestRenderAll();
  });

  ['shadowColor', 'shadowBlur', 'shadowOffX', 'shadowOffY'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', (e) => {
      const obj = CanvasManager.canvas?.getActiveObject();
      if (!obj || !document.getElementById('shadowEnabled')?.checked) return;
      const color = document.getElementById('shadowColor').value;
      const blur  = parseInt(document.getElementById('shadowBlur').value);
      const offX  = parseInt(document.getElementById('shadowOffX').value);
      const offY  = parseInt(document.getElementById('shadowOffY').value);
      document.getElementById('shadowBlurVal').textContent = blur;
      obj.set('shadow', new fabric.Shadow({ color, blur, offsetX: offX, offsetY: offY }));
      CanvasManager.canvas.requestRenderAll();
    });
  });

  // 文字对齐
  document.querySelectorAll('.align-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.align-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      CanvasManager.updateSelectedObject({ textAlign: btn.dataset.align });
    });
  });

  // 位置预设
  document.querySelectorAll('.pos-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const pos = btn.dataset.pos;
      const obj = CanvasManager.canvas?.getActiveObject();
      if (!obj) {
        // 没有选中对象时，添加文字
        const text = document.getElementById('textContent')?.value || '在此输入文字';
        const w = CanvasManager.currentWidth;
        const h = CanvasManager.currentHeight;
        const positions = {
          'top-left':    [w * 0.1,  h * 0.1],
          'top-center':  [w * 0.5,  h * 0.1],
          'top-right':   [w * 0.9,  h * 0.1],
          'mid-left':    [w * 0.1,  h * 0.5],
          'center':      [w * 0.5,  h * 0.5],
          'mid-right':   [w * 0.9,  h * 0.5],
          'bot-left':    [w * 0.1,  h * 0.9],
          'bot-center':  [w * 0.5,  h * 0.9],
          'bot-right':   [w * 0.9,  h * 0.9],
        };
        const [x, y] = positions[pos] || [w/2, h/2];
        CanvasManager.addText({ text, x, y });
        return;
      }
      const w = CanvasManager.currentWidth;
      const h = CanvasManager.currentHeight;
      const posMap = {
        'top-left':    { left: w * 0.1,  top: h * 0.1 },
        'top-center':  { left: w * 0.5,  top: h * 0.1, originX: 'center' },
        'top-right':   { left: w * 0.9,  top: h * 0.1, originX: 'right' },
        'mid-left':    { left: w * 0.1,  top: h * 0.5 },
        'center':      { left: w * 0.5,  top: h * 0.5, originX: 'center', originY: 'center' },
        'mid-right':   { left: w * 0.9,  top: h * 0.5, originX: 'right' },
        'bot-left':    { left: w * 0.1,  top: h * 0.9 },
        'bot-center':  { left: w * 0.5,  top: h * 0.9, originX: 'center' },
        'bot-right':   { left: w * 0.9,  top: h * 0.9, originX: 'right' },
      };
      const p = posMap[pos];
      if (p) { obj.set(p); CanvasManager.canvas.requestRenderAll(); }
    });
  });

  // 添加文字按钮
  document.getElementById('addTextBtn')?.addEventListener('click', () => {
    const text  = document.getElementById('textContent')?.value || '在此输入文字';
    const fontSize = parseInt(document.getElementById('fontSize')?.value || '48');
    const color    = document.getElementById('textColor')?.value || '#ffffff';
    const fontFamily = document.getElementById('fontFamily')?.value || "'Microsoft YaHei', sans-serif";
    CanvasManager.addText({ text, fontSize, color, fontFamily });
  });

  // ── 滤镜 ──
  document.querySelectorAll('.filter-item').forEach(item => {
    item.addEventListener('click', () => FilterSystem.applyPreset(item.dataset.filter));
  });

  ['filterBrightness', 'filterContrast', 'filterSaturation', 'filterTemperature'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', (e) => {
      document.getElementById(id + 'Val').textContent = e.target.value;
      FilterSystem.applyCurrentValues();
    });
  });

  // ── 蒙版 ──
  document.querySelectorAll('.mask-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.mask-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const opacity = parseInt(document.getElementById('maskOpacity')?.value || '60');
      const color   = document.getElementById('maskColor')?.value || '#000000';
      CanvasManager.applyMask(btn.dataset.mask, { opacity, color });
      SettingsPersist.save();
    });
  });

  document.getElementById('maskOpacity')?.addEventListener('input', (e) => {
    document.getElementById('maskOpacityVal').textContent = e.target.value;
    SettingsPersist.save();
  });

  // ── 水印面板 ──
  const wmEnabled = document.getElementById('wmEnabled');
  const wmOptions = document.getElementById('wmOptions');

  wmEnabled?.addEventListener('change', (e) => {
    if (wmOptions) wmOptions.style.display = e.target.checked ? '' : 'none';
    if (!e.target.checked) WatermarkSystem.remove();
    SettingsPersist.save();
  });

  // 水印颜色联动
  document.getElementById('wmColor')?.addEventListener('input', (e) => {
    const hexEl = document.getElementById('wmColorHex');
    if (hexEl) hexEl.value = e.target.value;
  });
  document.getElementById('wmColorHex')?.addEventListener('change', (e) => {
    let val = e.target.value;
    if (!val.startsWith('#')) val = '#' + val;
    const picker = document.getElementById('wmColor');
    if (picker) picker.value = val;
  });

  // 水印透明度
  document.getElementById('wmOpacity')?.addEventListener('input', (e) => {
    const valEl = document.getElementById('wmOpacityVal');
    if (valEl) valEl.textContent = e.target.value + '%';
  });

  // 水印位置按钮
  document.querySelectorAll('.wm-pos-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.wm-pos-btn').forEach(b => b.classList.remove('active-wm'));
      btn.classList.add('active-wm');
      WatermarkSystem._currentPos = btn.dataset.wmpos;
    });
  });

  // 应用 / 移除水印
  document.getElementById('applyWatermarkBtn')?.addEventListener('click', () => {
    WatermarkSystem.apply();
  });
  document.getElementById('removeWatermarkBtn')?.addEventListener('click', () => {
    WatermarkSystem.remove();
    if (document.getElementById('wmEnabled')) document.getElementById('wmEnabled').checked = false;
    if (document.getElementById('wmOptions')) document.getElementById('wmOptions').style.display = 'none';
    SettingsPersist.save();
  });

  // 各设置项变更时自动保存
  [
    'bgColorPicker','bgColorHex','gradientStart','gradientEnd','gradientDir',
    'fontFamily','fontSize','textColorHex','strokeWidth','strokeColor',
    'shadowEnabled','shadowColor','shadowBlur','shadowOffX','shadowOffY',
    'filterBrightness','filterContrast','filterSaturation','filterTemperature',
    'maskOpacity','maskColor','exportQuality',
    'wmText','wmFontSize','wmColor','wmBold','wmOpacity','wmPadX','wmPadY','wmStroke','wmShadow',
  ].forEach(id => {
    document.getElementById(id)?.addEventListener('change', () => SettingsPersist.save());
  });

  // ── 字体配色方案快选 ──
  FontSchemeSystem.init();
}

// ───────────────────────────────────────────
// 底部图层面板事件
// ───────────────────────────────────────────
function bindLayerPanelEvents() {
  document.getElementById('deleteLayerBtn')?.addEventListener('click',    () => LayerManager.deleteSelected());
  document.getElementById('duplicateLayerBtn')?.addEventListener('click', () => LayerManager.duplicateSelected());
  document.getElementById('moveUpLayerBtn')?.addEventListener('click',   () => LayerManager.moveSelectedUp());
  document.getElementById('moveDownLayerBtn')?.addEventListener('click', () => LayerManager.moveSelectedDown());

  document.getElementById('addLayerBtn')?.addEventListener('click', () => {
    CanvasManager.addText({ text: '新建文字' });
  });
}

// ───────────────────────────────────────────
// 导出对话框事件
// ───────────────────────────────────────────
function bindExportModal() {
  document.getElementById('closeExportModal')?.addEventListener('click',  () => ExportSystem.hideModal());
  document.getElementById('closeExportModal2')?.addEventListener('click', () => ExportSystem.hideModal());
  document.getElementById('doExportBtn')?.addEventListener('click',       () => ExportSystem.doExport());

  // 格式选择
  document.querySelectorAll('.format-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.format-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      ExportSystem.currentFormat = btn.dataset.format;
    });
  });

  // 缩放选择
  document.querySelectorAll('.scale-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.scale-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      ExportSystem.currentScale = parseFloat(btn.dataset.scale);
    });
  });

  // 质量
  document.getElementById('exportQuality')?.addEventListener('input', (e) => {
    const val = parseFloat(e.target.value);
    ExportSystem.currentQuality = val;
    document.getElementById('exportQualityVal').textContent = Math.round(val * 100) + '%';
  });

  // 点击遮罩关闭
  document.getElementById('exportModal')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) ExportSystem.hideModal();
  });
}

// ───────────────────────────────────────────
// 全局键盘快捷键
// ───────────────────────────────────────────
function bindKeyboardShortcuts() {
  document.addEventListener('keydown', (e) => {
    // 阻止 input/textarea 内的快捷键
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;

    if (e.ctrlKey || e.metaKey) {
      if (e.key === 'e') { e.preventDefault(); ExportSystem.showModal(); }
    }

    if (e.key === 'Escape') {
      ExportSystem.hideModal();
      ResultPreview.hide();
    }
  });
}

// ───────────────────────────────────────────
// 字体配色方案系统
// ───────────────────────────────────────────
const FontSchemeSystem = {

  // 每个方案：name 显示名, font 字体, color 文字色, strokeColor 描边色, strokeWidth 描边宽度, shadow 是否开启阴影, bg 建议背景色（可选）
  SCHEMES: [
    // ── 影视解说 / 戏剧感 ──
    {
      name: '黑底红字', tag: '影视',
      font: "'Microsoft YaHei', sans-serif",
      color: '#FF2D2D', strokeColor: '#000000', strokeWidth: 0,
      shadow: true, bgSuggest: '#0d0d0d',
      preview: { bg: '#0d0d0d', text: '#FF2D2D' },
    },
    {
      name: '黑底金字', tag: '大片',
      font: "'Microsoft YaHei', sans-serif",
      color: '#D4AF37', strokeColor: '#000000', strokeWidth: 0,
      shadow: true, bgSuggest: '#0a0a0a',
      preview: { bg: '#0a0a0a', text: '#D4AF37' },
    },
    {
      name: '黑底橙字', tag: '情感',
      font: "'Microsoft YaHei', sans-serif",
      color: '#FF8C00', strokeColor: '#000000', strokeWidth: 0,
      shadow: true, bgSuggest: '#111111',
      preview: { bg: '#111111', text: '#FF8C00' },
    },
    // ── 手写/手账风 ──
    {
      name: '白底手写', tag: '手写',
      font: "'LXGW WenKai Screen', 'KaiTi', serif",
      color: '#2c1810', strokeColor: 'transparent', strokeWidth: 0,
      shadow: false, bgSuggest: '#FAFAFA',
      preview: { bg: '#FAFAFA', text: '#2c1810' },
    },
    {
      name: '奶黄手账', tag: '手账',
      font: "'ZCOOL QingKe HuangYou', cursive",
      color: '#5D4037', strokeColor: 'transparent', strokeWidth: 0,
      shadow: false, bgSuggest: '#FFF8E1',
      preview: { bg: '#FFF8E1', text: '#5D4037' },
    },
    {
      name: '毛笔墨黑', tag: '书法',
      font: "'Ma Shan Zheng', cursive",
      color: '#1a1a1a', strokeColor: 'transparent', strokeWidth: 0,
      shadow: false, bgSuggest: '#F5F0E8',
      preview: { bg: '#F5F0E8', text: '#1a1a1a' },
    },
    // ── 爆款/大字报 ──
    {
      name: '白字黑描边', tag: '爆款',
      font: "'Microsoft YaHei', sans-serif",
      color: '#FFFFFF', strokeColor: '#000000', strokeWidth: 4,
      shadow: false, bgSuggest: null,
      preview: { bg: '#E53935', text: '#FFFFFF' },
    },
    {
      name: '黄字黑描边', tag: '闲鱼',
      font: "'Microsoft YaHei', sans-serif",
      color: '#FFD600', strokeColor: '#000000', strokeWidth: 5,
      shadow: false, bgSuggest: null,
      preview: { bg: '#1a1a1a', text: '#FFD600' },
    },
    {
      name: '红白大字报', tag: '红黑',
      font: "'Microsoft YaHei', sans-serif",
      color: '#FF1744', strokeColor: '#FFFFFF', strokeWidth: 3,
      shadow: true, bgSuggest: '#0d0d0d',
      preview: { bg: '#0d0d0d', text: '#FF1744' },
    },
    // ── 知识/职场 ──
    {
      name: '科技蓝白', tag: '科技',
      font: "'Source Han Sans CN', 'Microsoft YaHei', sans-serif",
      color: '#FFFFFF', strokeColor: 'transparent', strokeWidth: 0,
      shadow: true, bgSuggest: '#0f3460',
      preview: { bg: '#0f3460', text: '#00D4FF' },
    },
    {
      name: '深夜紫白', tag: '情感',
      font: "'LXGW WenKai Screen', 'KaiTi', serif",
      color: '#E0E0FF', strokeColor: 'transparent', strokeWidth: 0,
      shadow: true, bgSuggest: '#1c1c2e',
      preview: { bg: '#1c1c2e', text: '#E0E0FF' },
    },
    // ── 小红书/生活 ──
    {
      name: '草莓粉嫩', tag: '小红书',
      font: "'ZCOOL QingKe HuangYou', cursive",
      color: '#C2185B', strokeColor: 'transparent', strokeWidth: 0,
      shadow: false, bgSuggest: '#FCE4EC',
      preview: { bg: '#FCE4EC', text: '#C2185B' },
    },
    {
      name: '国风朱砂', tag: '国风',
      font: "'Ma Shan Zheng', cursive",
      color: '#C62828', strokeColor: 'transparent', strokeWidth: 0,
      shadow: false, bgSuggest: '#FAF3E0',
      preview: { bg: '#FAF3E0', text: '#C62828' },
    },
    // ── 旅行/风景 ──
    {
      name: '旅行白绿', tag: '旅行',
      font: "'LXGW WenKai Screen', 'KaiTi', serif",
      color: '#FFFFFF', strokeColor: 'transparent', strokeWidth: 0,
      shadow: true, bgSuggest: '#1a6b3c',
      preview: { bg: '#1a6b3c', text: '#FFFFFF' },
    },
    // ── Impact风格 ──
    {
      name: 'Impact白描', tag: '英文',
      font: "Impact, 'Arial Black', sans-serif",
      color: '#FFFFFF', strokeColor: '#000000', strokeWidth: 3,
      shadow: false, bgSuggest: null,
      preview: { bg: '#333333', text: '#FFFFFF' },
    },
  ],

  init() {
    const grid = document.getElementById('fontSchemeGrid');
    if (!grid) return;
    grid.innerHTML = '';

    this.SCHEMES.forEach((scheme, i) => {
      const item = document.createElement('div');
      item.className = 'font-scheme-item';
      item.title = `${scheme.name}（${scheme.tag}）`;

      // 预览色块
      const preview = document.createElement('div');
      preview.className = 'font-scheme-preview';
      preview.style.background = scheme.preview.bg;
      preview.style.color = scheme.preview.text;
      preview.style.fontFamily = scheme.font;
      preview.textContent = 'Aa文';

      // 名称
      const label = document.createElement('div');
      label.className = 'font-scheme-label';
      label.textContent = scheme.name;

      // 标签
      const tag = document.createElement('span');
      tag.className = 'font-scheme-tag';
      tag.textContent = scheme.tag;

      item.appendChild(preview);
      item.appendChild(label);
      item.appendChild(tag);

      item.addEventListener('click', () => {
        // 应用配色方案到当前选中文字
        this.applyScheme(scheme);
        // 高亮选中态
        document.querySelectorAll('.font-scheme-item').forEach(el => el.classList.remove('active'));
        item.classList.add('active');
      });

      grid.appendChild(item);
    });
  },

  applyScheme(scheme) {
    // 更新UI
    const fontSel = document.getElementById('fontFamily');
    const colorPicker = document.getElementById('textColor');
    const colorHex = document.getElementById('textColorHex');
    const strokeW = document.getElementById('strokeWidth');
    const strokeC = document.getElementById('strokeColor');
    const shadowChk = document.getElementById('shadowEnabled');
    const strokeWVal = document.getElementById('strokeWidthVal');

    if (fontSel) fontSel.value = scheme.font;
    if (colorPicker) colorPicker.value = scheme.color;
    if (colorHex) colorHex.value = scheme.color;
    if (strokeW) { strokeW.value = scheme.strokeWidth; if (strokeWVal) strokeWVal.textContent = scheme.strokeWidth; }
    if (strokeC) strokeC.value = scheme.strokeColor === 'transparent' ? '#000000' : scheme.strokeColor;
    if (shadowChk) shadowChk.checked = scheme.shadow;

    // 应用到选中对象
    const obj = CanvasManager.canvas?.getActiveObject();
    if (obj) {
      const updates = {
        fontFamily: scheme.font,
        fill: scheme.color,
        strokeWidth: scheme.strokeWidth,
        stroke: scheme.strokeColor === 'transparent' ? null : scheme.strokeColor,
      };
      if (scheme.shadow) {
        updates.shadow = new fabric.Shadow({ color: 'rgba(0,0,0,0.6)', blur: 8, offsetX: 2, offsetY: 2 });
      } else {
        updates.shadow = null;
      }
      CanvasManager.updateSelectedObject(updates);
    }
    Notify.info(`已应用方案「${scheme.name}」`);
    SettingsPersist.save();
  },
};

// ───────────────────────────────────────────
// 水印系统
// ───────────────────────────────────────────
const WatermarkSystem = {
  _LAYER_NAME: '__watermark__',
  _currentPos: 'top-left',

  // 从设置读取水印配置
  _getConfig() {
    const text      = document.getElementById('wmText')?.value?.trim()   || '@我的频道';
    const fontSize  = parseInt(document.getElementById('wmFontSize')?.value  || '28');
    const color     = document.getElementById('wmColor')?.value || '#ffffff';
    const bold      = document.getElementById('wmBold')?.checked ?? true;
    const opacity   = parseInt(document.getElementById('wmOpacity')?.value   || '60') / 100;
    const padX      = parseInt(document.getElementById('wmPadX')?.value      || '20');
    const padY      = parseInt(document.getElementById('wmPadY')?.value      || '20');
    const withStroke = document.getElementById('wmStroke')?.checked ?? false;
    const withShadow = document.getElementById('wmShadow')?.checked ?? true;
    return { text, fontSize, color, bold, opacity, padX, padY, withStroke, withShadow, pos: this._currentPos };
  },

  apply() {
    const cfg = this._getConfig();
    const canvas = CanvasManager.canvas;
    if (!canvas) return;

    // 移除旧水印
    this.remove(false);

    const w = CanvasManager.currentWidth;
    const h = CanvasManager.currentHeight;

    const shadow = cfg.withShadow
      ? new fabric.Shadow({ color: 'rgba(0,0,0,0.6)', blur: 6, offsetX: 1, offsetY: 1 })
      : null;

    const wmObj = new fabric.IText(cfg.text, {
      fontSize:   cfg.fontSize,
      fill:       cfg.color,
      fontWeight: cfg.bold ? 'bold' : 'normal',
      fontFamily: "'Microsoft YaHei', sans-serif",
      opacity:    cfg.opacity,
      selectable: true,
      evented:    true,
      shadow,
      stroke:     cfg.withStroke ? 'rgba(0,0,0,0.4)' : null,
      strokeWidth: cfg.withStroke ? 1 : 0,
      _layerName: this._LAYER_NAME,
      _isWatermark: true,
    });

    canvas.add(wmObj);

    // 定位
    wmObj.setCoords();
    const objW = wmObj.getBoundingRect().width;
    const objH = wmObj.getBoundingRect().height;
    const posMap = {
      'top-left':   { left: cfg.padX,            top: cfg.padY,            originX: 'left',   originY: 'top'    },
      'top-center': { left: w / 2,               top: cfg.padY,            originX: 'center', originY: 'top'    },
      'top-right':  { left: w - cfg.padX,        top: cfg.padY,            originX: 'right',  originY: 'top'    },
      'mid-left':   { left: cfg.padX,            top: h / 2,               originX: 'left',   originY: 'center' },
      'center':     { left: w / 2,               top: h / 2,               originX: 'center', originY: 'center' },
      'mid-right':  { left: w - cfg.padX,        top: h / 2,               originX: 'right',  originY: 'center' },
      'bot-left':   { left: cfg.padX,            top: h - cfg.padY,        originX: 'left',   originY: 'bottom' },
      'bot-center': { left: w / 2,               top: h - cfg.padY,        originX: 'center', originY: 'bottom' },
      'bot-right':  { left: w - cfg.padX,        top: h - cfg.padY,        originX: 'right',  originY: 'bottom' },
    };
    const p = posMap[cfg.pos] || posMap['top-left'];
    wmObj.set(p);
    canvas.requestRenderAll();

    Store.pushHistory('添加水印', CanvasManager.getCanvasJSON());
    if (typeof LayerManager !== 'undefined') LayerManager.renderLayers();
    Notify.success('水印已应用');

    // 保存水印设置
    SettingsPersist.save();
  },

  remove(notify = true) {
    const canvas = CanvasManager.canvas;
    if (!canvas) return;
    const objs = canvas.getObjects().filter(o => o._isWatermark || o._layerName === this._LAYER_NAME);
    objs.forEach(o => canvas.remove(o));
    canvas.requestRenderAll();
    if (notify) {
      Notify.info('水印已移除');
      Store.pushHistory('移除水印', CanvasManager.getCanvasJSON());
      if (typeof LayerManager !== 'undefined') LayerManager.renderLayers();
    }
  },

  // 根据持久化配置恢复 UI
  restoreUI(cfg) {
    if (!cfg) return;
    if (document.getElementById('wmText'))     document.getElementById('wmText').value     = cfg.text     || '@我的频道';
    if (document.getElementById('wmFontSize')) document.getElementById('wmFontSize').value = cfg.fontSize || 28;
    if (document.getElementById('wmColor'))    document.getElementById('wmColor').value    = cfg.color    || '#ffffff';
    if (document.getElementById('wmColorHex')) document.getElementById('wmColorHex').value = cfg.color    || '#ffffff';
    if (document.getElementById('wmBold'))     document.getElementById('wmBold').checked   = cfg.bold     ?? true;
    if (document.getElementById('wmOpacity')) {
      document.getElementById('wmOpacity').value        = Math.round((cfg.opacity ?? 0.6) * 100);
      document.getElementById('wmOpacityVal').textContent = Math.round((cfg.opacity ?? 0.6) * 100) + '%';
    }
    if (document.getElementById('wmPadX')) document.getElementById('wmPadX').value = cfg.padX ?? 20;
    if (document.getElementById('wmPadY')) document.getElementById('wmPadY').value = cfg.padY ?? 20;
    if (document.getElementById('wmStroke'))  document.getElementById('wmStroke').checked  = cfg.withStroke ?? false;
    if (document.getElementById('wmShadow'))  document.getElementById('wmShadow').checked  = cfg.withShadow ?? true;
    if (document.getElementById('wmEnabled')) document.getElementById('wmEnabled').checked = cfg.enabled  ?? false;
    // 高亮位置按钮
    if (cfg.pos) {
      this._currentPos = cfg.pos;
      document.querySelectorAll('.wm-pos-btn').forEach(b => b.classList.toggle('active-wm', b.dataset.wmpos === cfg.pos));
    }
  },
};

// ───────────────────────────────────────────
// 全局设置持久化
// ───────────────────────────────────────────
const SettingsPersist = {
  KEY: 'aicg_settings_v1',

  // 收集所有面板设置
  collect() {
    const get = (id) => document.getElementById(id);
    const val = (id) => get(id)?.value;
    const chk = (id) => get(id)?.checked;

    return {
      // 背景
      bgColor:      val('bgColorHex')   || '#1a1a2e',
      gradStart:    val('gradientStart') || '#667eea',
      gradEnd:      val('gradientEnd')   || '#764ba2',
      gradDir:      val('gradientDir')   || 'to-bottom-right',
      // 文字
      fontFamily:   val('fontFamily')    || "'Microsoft YaHei', sans-serif",
      fontSize:     val('fontSize')      || '48',
      textColor:    val('textColorHex')  || '#ffffff',
      strokeWidth:  val('strokeWidth')   || '0',
      strokeColor:  val('strokeColor')   || '#000000',
      shadowEnabled: chk('shadowEnabled') ?? false,
      shadowColor:  val('shadowColor')   || '#000000',
      shadowBlur:   val('shadowBlur')    || '10',
      shadowOffX:   val('shadowOffX')    || '5',
      shadowOffY:   val('shadowOffY')    || '5',
      // 滤镜
      filterBrightness: val('filterBrightness') || '0',
      filterContrast:   val('filterContrast')   || '0',
      filterSaturation: val('filterSaturation') || '0',
      filterTemperature: val('filterTemperature') || '0',
      // 蒙版
      maskOpacity:  val('maskOpacity')   || '60',
      maskColor:    val('maskColor')     || '#000000',
      // 画布尺寸
      canvasSize:   val('canvasSizeSelect') || '16:9',
      customW:      val('customWidth')   || '1280',
      customH:      val('customHeight')  || '720',
      // 导出
      exportQuality: val('exportQuality') || '1',
      // 水印
      watermark: {
        enabled:    chk('wmEnabled')    ?? false,
        text:       val('wmText')       || '@我的频道',
        fontSize:   parseInt(val('wmFontSize') || '28'),
        color:      val('wmColor')      || '#ffffff',
        bold:       chk('wmBold')       ?? true,
        opacity:    parseInt(val('wmOpacity') || '60') / 100,
        padX:       parseInt(val('wmPadX')    || '20'),
        padY:       parseInt(val('wmPadY')    || '20'),
        withStroke: chk('wmStroke')     ?? false,
        withShadow: chk('wmShadow')     ?? true,
        pos:        WatermarkSystem._currentPos || 'top-left',
      },
    };
  },

  save() {
    try {
      localStorage.setItem(this.KEY, JSON.stringify(this.collect()));
    } catch(e) { console.warn('Settings save failed', e); }
  },

  load() {
    try {
      const raw = localStorage.getItem(this.KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch(e) { return null; }
  },

  // 把保存的设置回写到 UI
  restore() {
    const cfg = this.load();
    if (!cfg) return;

    const set = (id, v) => { const el = document.getElementById(id); if (el && v !== undefined) el.value = v; };
    const chk = (id, v) => { const el = document.getElementById(id); if (el && v !== undefined) el.checked = v; };

    set('bgColorHex',    cfg.bgColor);    set('bgColorPicker', cfg.bgColor);
    set('gradientStart', cfg.gradStart);  set('gradientEnd', cfg.gradEnd);
    set('gradientDir',   cfg.gradDir);
    set('fontFamily',    cfg.fontFamily); set('fontSize',    cfg.fontSize);
    set('textColorHex',  cfg.textColor);  set('textColor',   cfg.textColor);
    set('strokeWidth',   cfg.strokeWidth);
    const swv = document.getElementById('strokeWidthVal');
    if (swv) swv.textContent = cfg.strokeWidth;
    set('strokeColor',   cfg.strokeColor);
    chk('shadowEnabled', cfg.shadowEnabled);
    set('shadowColor',   cfg.shadowColor); set('shadowBlur', cfg.shadowBlur);
    const sbv = document.getElementById('shadowBlurVal');
    if (sbv) sbv.textContent = cfg.shadowBlur;
    set('shadowOffX',    cfg.shadowOffX);  set('shadowOffY', cfg.shadowOffY);
    set('filterBrightness', cfg.filterBrightness);
    set('filterContrast',   cfg.filterContrast);
    set('filterSaturation', cfg.filterSaturation);
    set('filterTemperature', cfg.filterTemperature);
    ['filterBrightness','filterContrast','filterSaturation','filterTemperature'].forEach(id => {
      const valEl = document.getElementById(id + 'Val');
      if (valEl && cfg[id]) valEl.textContent = cfg[id];
    });
    set('maskOpacity', cfg.maskOpacity);
    const mov = document.getElementById('maskOpacityVal');
    if (mov) mov.textContent = cfg.maskOpacity;
    set('maskColor', cfg.maskColor);
    set('exportQuality', cfg.exportQuality);
    const eqv = document.getElementById('exportQualityVal');
    if (eqv && cfg.exportQuality) eqv.textContent = Math.round(parseFloat(cfg.exportQuality) * 100) + '%';

    // 水印设置
    if (cfg.watermark) {
      WatermarkSystem.restoreUI(cfg.watermark);
      // 隐藏/显示水印选项区
      const wmOpts = document.getElementById('wmOptions');
      if (wmOpts) wmOpts.style.display = cfg.watermark.enabled ? '' : 'none';
    }

    // 画布尺寸（不自动调整画布，避免干扰已打开的项目）
    const sizeEl = document.getElementById('canvasSizeSelect');
    if (sizeEl && cfg.canvasSize) sizeEl.value = cfg.canvasSize;
  },
};


const ProjectManager = {
  isManageMode: false,
  selectedIds: new Set(),

  toggleManageMode() {
    this.isManageMode = !this.isManageMode;
    this.selectedIds.clear();
    const bar = document.getElementById('batchActionBar');
    const btn = document.getElementById('manageProjectBtn');
    if (bar) bar.style.display = this.isManageMode ? 'flex' : 'none';
    if (btn) btn.textContent = this.isManageMode ? '完成' : '管理';
    renderProjectList();
  },

  toggleSelect(id) {
    if (this.selectedIds.has(id)) {
      this.selectedIds.delete(id);
    } else {
      this.selectedIds.add(id);
    }
    this._updateBatchBar();
  },

  selectAll(checked) {
    const projects = Store.state.projects;
    if (checked) {
      projects.forEach(p => this.selectedIds.add(p.id));
    } else {
      this.selectedIds.clear();
    }
    this._updateBatchBar();
    renderProjectList();
  },

  _updateBatchBar() {
    const count = this.selectedIds.size;
    const countEl = document.getElementById('batchSelectedCount');
    const delBtn  = document.getElementById('batchDeleteBtn');
    const allChk  = document.getElementById('selectAllProjects');
    if (countEl) countEl.textContent = `已选 ${count} 项`;
    if (delBtn)  delBtn.disabled = count === 0;
    // 更新全选框状态
    if (allChk) {
      const total = Store.state.projects.length;
      allChk.indeterminate = count > 0 && count < total;
      allChk.checked = total > 0 && count === total;
    }
    renderProjectList();
  },

  batchDelete() {
    if (this.selectedIds.size === 0) return;
    const count = this.selectedIds.size;
    if (!confirm(`确认删除选中的 ${count} 个项目？此操作不可恢复。`)) return;
    this.selectedIds.forEach(id => Store.deleteProject(id));
    this.selectedIds.clear();
    this._updateBatchBar();
    Notify.success(`已删除 ${count} 个项目`);
  },
};


function renderProjectList() {
  const list = document.getElementById('projectList');
  if (!list) return;

  const projects = Store.state.projects;

  if (projects.length === 0) {
    list.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">📁</div>
        <div class="empty-state-text">还没有项目<br>点击「新建」开始创作</div>
      </div>`;
    return;
  }

  list.innerHTML = '';
  const isManage = ProjectManager.isManageMode;

  projects.forEach(p => {
    const item = document.createElement('div');
    item.className = 'project-item';
    if (!isManage && Store.state.currentProject?.id === p.id) item.classList.add('active');
    if (isManage && ProjectManager.selectedIds.has(p.id)) item.classList.add('selected');

    // 管理模式：左侧复选框
    if (isManage) {
      const chk = document.createElement('input');
      chk.type = 'checkbox';
      chk.className = 'project-item-checkbox';
      chk.checked = ProjectManager.selectedIds.has(p.id);
      chk.addEventListener('change', (e) => {
        e.stopPropagation();
        ProjectManager.toggleSelect(p.id);
      });
      item.appendChild(chk);
    }

    const title = document.createElement('div');
    title.className = 'project-item-title';
    title.textContent = p.name;

    const meta = document.createElement('div');
    meta.className = 'project-item-meta';
    const dt = new Date(p.updatedAt);
    meta.textContent = `${dt.getMonth()+1}/${dt.getDate()} ${dt.getHours()}:${String(dt.getMinutes()).padStart(2,'0')}`;

    item.appendChild(title);
    item.appendChild(meta);

    // 普通模式：右侧删除按钮
    if (!isManage) {
      const actions = document.createElement('div');
      actions.className = 'project-item-actions';

      const delBtn = document.createElement('button');
      delBtn.className = 'project-action-btn';
      delBtn.textContent = '🗑';
      delBtn.title = '删除项目';
      delBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (confirm(`确认删除「${p.name}」？`)) {
          Store.deleteProject(p.id);
        }
      });

      actions.appendChild(delBtn);
      item.appendChild(actions);
    }

    item.addEventListener('click', (e) => {
      if (isManage) {
        if (e.target.type !== 'checkbox') {
          ProjectManager.toggleSelect(p.id);
        }
        return;
      }
      const proj = Store.loadProject(p.id);
      if (proj?.canvasData) {
        CanvasManager.loadCanvasJSON(proj.canvasData);
        Notify.info(`已打开「${proj.name}」`);
      }
      renderProjectList();
    });

    list.appendChild(item);
  });
}

// ───────────────────────────────────────────
// 历史记录渲染
// ───────────────────────────────────────────
function renderHistoryList() {
  const list = document.getElementById('historyList');
  if (!list) return;

  const history = Store.state.history;
  const currentIdx = Store.state.historyIndex;
  list.innerHTML = '';

  [...history].reverse().forEach((h, revIdx) => {
    const idx = history.length - 1 - revIdx;
    const item = document.createElement('div');
    item.className = 'history-item' + (idx === currentIdx ? ' current' : '');

    const icon = document.createElement('span');
    icon.className = 'history-item-icon';
    icon.textContent = idx === currentIdx ? '▶' : '○';

    const label = document.createElement('span');
    label.className = 'history-item-label';
    label.textContent = h.action;

    const time = document.createElement('span');
    time.className = 'history-item-time';
    const dt = new Date(h.timestamp);
    time.textContent = `${dt.getHours()}:${String(dt.getMinutes()).padStart(2,'0')}`;

    item.appendChild(icon);
    item.appendChild(label);
    item.appendChild(time);

    item.addEventListener('click', () => Store.restoreHistory(h.id));
    list.appendChild(item);
  });
}
