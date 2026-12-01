/**
 * 骑士玩国 · 电玩城大促 H5 默认配置、主题预设、设计师切图规范与积木模板
 * 统一采用 750px 移动端设计稿基准（2x），方便设计师直接按尺寸出图替换。
 */

export const STORAGE_VERSION = 4;

/** 默认连锁分店示例数据（老板可在后台“门店”栏自由增删改） */
export function createDefaultStores() {
  return [
    {
      id: 'st_wanda',
      name: '万达广场店',
      tag: '旗舰店',
      address: '万达广场 3 楼儿童亲子区（扶梯旁）',
      hours: '每日 10:00 - 22:00',
      phone: '0571-8888-0001'
    },
    {
      id: 'st_wuyue',
      name: '吾悦广场店',
      tag: '新店特惠',
      address: '吾悦广场 2 楼东区中庭',
      hours: '每日 10:00 - 22:00',
      phone: '0571-8888-0002'
    },
    {
      id: 'st_yinxiang',
      name: '印象城店',
      tag: '人气门店',
      address: '印象城 B1 层欢乐家庭馆',
      hours: '每日 10:00 - 21:30',
      phone: '0571-8888-0003'
    }
  ];
}

/** 获取某个对象（栏目/商品/海报/大区）在当前有效分店列表中的限定门店 */
export function getValidStoreIds(entity, stores = []) {
  const raw = entity?.storeIds;
  if (!Array.isArray(raw) || raw.length === 0) return [];
  const validSet = new Set(stores.map((s) => s.id));
  return raw.filter((id) => validSet.has(id));
}

/** 判断某条活动/商品/栏目是否在当前选中的门店下展示 */
export function matchesStore(entity, activeStoreId, stores = []) {
  if (!activeStoreId || activeStoreId === 'all') return true;
  const scoped = getValidStoreIds(entity, stores);
  if (scoped.length === 0) return true; // 空数组 = 全部门店通用
  return scoped.includes(activeStoreId);
}

/** 返回卡片角标文案（全门店通用返回空字符串，不增加视觉噪音） */
export function getStoreScopeBadge(entity, activeStoreId, stores = []) {
  const scoped = getValidStoreIds(entity, stores);
  if (scoped.length === 0 || scoped.length >= stores.length) return '';
  if (activeStoreId && activeStoreId !== 'all') {
    return scoped.includes(activeStoreId) ? '本店专享' : '';
  }
  if (scoped.length === 1) {
    const st = stores.find((s) => s.id === scoped[0]);
    return st ? `仅${st.name}` : '';
  }
  return `限${scoped.length}家店`;
}

/** 返回弹窗内完整适用门店说明 */
export function getStoreScopeFullText(entity, stores = []) {
  if (!stores || stores.length === 0) return '';
  const scoped = getValidStoreIds(entity, stores);
  if (scoped.length === 0 || scoped.length >= stores.length) {
    return '全部门店通用';
  }
  const names = scoped
    .map((id) => stores.find((s) => s.id === id)?.name)
    .filter(Boolean);
  return names.length ? `仅限：${names.join('、')}` : '全部门店通用';
}

/** 设计师切图尺寸建议清单（用于在装修后台标注与一键复制给设计师） */
export const DESIGNER_SPECS = [
  {
    slot: '大促主视觉头图（Hero KV）',
    size: '750 × 640 px（或任意高度通栏）',
    format: 'JPG / PNG / GIF 动图',
    note: '若使用“纯图模式”，可把活动大标题和装饰直接画进图里；若用图文模式，顶部和底部请留少许安全留白。'
  },
  {
    slot: '快捷入口图标（金刚区）',
    size: '120 × 120 px（1:1）',
    format: '透明底 PNG',
    note: '点击图标可直接进入专属「大图专题专区」，也可设为跳转主页楼层。'
  },
  {
    slot: '快捷入口专属专区 · 顶部大头图',
    size: '750 × 420 px（高度自适应）',
    format: 'JPG / PNG / GIF',
    note: '每个快捷入口点进去后的专属分会场头图，支持纯图模式或叠字模式。'
  },
  {
    slot: '快捷入口专属专区 · 自由大图区块',
    size: '通栏 702 px 宽（高度不限）/ 双图各 342 × 280 px',
    format: 'JPG / PNG / GIF',
    note: '可无限新增大区域！单张通栏支持设计师超长海报完整展示不裁切，双图与拼图自动对齐。'
  },
  {
    slot: '楼层标题横幅图（选填）',
    size: '750 × 130 px',
    format: '透明底 PNG 最佳',
    note: '每个栏目都支持用设计师艺术字标题图替换默认文字标题，大促氛围感拉满。'
  },
  {
    slot: '打折商品卡片图（双列/横滑）',
    size: '360 × 360 px（1:1 正方）',
    format: 'JPG / PNG',
    note: '纯图模式下，设计师可直接把现价、原价、角标一起做进图里（推荐 360 × 480 px 竖卡）。'
  },
  {
    slot: '门店上新展台图',
    size: '520 × 390 px（4:3 横图）',
    format: 'JPG / PNG / GIF',
    note: '适合展示新到网红机台、新娃娃、潮玩盲盒实拍或精修海报。'
  },
  {
    slot: '主会场自由大图专区（单张/双图/拼图）',
    size: '单张 702 px 宽（高度自适应）/ 双图各 342 × 240 px',
    format: 'JPG / PNG / GIF',
    note: '单张通栏不限制高度，设计师做长图活动海报也能完整自适应展示。'
  },
  {
    slot: '点击弹窗详情海报（选填）',
    size: '750 × 900 px（任意竖图）',
    format: 'JPG / PNG',
    note: '不传则默认放大展示主图；上传后点击卡片可呈现完整活动细则海报。'
  },
  {
    slot: '右下角悬浮福利彩蛋图标',
    size: '160 × 160 px',
    format: '透明底 PNG / GIF 动图',
    note: '带 Q 弹摇晃动效，适合放扭蛋、金币袋、小骑士吉祥物或大促红包图标。'
  }
];

