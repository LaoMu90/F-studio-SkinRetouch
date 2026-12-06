import {
  cloneSettings,
  createDefaultSettings,
  EditSettings,
  HSLColorKey,
  PhotoItem,
  PresetItem,
} from '../types/editor';

export const PRO_PRESETS: PresetItem[] = [
  {
    id: 'original',
    name: 'Ảnh gốc',
    category: 'studio',
    subtitle: 'Không áp dụng bộ lọc',
    swatchColors: ['#71717A', '#A1A1AA', '#D4D4D8'],
    color: {},
  },
  {
    id: 'seoul-glow',
    name: 'Hàn Quốc Trong Trẻo',
    category: 'studio',
    subtitle: 'Da sáng hồng · Ánh sáng dịu',
    swatchColors: ['#F4D8CE', '#E2EAEF', '#C7B8B2'],
    retouch: {
      skinSmoothing: 48,
      textureRestore: 68,
      blemishRemoval: 42,
      skinEvenness: 40,
      oilControl: 45,
      skinRadiance: 16,
      skinWarmth: -8,
      underEye: 34,
      eyeClarity: 28,
      lipNatural: 22,
    },
    color: {
      temp: -6,
      tint: 8,
      exposure: 0.25,
      contrast: -8,
      highlights: -26,
      shadows: 32,
      whites: 10,
      blacks: 8,
      clarity: -6,
      vibrance: 10,
      saturation: -6,
      sharpening: 18,
    },
    hsl: {
      orange: {h: -4, s: -10, l: 14},
      red: {h: 4, s: 8, l: 4},
      green: {h: 12, s: -24, l: 8},
      blue: {h: -8, s: -12, l: 10},
    },
    grading: {
      shadowHue: 218,
      shadowSat: 10,
      midtoneHue: 18,
      midtoneSat: 5,
      highlightHue: 35,
      highlightSat: 8,
    },
  },
  {
    id: 'bridal-soft',
    name: 'Studio Cưới Cao Cấp',
    category: 'studio',
    subtitle: 'Trắng kem · Da mịn tự nhiên',
    swatchColors: ['#EFE7DC', '#D8C3AE', '#8A9685'],
    retouch: {
      skinSmoothing: 54,
      textureRestore: 72,
      blemishRemoval: 50,
      skinEvenness: 46,
      oilControl: 55,
      skinRadiance: 12,
      skinWarmth: 4,
      underEye: 40,
      eyeClarity: 32,
      lipNatural: 18,
    },
    color: {
      temp: 6,
      tint: 4,
      exposure: 0.2,
      contrast: 4,
      highlights: -34,
      shadows: 26,
      whites: 12,
      blacks: 4,
      clarity: 4,
      vibrance: 8,
      saturation: -8,
      sharpening: 22,
    },
    hsl: {
      orange: {h: -2, s: -8, l: 10},
      yellow: {h: -12, s: -18, l: 8},
      green: {h: -16, s: -32, l: -4},
    },
    grading: {
      shadowHue: 205,
      shadowSat: 8,
      highlightHue: 42,
      highlightSat: 12,
    },
  },
  {
    id: 'kodak-portra',
    name: 'Kodak Portra 400',
    category: 'film',
    subtitle: 'Màu da ấm · Hạt phim mượt',
    swatchColors: ['#DFAF84', '#C48A62', '#64766A'],
    color: {
      temp: 14,
      tint: 6,
      exposure: 0.12,
      contrast: 8,
      highlights: -28,
      shadows: 22,
      whites: -6,
      blacks: 14,
      clarity: -4,
      vibrance: 14,
      saturation: -4,
      grain: 22,
      vignette: -12,
    },
    hsl: {
      orange: {h: 4, s: 6, l: 6},
      yellow: {h: -10, s: -10, l: 4},
      green: {h: -20, s: -28, l: -8},
      blue: {h: -14, s: -16, l: 4},
    },
    grading: {
      shadowHue: 185,
      shadowSat: 14,
      midtoneHue: 34,
      midtoneSat: 10,
      highlightHue: 46,
      highlightSat: 16,
    },
    curves: {
      rgb: [
        {x: 0, y: 0.04},
        {x: 0.25, y: 0.24},
        {x: 0.5, y: 0.52},
        {x: 0.75, y: 0.78},
        {x: 1, y: 0.96},
      ],
    },
  },
  {
    id: 'fuji-400h',
    name: 'Fuji Pro 400H',
    category: 'film',
    subtitle: 'Xanh ngọc dịu · Cổ điển',
    swatchColors: ['#C4D8D2', '#E5D3C2', '#5F7775'],
    color: {
      temp: -8,
      tint: -6,
      exposure: 0.18,
      contrast: -4,
      highlights: -22,
      shadows: 28,
      whites: 6,
      blacks: 10,
      vibrance: 12,
      saturation: -10,
      grain: 18,
    },
    hsl: {
      orange: {h: -3, s: -6, l: 8},
      green: {h: 18, s: -16, l: 6},
      aqua: {h: 8, s: 12, l: 4},
      blue: {h: -10, s: -8, l: 6},
    },
    grading: {
      shadowHue: 175,
      shadowSat: 16,
      highlightHue: 52,
      highlightSat: 8,
    },
  },
  {
    id: 'vogue-editorial',
    name: 'Tạp Chí Editorial',
    category: 'editorial',
    subtitle: 'Khối sâu · Sắc nét chuẩn mẫu',
    swatchColors: ['#2C2F36', '#B38C72', '#E6DFD5'],
    retouch: {
      skinSmoothing: 44,
      textureRestore: 80,
      blemishRemoval: 55,
      skinEvenness: 42,
      oilControl: 64,
      skinRadiance: 6,
      skinWarmth: 2,
      underEye: 30,
      eyeClarity: 44,
      lipNatural: 16,
    },
    color: {
      temp: 2,
      tint: 2,
      exposure: 0.05,
      contrast: 24,
      highlights: -20,
      shadows: -6,
      whites: 14,
      blacks: -18,
      clarity: 16,
      dehaze: 8,
      vibrance: -4,
      saturation: -12,
      sharpening: 34,
      vignette: -22,
    },
    hsl: {
      orange: {h: 2, s: -12, l: 4},
      yellow: {h: -8, s: -24, l: 0},
      blue: {h: -6, s: -20, l: -8},
    },
    grading: {
      shadowHue: 222,
      shadowSat: 14,
      highlightHue: 36,
      highlightSat: 10,
    },
  },
  {
    id: 'cinematic-teal',
    name: 'Điện Ảnh Teal & Amber',
    category: 'editorial',
    subtitle: 'Vùng tối xanh lam · Da vàng đồng',
    swatchColors: ['#1C4B57', '#D6955B', '#F0D3AE'],
    color: {
      temp: 10,
      tint: -4,
      exposure: -0.05,
      contrast: 20,
      highlights: -30,
      shadows: 14,
      whites: 6,
      blacks: -10,
      clarity: 12,
      dehaze: 10,
      vibrance: 18,
      saturation: -6,
      grain: 14,
      vignette: -28,
    },
    hsl: {
      orange: {h: 6, s: 12, l: 4},
      yellow: {h: -16, s: -12, l: -4},
      green: {h: 24, s: -36, l: -12},
      aqua: {h: -8, s: 20, l: -6},
      blue: {h: -16, s: 16, l: -10},
    },
    grading: {
      shadowHue: 196,
      shadowSat: 32,
      midtoneHue: 28,
      midtoneSat: 10,
      highlightHue: 38,
      highlightSat: 24,
    },
  },
  {
    id: 'golden-sunset',
    name: 'Nắng Chiều Ấm Áp',
    category: 'film',
    subtitle: 'Hoàng hôn vàng mật · Lãng mạn',
    swatchColors: ['#E5A24E', '#B5633B', '#543A2E'],
    color: {
      temp: 26,
      tint: 8,
      exposure: 0.1,
      contrast: 10,
      highlights: -24,
      shadows: 20,
      whites: 8,
      blacks: 6,
      clarity: -4,
      vibrance: 20,
      saturation: 4,
      vignette: -16,
    },
    hsl: {
      red: {h: 8, s: 10, l: 0},
      orange: {h: 4, s: 8, l: 6},
      yellow: {h: -14, s: 16, l: 4},
      green: {h: -34, s: -24, l: -10},
    },
    grading: {
      shadowHue: 28,
      shadowSat: 14,
      highlightHue: 40,
      highlightSat: 28,
    },
  },
  {
    id: 'tokyo-air',
    name: 'Phim Nhật Mát Mẻ',
    category: 'film',
    subtitle: 'Sáng nhẹ · Xanh dương trong',
    swatchColors: ['#8BB2D6', '#DCE6EE', '#475D70'],
    color: {
      temp: -18,
      tint: 2,
      exposure: 0.28,
      contrast: -10,
      highlights: -18,
      shadows: 36,
      whites: 10,
      blacks: 12,
      clarity: -8,
      vibrance: 6,
      saturation: -12,
      grain: 12,
    },
    hsl: {
      orange: {h: -4, s: -10, l: 12},
      green: {h: 22, s: -18, l: 4},
      blue: {h: -4, s: 14, l: 8},
    },
    grading: {
      shadowHue: 212,
      shadowSat: 22,
      highlightHue: 200,
      highlightSat: 8,
    },
  },
  {
    id: 'leica-mono',
    name: 'Đen Trắng Leica',
    category: 'editorial',
    subtitle: 'Đơn sắc giàu sắc độ · Cổ điển',
    swatchColors: ['#18181B', '#71717A', '#E4E4E7'],
    color: {
      temp: 0,
      tint: 0,
      exposure: 0.08,
      contrast: 32,
      highlights: -16,
      shadows: 12,
      whites: 18,
      blacks: -16,
      clarity: 22,
      saturation: -100,
      sharpening: 28,
      grain: 26,
      vignette: -26,
    },
    hsl: {
      orange: {h: 0, s: 0, l: 14},
      red: {h: 0, s: 0, l: 8},
    },
  },
];

