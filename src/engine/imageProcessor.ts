import {
  CurvePoint,
  EditSettings,
  FaceRegions,
  HistogramData,
  HSLColorKey,
  RegionOval,
} from '../types/editor';

/**
 * Fast O(N) separable box filter on a single-channel Float32Array.
 * Running two passes approximates a Gaussian filter while keeping latency under ~10ms.
 */
function boxFilterChannel(
  src: Float32Array,
  dst: Float32Array,
  tmp: Float32Array,
  width: number,
  height: number,
  radius: number
): void {
  const r = Math.max(1, Math.round(radius));
  const winSize = 2 * r + 1;
  const invWin = 1 / winSize;

  // Horizontal pass
  for (let y = 0; y < height; y++) {
    const row = y * width;
    let sum = src[row] * (r + 1);
    for (let x = 1; x <= r; x++) {
      sum += src[row + Math.min(x, width - 1)];
    }
    for (let x = 0; x < width; x++) {
      tmp[row + x] = sum * invWin;
      const removeIdx = Math.max(0, x - r);
      const addIdx = Math.min(width - 1, x + r + 1);
      sum += src[row + addIdx] - src[row + removeIdx];
    }
  }

  // Vertical pass
  for (let x = 0; x < width; x++) {
    let sum = tmp[x] * (r + 1);
    for (let y = 1; y <= r; y++) {
      sum += tmp[Math.min(y, height - 1) * width + x];
    }
    for (let y = 0; y < height; y++) {
      dst[y * width + x] = sum * invWin;
      const removeY = Math.max(0, y - r);
      const addY = Math.min(height - 1, y + r + 1);
      sum += tmp[addY * width + x] - tmp[removeY * width + x];
    }
  }
}

/**
 * Edge-preserving Guided Filter (He, Sun, Tang) in strictly O(N) time.
 * Self-guided on luminance/channel so facial borders, eyelashes, nostrils, and jawline stay razor-sharp
 * while flat skin regions become silky smooth.
 */
function guidedFilterSingle(
  src: Float32Array,
  guide: Float32Array,
  meanGuide: Float32Array,
  varGuide: Float32Array,
  width: number,
  height: number,
  radius: number,
  eps: number,
  scratchA: Float32Array,
  scratchB: Float32Array,
  scratchC: Float32Array,
  scratchD: Float32Array,
  out: Float32Array
): void {
  const n = width * height;
  // mean_p
  boxFilterChannel(src, scratchA, scratchD, width, height, radius);
  // I * p
  for (let i = 0; i < n; i++) {
    scratchB[i] = guide[i] * src[i];
  }
  // mean_Ip
  boxFilterChannel(scratchB, scratchC, scratchD, width, height, radius);

  // a = cov_Ip / (var_I + eps), b = mean_p - a * mean_I
  for (let i = 0; i < n; i++) {
    const covIp = scratchC[i] - meanGuide[i] * scratchA[i];
    const a = covIp / (varGuide[i] + eps);
    const b = scratchA[i] - a * meanGuide[i];
    scratchB[i] = a;
    scratchC[i] = b;
  }

  // mean_a -> scratchA, mean_b -> out
  boxFilterChannel(scratchB, scratchA, scratchD, width, height, radius);
  boxFilterChannel(scratchC, out, scratchD, width, height, radius);

  for (let i = 0; i < n; i++) {
    out[i] = scratchA[i] * guide[i] + out[i];
  }
}

function ovalWeight(x: number, y: number, oval: RegionOval, feather: number = 0.35): number {
  const dx = (x - oval.cx) / Math.max(0.005, oval.rx);
  const dy = (y - oval.cy) / Math.max(0.005, oval.ry);
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d >= 1 + feather) return 0;
  if (d <= Math.max(0, 1 - feather)) return 1;
  const t = (1 + feather - d) / (2 * feather);
  return t * t * (3 - 2 * t);
}

/**
 * Smooth Gaussian-tapered skin-tone probability detector in YCbCr + RGB space.
 * Accurately captures diverse natural human skin tones without sharp binary artifacts.
 */
function computeSkinProbability(r: number, g: number, b: number): number {
  // Fast YCbCr conversion (0..255 scale)
  const y = 0.299 * r + 0.587 * g + 0.114 * b;
  if (y < 28 || y > 250) return 0;

  const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
  const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;

  // Soft elliptical window in Cb/Cr skin cluster
  const cbDist = (cb - 107) / 21;
  const crDist = (cr - 151) / 21;
  const chromaProb = Math.exp(-0.5 * (cbDist * cbDist + crDist * crDist));

  // RGB dominance check (skin has R >= G and R > B)
  const rgDiff = r - g;
  const rbDiff = r - b;
  if (rgDiff < -6 || rbDiff < 4) return 0;

  const rgWeight = Math.min(1, Math.max(0, (rgDiff + 6) / 18));
  const rbWeight = Math.min(1, Math.max(0, (rbDiff - 4) / 22));

  // Protect ultra-saturated reds/oranges (like bright red clothing or lipstick)
  const maxC = Math.max(r, g, b);
  const minC = Math.min(r, g, b);
  const sat = maxC > 0 ? (maxC - minC) / maxC : 0;
  const satWeight = sat > 0.68 ? Math.max(0, 1 - (sat - 0.68) * 3.5) : 1;

  return Math.min(1, chromaProb * rgWeight * rbWeight * satWeight * 1.35);
}

