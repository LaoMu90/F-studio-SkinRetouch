export type HSLColorKey =
  | 'red'
  | 'orange'
  | 'yellow'
  | 'green'
  | 'aqua'
  | 'blue'
  | 'purple'
  | 'magenta';

export interface HSLAdjustment {
  h: number; // -100 to 100
  s: number; // -100 to 100
  l: number; // -100 to 100
}

export interface CurvePoint {
  x: number; // 0 to 1
  y: number; // 0 to 1
}

export interface ToneCurves {
  rgb: CurvePoint[];
  r: CurvePoint[];
  g: CurvePoint[];
  b: CurvePoint[];
}

export interface RetouchSettings {
  skinSmoothing: number; // 0..100 (Frequency separation low-freq guided smooth)
  textureRestore: number; // 0..100 (High-pass micro-pore restoration)
  blemishRemoval: number; // 0..100 (Local outlier acne/spot suppression)
  skinEvenness: number; // 0..100 (Chromaticity Cb/Cr evening)
  oilControl: number; // 0..100 (Specular highlight matte rolloff on skin)
  skinRadiance: number; // -50..50 (Skin luminance glow)
  skinWarmth: number; // -50..50 (Rosy peach / warm skin shift)
  underEye: number; // 0..100 (Under-eye dark shadow lifting)
  eyeClarity: number; // 0..100 (Eye micro-contrast & sparkle)
  lipNatural: number; // 0..100 (Natural lip tone vibrancy)
}

export interface ColorSettings {
  temp: number; // -100..100
  tint: number; // -100..100
  exposure: number; // -2.0..2.0
  contrast: number; // -100..100
  highlights: number; // -100..100
  shadows: number; // -100..100
  whites: number; // -100..100
  blacks: number; // -100..100
  clarity: number; // -100..100
  dehaze: number; // -50..50
  vibrance: number; // -100..100
  saturation: number; // -100..100
  sharpening: number; // 0..100
  grain: number; // 0..100
  vignette: number; // -100..100
}

export interface ColorGradingSettings {
  shadowHue: number; // 0..360
  shadowSat: number; // 0..100
  midtoneHue: number; // 0..360
  midtoneSat: number; // 0..100
  highlightHue: number; // 0..360
  highlightSat: number; // 0..100
}

export interface EditSettings {
  retouch: RetouchSettings;
  color: ColorSettings;
  hsl: Record<HSLColorKey, HSLAdjustment>;
  grading: ColorGradingSettings;
  curves: ToneCurves;
  activePresetId: string;
  presetIntensity: number; // 0..100
}

export interface RegionOval {
  cx: number; // 0..1
  cy: number; // 0..1
  rx: number; // 0..1
  ry: number; // 0..1
}

export interface FaceRegions {
  hasFace: boolean;
  face: RegionOval;
  leftEye: RegionOval;
  rightEye: RegionOval;
  mouth: RegionOval;
}

export interface PhotoItem {
  id: string;
  name: string;
  src: string;
  width: number;
  height: number;
  metaLabel: string;
  isSample?: boolean;
  settings: EditSettings;
  faceRegions?: FaceRegions;
  aiSummary?: string;
}

export interface HistogramData {
  r: Uint32Array;
  g: Uint32Array;
  b: Uint32Array;
  luma: Uint32Array;
  maxCount: number;
}

export interface PresetItem {
  id: string;
  name: string;
  category: 'studio' | 'film' | 'editorial';
  subtitle: string;
  swatchColors: [string, string, string];
  color: Partial<ColorSettings>;
  retouch?: Partial<RetouchSettings>;
  hsl?: Partial<Record<HSLColorKey, Partial<HSLAdjustment>>>;
  grading?: Partial<ColorGradingSettings>;
  curves?: Partial<ToneCurves>;
}

export type CompareMode = 'single' | 'split' | 'side-by-side';
export type InspectorTab = 'retouch' | 'color' | 'advanced';
export type TopWorkspaceMode = 'studio' | 'retouch' | 'color' | 'batch';

export function createDefaultHSL(): Record<HSLColorKey, HSLAdjustment> {
  return {
    red: {h: 0, s: 0, l: 0},
    orange: {h: 0, s: 0, l: 0},
    yellow: {h: 0, s: 0, l: 0},
    green: {h: 0, s: 0, l: 0},
    aqua: {h: 0, s: 0, l: 0},
    blue: {h: 0, s: 0, l: 0},
    purple: {h: 0, s: 0, l: 0},
    magenta: {h: 0, s: 0, l: 0},
  };
}

export function createDefaultCurves(): ToneCurves {
  return {
    rgb: [
      {x: 0, y: 0},
      {x: 0.25, y: 0.25},
      {x: 0.5, y: 0.5},
      {x: 0.75, y: 0.75},
      {x: 1, y: 1},
    ],
    r: [
      {x: 0, y: 0},
      {x: 0.5, y: 0.5},
      {x: 1, y: 1},
    ],
    g: [
      {x: 0, y: 0},
      {x: 0.5, y: 0.5},
      {x: 1, y: 1},
    ],
    b: [
      {x: 0, y: 0},
      {x: 0.5, y: 0.5},
      {x: 1, y: 1},
    ],
  };
}

export function createDefaultSettings(): EditSettings {
  return {
    retouch: {
      skinSmoothing: 0,
      textureRestore: 65,
      blemishRemoval: 0,
      skinEvenness: 0,
      oilControl: 0,
      skinRadiance: 0,
      skinWarmth: 0,
      underEye: 0,
      eyeClarity: 0,
      lipNatural: 0,
    },
    color: {
      temp: 0,
      tint: 0,
      exposure: 0,
      contrast: 0,
      highlights: 0,
      shadows: 0,
      whites: 0,
      blacks: 0,
      clarity: 0,
      dehaze: 0,
      vibrance: 0,
      saturation: 0,
      sharpening: 0,
      grain: 0,
      vignette: 0,
    },
    hsl: createDefaultHSL(),
    grading: {
      shadowHue: 215,
      shadowSat: 0,
      midtoneHue: 35,
      midtoneSat: 0,
      highlightHue: 45,
      highlightSat: 0,
    },
    curves: createDefaultCurves(),
    activePresetId: 'original',
    presetIntensity: 100,
  };
}

export function cloneSettings(settings: EditSettings): EditSettings {
  return JSON.parse(JSON.stringify(settings)) as EditSettings;
}