export function applyPresetToSettings(
  current: EditSettings,
  preset: PresetItem,
  intensity: number = 100,
  includeRetouch: boolean = true
): EditSettings {
  const base = createDefaultSettings();
  const t = Math.max(0, Math.min(1, intensity / 100));

  // Preserve current retouch if preset doesn't define retouch or user chose not to override
  const next = cloneSettings(base);
  next.activePresetId = preset.id;
  next.presetIntensity = intensity;

  if (preset.id === 'original') {
    return next;
  }

  // Keep existing skin retouch unless preset includes retouch and includeRetouch is true
  next.retouch = cloneSettings(current).retouch;
  if (includeRetouch && preset.retouch) {
    (Object.keys(preset.retouch) as Array<keyof EditSettings['retouch']>).forEach((key) => {
      const target = preset.retouch?.[key];
      if (typeof target === 'number') {
        const defVal = base.retouch[key];
        next.retouch[key] = Math.round(defVal + (target - defVal) * t);
      }
    });
  }

  // Blend color settings
  (Object.keys(preset.color) as Array<keyof EditSettings['color']>).forEach((key) => {
    const target = preset.color[key];
    if (typeof target === 'number') {
      const val = target * t;
      next.color[key] = key === 'exposure' ? Number(val.toFixed(2)) : Math.round(val);
    }
  });

  // Blend HSL
  if (preset.hsl) {
    (Object.keys(preset.hsl) as HSLColorKey[]).forEach((ch) => {
      const adj = preset.hsl?.[ch];
      if (!adj) return;
      next.hsl[ch] = {
        h: Math.round((adj.h ?? 0) * t),
        s: Math.round((adj.s ?? 0) * t),
        l: Math.round((adj.l ?? 0) * t),
      };
    });
  }

  // Blend grading
  if (preset.grading) {
    next.grading = {
      shadowHue: preset.grading.shadowHue ?? base.grading.shadowHue,
      shadowSat: Math.round((preset.grading.shadowSat ?? 0) * t),
      midtoneHue: preset.grading.midtoneHue ?? base.grading.midtoneHue,
      midtoneSat: Math.round((preset.grading.midtoneSat ?? 0) * t),
      highlightHue: preset.grading.highlightHue ?? base.grading.highlightHue,
      highlightSat: Math.round((preset.grading.highlightSat ?? 0) * t),
    };
  }

  // Blend curves
  if (preset.curves?.rgb) {
    next.curves.rgb = preset.curves.rgb.map((pt) => ({
      x: pt.x,
      y: pt.x + (pt.y - pt.x) * t,
    }));
  }

  return next;
}