/**
 * Build a 256-entry LUT from Tone Curve control points using monotone cubic Hermite interpolation.
 */
function buildCurveLUT(points: CurvePoint[]): Uint8Array {
  const lut = new Uint8Array(256);
  const sorted = [...points].sort((a, b) => a.x - b.x);
  const n = sorted.length;

  if (n < 2) {
    for (let i = 0; i < 256; i++) lut[i] = i;
    return lut;
  }

  // Compute monotone slopes (Fritsch-Carlson)
  const dx: number[] = [];
  const dy: number[] = [];
  const m: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    const h = Math.max(1e-5, sorted[i + 1].x - sorted[i].x);
    dx.push(h);
    dy.push(sorted[i + 1].y - sorted[i].y);
    m.push(dy[i] / h);
  }

  const tangents = new Array<number>(n).fill(0);
  tangents[0] = m[0];
  tangents[n - 1] = m[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (m[i - 1] * m[i] <= 0) {
      tangents[i] = 0;
    } else {
      tangents[i] = (m[i - 1] + m[i]) * 0.5;
    }
  }

  for (let i = 0; i < n - 1; i++) {
    if (Math.abs(m[i]) < 1e-5) {
      tangents[i] = 0;
      tangents[i + 1] = 0;
    } else {
      const a = tangents[i] / m[i];
      const b = tangents[i + 1] / m[i];
      const mag = a * a + b * b;
      if (mag > 9) {
        const tau = 3 / Math.sqrt(mag);
        tangents[i] = tau * a * m[i];
        tangents[i + 1] = tau * b * m[i];
      }
    }
  }

  for (let i = 0; i < 256; i++) {
    const x = i / 255;
    if (x <= sorted[0].x) {
      lut[i] = Math.round(Math.max(0, Math.min(1, sorted[0].y)) * 255);
      continue;
    }
    if (x >= sorted[n - 1].x) {
      lut[i] = Math.round(Math.max(0, Math.min(1, sorted[n - 1].y)) * 255);
      continue;
    }
    let seg = 0;
    while (seg < n - 2 && x > sorted[seg + 1].x) seg++;
    const h = dx[seg];
    const t = (x - sorted[seg].x) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    const h00 = 2 * t3 - 3 * t2 + 1;
    const h10 = t3 - 2 * t2 + t;
    const h01 = -2 * t3 + 3 * t2;
    const h11 = t3 - t2;
    const y =
      h00 * sorted[seg].y +
      h10 * h * tangents[seg] +
      h01 * sorted[seg + 1].y +
      h11 * h * tangents[seg + 1];
    lut[i] = Math.round(Math.max(0, Math.min(1, y)) * 255);
  }

  return lut;
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) * 0.5;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
  else if (max === g) h = ((b - r) / d + 2) / 6;
  else h = ((r - g) / d + 4) / 6;
  return [h * 360, s, l];
}

function hue2rgb(p: number, q: number, t: number): number {
  let tt = t;
  if (tt < 0) tt += 1;
  if (tt > 1) tt -= 1;
  if (tt < 1 / 6) return p + (q - p) * 6 * tt;
  if (tt < 1 / 2) return q;
  if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
  return p;
}

function hslToRgb(hDeg: number, s: number, l: number): [number, number, number] {
  const h = (((hDeg % 360) + 360) % 360) / 360;
  if (s <= 0.0001) return [l, l, l];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [hue2rgb(p, q, h + 1 / 3), hue2rgb(p, q, h), hue2rgb(p, q, h - 1 / 3)];
}

function hueToTintRgb(hueDeg: number): [number, number, number] {
  const [r, g, b] = hslToRgb(hueDeg, 0.9, 0.5);
  return [r - 0.5, g - 0.5, b - 0.5];
}

const HSL_CENTERS: Array<{key: HSLColorKey; center: number; width: number}> = [
  {key: 'red', center: 0, width: 32},
  {key: 'orange', center: 30, width: 30},
  {key: 'yellow', center: 60, width: 32},
  {key: 'green', center: 120, width: 48},
  {key: 'aqua', center: 180, width: 38},
  {key: 'blue', center: 228, width: 42},
  {key: 'purple', center: 278, width: 38},
  {key: 'magenta', center: 325, width: 36},
];