/** 四套内置大促主题预设 */
export const THEME_PRESETS = {
  carnival: {
    id: 'carnival',
    name: '嘉年华活力橙',
    desc: '亲子电玩默认推荐 · 热闹明快',
    previewColors: ['#FF5A2C', '#FFB800', '#1E90FF', '#FFF8EE'],
    isDark: false,
    vars: {
      '--bg-page': '#FFF8EE',
      '--bg-card': '#FFFFFF',
      '--bg-soft': '#FFF1DC',
      '--bg-nav': 'rgba(255, 250, 243, 0.92)',
      '--primary': '#FF5A2C',
      '--primary-dark': '#E03E12',
      '--primary-grad': 'linear-gradient(135deg, #FF7A29 0%, #FF4747 100%)',
      '--secondary': '#1E90FF',
      '--accent': '#FFB800',
      '--badge-hot': 'linear-gradient(135deg, #FF3B7F 0%, #FF6B35 100%)',
      '--badge-new': 'linear-gradient(135deg, #00C2A8 0%, #1E90FF 100%)',
      '--text-main': '#241914',
      '--text-sub': '#756257',
      '--text-muted': '#A69386',
      '--border-soft': 'rgba(255, 112, 48, 0.14)',
      '--shadow-card': '0 10px 26px -8px rgba(255, 98, 40, 0.16), 0 2px 6px rgba(36, 25, 20, 0.04)',
      '--price-color': '#FF3B30'
    }
  },
  candy: {
    id: 'candy',
    name: '多巴胺糖果乐园',
    desc: '抓娃娃/萌趣低龄亲子超吸睛',
    previewColors: ['#FF4F8B', '#38BDF8', '#FFD233', '#F2FAFF'],
    isDark: false,
    vars: {
      '--bg-page': '#F2FAFF',
      '--bg-card': '#FFFFFF',
      '--bg-soft': '#FFEBF3',
      '--bg-nav': 'rgba(245, 251, 255, 0.92)',
      '--primary': '#FF4F8B',
      '--primary-dark': '#E12D6B',
      '--primary-grad': 'linear-gradient(135deg, #FF6CAB 0%, #FF427A 100%)',
      '--secondary': '#00B8D9',
      '--accent': '#FFC700',
      '--badge-hot': 'linear-gradient(135deg, #FF4F8B 0%, #FF8A4C 100%)',
      '--badge-new': 'linear-gradient(135deg, #38BDF8 0%, #6366F1 100%)',
      '--text-main': '#1E2438',
      '--text-sub': '#626D8A',
      '--text-muted': '#96A0B8',
      '--border-soft': 'rgba(56, 189, 248, 0.22)',
      '--shadow-card': '0 10px 26px -8px rgba(56, 189, 248, 0.20), 0 2px 8px rgba(255, 79, 139, 0.06)',
      '--price-color': '#FF2E6E'
    }
  },
  neon: {
    id: 'neon',
    name: '酷炫电玩霓虹夜',
    desc: '酷炫机台/赛车/潮流新品专场',
    previewColors: ['#00E5FF', '#FF2E93', '#FFE600', '#10142E'],
    isDark: true,
    vars: {
      '--bg-page': '#0D1026',
      '--bg-card': '#171C3F',
      '--bg-soft': '#222959',
      '--bg-nav': 'rgba(13, 16, 38, 0.88)',
      '--primary': '#FF2E93',
      '--primary-dark': '#D81876',
      '--primary-grad': 'linear-gradient(135deg, #FF2E93 0%, #FF6B35 100%)',
      '--secondary': '#00E5FF',
      '--accent': '#FFE600',
      '--badge-hot': 'linear-gradient(135deg, #FF2E93 0%, #7C3AED 100%)',
      '--badge-new': 'linear-gradient(135deg, #00E5FF 0%, #00FFA3 100%)',
      '--text-main': '#F8FAFF',
      '--text-sub': '#B4BEE6',
      '--text-muted': '#7682B5',
      '--border-soft': 'rgba(0, 229, 255, 0.20)',
      '--shadow-card': '0 12px 28px -8px rgba(0, 0, 0, 0.45), 0 0 0 1px rgba(0, 229, 255, 0.14)',
      '--price-color': '#FFE600'
    }
  },
  festive: {
    id: 'festive',
    name: '店庆狂欢鎏金红',
    desc: '周年庆/国庆/春节大促必用',
    previewColors: ['#E6203B', '#FFB800', '#FF6B35', '#FFF2EE'],
    isDark: false,
    vars: {
      '--bg-page': '#FFF2EE',
      '--bg-card': '#FFFFFF',
      '--bg-soft': '#FFE5DD',
      '--bg-nav': 'rgba(255, 245, 242, 0.92)',
      '--primary': '#E6203B',
      '--primary-dark': '#BD122A',
      '--primary-grad': 'linear-gradient(135deg, #FF4D4F 0%, #D91432 100%)',
      '--secondary': '#FF7A00',
      '--accent': '#FFB800',
      '--badge-hot': 'linear-gradient(135deg, #FFB800 0%, #FF5722 100%)',
      '--badge-new': 'linear-gradient(135deg, #E6203B 0%, #FF7A00 100%)',
      '--text-main': '#2B1416',
      '--text-sub': '#7D5457',
      '--text-muted': '#B08A8D',
      '--border-soft': 'rgba(230, 32, 59, 0.15)',
      '--shadow-card': '0 10px 26px -8px rgba(230, 32, 59, 0.18), 0 2px 6px rgba(43, 20, 22, 0.04)',
      '--price-color': '#E6203B'
    }
  }
};

