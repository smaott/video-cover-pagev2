/**
 * generator.js - AI自动封面生成系统核心
 *
 * 架构说明：
 *   本模块在纯前端环境下，通过「设计规则引擎 + 程序化渲染」模拟 AI 生成能力。
 *   当接入真实 API（OpenAI / Stable Diffusion）时，只需替换 _callAIAPI() 方法。
 *
 * 核心能力：
 *   1. DesignEngine   — 根据主题/封面类型派生设计参数（色彩、排版、字体、风格）
 *   2. BackgroundGen  — 程序化背景：渐变、几何噪声、粒子、波浪、网格
 *   3. LayoutEngine   — 5 种布局模板，自适应画布尺寸
 *   4. GeneratorCore  — 协调整体流程，生成 N 套设计方案
 *   5. ResultPreview  — 结果卡片渲染 & 用户选择应用
 */

// ─────────────────────────────────────────────
// 1. 设计语言数据库
// ─────────────────────────────────────────────
const DesignDB = {

  // 色彩方案库 —— 按封面类型分组
  colorSchemes: {
    ecommerce: [
      { name: '热销红', bg: ['#ff416c', '#ff4b2b'], text: '#ffffff', accent: '#ffe259' },
      { name: '品质金', bg: ['#f7971e', '#ffd200'], text: '#1a1a1a', accent: '#ffffff' },
      { name: '科技蓝', bg: ['#0f3460', '#16213e'], text: '#ffffff', accent: '#00d2ff' },
      { name: '极简白', bg: ['#f8f9fa', '#e9ecef'], text: '#212529', accent: '#6c63ff' },
      { name: '活力绿', bg: ['#11998e', '#38ef7d'], text: '#ffffff', accent: '#f9f871' },
      { name: '奢华紫', bg: ['#4776e6', '#8e54e9'], text: '#ffffff', accent: '#ffd700' },
      { name: '粉嫩少女', bg: ['#f093fb', '#f5576c'], text: '#ffffff', accent: '#fff176' },
      { name: '深夜黑金', bg: ['#0d0d0d', '#1a1a1a'], text: '#ffffff', accent: '#ffd700' },
    ],
    video: [
      { name: '电影黑', bg: ['#232526', '#414345'], text: '#ffffff', accent: '#e50914' },
      { name: '游戏霓虹', bg: ['#0f0c29', '#302b63'], text: '#ffffff', accent: '#00f7ff' },
      { name: '户外橙', bg: ['#fc4a1a', '#f7b733'], text: '#ffffff', accent: '#ffffff' },
      { name: '直播紫红', bg: ['#c94b4b', '#4b134f'], text: '#ffffff', accent: '#ff9ff3' },
      { name: '清晨蓝', bg: ['#2980b9', '#6dd5fa'], text: '#ffffff', accent: '#ffffff' },
      { name: '暗黑酷炫', bg: ['#000000', '#130f40'], text: '#ffffff', accent: '#e040fb' },
      { name: '自然绿', bg: ['#1d976c', '#93f9b9'], text: '#ffffff', accent: '#ffffff' },
      { name: '赛博朋克', bg: ['#0d0d0d', '#1a0033'], text: '#00ffff', accent: '#ff00ff' },
    ],
    knowledge: [
      { name: '学术蓝', bg: ['#1565c0', '#0d47a1'], text: '#ffffff', accent: '#ffc107' },
      { name: '温暖橙', bg: ['#ff6f00', '#ff8f00'], text: '#ffffff', accent: '#ffffff' },
      { name: '知性灰', bg: ['#37474f', '#546e7a'], text: '#ffffff', accent: '#80cbc4' },
      { name: '清新薄荷', bg: ['#00b09b', '#96c93d'], text: '#ffffff', accent: '#fff176' },
      { name: '高端黑', bg: ['#1a1a2e', '#16213e'], text: '#ffffff', accent: '#a8e6cf' },
      { name: '书卷棕', bg: ['#795548', '#6d4c41'], text: '#ffffff', accent: '#ffcc80' },
    ],
    xianyu: [
      { name: '闲鱼橙', bg: ['#ff6034', '#ff9500'], text: '#ffffff', accent: '#ffffff' },
      { name: '清新白', bg: ['#ffffff', '#f2f2f7'], text: '#1c1c1e', accent: '#ff6034' },
      { name: '亲切蓝', bg: ['#007aff', '#0051a8'], text: '#ffffff', accent: '#ffcc00' },
      { name: '自然木', bg: ['#a0522d', '#cd853f'], text: '#ffffff', accent: '#f5deb3' },
    ],
    clip: [
      { name: '剪辑黑金', bg: ['#141414', '#1f1f1f'], text: '#ffffff', accent: '#ffd700' },
      { name: '专业蓝灰', bg: ['#2c3e50', '#34495e'], text: '#ffffff', accent: '#3498db' },
      { name: '创意彩虹', bg: ['#6a11cb', '#2575fc'], text: '#ffffff', accent: '#f093fb' },
      { name: '纪录片棕', bg: ['#3e1c00', '#6b3c00'], text: '#f5deb3', accent: '#ffd700' },
    ],
  },

  // 字体配对方案
  fontPairs: [
    {
      title: { family: "'Microsoft YaHei', 'PingFang SC', sans-serif", weight: '900' },
      subtitle: { family: "'Microsoft YaHei', sans-serif", weight: '400' },
      label: '现代黑体',
    },
    {
      title: { family: "'Source Han Sans CN', 'Microsoft YaHei', sans-serif", weight: '700' },
      subtitle: { family: "'Source Han Sans CN', sans-serif", weight: '300' },
      label: '思源黑',
    },
    {
      title: { family: "'PingFang SC', 'Microsoft YaHei', sans-serif", weight: '800' },
      subtitle: { family: "'PingFang SC', sans-serif", weight: '400' },
      label: '苹方',
    },
    {
      title: { family: "Georgia, 'Times New Roman', serif", weight: 'bold' },
      subtitle: { family: "Arial, sans-serif", weight: '400' },
      label: '衬线体',
    },
    {
      title: { family: "Arial Black, Arial, sans-serif", weight: '900' },
      subtitle: { family: "Arial, sans-serif", weight: '400' },
      label: '粗体无衬线',
    },
  ],

  // 布局模板 — 定义各元素的相对位置比例 [0,1]
  layouts: [
    {
      name: '居中大标题',
      title:    { x: 0.5, y: 0.42, originX: 'center', originY: 'center', sizeRatio: 0.072 },
      subtitle: { x: 0.5, y: 0.58, originX: 'center', originY: 'center', sizeRatio: 0.032 },
      badge:    { x: 0.5, y: 0.30, originX: 'center', originY: 'center', sizeRatio: 0.022 },
    },
    {
      name: '左对齐排版',
      title:    { x: 0.08, y: 0.40, originX: 'left',   originY: 'center', sizeRatio: 0.068 },
      subtitle: { x: 0.08, y: 0.56, originX: 'left',   originY: 'center', sizeRatio: 0.030 },
      badge:    { x: 0.08, y: 0.28, originX: 'left',   originY: 'center', sizeRatio: 0.020 },
    },
    {
      name: '底部压字',
      title:    { x: 0.5,  y: 0.72, originX: 'center', originY: 'center', sizeRatio: 0.070 },
      subtitle: { x: 0.5,  y: 0.86, originX: 'center', originY: 'center', sizeRatio: 0.030 },
      badge:    { x: 0.5,  y: 0.60, originX: 'center', originY: 'center', sizeRatio: 0.020 },
    },
    {
      name: '顶部压字',
      title:    { x: 0.5,  y: 0.22, originX: 'center', originY: 'center', sizeRatio: 0.068 },
      subtitle: { x: 0.5,  y: 0.36, originX: 'center', originY: 'center', sizeRatio: 0.030 },
      badge:    { x: 0.5,  y: 0.14, originX: 'center', originY: 'center', sizeRatio: 0.020 },
    },
    {
      name: '右对齐排版',
      title:    { x: 0.92, y: 0.40, originX: 'right',  originY: 'center', sizeRatio: 0.068 },
      subtitle: { x: 0.92, y: 0.55, originX: 'right',  originY: 'center', sizeRatio: 0.030 },
      badge:    { x: 0.92, y: 0.28, originX: 'right',  originY: 'center', sizeRatio: 0.020 },
    },
  ],

  // 主题关键词 → 附加描述文案生成
  themeKeywords: {
    product:  ['品质保证', '精选好物', '限时优惠', '爆款推荐', '匠心品质'],
    video:    ['点击观看', '精彩内容', '不容错过', '独家呈现', '深度解析'],
    knowledge:['立即学习', '系统提升', '专家讲解', '实战干货', '一看就会'],
    sale:     ['限时特惠', '折扣钜惠', '超值优惠', '价格直降', '秒杀特价'],
    default:  ['了解更多', '精彩内容', '立即查看', '不容错过', '点击进入'],
  },
};