function hueDistance(a: number, b: number): number {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function clamp255(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v;
}

export interface ProcessOptions {
  showSkinMask?: boolean;
  computeHistogram?: boolean;
}

export interface ProcessResult {
  histogram?: HistogramData;
}

/**
 * Core non-destructive portrait retouching + professional color grading pipeline.
 * Runs identically on working preview canvas (~960px) and full-res export canvas.
 */
export function processPortraitImage(
  sourceData: ImageData,
  targetData: ImageData,
  settings: EditSettings,
  faceRegions?: FaceRegions,
  options: ProcessOptions = {}
): ProcessResult {
  const {width, height} = sourceData;
  const src = sourceData.data;
  const dst = targetData.data;
  const n = width * height;

  const {retouch, color, hsl, grading, curves} = settings;

  const needsSpatialSkin =
    retouch.skinSmoothing > 0 ||
    retouch.blemishRemoval > 0 ||
    retouch.skinEvenness > 0 ||
    retouch.oilControl > 0 ||
    retouch.skinRadiance !== 0 ||
    retouch.skinWarmth !== 0 ||
    retouch.underEye > 0 ||
    retouch.eyeClarity > 0 ||
    retouch.lipNatural > 0 ||
    options.showSkinMask;

  const needsClarityOrSharpen = color.clarity !== 0 || color.sharpening > 0;

  // Normalized channels
  const rChan = new Float32Array(n);
  const gChan = new Float32Array(n);
  const bChan = new Float32Array(n);
  const lumaChan = new Float32Array(n);

  for (let i = 0; i < n; i++) {
    const idx = i * 4;
    const r = src[idx] / 255;
    const g = src[idx + 1] / 255;
    const b = src[idx + 2] / 255;
    rChan[i] = r;
    gChan[i] = g;
    bChan[i] = b;
    lumaChan[i] = 0.299 * r + 0.587 * g + 0.114 * b;
  }

  let skinMask: Float32Array | null = null;
  let smoothR: Float32Array | null = null;
  let smoothG: Float32Array | null = null;
  let smoothB: Float32Array | null = null;
  let fineLuma: Float32Array | null = null;
  let midBlurLuma: Float32Array | null = null;

  let avgSkinCb = 107;
  let avgSkinCr = 151;

  // Allocate reusable scratch buffers only if spatial filtering is needed
  if (needsSpatialSkin || needsClarityOrSharpen) {
    const scratchA = new Float32Array(n);
    const scratchB = new Float32Array(n);
    const scratchC = new Float32Array(n);
    const scratchD = new Float32Array(n);

    const scaleFactor = Math.max(width, height) / 960;

    // 1. Fine blur for high-pass pore texture & sharpening
    if (
      retouch.skinSmoothing > 0 ||
      retouch.eyeClarity > 0 ||
      color.sharpening > 0
    ) {
      fineLuma = new Float32Array(n);
      const fineRad = Math.max(1, Math.round(1.6 * scaleFactor));
      boxFilterChannel(lumaChan, fineLuma, scratchD, width, height, fineRad);
    }

    // 2. Medium blur for Clarity local midtone contrast
    if (color.clarity !== 0) {
      midBlurLuma = new Float32Array(n);
      const clarityRad = Math.max(4, Math.round(14 * scaleFactor));
      boxFilterChannel(lumaChan, midBlurLuma, scratchD, width, height, clarityRad);
    }

    // 3. Skin probability mask + Guided Filter Frequency Separation
    if (needsSpatialSkin) {
      const rawMask = new Float32Array(n);
      skinMask = new Float32Array(n);

      let cbSum = 0;
      let crSum = 0;
      let weightSum = 0;

      const hasFace = Boolean(faceRegions?.hasFace);

      for (let y = 0; y < height; y++) {
        const ny = y / height;
        const row = y * width;
        for (let x = 0; x < width; x++) {
          const i = row + x;
          const r255 = rChan[i] * 255;
          const g255 = gChan[i] * 255;
          const b255 = bChan[i] * 255;

          let prob = computeSkinProbability(r255, g255, b255);

          if (prob > 0.01 && hasFace && faceRegions) {
            const nx = x / width;
            // Protect eyes & eyebrows from skin smoothing blur
            const lEye = ovalWeight(nx, ny, faceRegions.leftEye, 0.35);
            const rEye = ovalWeight(nx, ny, faceRegions.rightEye, 0.35);
            const mouth = ovalWeight(nx, ny, faceRegions.mouth, 0.3);
            const protect = Math.max(lEye, rEye, mouth * 0.85);
            prob *= 1 - protect;
          }

          rawMask[i] = prob;
          if (prob > 0.35) {
            const cb = 128 - 0.168736 * r255 - 0.331264 * g255 + 0.5 * b255;
            const cr = 128 + 0.5 * r255 - 0.418688 * g255 - 0.081312 * b255;
            cbSum += cb * prob;
            crSum += cr * prob;
            weightSum += prob;
          }
        }
      }

      if (weightSum > 20) {
        avgSkinCb = cbSum / weightSum;
        avgSkinCr = crSum / weightSum;
      }

      // Feather skin mask seamlessly
      const maskRad = Math.max(2, Math.round(3 * scaleFactor));
      boxFilterChannel(rawMask, skinMask, scratchD, width, height, maskRad);

      // Run O(N) Edge-Preserving Guided Filter if smoothing / blemish / oil control active
      if (
        retouch.skinSmoothing > 0 ||
        retouch.blemishRemoval > 0 ||
        retouch.oilControl > 0
      ) {
        const smoothRadius = Math.max(
          4,
          Math.round((6 + (retouch.skinSmoothing / 100) * 10) * scaleFactor)
        );
        // eps controls edge preservation: small enough to keep eye creases/nostrils sharp,
        // large enough to wipe uneven skin tone and acne marks
        const eps = 0.008 + (retouch.skinSmoothing / 100) * 0.022 + (retouch.blemishRemoval / 100) * 0.012;

        const meanI = new Float32Array(n);
        const varI = new Float32Array(n);

        // Precompute guide luminance mean and variance once
        boxFilterChannel(lumaChan, meanI, scratchD, width, height, smoothRadius);
        for (let i = 0; i < n; i++) {
          scratchA[i] = lumaChan[i] * lumaChan[i];
        }
        boxFilterChannel(scratchA, varI, scratchD, width, height, smoothRadius);
        for (let i = 0; i < n; i++) {
          varI[i] = Math.max(0, varI[i] - meanI[i] * meanI[i]);
        }

        smoothR = new Float32Array(n);
        smoothG = new Float32Array(n);
        smoothB = new Float32Array(n);

        guidedFilterSingle(
          rChan,
          lumaChan,
          meanI,
          varI,
          width,
          height,
          smoothRadius,
          eps,
          scratchA,
          scratchB,
          scratchC,
          scratchD,
          smoothR
        );
        guidedFilterSingle(
          gChan,
          lumaChan,
          meanI,
          varI,
          width,
          height,
          smoothRadius,
          eps,
          scratchA,
          scratchB,
          scratchC,
          scratchD,
          smoothG
        );
        guidedFilterSingle(
          bChan,
          lumaChan,
          meanI,
          varI,
          width,
          height,
          smoothRadius,
          eps,
          scratchA,
          scratchB,
          scratchC,
          scratchD,
          smoothB
        );
      }
    }
  }

  // Precompute Tone Curve LUTs
  const lutRGB = buildCurveLUT(curves.rgb);
  const lutR = buildCurveLUT(curves.r);
  const lutG = buildCurveLUT(curves.g);
  const lutB = buildCurveLUT(curves.b);

  // Check if any HSL adjustments are active to skip expensive RGB<->HSL conversion when idle
  const activeHsl = HSL_CENTERS.some((c) => {
    const a = hsl[c.key];
    return a.h !== 0 || a.s !== 0 || a.l !== 0;
  });

  // Precompute color parameters
  const expGain = Math.pow(2, color.exposure);
  const contrastFactor = 1 + color.contrast / 100;
  const tempShift = color.temp / 100;
  const tintShift = color.tint / 100;
  const highlightsAmt = color.highlights / 100;
  const shadowsAmt = color.shadows / 100;
  const whitesAmt = color.whites / 100;
  const blacksAmt = color.blacks / 100;
  const clarityAmt = color.clarity / 100;
  const dehazeAmt = color.dehaze / 100;
  const vibranceAmt = color.vibrance / 100;
  const satAmt = color.saturation / 100;
  const sharpAmt = color.sharpening / 100;
  const grainAmt = (color.grain / 100) * 0.14;
  const vignetteAmt = color.vignette / 100;

  // Color grading tint vectors
  const shadowTint = grading.shadowSat > 0 ? hueToTintRgb(grading.shadowHue) : null;
  const shadowTintStrength = (grading.shadowSat / 100) * 0.24;
  const midTint = grading.midtoneSat > 0 ? hueToTintRgb(grading.midtoneHue) : null;
  const midTintStrength = (grading.midtoneSat / 100) * 0.18;
  const highTint = grading.highlightSat > 0 ? hueToTintRgb(grading.highlightHue) : null;
  const highTintStrength = (grading.highlightSat / 100) * 0.24;

  // Retouch scalar factors
  const smoothAmt = retouch.skinSmoothing / 100;
  const textureKeep = (retouch.textureRestore / 100) * 0.65;
  const blemishAmt = retouch.blemishRemoval / 100;
  const evenAmt = (retouch.skinEvenness / 100) * 0.62;
  const oilAmt = retouch.oilControl / 100;
  const skinRadAmt = retouch.skinRadiance / 100;
  const skinWarmAmt = retouch.skinWarmth / 100;
  const underEyeAmt = retouch.underEye / 100;
  const eyeClarityAmt = retouch.eyeClarity / 100;
  const lipAmt = retouch.lipNatural / 100;

  const hasFace = Boolean(faceRegions?.hasFace);

  // Histogram buffers
  const histR = options.computeHistogram ? new Uint32Array(256) : null;
  const histG = options.computeHistogram ? new Uint32Array(256) : null;
  const histB = options.computeHistogram ? new Uint32Array(256) : null;
  const histL = options.computeHistogram ? new Uint32Array(256) : null;

  // Main per-pixel fusion loop
  for (let y = 0; y < height; y++) {
    const ny = y / height;
    const row = y * width;
    const dyVig = (ny - 0.5) * 2;

    for (let x = 0; x < width; x++) {
      const i = row + x;
      const idx = i * 4;
      const nx = x / width;

      let r = rChan[i];
      let g = gChan[i];
      let b = bChan[i];

      // ======================================================
      // STAGE 1: FREQUENCY-SEPARATION SKIN RETOUCHING
      // ======================================================
      if (skinMask) {
        const sm = skinMask[i];

        if (sm > 0.005) {
          // A. Guided Filter Low-Frequency Smoothing + High-Pass Pore Restoration
          if (smoothR && smoothG && smoothB) {
            const lr = smoothR[i];
            const lg = smoothG[i];
            const lb = smoothB[i];

            const origLuma = lumaChan[i];
            const lowLuma = 0.299 * lr + 0.587 * lg + 0.114 * lb;

            // Blemish / Acne Spot Detection (localized dark or overly-red dip vs low-freq skin)
            let blemishWeight = 0;
            if (blemishAmt > 0) {
              const darkDip = Math.max(0, lowLuma - origLuma - 0.012);
              const origRedness = r - g;
              const lowRedness = lr - lg;
              const redSpike = Math.max(0, origRedness - lowRedness - 0.015);
              blemishWeight = clamp01((darkDip * 9 + redSpike * 8) * blemishAmt);
            }

            // Combined smoothing blend factor
            const blend = clamp01(Math.max(smoothAmt * 0.88, blemishWeight) * sm);

            if (blend > 0.001) {
              let outR = r + (lr - r) * blend;
              let outG = g + (lg - g) * blend;
              let outB = b + (lb - b) * blend;

              // High-Pass Micro-Pore Texture Restoration (suppressed over detected blemishes)
              if (fineLuma && textureKeep > 0 && smoothAmt > 0) {
                const highPass = origLuma - fineLuma[i];
                // Softly clamp large spikes so acne edges aren't re-added, keep fine pores
                const clampedPore = Math.max(-0.045, Math.min(0.045, highPass));
                const poreStrength = textureKeep * smoothAmt * sm * (1 - blemishWeight * 0.85);
                outR += clampedPore * poreStrength;
                outG += clampedPore * poreStrength;
                outB += clampedPore * poreStrength;
              }

              r = outR;
              g = outG;
              b = outB;
            }

            // B. Specular Oil / Shine Control on skin hotspots
            if (oilAmt > 0) {
              const curLuma = 0.299 * r + 0.587 * g + 0.114 * b;
              const maxC = Math.max(r, g, b);
              const minC = Math.min(r, g, b);
              const curSat = maxC > 0.01 ? (maxC - minC) / maxC : 0;
              // Specular shine = high luminance + washed-out saturation on skin
              if (curLuma > 0.64) {
                const highlightFactor = clamp01((curLuma - 0.64) / 0.32);
                const washoutFactor = clamp01((0.36 - curSat) / 0.28);
                const oilMask = highlightFactor * (0.45 + 0.55 * washoutFactor) * oilAmt * sm;
                if (oilMask > 0.001) {
                  // Matte down hotspot and re-inject warm underlying skin tone
                  const targetLuma = curLuma - highlightFactor * 0.16 * oilMask;
                  const scale = curLuma > 0.001 ? targetLuma / curLuma : 1;
                  r = r * scale + (lr - r * scale) * oilMask * 0.35 + oilMask * 0.025;
                  g = g * scale + (lg - g * scale) * oilMask * 0.35 + oilMask * 0.008;
                  b = b * scale + (lb - b * scale) * oilMask * 0.35 - oilMask * 0.014;
                }
              }
            }
          }

          // C. Skin Tone Evenness (Homogenize Cb/Cr toward subject's natural median skin chrominance)
          if (evenAmt > 0) {
            const r255 = r * 255;
            const g255 = g * 255;
            const b255 = b * 255;
            const yy = 0.299 * r255 + 0.587 * g255 + 0.114 * b255;
            const cb = 128 - 0.168736 * r255 - 0.331264 * g255 + 0.5 * b255;
            const cr = 128 + 0.5 * r255 - 0.418688 * g255 - 0.081312 * b255;

            const k = evenAmt * sm;
            const nCb = cb + (avgSkinCb - cb) * k;
            const nCr = cr + (avgSkinCr - cr) * k;

            r = (yy + 1.402 * (nCr - 128)) / 255;
            g = (yy - 0.344136 * (nCb - 128) - 0.714136 * (nCr - 128)) / 255;
            b = (yy + 1.772 * (nCb - 128)) / 255;
          }

          // D. Skin Radiance & Rosy/Golden Skin Warmth
          if (skinRadAmt !== 0) {
            const lift = skinRadAmt * 0.22 * sm;
            // Midtone-weighted skin glow (doesn't blow out highlights)
            const curL = 0.299 * r + 0.587 * g + 0.114 * b;
            const midWeight = 4 * curL * (1 - curL);
            const delta = lift * (0.4 + 0.6 * midWeight);
            r += delta;
            g += delta;
            b += delta;
          }

          if (skinWarmAmt !== 0) {
            // Negative = cool rosy-porcelain; Positive = sun-kissed warm golden
            const w = skinWarmAmt * 0.085 * sm;
            if (w > 0) {
              r += w * 0.9;
              g += w * 0.35;
              b -= w * 0.75;
            } else {
              // Rosy pink bright tone
              const cool = -w;
              r += cool * 0.45;
              g -= cool * 0.15;
              b += cool * 0.35;
            }
          }
        }

        // E. Targeted Facial Accents (Under-eye, Eye Clarity, Natural Lips)
        if (hasFace && faceRegions) {
          if (underEyeAmt > 0) {
            const lUnder: RegionOval = {
              cx: faceRegions.leftEye.cx,
              cy: faceRegions.leftEye.cy + faceRegions.leftEye.ry * 1.45,
              rx: faceRegions.leftEye.rx * 1.15,
              ry: faceRegions.leftEye.ry * 0.95,
            };
            const rUnder: RegionOval = {
              cx: faceRegions.rightEye.cx,
              cy: faceRegions.rightEye.cy + faceRegions.rightEye.ry * 1.45,
              rx: faceRegions.rightEye.rx * 1.15,
              ry: faceRegions.rightEye.ry * 0.95,
            };
            const uw = Math.max(ovalWeight(nx, ny, lUnder, 0.55), ovalWeight(nx, ny, rUnder, 0.55));
            if (uw > 0.01) {
              const curL = 0.299 * r + 0.587 * g + 0.114 * b;
              const shadowLift = Math.max(0, 0.75 - curL) * underEyeAmt * 0.26 * uw;
              r += shadowLift * 1.08;
              g += shadowLift * 1.02;
              b += shadowLift * 0.9;
            }
          }

          if (eyeClarityAmt > 0 && fineLuma) {
            const ew = Math.max(
              ovalWeight(nx, ny, faceRegions.leftEye, 0.3),
              ovalWeight(nx, ny, faceRegions.rightEye, 0.3)
            );
            if (ew > 0.01) {
              const detail = (lumaChan[i] - fineLuma[i]) * eyeClarityAmt * 1.6 * ew;
              // Slight sclera brighten + iris micro-contrast
              const curL = 0.299 * r + 0.587 * g + 0.114 * b;
              const bright = curL > 0.42 ? eyeClarityAmt * 0.06 * ew : 0;
              r += detail + bright;
              g += detail + bright;
              b += detail + bright;
            }
          }

          if (lipAmt > 0) {
            const mw = ovalWeight(nx, ny, faceRegions.mouth, 0.35);
            if (mw > 0.01) {
              // Subtle natural rosy-coral tint on lip pigments (redder than surrounding skin)
              const lipSignal = clamp01((r - g - 0.04) * 4.5) * mw * lipAmt;
              if (lipSignal > 0.005) {
                r += lipSignal * 0.07;
                g -= lipSignal * 0.025;
                b -= lipSignal * 0.01;
              }
            }
          }
        } else if (underEyeAmt > 0 && sm > 0.2) {
          // Fallback gentle shadow lift on darker skin tones if no face coords detected
          const curL = 0.299 * r + 0.587 * g + 0.114 * b;
          if (curL < 0.45) {
            const lift = (0.45 - curL) * underEyeAmt * 0.16 * sm;
            r += lift;
            g += lift;
            b += lift;
          }
        }
      }

      // ======================================================
      // STAGE 2: PROFESSIONAL DARKROOM COLOR GRADING
      // ======================================================

      // 1. White Balance (Temperature & Tint)
      if (tempShift !== 0 || tintShift !== 0) {
        r *= 1 + tempShift * 0.16 + tintShift * 0.06;
        g *= 1 - tintShift * 0.12;
        b *= 1 - tempShift * 0.16 + tintShift * 0.06;
      }

      // 2. Exposure with gentle photographic highlight shoulder
      if (color.exposure !== 0) {
        r *= expGain;
        g *= expGain;
        b *= expGain;
        // Soft shoulder above 0.92
        if (r > 0.92) r = 0.92 + (r - 0.92) / (1 + (r - 0.92) * 1.8);
        if (g > 0.92) g = 0.92 + (g - 0.92) / (1 + (g - 0.92) * 1.8);
        if (b > 0.92) b = 0.92 + (b - 0.92) / (1 + (b - 0.92) * 1.8);
      }

      r = clamp01(r);
      g = clamp01(g);
      b = clamp01(b);

      // 3. Tone Zone Adjustments (Highlights, Shadows, Whites, Blacks)
      if (
        highlightsAmt !== 0 ||
        shadowsAmt !== 0 ||
        whitesAmt !== 0 ||
        blacksAmt !== 0
      ) {
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        const shadowMask = (1 - lum) * (1 - lum);
        const highlightMask = lum * lum;
        const blackMask = shadowMask * (1 - lum);
        const whiteMask = highlightMask * lum;

        const delta =
          shadowsAmt * 0.32 * shadowMask +
          highlightsAmt * 0.34 * highlightMask +
          blacksAmt * 0.24 * blackMask +
          whitesAmt * 0.24 * whiteMask;

        r += delta;
        g += delta;
        b += delta;
      }

      // 4. Contrast & Dehaze
      if (color.contrast !== 0) {
        r = (r - 0.5) * contrastFactor + 0.5;
        g = (g - 0.5) * contrastFactor + 0.5;
        b = (b - 0.5) * contrastFactor + 0.5;
      }

      if (dehazeAmt !== 0) {
        const dhContrast = 1 + dehazeAmt * 0.38;
        r = (r - 0.45) * dhContrast + 0.45 - dehazeAmt * 0.04;
        g = (g - 0.45) * dhContrast + 0.45 - dehazeAmt * 0.04;
        b = (b - 0.45) * dhContrast + 0.45 - dehazeAmt * 0.03;
      }

      // 5. Clarity (Midtone Local Contrast) & Unsharp Sharpening
      if (midBlurLuma && clarityAmt !== 0) {
        const curL = 0.299 * r + 0.587 * g + 0.114 * b;
        const midW = 4 * clamp01(curL) * (1 - clamp01(curL));
        const localDiff = (lumaChan[i] - midBlurLuma[i]) * clarityAmt * 0.65 * midW;
        r += localDiff;
        g += localDiff;
        b += localDiff;
      }

      if (fineLuma && sharpAmt > 0) {
        const highDetail = (lumaChan[i] - fineLuma[i]) * sharpAmt * 0.9;
        // Reduce sharpening slightly inside heavily smoothed skin so skin stays velvety
        const skinDamp = skinMask ? 1 - skinMask[i] * smoothAmt * 0.65 : 1;
        const sDelta = highDetail * skinDamp;
        r += sDelta;
        g += sDelta;
        b += sDelta;
      }

      r = clamp01(r);
      g = clamp01(g);
      b = clamp01(b);

      // 6. Tone Curves (Master RGB + Individual R, G, B)
      r = lutR[lutRGB[Math.round(r * 255)]] / 255;
      g = lutG[lutRGB[Math.round(g * 255)]] / 255;
      b = lutB[lutRGB[Math.round(b * 255)]] / 255;

      // 7. 8-Channel HSL Color Mixer
      if (activeHsl) {
        const [hDeg, sVal, lVal] = rgbToHsl(r, g, b);
        if (sVal > 0.02) {
          let dh = 0;
          let ds = 0;
          let dl = 0;
          for (let c = 0; c < HSL_CENTERS.length; c++) {
            const sector = HSL_CENTERS[c];
            const adj = hsl[sector.key];
            if (adj.h === 0 && adj.s === 0 && adj.l === 0) continue;
            const dist = hueDistance(hDeg, sector.center);
            if (dist < sector.width) {
              const t = Math.cos((dist / sector.width) * Math.PI * 0.5);
              const w = t * t;
              dh += adj.h * 0.36 * w;
              ds += (adj.s / 100) * w;
              dl += (adj.l / 100) * 0.32 * w;
            }
          }
          if (dh !== 0 || ds !== 0 || dl !== 0) {
            const newS = clamp01(sVal * (1 + ds));
            const newL = clamp01(lVal + dl * sVal);
            const [nr, ng, nb] = hslToRgb(hDeg + dh, newS, newL);
            r = nr;
            g = ng;
            b = nb;
          }
        }
      }

      // 8. Vibrance (skin-protected smart saturation) & Saturation
      if (vibranceAmt !== 0 || satAmt !== 0 || dehazeAmt > 0) {
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        const maxC = Math.max(r, g, b);
        const minC = Math.min(r, g, b);
        const curSat = maxC - minC;
        const skinProtect = skinMask ? 1 - skinMask[i] * 0.55 : 1;
        const vibGain = vibranceAmt * (1 - curSat) * 0.85 * skinProtect;
        const totalSat = Math.max(0, 1 + satAmt + vibGain + Math.max(0, dehazeAmt) * 0.2);
        r = lum + (r - lum) * totalSat;
        g = lum + (g - lum) * totalSat;
        b = lum + (b - lum) * totalSat;
      }

      // 9. 3-Way Color Grading (Shadows / Midtones / Highlights)
      if (shadowTint || midTint || highTint) {
        const lum = clamp01(0.299 * r + 0.587 * g + 0.114 * b);
        if (shadowTint) {
          const sw = (1 - lum) * (1 - lum) * shadowTintStrength;
          r += shadowTint[0] * sw;
          g += shadowTint[1] * sw;
          b += shadowTint[2] * sw;
        }
        if (midTint) {
          const mw = 4 * lum * (1 - lum) * midTintStrength;
          r += midTint[0] * mw;
          g += midTint[1] * mw;
          b += midTint[2] * mw;
        }
        if (highTint) {
          const hw = lum * lum * highTintStrength;
          r += highTint[0] * hw;
          g += highTint[1] * hw;
          b += highTint[2] * hw;
        }
      }

      // 10. Vignette
      if (vignetteAmt !== 0) {
        const dxVig = (nx - 0.5) * 2;
        const distSq = dxVig * dxVig + dyVig * dyVig;
        const vigMask = clamp01((distSq - 0.35) / 1.45);
        const vigFactor = 1 + vignetteAmt * 0.72 * vigMask * vigMask;
        r *= vigFactor;
        g *= vigFactor;
        b *= vigFactor;
      }

      // 11. Organic Film Grain (deterministic spatial hash — no flicker on slider drag!)
      if (grainAmt > 0) {
        const hash = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
        const noise = (hash - Math.floor(hash) - 0.5) * grainAmt;
        const curL = 0.299 * r + 0.587 * g + 0.114 * b;
        const midGrain = 0.5 + 0.5 * (4 * clamp01(curL) * (1 - clamp01(curL)));
        r += noise * midGrain;
        g += noise * midGrain;
        b += noise * midGrain;
      }

      // Optional Skin Mask Visualization Overlay (ruby red tint showing AI skin detection)
      if (options.showSkinMask && skinMask) {
        const sm = skinMask[i];
        if (sm > 0.05) {
          const overlayAlpha = sm * 0.48;
          r = r * (1 - overlayAlpha) + 0.92 * overlayAlpha;
          g = g * (1 - overlayAlpha) + 0.18 * overlayAlpha;
          b = b * (1 - overlayAlpha) + 0.28 * overlayAlpha;
        }
      }

      const outR = Math.round(clamp255(r * 255));
      const outG = Math.round(clamp255(g * 255));
      const outB = Math.round(clamp255(b * 255));

      dst[idx] = outR;
      dst[idx + 1] = outG;
      dst[idx + 2] = outB;
      dst[idx + 3] = src[idx + 3];

      if (histR && histG && histB && histL) {
        histR[outR]++;
        histG[outG]++;
        histB[outB]++;
        const outL = Math.round(0.299 * outR + 0.587 * outG + 0.114 * outB);
        histL[outL]++;
      }
    }
  }

  if (histR && histG && histB && histL) {
    let maxCount = 1;
    // Skip extreme 0 and 255 clip bins for cleaner visual histogram scaling
    for (let k = 2; k < 254; k++) {
      if (histR[k] > maxCount) maxCount = histR[k];
      if (histG[k] > maxCount) maxCount = histG[k];
      if (histB[k] > maxCount) maxCount = histB[k];
      if (histL[k] > maxCount) maxCount = histL[k];
    }
    return {
      histogram: {r: histR, g: histG, b: histB, luma: histL, maxCount},
    };
  }

  return {};
}

/**
 * Helper to create a compact JPEG data URL (max 768px) for fast Gemini Vision analysis.
 */
export function imageElementToCompactDataUrl(
  img: HTMLImageElement,
  maxDim: number = 768
): string {
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL('image/jpeg', 0.82);
}

/**
 * Render a full-resolution or scaled export image blob using the exact same pipeline.
 */
export async function exportProcessedPhoto(
  img: HTMLImageElement,
  settings: EditSettings,
  faceRegions: FaceRegions | undefined,
  format: 'image/jpeg' | 'image/png' | 'image/webp',
  quality: number,
  maxDimension: number | null
): Promise<Blob> {
  const natW = img.naturalWidth;
  const natH = img.naturalHeight;
  const scale = maxDimension ? Math.min(1, maxDimension / Math.max(natW, natH)) : 1;
  const w = Math.max(1, Math.round(natW * scale));
  const h = Math.max(1, Math.round(natH * scale));

  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = w;
  srcCanvas.height = h;
  const srcCtx = srcCanvas.getContext('2d', {willReadFrequently: true});
  if (!srcCtx) throw new Error('Không thể khởi tạo bộ đệm xuất ảnh.');
  srcCtx.drawImage(img, 0, 0, w, h);

  const srcData = srcCtx.getImageData(0, 0, w, h);
  const outData = srcCtx.createImageData(w, h);

  processPortraitImage(srcData, outData, settings, faceRegions, {
    showSkinMask: false,
    computeHistogram: false,
  });

  srcCtx.putImageData(outData, 0, 0);

  return new Promise((resolve, reject) => {
    srcCanvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Không thể mã hóa tệp ảnh xuất.'));
      },
      format,
      format === 'image/png' ? undefined : quality / 100
    );
  });
}