/** 栏目类型元信息（用于后台添加新栏目与显示标签） */
export const SECTION_META = {
  hero: { label: '大促主视觉头图', icon: '🎪', desc: '顶部 KV 大图 + 活动倒计时 + 播报条' },
  quicknav: { label: '快捷入口（含专属大区）', icon: '⚡', desc: '点开直接进入可自由上图的专属大图专区' },
  flash_deals: { label: '限时促销 / 特惠商品', icon: '🔥', desc: '双列/单列/横滑促销商品卡，点击看详情' },
  new_arrivals: { label: '门店上新展台', icon: '✨', desc: '新机台、新娃娃、潮玩盲盒 3D 横滑/画报' },
  banner: { label: '自由大图专区 / 海报栏', icon: '🖼️', desc: '单张长图/双图并排/拼图，可自由无限加图' },
  store_info: { label: '门店信息底栏', icon: '📍', desc: '分店地址、营业时间与温馨提示' }
};

/** 快捷入口专属二级大区域内的“大图区块”模板工厂 */
export function createZoneBlock(layout = 'single', preset = {}) {
  const id = uid('zblk');
  const defaultItems =
    layout === 'double'
      ? [
          {
            id: uid('zimg'),
            image: preset.image || './assets/promo-coins.jpg',
            detailImage: '',
            title: preset.title || '特惠大图 1（可换图）',
            subtitle: preset.subtitle || '点击查看详细说明',
            badge: preset.badge || '热卖',
            price: preset.price || '',
            originalPrice: '',
            redeemCode: preset.redeemCode || 'QS01',
            rules: preset.rules || '到门店前台出示页面或报暗号即可享受对应活动福利。'
          },
          {
            id: uid('zimg'),
            image: preset.image2 || './assets/promo-plushie.jpg',
            detailImage: '',
            title: preset.title2 || '特惠大图 2（可换图）',
            subtitle: preset.subtitle2 || '点击查看详细说明',
            badge: preset.badge2 || '人气',
            price: preset.price2 || '',
            originalPrice: '',
            redeemCode: preset.redeemCode2 || 'QS02',
            rules: preset.rules2 || '到门店前台出示页面或报暗号即可享受对应活动福利。'
          }
        ]
      : layout === 'collage-3'
      ? [
          {
            id: uid('zimg'),
            image: './assets/promo-family.jpg',
            detailImage: '',
            title: '主推大海报',
            subtitle: '左侧主展示图',
            badge: '主打',
            price: '',
            originalPrice: '',
            redeemCode: 'VIP01',
            rules: '点击可查看大图详情与核销暗号。'
          },
          {
            id: uid('zimg'),
            image: './assets/promo-coins.jpg',
            detailImage: '',
            title: '右上特惠图',
            subtitle: '可自由换图',
            badge: '超值',
            price: '',
            originalPrice: '',
            redeemCode: 'VIP02',
            rules: '点击可查看大图详情与核销暗号。'
          },
          {
            id: uid('zimg'),
            image: './assets/promo-plushie.jpg',
            detailImage: '',
            title: '右下活动图',
            subtitle: '可自由换图',
            badge: '福利',
            price: '',
            originalPrice: '',
            redeemCode: 'VIP03',
            rules: '点击可查看大图详情与核销暗号。'
          }
        ]
      : [
          {
            id: uid('zimg'),
            image: preset.image || './assets/event-weekend.jpg',
            detailImage: '',
            title: preset.title || '专属大海报展示区（点击上传设计师大图）',
            subtitle: preset.subtitle || '支持任意高度长图，开启纯图模式可 100% 原样展示设计稿',
            badge: preset.badge || '专场推荐',
            price: preset.price || '',
            originalPrice: preset.originalPrice || '',
            redeemCode: preset.redeemCode || 'QS888',
            rules: preset.rules || '凭页面或暗号到前台即可办理对应优惠，祝小朋友和家长玩得开心！'
          }
        ];

  return {
    id,
    title: preset.blockTitle ?? '专题展示大区',
    subtitle: preset.blockSubtitle ?? '支持设计师直接上传长图/海报，可自由增删区块',
    headerImage: '',
    layout, // 'single' | 'double' | 'collage-3'
    pureImage: Boolean(preset.pureImage),
    items: preset.items || defaultItems
  };
}

