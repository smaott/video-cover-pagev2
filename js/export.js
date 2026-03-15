/**
 * export.js - 导出系统
 * 支持：PNG / JPG / WEBP，1x / 2x / 3x，单张/批量
 */
const ExportSystem = {

  currentFormat: 'png',
  currentScale:  1,
  currentQuality: 1,

  /** 显示导出对话框 */
  showModal() {
    document.getElementById('exportModal').style.display = 'flex';
  },

  /** 隐藏导出对话框 */
  hideModal() {
    document.getElementById('exportModal').style.display = 'none';
  },

  /** 执行导出 */
  doExport() {
    const format  = this.currentFormat;
    const scale   = this.currentScale;
    const quality = this.currentQuality;

    // 临时移除 CSS filter（确保导出不含滤镜偏色）
    const container = document.getElementById('canvasContainer');
    const savedFilter = container.style.filter;
    container.style.filter = '';

    try {
      const dataURL = CanvasManager.getCanvasDataURL(format === 'jpg' ? 'jpeg' : format, quality, scale);
      const filename = this._buildFilename(format);

      this._downloadDataURL(dataURL, filename);
      Notify.success(`封面已导出：${filename}`);
    } catch (e) {
      console.error('Export error:', e);
      Notify.error('导出失败，请重试');
    } finally {
      container.style.filter = savedFilter;
    }

    this.hideModal();
  },

  /** 批量导出当前批次全部方案 */
  async batchExport(designs) {
    if (!designs || designs.length === 0) {
      Notify.warning('请先生成封面方案');
      return;
    }

    const format  = this.currentFormat;
    const scale   = this.currentScale;

    Notify.info(`正在批量导出 ${designs.length} 张...`);

    for (let i = 0; i < designs.length; i++) {
      // 应用方案到画布
      GeneratorCore.applyToCanvas(designs[i]);
      await new Promise(r => setTimeout(r, 300)); // 等待渲染

      const dataURL  = CanvasManager.getCanvasDataURL(format === 'jpg' ? 'jpeg' : format, this.currentQuality, scale);
      const filename = `cover_${String(i + 1).padStart(2, '0')}_${designs[i].name.replace(/[^\w\u4e00-\u9fa5]/g, '_')}.${format}`;
      this._downloadDataURL(dataURL, filename);

      await new Promise(r => setTimeout(r, 200));
    }

    Notify.success(`批量导出完成：共 ${designs.length} 张`);
  },

  _buildFilename(format) {
    const now = new Date();
    const ts = `${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}_${String(now.getHours()).padStart(2,'0')}${String(now.getMinutes()).padStart(2,'0')}`;
    return `cover_${ts}.${format}`;
  },

  _downloadDataURL(dataURL, filename) {
    const link = document.createElement('a');
    link.href = dataURL;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  },
};

// ===== 通知工具 =====
const Notify = {
  show(message, type = 'info', duration = 3000) {
    const container = document.getElementById('notificationContainer');
    if (!container) return;

    const icons = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };

    const el = document.createElement('div');
    el.className = `notification ${type}`;
    el.innerHTML = `<span>${icons[type] || ''}</span><span>${message}</span>`;
    container.appendChild(el);

    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateX(20px)';
      el.style.transition = 'all 0.3s ease';
      setTimeout(() => el.remove(), 300);
    }, duration);
  },

  success(msg) { this.show(msg, 'success'); },
  error(msg)   { this.show(msg, 'error'); },
  warning(msg) { this.show(msg, 'warning'); },
  info(msg)    { this.show(msg, 'info'); },
};