// ─────────────────────────────────────────────
// 2. 程序化背景生成器
// ─────────────────────────────────────────────
const BackgroundGen = {

  /**
   * 在给定的 Fabric Canvas 上绘制程序化背景
   * @param {fabric.StaticCanvas} canvas  小画布（用于生成结果预览）
   * @param {string} style                背景风格
   * @param {object} colors               { bg: [color1, color2], accent }
   */
  draw(canvas, style, colors) {
    const w = canvas.width;
    const h = canvas.height;
    const ctx = canvas.getContext('2d');

    switch (style) {
      case 'gradient':     this._drawGradient(ctx, w, h, colors); break;
      case 'mesh':         this._drawMesh(ctx, w, h, colors); break;
      case 'geometric':    this._drawGeometric(ctx, w, h, colors); break;
      case 'particles':    this._drawParticles(ctx, w, h, colors); break;
      case 'waves':        this._drawWaves(ctx, w, h, colors); break;
      case 'noise':        this._drawNoise(ctx, w, h, colors); break;
      case 'grid':         this._drawGrid(ctx, w, h, colors); break;
      case 'diagonal':     this._drawDiagonal(ctx, w, h, colors); break;
      case 'aurora':       this._drawAurora(ctx, w, h, colors); break;
      case 'dots':         this._drawDots(ctx, w, h, colors); break;
      default:             this._drawGradient(ctx, w, h, colors); break;
    }
  },

  // 2.1 渐变背景
  _drawGradient(ctx, w, h, colors) {
    const [c1, c2] = colors.bg;
    const grd = ctx.createLinearGradient(0, 0, w, h);
    grd.addColorStop(0, c1);
    grd.addColorStop(1, c2);
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, w, h);
  },

  // 2.2 网格渐变（Mesh Gradient）
  _drawMesh(ctx, w, h, colors) {
    const [c1, c2] = colors.bg;
    // 底色渐变
    const grd = ctx.createLinearGradient(0, 0, w, h);
    grd.addColorStop(0, c1);
    grd.addColorStop(1, c2);
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, w, h);

    // 叠加径向光晕
    const orbs = [
      { x: w * 0.2, y: h * 0.3, r: w * 0.4, color: colors.accent + '55' },
      { x: w * 0.8, y: h * 0.7, r: w * 0.35, color: c2 + '88' },
      { x: w * 0.5, y: h * 0.1, r: w * 0.3, color: colors.accent + '33' },
    ];
    orbs.forEach(orb => {
      const radGrd = ctx.createRadialGradient(orb.x, orb.y, 0, orb.x, orb.y, orb.r);
      radGrd.addColorStop(0, orb.color);
      radGrd.addColorStop(1, 'transparent');
      ctx.fillStyle = radGrd;
      ctx.fillRect(0, 0, w, h);
    });
  },

  // 2.3 几何图形
  _drawGeometric(ctx, w, h, colors) {
    const [c1, c2] = colors.bg;
    const grd = ctx.createLinearGradient(0, 0, w, h);
    grd.addColorStop(0, c1);
    grd.addColorStop(1, c2);
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, w, h);

    // 叠加半透明几何形状
    ctx.globalAlpha = 0.12;
    const shapes = 8 + Math.floor(Math.random() * 6);
    for (let i = 0; i < shapes; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      const size = (w * 0.06) + Math.random() * w * 0.15;
      const type = Math.floor(Math.random() * 3);

      ctx.fillStyle = i % 2 === 0 ? colors.accent : '#ffffff';
      ctx.beginPath();

      if (type === 0) {
        // 矩形
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.random() * Math.PI);
        ctx.fillRect(-size / 2, -size / 4, size, size / 2);
        ctx.restore();
      } else if (type === 1) {
        // 圆
        ctx.arc(x, y, size / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // 三角形
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.random() * Math.PI * 2);
        ctx.moveTo(0, -size / 2);
        ctx.lineTo(size / 2, size / 2);
        ctx.lineTo(-size / 2, size / 2);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
  },

  // 2.4 粒子/星点
  _drawParticles(ctx, w, h, colors) {
    const [c1, c2] = colors.bg;
    const grd = ctx.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, c1);
    grd.addColorStop(1, c2);
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, w, h);

    // 粒子
    const count = 80 + Math.floor(Math.random() * 60);
    for (let i = 0; i < count; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      const r = 0.5 + Math.random() * 2.5;
      const alpha = 0.3 + Math.random() * 0.7;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,255,255,${alpha})`;
      ctx.fill();
    }

    // 连线
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 0.5;
    const pts = Array.from({ length: 20 }, () => ({ x: Math.random() * w, y: Math.random() * h }));
    pts.forEach((p, i) => {
      pts.slice(i + 1).forEach(q => {
        const dist = Math.hypot(p.x - q.x, p.y - q.y);
        if (dist < w * 0.25) {
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(q.x, q.y);
          ctx.stroke();
        }
      });
    });
  },

  // 2.5 波浪
  _drawWaves(ctx, w, h, colors) {
    const [c1, c2] = colors.bg;
    const grd = ctx.createLinearGradient(0, 0, w, h);
    grd.addColorStop(0, c1);
    grd.addColorStop(1, c2);
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, w, h);

    const waves = 4;
    for (let wave = 0; wave < waves; wave++) {
      const amplitude = h * (0.04 + wave * 0.02);
      const frequency = (2 + wave) / w * Math.PI * 2;
      const phase = wave * 0.8;
      const yBase = h * (0.3 + wave * 0.15);

      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 2) {
        const y = yBase + Math.sin(x * frequency + phase) * amplitude;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();

      const wGrd = ctx.createLinearGradient(0, yBase, 0, h);
      wGrd.addColorStop(0, `rgba(255,255,255,${0.05 + wave * 0.02})`);
      wGrd.addColorStop(1, 'transparent');
      ctx.fillStyle = wGrd;
      ctx.fill();
    }
  },

  // 2.6 噪点纹理
  _drawNoise(ctx, w, h, colors) {
    const [c1, c2] = colors.bg;
    const grd = ctx.createLinearGradient(0, 0, w, h);
    grd.addColorStop(0, c1);
    grd.addColorStop(1, c2);
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, w, h);

    // 粗粒子噪点（轻量版）
    const imageData = ctx.getImageData(0, 0, w, h);
    const data = imageData.data;
    for (let i = 0; i < data.length; i += 4) {
      const noise = (Math.random() - 0.5) * 30;
      data[i]     = Math.min(255, Math.max(0, data[i]     + noise));
      data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + noise));
      data[i + 2] = Math.min(255, Math.max(0, data[i + 2] + noise));
    }
    ctx.putImageData(imageData, 0, 0);
  },

  // 2.7 网格
  _drawGrid(ctx, w, h, colors) {
    const [c1, c2] = colors.bg;
    const grd = ctx.createLinearGradient(0, 0, w, h);
    grd.addColorStop(0, c1);
    grd.addColorStop(1, c2);
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, w, h);

    const cell = Math.round(w / 16);
    ctx.strokeStyle = 'rgba(255,255,255,0.07)';
    ctx.lineWidth = 0.5;
    for (let x = 0; x <= w; x += cell) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 0; y <= h; y += cell) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    // 透视灭点效果
    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    ctx.lineWidth = 0.5;
    const vp = { x: w / 2, y: h * 0.4 };
    for (let i = -8; i <= 8; i++) {
      ctx.beginPath();
      ctx.moveTo(vp.x, vp.y);
      ctx.lineTo(vp.x + i * cell * 2, h);
      ctx.stroke();
    }
  },

  // 2.8 对角线条纹
  _drawDiagonal(ctx, w, h, colors) {
    const [c1, c2] = colors.bg;
    const grd = ctx.createLinearGradient(0, 0, w, h);
    grd.addColorStop(0, c1);
    grd.addColorStop(1, c2);
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, w, h);

    const stripeW = w * 0.08;
    ctx.globalAlpha = 0.07;
    ctx.fillStyle = '#ffffff';
    const diag = w + h;
    for (let i = -diag / stripeW; i < diag / stripeW * 2; i += 2) {
      ctx.save();
      ctx.beginPath();
      ctx.translate(w / 2, h / 2);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(i * stripeW - diag, -diag, stripeW, diag * 2);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  },

  // 2.9 极光
  _drawAurora(ctx, w, h, colors) {
    ctx.fillStyle = colors.bg[1];
    ctx.fillRect(0, 0, w, h);

    const layers = [
      { color: colors.bg[0], alpha: 0.7, yOff: h * 0.3, freq: 3 },
      { color: colors.accent, alpha: 0.4, yOff: h * 0.5, freq: 2 },
      { color: '#ffffff',     alpha: 0.15, yOff: h * 0.2, freq: 5 },
    ];

    layers.forEach(layer => {
      ctx.globalAlpha = layer.alpha;
      const grd = ctx.createLinearGradient(0, layer.yOff - h * 0.2, 0, layer.yOff + h * 0.3);
      grd.addColorStop(0, 'transparent');
      grd.addColorStop(0.5, layer.color);
      grd.addColorStop(1, 'transparent');

      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 3) {
        const y = layer.yOff + Math.sin(x / w * Math.PI * layer.freq) * h * 0.12;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = grd;
      ctx.fill();
    });

    ctx.globalAlpha = 1;
  },

  // 2.10 点阵
  _drawDots(ctx, w, h, colors) {
    const [c1, c2] = colors.bg;
    const grd = ctx.createLinearGradient(0, 0, w, h);
    grd.addColorStop(0, c1);
    grd.addColorStop(1, c2);
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, w, h);

    const spacing = w / 20;
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    for (let x = spacing / 2; x < w; x += spacing) {
      for (let y = spacing / 2; y < h; y += spacing) {
        ctx.beginPath();
        ctx.arc(x, y, 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  },

  // 获取随机背景风格列表
  getStylesForType(coverType) {
    const map = {
      ecommerce: ['gradient', 'mesh', 'geometric', 'dots', 'diagonal'],
      video:     ['mesh', 'particles', 'aurora', 'noise', 'geometric'],
      knowledge: ['gradient', 'grid', 'dots', 'diagonal', 'waves'],
      xianyu:    ['gradient', 'mesh', 'dots', 'geometric', 'waves'],
      clip:      ['particles', 'aurora', 'noise', 'grid', 'mesh'],
    };
    return map[coverType] || map.ecommerce;
  },
};

// ─────────────────────────────────────────────
// 3. 文案生成引擎
// ─────────────────────────────────────────────
const CopyEngine = {

  /**
   * 根据主题文字 + 封面类型，推断 title / subtitle / badge 文案
   */
  generate(theme, coverType) {
    const t = theme.trim();

    const titleVariants = this._buildTitles(t, coverType);
    const subtitleVariants = this._buildSubtitles(t, coverType);
    const badgeVariants = this._buildBadges(coverType);

    return {
      titles: titleVariants,
      subtitles: subtitleVariants,
      badges: badgeVariants,
    };
  },

  _buildTitles(theme, coverType) {
    const base = theme || '精彩内容';
    const templates = {
      ecommerce: [
        base,
        `【${base}】`,
        `✦ ${base} ✦`,
        base.length <= 6 ? `${base}，品质之选` : base,
        base.toUpperCase(),
      ],
      video: [
        base,
        `《${base}》`,
        base.length <= 8 ? `${base} | 精彩不容错过` : base,
        `▶ ${base}`,
        `【${base}】完整版`,
      ],
      knowledge: [
        base,
        `${base}：系统学习指南`,
        `如何做好${base}？`,
        `${base} · 精华版`,
        `掌握${base}的核心方法`,
      ],
      xianyu: [
        base,
        `出售：${base}`,
        `【九成新】${base}`,
        `${base} | 低价出`,
        `闲置${base}转让`,
      ],
      clip: [
        base,
        `${base} - 精剪版`,
        `${base}｜合集`,
        `【${base}】高清版`,
        `${base} Highlight`,
      ],
    };
    const list = templates[coverType] || templates.ecommerce;
    // 去重 + 确保总有5项
    const unique = [...new Set(list)];
    while (unique.length < 5) unique.push(base);
    return unique;
  },

  _buildSubtitles(theme, coverType) {
    const pools = {
      ecommerce: ['品质保证 · 正品行货', '限时优惠 快来抢购', '好评如潮 放心选购',
                  '精选好物 值得拥有', '超值推荐 口碑爆款'],
      video:     ['精彩内容 不容错过', '全程干货 建议收藏', '点赞关注 持续更新',
                  '独家内容 限时呈现', '深度解析 一看就懂'],
      knowledge: ['系统学习 快速提升', '实战干货 立即掌握', '专家讲解 深入浅出',
                  '一图读懂 事半功倍', '从入门到精通 全面覆盖'],
      xianyu:    ['九成新 介意慎拍', '价格可议 欢迎来撩', '自用出 品相完好',
                  '同城可面交', '无理由退换 放心购'],
      clip:      ['高清画质 精彩剪辑', '全片精华 一网打尽', '4K超清 震撼体验',
                  '精剪合集 干货满满', '画质超清 声音清晰'],
    };
    return (pools[coverType] || pools.ecommerce);
  },

  _buildBadges(coverType) {
    const pools = {
      ecommerce: ['🔥 热卖', '⭐ 精选', '🆕 新品', '💯 好评', '🏆 爆款'],
      video:     ['▶ 播放', '🎬 视频', '🆕 最新', '🔥 热门', '⭐ 推荐'],
      knowledge: ['📚 教程', '💡 技巧', '🎯 干货', '✅ 实用', '🚀 进阶'],
      xianyu:    ['🐟 闲置', '💰 低价', '✅ 可议', '🔵 闲鱼', '⭐ 好物'],
      clip:      ['✂️ 剪辑', '🎞 精华', '🔴 高清', '🎬 合集', '⭐ 精选'],
    };
    return (pools[coverType] || pools.ecommerce);
  },
};

// ─────────────────────────────────────────────
// 4. 核心生成器 — 协调整体流程
// ─────────────────────────────────────────────
const GeneratorCore = {

  /** 当前生成批次的方案列表 */
  _currentBatch: [],

  /**
   * 主入口：生成 N 套封面方案
   * @param {object} options
   *   theme       主题文字
   *   coverType   封面类型
   *   count       生成数量 (5/10/20)
   *   canvasW     画布宽
   *   canvasH     画布高
   */
  async generate(options) {
    const {
      theme = '',
      coverType = 'ecommerce',
      count = 5,
      canvasW,
      canvasH,
    } = options;

    this._currentBatch = [];

    // 1. 生成文案变体
    const copy = CopyEngine.generate(theme, coverType);

    // 2. 获取配色方案列表（循环使用）
    const schemes = DesignDB.colorSchemes[coverType] || DesignDB.colorSchemes.ecommerce;

    // 3. 获取背景风格列表
    const bgStyles = BackgroundGen.getStylesForType(coverType);

    // 4. 字体配对列表
    const fonts = DesignDB.fontPairs;

    // 5. 布局列表
    const layouts = DesignDB.layouts;

    // 6. 逐套生成
    for (let i = 0; i < count; i++) {
      const scheme  = schemes[i % schemes.length];
      const bgStyle = bgStyles[i % bgStyles.length];
      const font    = fonts[i % fonts.length];
      const layout  = layouts[i % layouts.length];

      const titleText    = copy.titles[i % copy.titles.length];
      const subtitleText = copy.subtitles[i % copy.subtitles.length];
      const badgeText    = copy.badges[i % copy.badges.length];

      // 构建方案描述对象
      const design = {
        id: `gen_${Date.now()}_${i}`,
        index: i,
        name: `方案 ${i + 1} · ${layout.name}`,
        coverType,
        canvasW: canvasW || CanvasManager.currentWidth,
        canvasH: canvasH || CanvasManager.currentHeight,
        scheme,
        bgStyle,
        font,
        layout,
        titleText,
        subtitleText,
        badgeText,
        hasBadge: i % 3 !== 2, // 每3套中有2套显示badge
        hasShadow: i % 2 === 0,
        decorLines: i % 4 !== 3, // 装饰线条
      };

      this._currentBatch.push(design);

      // 触发进度回调
      if (options.onProgress) {
        options.onProgress(i + 1, count);
      }

      // 模拟异步（让UI有机会更新进度）
      await this._delay(50);
    }

    return this._currentBatch;
  },

  /**
   * 将某套方案应用到主画布
   * @param {object} design  方案描述对象
   */
  applyToCanvas(design) {
    const cm = CanvasManager;

    // 清空画布（保留尺寸）
    cm.canvas.clear();

    const w = design.canvasW;
    const h = design.canvasH;

    // 确保画布尺寸匹配
    if (cm.currentWidth !== w || cm.currentHeight !== h) {
      cm.setSize(w, h);
    }

    // 1. 应用背景
    cm.setBackground({
      type: 'gradient',
      start: design.scheme.bg[0],
      end: design.scheme.bg[1],
      dir: 'to-bottom-right',
    });

    // 2. 添加装饰元素
    if (design.decorLines) {
      this._addDecorElements(cm, design);
    }

    // 3. 添加 badge
    if (design.hasBadge) {
      this._addBadge(cm, design);
    }

    // 4. 添加主标题
    this._addTitle(cm, design);

    // 5. 添加副标题
    this._addSubtitle(cm, design);

    cm.canvas.requestRenderAll();
    Store.pushHistory(`应用方案: ${design.name}`, cm.getCanvasJSON());
    LayerManager.renderLayers();

    Notify.success(`已应用「${design.name}」`);
  },

  // ── 内部：添加装饰线 ──
  _addDecorElements(cm, design) {
    const w = design.canvasW;
    const h = design.canvasH;
    const accentColor = design.scheme.accent;

    // 装饰横线
    const lineY = h * 0.68;
    const line = new fabric.Line([w * 0.1, lineY, w * 0.9, lineY], {
      stroke: accentColor,
      strokeWidth: 2,
      opacity: 0.6,
      selectable: true,
      evented: true,
    });
    line._layerName = '装饰线';
    line._layerType = 'shape';
    cm.canvas.add(line);

    // 角落装饰矩形
    const cornerSize = Math.min(w, h) * 0.06;
    const corners = [
      { left: w * 0.06, top: h * 0.06 },
      { left: w * 0.94 - cornerSize, top: h * 0.06 },
    ];
    corners.forEach(pos => {
      const rect = new fabric.Rect({
        ...pos,
        width: cornerSize,
        height: cornerSize,
        fill: 'transparent',
        stroke: accentColor,
        strokeWidth: 2,
        opacity: 0.4,
        selectable: true,
        evented: true,
      });
      rect._layerName = '角落装饰';
      rect._layerType = 'shape';
      cm.canvas.add(rect);
    });
  },

  // ── 内部：添加 badge 标签 ──
  _addBadge(cm, design) {
    const { layout, badgeText, scheme, font, canvasW, canvasH } = design;
    const w = canvasW;
    const h = canvasH;

    const badgeFontSize = Math.round(h * layout.badge.sizeRatio);

    // badge 背景
    const badgeBg = new fabric.Rect({
      left: w * layout.badge.x - 60,
      top: h * layout.badge.y - badgeFontSize * 0.7,
      width: 120,
      height: badgeFontSize * 1.4,
      fill: scheme.accent,
      rx: 4,
      ry: 4,
      originX: 'center',
      originY: 'top',
      selectable: true,
    });
    badgeBg._layerName = 'Badge背景';
    badgeBg._layerType = 'shape';
    cm.canvas.add(badgeBg);

    const badgeTextObj = new fabric.Text(badgeText, {
      left: w * layout.badge.x,
      top: h * layout.badge.y,
      originX: layout.badge.originX,
      originY: layout.badge.originY,
      fontSize: badgeFontSize,
      fill: scheme.bg[1],
      fontFamily: font.subtitle.family,
      fontWeight: '700',
      selectable: true,
    });
    badgeTextObj._layerName = 'Badge文字';
    badgeTextObj._layerType = 'text';
    cm.canvas.add(badgeTextObj);
  },

  // ── 内部：添加主标题 ──
  _addTitle(cm, design) {
    const { layout, titleText, scheme, font, canvasW, canvasH, hasShadow } = design;
    const w = canvasW;
    const h = canvasH;

    const fontSize = Math.round(h * layout.title.sizeRatio);

    const textAlign = {
      'left': 'left',
      'right': 'right',
      'center': 'center',
    }[layout.title.originX] || 'center';

    const titleObj = new fabric.IText(titleText, {
      left: w * layout.title.x,
      top: h * layout.title.y,
      originX: layout.title.originX,
      originY: layout.title.originY,
      fontSize,
      fill: scheme.text,
      fontFamily: font.title.family,
      fontWeight: font.title.weight,
      textAlign,
      shadow: hasShadow
        ? new fabric.Shadow({ color: 'rgba(0,0,0,0.6)', blur: 12, offsetX: 2, offsetY: 4 })
        : null,
      selectable: true,
      editable: true,
    });
    titleObj._layerName = '主标题';
    titleObj._layerType = 'text';
    cm.canvas.add(titleObj);
  },

  // ── 内部：添加副标题 ──
  _addSubtitle(cm, design) {
    const { layout, subtitleText, scheme, font, canvasW, canvasH } = design;
    const w = canvasW;
    const h = canvasH;

    const fontSize = Math.round(h * layout.subtitle.sizeRatio);

    const textAlign = {
      'left': 'left',
      'right': 'right',
      'center': 'center',
    }[layout.subtitle.originX] || 'center';

    const subtitleObj = new fabric.IText(subtitleText, {
      left: w * layout.subtitle.x,
      top: h * layout.subtitle.y,
      originX: layout.subtitle.originX,
      originY: layout.subtitle.originY,
      fontSize,
      fill: scheme.text === '#ffffff'
        ? 'rgba(255,255,255,0.75)'
        : 'rgba(0,0,0,0.6)',
      fontFamily: font.subtitle.family,
      fontWeight: font.subtitle.weight,
      textAlign,
      selectable: true,
      editable: true,
    });
    subtitleObj._layerName = '副标题';
    subtitleObj._layerType = 'text';
    cm.canvas.add(subtitleObj);
  },

  _delay: (ms) => new Promise(resolve => setTimeout(resolve, ms)),

  /**
   * 为某套方案生成小尺寸预览 DataURL（使用原生 Canvas API）
   */
  generatePreviewDataURL(design, previewW = 280, previewH = null) {
    const w = design.canvasW;
    const h = design.canvasH;
    const ratio = h / w;
    const pw = previewW;
    const ph = previewH || Math.round(pw * ratio);

    const offscreenCanvas = document.createElement('canvas');
    offscreenCanvas.width  = pw;
    offscreenCanvas.height = ph;
    const ctx = offscreenCanvas.getContext('2d');

    // 1. 绘制背景
    BackgroundGen.draw({ getContext: () => ctx, width: pw, height: ph }, design.bgStyle, design.scheme);

    // 2. 绘制文字（按比例缩放）
    const scale = pw / w;
    ctx.save();
    ctx.scale(scale, scale);
    this._drawPreviewText(ctx, design, w, h);
    ctx.restore();

    return offscreenCanvas.toDataURL('image/jpeg', 0.85);
  },

  /** 在预览 Canvas 上绘制文字元素 */
  _drawPreviewText(ctx, design, w, h) {
    const { layout, scheme, font, titleText, subtitleText, badgeText, hasBadge } = design;

    // badge
    if (hasBadge) {
      const bFontSize = h * layout.badge.sizeRatio;
      ctx.font = `700 ${bFontSize}px ${font.subtitle.family}`;
      ctx.fillStyle = design.scheme.accent;
      ctx.textAlign = layout.badge.originX;
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeText, w * layout.badge.x, h * layout.badge.y);
    }

    // 主标题
    const tFontSize = h * layout.title.sizeRatio;
    ctx.font = `${font.title.weight} ${tFontSize}px ${font.title.family}`;
    ctx.fillStyle = scheme.text;
    ctx.textAlign = layout.title.originX === 'center' ? 'center'
      : layout.title.originX === 'right' ? 'right' : 'left';
    ctx.textBaseline = 'middle';

    if (design.hasShadow) {
      ctx.shadowColor   = 'rgba(0,0,0,0.6)';
      ctx.shadowBlur    = 10;
      ctx.shadowOffsetX = 2;
      ctx.shadowOffsetY = 3;
    }

    // 自动换行（预览版简化）
    const maxWidth = w * 0.85;
    this._fillTextWrap(ctx, titleText, w * layout.title.x, h * layout.title.y, maxWidth, tFontSize * 1.3);

    ctx.shadowBlur = 0; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;

    // 副标题
    const sFontSize = h * layout.subtitle.sizeRatio;
    ctx.font = `${font.subtitle.weight} ${sFontSize}px ${font.subtitle.family}`;
    ctx.fillStyle = scheme.text === '#ffffff'
      ? 'rgba(255,255,255,0.72)'
      : 'rgba(0,0,0,0.55)';
    ctx.textAlign = layout.subtitle.originX === 'center' ? 'center'
      : layout.subtitle.originX === 'right' ? 'right' : 'left';
    ctx.textBaseline = 'middle';
    this._fillTextWrap(ctx, subtitleText, w * layout.subtitle.x, h * layout.subtitle.y, maxWidth, sFontSize * 1.4);
  },

  /** 简易自动换行文字绘制 */
  _fillTextWrap(ctx, text, x, y, maxWidth, lineHeight) {
    const words = text.split('');
    let line = '';
    let lineY = y;
    for (let i = 0; i < words.length; i++) {
      const testLine = line + words[i];
      const metrics = ctx.measureText(testLine);
      if (metrics.width > maxWidth && line !== '') {
        ctx.fillText(line, x, lineY);
        line = words[i];
        lineY += lineHeight;
      } else {
        line = testLine;
      }
    }
    ctx.fillText(line, x, lineY);
  },
};

// ─────────────────────────────────────────────
// 5. 结果预览 UI 管理器
// ─────────────────────────────────────────────
const ResultPreview = {

  /** 显示生成结果轮播栏 */
  show(designs) {
    const container = document.getElementById('generatedResults');
    const scroll    = document.getElementById('resultsScroll');

    scroll.innerHTML = '';

    designs.forEach((design, i) => {
      const card = document.createElement('div');
      card.className = 'result-card';
      card.dataset.index = i;

      // 生成预览图
      const previewURL = GeneratorCore.generatePreviewDataURL(design, 280);
      const img = document.createElement('img');
      img.src = previewURL;
      img.style.cssText = 'width:100%;height:100%;object-fit:cover;display:block;';
      card.appendChild(img);

      // 标签
      const label = document.createElement('div');
      label.className = 'result-card-label';
      label.textContent = design.name;
      card.appendChild(label);

      // 悬停应用提示
      const applyHint = document.createElement('div');
      applyHint.className = 'result-card-apply';
      applyHint.textContent = '点击应用';
      card.appendChild(applyHint);

      // 点击应用
      card.addEventListener('click', () => {
        document.querySelectorAll('.result-card').forEach(c => c.classList.remove('selected'));
        card.classList.add('selected');
        GeneratorCore.applyToCanvas(design);
      });

      scroll.appendChild(card);
    });

    container.style.display = 'block';

    // 自动应用第一套
    if (designs.length > 0) {
      setTimeout(() => {
        const firstCard = scroll.querySelector('.result-card');
        if (firstCard) {
          firstCard.classList.add('selected');
          GeneratorCore.applyToCanvas(designs[0]);
        }
      }, 200);
    }
  },

  hide() {
    const container = document.getElementById('generatedResults');
    container.style.display = 'none';
  },
};

// ─────────────────────────────────────────────
// 6. AI 背景单独生成（右侧面板 "AI生成背景" 按钮）
// ─────────────────────────────────────────────
const AIBackgroundGen = {

  /**
   * 根据右侧面板的 prompt + 风格标签，生成并应用背景
   */
  generate() {
    const prompt = document.getElementById('aiBackgroundPrompt')?.value?.trim() || '';
    const activeStyle = document.querySelector('.style-tag.active');
    const styleName = activeStyle ? activeStyle.dataset.style : 'gradient';

    // 解析 prompt 推断配色
    const colors = this._inferColorsFromPrompt(prompt, styleName);

    // 映射风格名到 BackgroundGen 的 style key
    const styleMap = {
      tech:     'particles',
      gradient: 'mesh',
      abstract: 'geometric',
      nature:   'waves',
      minimal:  'grid',
    };
    const bgStyle = styleMap[styleName] || 'gradient';

    // 在小 canvas 上生成背景，然后转成 dataURL 设置到主画布
    const w = CanvasManager.currentWidth;
    const h = CanvasManager.currentHeight;

    const offscreen = document.createElement('canvas');
    offscreen.width  = w;
    offscreen.height = h;

    BackgroundGen.draw(
      { getContext: () => offscreen.getContext('2d'), width: w, height: h },
      bgStyle,
      colors
    );

    const dataURL = offscreen.toDataURL('image/png');
    CanvasManager.setBackground({ type: 'image', src: dataURL });

    Notify.success('AI背景已生成');
  },

  /**
   * 从提示词推断配色（关键词匹配）
   */
  _inferColorsFromPrompt(prompt, styleName) {
    const p = prompt.toLowerCase();

    if (p.includes('科技') || p.includes('蓝') || p.includes('tech') || styleName === 'tech') {
      return { bg: ['#0f3460', '#16213e'], accent: '#00d2ff' };
    }
    if (p.includes('红') || p.includes('热') || p.includes('激情')) {
      return { bg: ['#ff416c', '#ff4b2b'], accent: '#ffe259' };
    }
    if (p.includes('绿') || p.includes('自然') || p.includes('清新') || styleName === 'nature') {
      return { bg: ['#11998e', '#38ef7d'], accent: '#f9f871' };
    }
    if (p.includes('紫') || p.includes('梦幻') || p.includes('极光')) {
      return { bg: ['#667eea', '#764ba2'], accent: '#fbc2eb' };
    }
    if (p.includes('金') || p.includes('奢华') || p.includes('高端')) {
      return { bg: ['#1a1a1a', '#0d0d0d'], accent: '#ffd700' };
    }
    if (p.includes('橙') || p.includes('暖') || p.includes('活力')) {
      return { bg: ['#fa709a', '#fee140'], accent: '#ffffff' };
    }
    if (p.includes('黑') || p.includes('极简') || p.includes('暗') || styleName === 'minimal') {
      return { bg: ['#1a1a2e', '#0d0d0d'], accent: '#7c5cfc' };
    }
    if (p.includes('白') || p.includes('简洁') || p.includes('清爽')) {
      return { bg: ['#f8f9fa', '#dfe6e9'], accent: '#6c63ff' };
    }

    // 默认：根据风格决定
    const styleDefaults = {
      gradient: { bg: ['#667eea', '#764ba2'], accent: '#fbc2eb' },
      abstract: { bg: ['#f093fb', '#f5576c'], accent: '#fff176' },
      nature:   { bg: ['#43e97b', '#38f9d7'], accent: '#ffffff' },
      minimal:  { bg: ['#2c3e50', '#34495e'], accent: '#3498db' },
      tech:     { bg: ['#0f3460', '#16213e'], accent: '#00d2ff' },
    };
    return styleDefaults[styleName] || { bg: ['#667eea', '#764ba2'], accent: '#f093fb' };
  },
};