/** 为快捷入口创建默认的「专属大图专题区」 */
export function createSubpageTemplate(label = '专属特惠专区', presetKey = 'custom') {
  if (presetKey === 'deals') {
    return {
      title: '限时打折 · 超级特惠专场',
      subtitle: '精选家长必囤游戏币与畅玩套票 · 低至 5 折',
      heroImage: './assets/hero-kv.jpg',
      heroPureImage: false,
      badge: '限时特惠专场',
      blocks: [
        createZoneBlock('single', {
          blockTitle: '🔥 本周主推爆款海报区',
          blockSubtitle: '设计师可直接替换整张促销主海报（高度自适应不裁切）',
          image: './assets/event-weekend.jpg',
          title: '周末欢乐 100 币 49.9 元限时疯抢',
          subtitle: '省 50 元 · 电子币存卡永久有效 · 全家通用',
          badge: '主推必抢',
          price: '49.9',
          originalPrice: '100',
          redeemCode: 'QS100',
          rules: '本周末到前台报暗号 QS100 即可 49.9 元购 100 枚游戏币！'
        }),
        createZoneBlock('double', {
          blockTitle: '🎁 双列折扣海报位（可继续加区）',
          blockSubtitle: '适合并排展示两张不同档位的折扣套餐图',
          image: './assets/promo-coins.jpg',
          title: '160 币亲子畅玩包',
          subtitle: '折合 0.62 元/币',
          badge: '立省61元',
          price: '99',
          redeemCode: 'COIN160',
          image2: './assets/promo-family.jpg',
          title2: '一大一小全天畅玩',
          subtitle2: '周末通用免预约',
          badge2: '省70元',
          price2: '88',
          redeemCode2: 'QZ088'
        })
      ]
    };
  }

  if (presetKey === 'new') {
    return {
      title: '门店上新 · 网红新机台 & 娃娃专区',
      subtitle: '本周全新到店设备与正版限定公仔抢先看',
      heroImage: './assets/new-racing.jpg',
      heroPureImage: false,
      badge: 'NEW 门店上新',
      blocks: [
        createZoneBlock('single', {
          blockTitle: '🏎️ 明星新机台大图区',
          blockSubtitle: '可上传机台实拍图、玩法海报或 GIF 动图',
          image: './assets/new-racing.jpg',
          title: '4D 炫光亲子极速赛车 · 重磅上线',
          subtitle: '双人同屏竞速 · 体感座椅 · 首局半价体验',
          badge: 'NEW 首发',
          price: '4币/局',
          redeemCode: 'NEWCAR',
          rules: '本周上新体验期！到店报暗号 NEWCAR 可享首局半价试玩。'
        }),
        createZoneBlock('double', {
          blockTitle: '🧸 新到娃娃 & 盲盒扭蛋图区',
          blockSubtitle: '每次上新娃娃直接在这里换图即可',
          image: './assets/promo-plushie.jpg',
          title: '星际奶萌恐龙正版公仔',
          subtitle: '12 款全新上架 · 超好抓',
          badge: 'NEW 娃娃',
          redeemCode: 'PLUSH',
          image2: './assets/new-gacha.jpg',
          title2: '彩虹盲盒扭蛋限定季',
          subtitle2: '颗颗有惊喜 · 集壳换礼',
          badge2: 'NEW 扭蛋',
          redeemCode2: 'GACHA'
        })
      ]
    };
  }

  if (presetKey === 'plushies' || presetKey === 'coins') {
    return {
      title: '潮玩娃娃 · 正版公仔与盲盒专场',
      subtitle: '本周新到限定毛绒公仔 & 彩虹扭蛋盲盒展示',
      heroImage: './assets/promo-plushie.jpg',
      heroPureImage: false,
      badge: '限定娃娃上新',
      blocks: [
        createZoneBlock('double', {
          blockTitle: '🧸 人气正版公仔与潮玩海报区',
          blockSubtitle: '设计师可直接替换本期主推公仔与盲盒海报',
          image: './assets/promo-plushie.jpg',
          title: '星际奶萌恐龙限定系列',
          subtitle: '软萌正版毛绒 · 门店热抓款',
          badge: '热抓新品',
          image2: './assets/new-gacha.jpg',
          title2: '彩虹盲盒扭蛋限定季',
          subtitle2: '多款隐藏彩蛋等你集齐',
          badge2: '潮玩推荐'
        })
      ]
    };
  }

  if (presetKey === 'weekend') {
    return {
      title: '周末亲子活动 · 嘉年华专场',
      subtitle: '每周末趣味比赛与打卡领币福利',
      heroImage: './assets/event-weekend.jpg',
      heroPureImage: false,
      badge: '周末限定活动',
      blocks: [
        createZoneBlock('single', {
          blockTitle: '🎪 本周活动主海报区',
          blockSubtitle: '每次举办六一、暑期、店庆活动，直接在此换图',
          image: './assets/event-weekend.jpg',
          title: '周末亲子抓娃大赛 · 免费报名赢巨型玩偶',
          subtitle: '周六/周日下午 15:00 准时开赛 · 参与即送小徽章',
          badge: '免费参加',
          redeemCode: 'WEEKEND',
          rules: '活动时间：本周六、周日 15:00-17:00，带小朋友到店前台现场免费登记参赛！'
        })
      ]
    };
  }

  return {
    title: `${label} · 专属大图专区`,
    subtitle: '点击右侧后台可随时更换头图，并无限新增下方大图区域',
    heroImage: './assets/event-weekend.jpg',
    heroPureImage: false,
    badge: label,
    blocks: [
      createZoneBlock('single', {
        blockTitle: `${label} · 主海报展示大区`,
        blockSubtitle: '支持拖拽换图、切换纯图海报模式、继续添加更多大图区',
        image: './assets/promo-family.jpg',
        title: `${label}精选展示`,
        subtitle: '设计师做好大图直接上传即可替换',
        badge: '推荐'
      })
    ]
  };
}