// Initial sample studio portraits generated via generate_image
export function createSamplePhotos(): PhotoItem[] {
  const studioInitial = createDefaultSettings();
  studioInitial.retouch = {
    skinSmoothing: 52,
    textureRestore: 72,
    blemishRemoval: 58,
    skinEvenness: 46,
    oilControl: 64,
    skinRadiance: 12,
    skinWarmth: -4,
    underEye: 30,
    eyeClarity: 32,
    lipNatural: 18,
  };
  studioInitial.color = {
    ...studioInitial.color,
    temp: -4,
    tint: 6,
    exposure: 0.16,
    contrast: 8,
    highlights: -28,
    shadows: 24,
    whites: 8,
    blacks: -4,
    vibrance: 10,
    sharpening: 18,
    vignette: -10,
  };
  studioInitial.activePresetId = 'seoul-glow';

  return [
    {
      id: 'sample-studio-natural',
      name: 'Chân dung Studio Ánh Sáng Cửa Sổ',
      src: '/src/assets/images/portrait_studio_natural_1796493854033.jpg',
      width: 896,
      height: 1152,
      metaLabel: '85mm · f/2.0 · ISO 100',
      isSample: true,
      settings: studioInitial,
      faceRegions: {
        hasFace: true,
        face: {cx: 0.47, cy: 0.42, rx: 0.25, ry: 0.26},
        leftEye: {cx: 0.34, cy: 0.39, rx: 0.065, ry: 0.032},
        rightEye: {cx: 0.54, cy: 0.385, rx: 0.07, ry: 0.032},
        mouth: {cx: 0.44, cy: 0.585, rx: 0.09, ry: 0.032},
      },
      aiSummary:
        'Đã áp dụng tách tần số làm mịn da giữ lỗ chân lông, kiểm soát độ bóng dầu vùng trán và cân bằng sắc da tự nhiên.',
    },
    {
      id: 'sample-bridal-outdoor',
      name: 'Ngoại cảnh Váy Lụa Tự Nhiên',
      src: '/src/assets/images/portrait_bridal_outdoor_1796493856245.jpg',
      width: 896,
      height: 1152,
      metaLabel: '85mm · f/1.8 · ISO 200',
      isSample: true,
      settings: createDefaultSettings(),
      faceRegions: {
        hasFace: true,
        face: {cx: 0.51, cy: 0.32, rx: 0.11, ry: 0.11},
        leftEye: {cx: 0.475, cy: 0.305, rx: 0.028, ry: 0.015},
        rightEye: {cx: 0.555, cy: 0.302, rx: 0.028, ry: 0.015},
        mouth: {cx: 0.52, cy: 0.365, rx: 0.038, ry: 0.014},
      },
    },
    {
      id: 'sample-fashion-editorial',
      name: 'Thời trang Studio Tương Phản',
      src: '/src/assets/images/portrait_fashion_editorial_1796493857035.jpg',
      width: 896,
      height: 1152,
      metaLabel: '110mm · f/2.8 · ISO 64',
      isSample: true,
      settings: createDefaultSettings(),
      faceRegions: {
        hasFace: true,
        face: {cx: 0.52, cy: 0.21, rx: 0.13, ry: 0.14},
        leftEye: {cx: 0.45, cy: 0.195, rx: 0.032, ry: 0.016},
        rightEye: {cx: 0.56, cy: 0.185, rx: 0.032, ry: 0.016},
        mouth: {cx: 0.515, cy: 0.275, rx: 0.042, ry: 0.016},
      },
    },
    {
      id: 'sample-golden-hour',
      name: 'Chân dung Nam Nắng Chiều',
      src: '/src/assets/images/portrait_golden_hour_1796493859624.jpg',
      width: 896,
      height: 1152,
      metaLabel: '50mm · f/1.8 · ISO 160',
      isSample: true,
      settings: createDefaultSettings(),
      faceRegions: {
        hasFace: true,
        face: {cx: 0.48, cy: 0.37, rx: 0.11, ry: 0.11},
        leftEye: {cx: 0.425, cy: 0.355, rx: 0.026, ry: 0.014},
        rightEye: {cx: 0.505, cy: 0.355, rx: 0.028, ry: 0.014},
        mouth: {cx: 0.465, cy: 0.425, rx: 0.042, ry: 0.016},
      },
    },
  ];
}