/** 生成未来几天的默认截止时间字符串（YYYY-MM-DDTHH:mm） */
export function getFutureDateString(days = 3) {
  const d = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  d.setHours(22, 0, 0, 0);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** 生成唯一 ID */
export function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

/** 创建不同类型的新栏目默认数据 */
export function createSectionTemplate(type) {
  const id = uid(type);
  switch (type) {
    case 'hero':
      return {
        id,
        type: 'hero',
        visible: true,
        navLabel: '主会场',
        pureImage: false,
        image: './assets/hero-kv.jpg',
        badge: '骑士玩国 · 亲子电玩嘉年华',
        title: '超级大促狂欢季',
        subtitle: '门店新品全线到店 · 热门产品限时特惠 · 抓娃赢限定公仔',
        ctaText: '立即查看超值福利 ↓',
        ctaTarget: '',
        showCountdown: true,
        countdownLabel: '距本轮特惠结束仅剩',
        countdownEnd: getFutureDateString(3),
        showTicker: true,
        tickerItems: [
          '🎉 林妈妈刚刚到店领取了「160枚亲子畅玩币」',
          '🦖 乐乐小朋友在 3 号新机台抓到正版恐龙公仔！',
          '⚡ 周末一大一小畅玩套票限时 5.5 折进行中'
        ]
      };
    case 'quicknav':
      return {
        id,
        type: 'quicknav',
        visible: true,
        navLabel: '',
        columns: 4,
        items: [
          {
            id: uid('qn'),
            label: '限时打折',
            sub: '点进专区',
            iconType: 'fire',
            color: '#FF5A2C',
            image: '',
            actionType: 'subpage', // 'subpage' | 'scroll'
            targetSectionId: '',
            subpage: createSubpageTemplate('限时打折', 'deals')
          },
          {
            id: uid('qn'),
            label: '门店上新',
            sub: '新机大图',
            iconType: 'star',
            color: '#1E90FF',
            image: '',
            actionType: 'subpage',
            targetSectionId: '',
            subpage: createSubpageTemplate('门店上新', 'new')
          },
          {
            id: uid('qn'),
            label: '潮玩娃娃',
            sub: '限定公仔',
            iconType: 'gamepad',
            color: '#FFB800',
            image: '',
            actionType: 'subpage',
            targetSectionId: '',
            subpage: createSubpageTemplate('潮玩娃娃', 'plushies')
          },
          {
            id: uid('qn'),
            label: '周末活动',
            sub: '活动海报',
            iconType: 'gift',
            color: '#FF3B7F',
            image: '',
            actionType: 'subpage',
            targetSectionId: '',
            subpage: createSubpageTemplate('周末活动', 'weekend')
          }
        ]
      };
    case 'flash_deals':
      return {
        id,
        type: 'flash_deals',
        visible: true,
        navLabel: '限时打折',
        title: '限时打折 · 爆款特惠',
        subtitle: '家长闭眼冲 · 到店前台直接核销',
        headerImage: '',
        layout: 'grid-2',
        pureImage: false,
        showCountdown: true,
        countdownEnd: getFutureDateString(2),
        items: [
          {
            id: uid('deal'),
            title: '周末欢乐 100 币特惠包',
            subtitle: '适合全家畅玩 1~2 小时 · 长期有效',
            image: './assets/promo-coins.jpg',
            detailImage: '',
            price: '49.9',
            originalPrice: '100',
            badge: '立省50元',
            tag: '人气爆款',
            buttonText: '看详情',
            redeemCode: 'QS100',
            rules: '凭暗号到前台即可享 49.9 元购 100 枚游戏币；每人每周限享 2 次，存卡永久不过期。'
          },
          {
            id: uid('deal'),
            title: '抓娃达人惊喜体验券',
            subtitle: '含 50 币 + 免费赠送 1 个萌趣小挂件',
            image: './assets/promo-plushie.jpg',
            detailImage: '',
            price: '29.9',
            originalPrice: '60',
            badge: '限时5折',
            tag: '小朋友最爱',
            buttonText: '看详情',
            redeemCode: 'ZW299',
            rules: '含 50 枚娃娃机通用游戏币，当天抓满 3 个还可再找店员兑换升级大公仔！'
          }
        ]
      };
    case 'new_arrivals':
      return {
        id,
        type: 'new_arrivals',
        visible: true,
        navLabel: '门店上新',
        title: '门店上新 · 本周必玩',
        subtitle: '全新网红机台 & 正版限定娃娃已上架',
        headerImage: '',
        layout: 'carousel-3d',
        pureImage: false,
        items: [
          {
            id: uid('new'),
            title: '4D 炫光亲子极速赛车',
            subtitle: '家长和宝贝双人同屏竞速 · 座椅体感震动',
            image: './assets/new-racing.jpg',
            detailImage: '',
            badge: 'NEW 首发',
            tag: '双人联机',
            price: '4币/局',
            originalPrice: '',
            redeemCode: 'NEWCAR',
            rules: '本周上新体验期！到店报暗号可享首局半价体验，适合 4 岁以上小朋友与家长一起玩。'
          },
          {
            id: uid('new'),
            title: '星际彩虹盲盒扭蛋机',
            subtitle: '全新动漫正版限定系列 · 颗颗有惊喜',
            image: './assets/new-gacha.jpg',
            detailImage: '',
            badge: 'NEW 潮玩',
            tag: '100%中奖',
            price: '15币/次',
            originalPrice: '',
            redeemCode: 'GACHA',
            rules: '集齐 3 个不同款式扭蛋外壳，可到吧台额外兑换神秘小礼品 1 份！'
          }
        ]
      };
    case 'coin_tiers':
      return {
        id,
        type: 'coin_tiers',
        visible: true,
        navLabel: '超值币包',
        title: '游戏币超值阶梯套餐',
        subtitle: '买得多省得多 · 会员存卡永不过期',
        headerImage: '',
        pureImage: false,
        items: [
          {
            id: uid('tier'),
            title: '体验尝鲜包',
            coins: 50,
            price: '35',
            originalPrice: '50',
            tag: '轻松试玩',
            recommended: false,
            image: '',
            detailImage: '',
            redeemCode: 'COIN50',
            rules: '到前台出示页面或报暗号办理，电子币直接充入会员卡，支持多人共用。'
          },
          {
            id: uid('tier'),
            title: '亲子畅玩包',
            coins: 160,
            price: '99',
            originalPrice: '160',
            tag: '90%家长选它',
            recommended: true,
            image: '',
            detailImage: '',
            redeemCode: 'COIN160',
            rules: '最划算的周末家庭档！折合仅 0.62 元/币，另赠小朋友贴纸礼包 1 份。'
          },
          {
            id: uid('tier'),
            title: '寒暑假囤币王',
            coins: 400,
            price: '199',
            originalPrice: '400',
            tag: '低至5折',
            recommended: false,
            image: '',
            detailImage: '',
            redeemCode: 'COIN400',
            rules: '长期有效不过期，每次来刷卡即玩！折合每币不到 5 毛钱。'
          }
        ]
      };
    case 'banner':
      return {
        id,
        type: 'banner',
        visible: true,
        navLabel: '周末活动',
        title: '周末嘉年华 · 自由大图专区',
        subtitle: '设计师海报直出位 · 可自由增删多张大图',
        headerImage: '',
        layout: 'single',
        pureImage: false,
        items: [
          {
            id: uid('bn'),
            title: '本周末亲子抓娃大赛 · 免费报名',
            subtitle: '周六/周日下午 15:00 开赛 · 冠亚季军赢巨型限定玩偶',
            badge: '周末限定',
            image: './assets/event-weekend.jpg',
            detailImage: '',
            redeemCode: 'WEEKEND',
            rules: '活动时间：本周六、周日 15:00 - 17:00。现场免费报名，所有参与小朋友均有纪念小徽章！'
          }
        ]
      };
    case 'store_info':
      return {
        id,
        type: 'store_info',
        visible: true,
        navLabel: '到店指引',
        storeName: '骑士玩国 · 亲子电玩城',
        address: '请在装修后台填写您的具体商场与楼层位置',
        hours: '每日 10:00 - 22:00（周末及节假日正常营业）',
        phone: '400-888-0618',
        notice: '温馨提示：本页面所有促销优惠与上新福利，到店出示页面或报对应暗号即可在前台办理，祝小朋友和家长玩得开心！',
        image: ''
      };
    default:
      return createSectionTemplate('banner');
  }
}

/** 兼容升级旧版本本地缓存配置，自动补齐“专属大图专区”与“连锁多门店”数据，保留用户已改内容 */
export function migrateConfig(cfg) {
  if (!cfg || !cfg.global || !Array.isArray(cfg.sections)) {
    return createDefaultConfig();
  }
  const presetOrder = ['deals', 'new', 'plushies', 'weekend'];
  const hadStores = Array.isArray(cfg.global.stores) && cfg.global.stores.length > 0;
  if (!hadStores) {
    cfg.global.multiStoreEnabled = true;
    cfg.global.stores = createDefaultStores();
    cfg.global.defaultStoreId = 'all';
  } else if (typeof cfg.global.multiStoreEnabled === 'undefined') {
    cfg.global.multiStoreEnabled = true;
  }

  // 自动移除旧版中的游戏币套餐栏目（主页已有购币入口，本 Demo 专注门店上新与产品促销）
  cfg.sections = cfg.sections.filter((s) => s.type !== 'coin_tiers');

  cfg.sections.forEach((sec) => {
    if (sec.type === 'quicknav' && Array.isArray(sec.items)) {
      sec.items.forEach((item, idx) => {
        if (!item.actionType) {
          item.actionType = 'subpage';
        }
        // 将旧版“超值币包”快捷入口平滑替换为“潮玩娃娃”
        if (item.label === '超值币包') {
          item.label = '潮玩娃娃';
          item.sub = '限定公仔';
          item.iconType = 'gamepad';
          item.subpage = createSubpageTemplate('潮玩娃娃', 'plushies');
        }
        if (!item.subpage || !Array.isArray(item.subpage.blocks)) {
          const guessKey =
            item.label?.includes('折') || item.label?.includes('惠')
              ? 'deals'
              : item.label?.includes('新')
              ? 'new'
              : item.label?.includes('娃') || item.label?.includes('潮玩')
              ? 'plushies'
              : item.label?.includes('活动')
              ? 'weekend'
              : presetOrder[idx] || 'custom';
          item.subpage = createSubpageTemplate(item.label || '专属专区', guessKey);
        }
      });
    }
    // 首次升级到多门店版本时，给默认演示商品自动示范几条“单店专享/两店专享”，方便老板直观体验切店效果
    if (!hadStores && sec.id === 'sec_deals' && Array.isArray(sec.items)) {
      if (sec.items[1] && !sec.items[1].storeIds) sec.items[1].storeIds = ['st_wanda', 'st_wuyue'];
      if (sec.items[2] && !sec.items[2].storeIds) sec.items[2].storeIds = ['st_wanda'];
      if (sec.items[3] && !sec.items[3].storeIds) sec.items[3].storeIds = ['st_wuyue'];
    }
    if (!hadStores && sec.id === 'sec_arrivals' && Array.isArray(sec.items)) {
      if (sec.items[0] && !sec.items[0].storeIds) sec.items[0].storeIds = ['st_wanda'];
      if (sec.items[2] && !sec.items[2].storeIds) sec.items[2].storeIds = ['st_wuyue', 'st_yinxiang'];
    }
  });
  cfg.version = STORAGE_VERSION;
  return cfg;
}

/** 初始默认完整配置（开箱即用，带精美示例图、连锁多门店示例与交互） */
export function createDefaultConfig() {
  const hero = createSectionTemplate('hero');
  hero.id = 'sec_hero';

  const deals = createSectionTemplate('flash_deals');
  deals.id = 'sec_deals';
  deals.items[0].storeIds = []; // 全部门店通用
  deals.items[1].storeIds = ['st_wanda', 'st_wuyue']; // 限 2 店
  deals.items.push(
    {
      id: 'deal_family',
      title: '一大一小周末畅玩套票',
      subtitle: '含 120 游戏币 + 淘气堡/互动区畅玩',
      image: './assets/promo-family.jpg',
      detailImage: '',
      price: '88',
      originalPrice: '158',
      badge: '亲子热卖',
      tag: '省70元',
      buttonText: '看详情',
      redeemCode: 'QZ088',
      storeIds: ['st_wanda'],
      rules: '万达广场店专属！一大一小周末通用，无需预约，另送 1 次免费扭蛋体验。'
    },
    {
      id: 'deal_race',
      title: '双人赛车挑战特惠卡',
      subtitle: '新机台尝鲜 · 6 局双人竞速 + 纪念贴纸',
      image: './assets/new-racing.jpg',
      detailImage: '',
      price: '35',
      originalPrice: '68',
      badge: '新机尝鲜',
      tag: '限时特价',
      buttonText: '看详情',
      redeemCode: 'SC035',
      storeIds: ['st_wuyue'],
      rules: '吾悦广场店新店专属尝鲜券！爸爸妈妈带娃同场飙车，当天有效。'
    }
  );

  const arrivals = createSectionTemplate('new_arrivals');
  arrivals.id = 'sec_arrivals';
  arrivals.items[0].storeIds = ['st_wanda']; // 4D 赛车：万达店首发
  arrivals.items[1].storeIds = ['st_wuyue', 'st_yinxiang']; // 扭蛋机：吾悦+印象城
  arrivals.items.splice(1, 0, {
    id: 'new_plush',
    title: '奶萌恐龙正版娃娃机专区',
    subtitle: '强抓力升级 · 本周新到 12 款限定毛绒公仔',
    image: './assets/promo-plushie.jpg',
    detailImage: '',
    badge: 'NEW 补货',
    tag: '超好抓',
    price: '2币/次',
    originalPrice: '',
    redeemCode: 'PLUSH',
    storeIds: [],
    rules: '全门店同步上架正版授权奶萌恐龙与泰迪熊系列，支持小公仔免费换大公仔！'
  });

  const banner = createSectionTemplate('banner');
  banner.id = 'sec_banner';
  banner.items[0].storeIds = ['st_wanda', 'st_yinxiang'];

  const store = createSectionTemplate('store_info');
  store.id = 'sec_store';

  const quicknav = createSectionTemplate('quicknav');
  quicknav.id = 'sec_quicknav';
  quicknav.items[0].targetSectionId = deals.id;
  quicknav.items[1].targetSectionId = arrivals.id;
  quicknav.items[2].targetSectionId = arrivals.id;
  quicknav.items[3].targetSectionId = banner.id;

  hero.ctaTarget = deals.id;

  return {
    version: STORAGE_VERSION,
    updatedAt: new Date().toISOString(),
    global: {
      brandName: '骑士玩国',
      pageTitle: '骑士玩国 · 门店上新与产品促销',
      themeId: 'carnival',
      customPrimary: '',
      customBgColor: '',
      pageBgImage: '',
      particlesEnabled: true,
      particlesStyle: 'carnival',
      stickyNavEnabled: true,
      showStudioShortcut: true,
      multiStoreEnabled: true,
      defaultStoreId: 'all',
      stores: createDefaultStores(),
      floatingEgg: {
        enabled: true,
        label: '惊喜福利',
        image: '',
        modalTitle: '🎁 到店惊喜福利彩蛋',
        modalSubtitle: '骑士玩国周末亲子特别活动！',
        highlightText: '新品试玩 + 限定贴纸免费领',
        rules: '本页面为骑士玩国门店活动交互展示 Demo，具体福利内容可在装修后台随时替换。',
        posterImage: ''
      }
    },
    sections: [hero, quicknav, deals, arrivals, banner, store]
  };
}
