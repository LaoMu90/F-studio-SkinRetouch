import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Download} from 'lucide-react';
import {
  applyPresetToSettings,
  createSamplePhotos,
  PRO_PRESETS,
} from './data/presets';
import {
  imageElementToCompactDataUrl,
  processPortraitImage,
} from './engine/imageProcessor';
import {
  cloneSettings,
  ColorGradingSettings,
  ColorSettings,
  CompareMode,
  createDefaultHSL,
  createDefaultSettings,
  EditSettings,
  FaceRegions,
  HistogramData,
  HSLColorKey,
  InspectorTab,
  PhotoItem,
  PresetItem,
  RetouchSettings,
  ToneCurves,
} from './types/editor';
import {CanvasViewport} from './components/CanvasViewport';
import {ExportModal} from './components/ExportModal';
import {FilmstripBar} from './components/FilmstripBar';
import {LeftPresetRail} from './components/LeftPresetRail';
import {RightInspector} from './components/RightInspector';
import {WindowsInstallModal} from './components/WindowsInstallModal';
import {useOnlineStatus, usePWAInstall} from './hooks/usePWAInstall';

interface HistoryEntry {
  stack: EditSettings[];
  index: number;
}

const WORK_PROXY_MAX_DIM = 960;

export default function App() {
  const [photos, setPhotos] = useState<PhotoItem[]>(() => createSamplePhotos());
  const [activeId, setActiveId] = useState<string>(() => createSamplePhotos()[0].id);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('retouch');
  const [compareMode, setCompareMode] = useState<CompareMode>('split');
  const [holdingBefore, setHoldingBefore] = useState(false);
  const [showSkinMask, setShowSkinMask] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [installModalOpen, setInstallModalOpen] = useState(false);

  const {isInstallable, isInstalled, isIOS, install: triggerPWAInstall} = usePWAInstall();
  const isOnline = useOnlineStatus();

  // AI States
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isGrading, setIsGrading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // Copy/Paste & Toast feedback
  const [copiedSettings, setCopiedSettings] = useState<EditSettings | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Per-photo Undo / Redo History
  const [historyMap, setHistoryMap] = useState<Record<string, HistoryEntry>>(() => {
    const initial = createSamplePhotos();
    const map: Record<string, HistoryEntry> = {};
    initial.forEach((p) => {
      map[p.id] = {stack: [cloneSettings(p.settings)], index: 0};
    });
    return map;
  });

  // Image Processing Offscreen Buffers
  const [sourceLoadedVersion, setSourceLoadedVersion] = useState(0);
  const [renderVersion, setRenderVersion] = useState(0);
  const [histogram, setHistogram] = useState<HistogramData | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const loadedImageRef = useRef<HTMLImageElement | null>(null);
  const originalCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const processedCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sourceImageDataRef = useRef<ImageData | null>(null);
  const rafRef = useRef<number | null>(null);

  const activePhoto = useMemo(
    () => photos.find((p) => p.id === activeId) ?? photos[0],
    [photos, activeId]
  );

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  }, []);

  // Load active photo into working proxy canvas (~960px max)
  useEffect(() => {
    let cancelled = false;
    setAiError(null);
    sourceImageDataRef.current = null;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (cancelled) return;
      loadedImageRef.current = img;

      const natW = img.naturalWidth || 896;
      const natH = img.naturalHeight || 1152;

      // Sync exact natural pixel dimensions if different
      setPhotos((prev) =>
        prev.map((p) =>
          p.id === activePhoto.id && (p.width !== natW || p.height !== natH)
            ? {...p, width: natW, height: natH}
            : p
        )
      );

      const scale = Math.min(1, WORK_PROXY_MAX_DIM / Math.max(natW, natH));
      const pw = Math.max(1, Math.round(natW * scale));
      const ph = Math.max(1, Math.round(natH * scale));

      const origCanvas = document.createElement('canvas');
      origCanvas.width = pw;
      origCanvas.height = ph;
      const origCtx = origCanvas.getContext('2d', {willReadFrequently: true});
      if (!origCtx) return;
      origCtx.drawImage(img, 0, 0, pw, ph);

      const procCanvas = document.createElement('canvas');
      procCanvas.width = pw;
      procCanvas.height = ph;

      originalCanvasRef.current = origCanvas;
      processedCanvasRef.current = procCanvas;
      sourceImageDataRef.current = origCtx.getImageData(0, 0, pw, ph);

      setSourceLoadedVersion((v) => v + 1);
    };
    img.src = activePhoto.src;

    return () => {
      cancelled = true;
    };
  }, [activePhoto.id, activePhoto.src]);

  // Run frequency-separation skin retouching & color grading whenever settings or source image change
  useEffect(() => {
    const srcData = sourceImageDataRef.current;
    const procCanvas = processedCanvasRef.current;
    if (!srcData || !procCanvas) return;

    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
    }

    setIsProcessing(true);
    rafRef.current = requestAnimationFrame(() => {
      const ctx = procCanvas.getContext('2d');
      if (!ctx) return;
      const targetData = ctx.createImageData(srcData.width, srcData.height);

      const result = processPortraitImage(
        srcData,
        targetData,
        activePhoto.settings,
        activePhoto.faceRegions,
        {
          showSkinMask,
          computeHistogram: true,
        }
      );

      ctx.putImageData(targetData, 0, 0);
      if (result.histogram) {
        setHistogram(result.histogram);
      }
      setRenderVersion((v) => v + 1);
      setIsProcessing(false);
    });

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [activePhoto.settings, activePhoto.faceRegions, showSkinMask, sourceLoadedVersion]);

  // Update active photo settings in place
  const mutateActiveSettings = useCallback(
    (updater: (prev: EditSettings) => EditSettings) => {
      setPhotos((prev) =>
        prev.map((p) => (p.id === activeId ? {...p, settings: updater(p.settings)} : p))
      );
    },
    [activeId]
  );

  // Push current settings snapshot into Undo/Redo stack
  const commitHistory = useCallback(
    (explicitSettings?: EditSettings) => {
      setHistoryMap((prev) => {
        const currentPhoto = photos.find((p) => p.id === activeId);
        const snap = cloneSettings(explicitSettings ?? currentPhoto?.settings ?? createDefaultSettings());
        const existing = prev[activeId] ?? {stack: [snap], index: 0};
        const trimmed = existing.stack.slice(0, existing.index + 1);
        const last = trimmed[trimmed.length - 1];
        if (last && JSON.stringify(last) === JSON.stringify(snap)) {
          return prev;
        }
        const nextStack = [...trimmed, snap].slice(-30);
        return {
          ...prev,
          [activeId]: {stack: nextStack, index: nextStack.length - 1},
        };
      });
    },
    [activeId, photos]
  );

  const activeHistory = historyMap[activeId];
  const canUndo = Boolean(activeHistory && activeHistory.index > 0);
  const canRedo = Boolean(activeHistory && activeHistory.index < activeHistory.stack.length - 1);

  const handleUndo = useCallback(() => {
    if (!canUndo || !activeHistory) return;
    const nextIdx = activeHistory.index - 1;
    const snap = cloneSettings(activeHistory.stack[nextIdx]);
    setHistoryMap((prev) => ({
      ...prev,
      [activeId]: {...activeHistory, index: nextIdx},
    }));
    setPhotos((prev) => prev.map((p) => (p.id === activeId ? {...p, settings: snap} : p)));
  }, [activeId, activeHistory, canUndo]);

  const handleRedo = useCallback(() => {
    if (!canRedo || !activeHistory) return;
    const nextIdx = activeHistory.index + 1;
    const snap = cloneSettings(activeHistory.stack[nextIdx]);
    setHistoryMap((prev) => ({
      ...prev,
      [activeId]: {...activeHistory, index: nextIdx},
    }));
    setPhotos((prev) => prev.map((p) => (p.id === activeId ? {...p, settings: snap} : p)));
  }, [activeId, activeHistory, canRedo]);

  // Global darkroom keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        if (inInput) return;
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        if (inInput) return;
        e.preventDefault();
        handleRedo();
        return;
      }
      if (e.code === 'Space' && !inInput) {
        e.preventDefault();
        setHoldingBefore(true);
      }
      if (e.key === '\\' && !inInput) {
        e.preventDefault();
        setCompareMode((m) => (m === 'split' ? 'single' : 'split'));
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setHoldingBefore(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [handleUndo, handleRedo]);

  // Handlers for inspector controls
  const handleUpdateRetouch = (patch: Partial<RetouchSettings>) => {
    mutateActiveSettings((prev) => ({
      ...prev,
      retouch: {...prev.retouch, ...patch},
    }));
  };

  const handleUpdateColor = (patch: Partial<ColorSettings>) => {
    mutateActiveSettings((prev) => ({
      ...prev,
      color: {...prev.color, ...patch},
    }));
  };

  const handleUpdateHsl = (
    channel: HSLColorKey,
    patch: Partial<{h: number; s: number; l: number}>
  ) => {
    mutateActiveSettings((prev) => ({
      ...prev,
      hsl: {
        ...prev.hsl,
        [channel]: {...prev.hsl[channel], ...patch},
      },
    }));
  };

  const handleResetHsl = () => {
    mutateActiveSettings((prev) => ({
      ...prev,
      hsl: createDefaultHSL(),
    }));
  };

  const handleUpdateGrading = (patch: Partial<ColorGradingSettings>) => {
    mutateActiveSettings((prev) => ({
      ...prev,
      grading: {...prev.grading, ...patch},
    }));
  };

  const handleUpdateCurves = (curves: ToneCurves) => {
    mutateActiveSettings((prev) => ({
      ...prev,
      curves,
    }));
  };

  const handleSelectPreset = (preset: PresetItem) => {
    const next = applyPresetToSettings(activePhoto.settings, preset, 100, true);
    setPhotos((prev) => prev.map((p) => (p.id === activeId ? {...p, settings: next} : p)));
    commitHistory(next);
    showToast(`Đã áp dụng bộ màu "${preset.name}".`);
  };

  const handlePresetIntensityChange = (intensity: number) => {
    const preset = PRO_PRESETS.find((p) => p.id === activePhoto.settings.activePresetId);
    if (!preset) return;
    const next = applyPresetToSettings(activePhoto.settings, preset, intensity, true);
    setPhotos((prev) => prev.map((p) => (p.id === activeId ? {...p, settings: next} : p)));
  };

  const handleResetPhoto = () => {
    const def = createDefaultSettings();
    setPhotos((prev) =>
      prev.map((p) => (p.id === activeId ? {...p, settings: def, aiSummary: undefined} : p))
    );
    commitHistory(def);
    showToast('Đã đặt lại toàn bộ thông số về ảnh gốc.');
  };

  const handleCopySettings = () => {
    setCopiedSettings(cloneSettings(activePhoto.settings));
    showToast('Đã sao chép công thức làm mịn da & chỉnh màu.');
  };

  const handlePasteSettings = () => {
    if (!copiedSettings) return;
    const next = cloneSettings(copiedSettings);
    setPhotos((prev) => prev.map((p) => (p.id === activeId ? {...p, settings: next} : p)));
    commitHistory(next);
    showToast('Đã dán công thức chỉnh sửa vào ảnh hiện tại.');
  };

  const handleSyncAll = () => {
    if (photos.length < 2) return;
    const sourceSnap = cloneSettings(activePhoto.settings);
    setPhotos((prev) =>
      prev.map((p) => (p.id === activeId ? p : {...p, settings: cloneSettings(sourceSnap)}))
    );
    setHistoryMap((prev) => {
      const next = {...prev};
      photos.forEach((p) => {
        if (p.id === activeId) return;
        const entry = next[p.id] ?? {stack: [], index: -1};
        const stack = [...entry.stack.slice(0, entry.index + 1), cloneSettings(sourceSnap)].slice(
          -30
        );
        next[p.id] = {stack, index: stack.length - 1};
      });
      return next;
    });
    showToast(`Đã đồng bộ công thức sang toàn bộ ${photos.length} ảnh trong dự án.`);
  };

  const handleUploadFiles = (files: FileList | File[]) => {
    const fileArr = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (fileArr.length === 0) return;

    const created: PhotoItem[] = fileArr.map((file, idx) => {
      const url = URL.createObjectURL(file);
      const cleanName = file.name.replace(/\.[^/.]+$/, '');
      return {
        id: `upload-${Date.now()}-${idx}`,
        name: cleanName || `Ảnh tải lên ${idx + 1}`,
        src: url,
        width: 1200,
        height: 1600,
        metaLabel: `${(file.size / (1024 * 1024)).toFixed(1)} MB · sRGB`,
        isSample: false,
        settings: createDefaultSettings(),
      };
    });

    setPhotos((prev) => [...prev, ...created]);
    setHistoryMap((prev) => {
      const next = {...prev};
      created.forEach((p) => {
        next[p.id] = {stack: [cloneSettings(p.settings)], index: 0};
      });
      return next;
    });
    setActiveId(created[0].id);
    showToast(`Đã thêm ${created.length} ảnh mới vào phòng tối.`);
  };

  const handleRemovePhoto = (id: string) => {
    setPhotos((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target && !target.isSample) {
        URL.revokeObjectURL(target.src);
      }
      const next = prev.filter((p) => p.id !== id);
      if (activeId === id && next.length > 0) {
        setActiveId(next[0].id);
      }
      return next;
    });
  };

  // Server-side Gemini Vision AI Auto Retouch
  const handleRunAiRetouch = async (styleMode: 'natural' | 'studio' | 'editorial') => {
    const img = loadedImageRef.current;
    if (!img) return;

    setIsAnalyzing(true);
    setAiError(null);

    try {
      const imageDataUrl = imageElementToCompactDataUrl(img, 768);
      const res = await fetch('/api/ai/analyze', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({imageDataUrl, styleMode}),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Không thể phân tích ảnh lúc này.');
      }

      const next = cloneSettings(activePhoto.settings);
      if (data.retouch) {
        next.retouch = {
          skinSmoothing: Math.max(0, Math.min(100, Math.round(data.retouch.skinSmoothing ?? 50))),
          textureRestore: Math.max(0, Math.min(100, Math.round(data.retouch.textureRestore ?? 68))),
          blemishRemoval: Math.max(0, Math.min(100, Math.round(data.retouch.blemishRemoval ?? 48))),
          skinEvenness: Math.max(0, Math.min(100, Math.round(data.retouch.skinEvenness ?? 44))),
          oilControl: Math.max(0, Math.min(100, Math.round(data.retouch.oilControl ?? 50))),
          skinRadiance: Math.max(-40, Math.min(50, Math.round(data.retouch.skinRadiance ?? 10))),
          skinWarmth: Math.max(-40, Math.min(40, Math.round(data.retouch.skinWarmth ?? 0))),
          underEye: Math.max(0, Math.min(100, Math.round(data.retouch.underEye ?? 32))),
          eyeClarity: Math.max(0, Math.min(100, Math.round(data.retouch.eyeClarity ?? 30))),
          lipNatural: Math.max(0, Math.min(100, Math.round(data.retouch.lipNatural ?? 18))),
        };
      }
      if (data.color) {
        next.color = {
          ...next.color,
          temp: Math.max(-100, Math.min(100, Math.round(data.color.temp ?? 0))),
          tint: Math.max(-100, Math.min(100, Math.round(data.color.tint ?? 0))),
          exposure: Number(
            Math.max(-2, Math.min(2, Number(data.color.exposure ?? 0))).toFixed(2)
          ),
          contrast: Math.max(-100, Math.min(100, Math.round(data.color.contrast ?? 0))),
          highlights: Math.max(-100, Math.min(100, Math.round(data.color.highlights ?? 0))),
          shadows: Math.max(-100, Math.min(100, Math.round(data.color.shadows ?? 0))),
          whites: Math.max(-100, Math.min(100, Math.round(data.color.whites ?? 0))),
          blacks: Math.max(-100, Math.min(100, Math.round(data.color.blacks ?? 0))),
          clarity: Math.max(-100, Math.min(100, Math.round(data.color.clarity ?? 0))),
          dehaze: Math.max(-50, Math.min(50, Math.round(data.color.dehaze ?? 0))),
          vibrance: Math.max(-100, Math.min(100, Math.round(data.color.vibrance ?? 0))),
          saturation: Math.max(-100, Math.min(100, Math.round(data.color.saturation ?? 0))),
          sharpening: Math.max(0, Math.min(100, Math.round(data.color.sharpening ?? 18))),
          vignette: Math.max(-100, Math.min(100, Math.round(data.color.vignette ?? 0))),
        };
      }
      next.activePresetId = 'original';

      const detectedRegions: FaceRegions | undefined =
        data.hasFace && data.faceRegions
          ? {hasFace: true, ...data.faceRegions}
          : activePhoto.faceRegions;

      setPhotos((prev) =>
        prev.map((p) =>
          p.id === activeId
            ? {
                ...p,
                settings: next,
                faceRegions: detectedRegions,
                aiSummary: data.summary || 'Đã hoàn tất phân tích da và cân bằng màu sắc AI.',
              }
            : p
        )
      );
      commitHistory(next);
      setCompareMode('split');
      showToast('Hoàn tất tự động làm mịn da & chỉnh màu AI.');
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : 'Không thể kết nối dịch vụ phân tích AI.'
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Server-side Gemini Vision AI Natural-Language Color Grading
  const handleRunAiGrade = async (prompt: string) => {
    const img = loadedImageRef.current;
    if (!img) return;

    setIsGrading(true);
    setAiError(null);

    try {
      const imageDataUrl = imageElementToCompactDataUrl(img, 768);
      const res = await fetch('/api/ai/grade', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({imageDataUrl, prompt}),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Không thể tạo công thức màu AI.');
      }

      const next = cloneSettings(activePhoto.settings);
      if (data.color) {
        next.color = {
          ...next.color,
          temp: Math.max(-100, Math.min(100, Math.round(data.color.temp ?? 0))),
          tint: Math.max(-100, Math.min(100, Math.round(data.color.tint ?? 0))),
          exposure: Number(
            Math.max(-2, Math.min(2, Number(data.color.exposure ?? 0))).toFixed(2)
          ),
          contrast: Math.max(-100, Math.min(100, Math.round(data.color.contrast ?? 0))),
          highlights: Math.max(-100, Math.min(100, Math.round(data.color.highlights ?? 0))),
          shadows: Math.max(-100, Math.min(100, Math.round(data.color.shadows ?? 0))),
          whites: Math.max(-100, Math.min(100, Math.round(data.color.whites ?? 0))),
          blacks: Math.max(-100, Math.min(100, Math.round(data.color.blacks ?? 0))),
          clarity: Math.max(-100, Math.min(100, Math.round(data.color.clarity ?? 0))),
          dehaze: Math.max(-50, Math.min(50, Math.round(data.color.dehaze ?? 0))),
          vibrance: Math.max(-100, Math.min(100, Math.round(data.color.vibrance ?? 0))),
          saturation: Math.max(-100, Math.min(100, Math.round(data.color.saturation ?? 0))),
          grain: Math.max(0, Math.min(100, Math.round(data.color.grain ?? 0))),
          vignette: Math.max(-100, Math.min(100, Math.round(data.color.vignette ?? 0))),
        };
      }
      if (data.grading) {
        next.grading = {
          shadowHue: Math.max(0, Math.min(360, Math.round(data.grading.shadowHue ?? 215))),
          shadowSat: Math.max(0, Math.min(100, Math.round(data.grading.shadowSat ?? 0))),
          midtoneHue: Math.max(0, Math.min(360, Math.round(data.grading.midtoneHue ?? 35))),
          midtoneSat: Math.max(0, Math.min(100, Math.round(data.grading.midtoneSat ?? 0))),
          highlightHue: Math.max(0, Math.min(360, Math.round(data.grading.highlightHue ?? 45))),
          highlightSat: Math.max(0, Math.min(100, Math.round(data.grading.highlightSat ?? 0))),
        };
      }
      if (data.hslFocus) {
        next.hsl = createDefaultHSL();
        (['orange', 'green', 'blue'] as const).forEach((ch) => {
          const item = data.hslFocus[ch];
          if (item) {
            next.hsl[ch] = {
              h: Math.max(-100, Math.min(100, Math.round(item.h ?? 0))),
              s: Math.max(-100, Math.min(100, Math.round(item.s ?? 0))),
              l: Math.max(-100, Math.min(100, Math.round(item.l ?? 0))),
            };
          }
        });
      }
      next.activePresetId = 'original';

      setPhotos((prev) =>
        prev.map((p) =>
          p.id === activeId
            ? {
                ...p,
                settings: next,
                aiSummary: `${data.presetName ? `${data.presetName}: ` : ''}${data.summary || ''}`,
              }
            : p
        )
      );
      commitHistory(next);
      setInspectorTab('color');
      showToast(`Đã áp dụng công thức màu "${data.presetName || 'AI Color Grade'}".`);
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : 'Không thể tạo công thức màu lúc này.'
      );
    } finally {
      setIsGrading(false);
    }
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#0B0B0D] text-[#F4F4F6]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="h-[52px] shrink-0 px-6 bg-[#101014] border-b border-[#23232A] flex items-center justify-between gap-8">
        {/* Zone 1: Single-element brand wordmark */}
        <a
          href="#top"
          onClick={(e) => e.preventDefault()}
          className="text-[17px] font-bold tracking-tight text-[#F4F4F6] whitespace-nowrap shrink-0"
        >
          F-studio
        </a>

        {/* Zone 2: 5 clean single-line navigation links */}
        <nav
          aria-label="Khu vực chỉnh sửa"
          className="hidden md:flex items-center gap-7 text-[13px] font-medium"
        >
          <button
            type="button"
            onClick={() => setInspectorTab('retouch')}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              inspectorTab === 'retouch'
                ? 'border-[#E5B03B] text-[#F4F4F6]'
                : 'border-transparent text-[#8E8E9A] hover:text-[#F4F4F6]'
            }`}
          >
            Làm mịn da
          </button>
          <button
            type="button"
            onClick={() => setInspectorTab('color')}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              inspectorTab === 'color'
                ? 'border-[#E5B03B] text-[#F4F4F6]'
                : 'border-transparent text-[#8E8E9A] hover:text-[#F4F4F6]'
            }`}
          >
            Chỉnh màu
          </button>
          <button
            type="button"
            onClick={() => setInspectorTab('advanced')}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              inspectorTab === 'advanced'
                ? 'border-[#E5B03B] text-[#F4F4F6]'
                : 'border-transparent text-[#8E8E9A] hover:text-[#F4F4F6]'
            }`}
          >
            HSL &amp; Curve
          </button>
          <button
            type="button"
            onClick={() => setCompareMode((m) => (m === 'split' ? 'side-by-side' : 'split'))}
            className="py-1 border-b-2 border-transparent text-[#8E8E9A] hover:text-[#F4F4F6] transition-colors whitespace-nowrap shrink-0"
          >
            So sánh
          </button>
          <button
            type="button"
            onClick={() => setInstallModalOpen(true)}
            className="py-1 border-b-2 border-transparent text-[#E5B03B] hover:text-[#EEBF55] transition-colors whitespace-nowrap shrink-0"
          >
            Cài đặt Win 11
          </button>
        </nav>

        {/* Zone 3: 1 primary CTA button */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => setExportOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#E5B03B] hover:bg-[#EEBF55] text-[#0B0B0D] text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>Xuất ảnh</span>
          </button>
        </div>
      </header>

      {/* Main 3-Column Darkroom Studio Workspace */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        <LeftPresetRail
          settings={activePhoto.settings}
          aiSummary={activePhoto.aiSummary}
          isAnalyzing={isAnalyzing}
          isGrading={isGrading}
          aiError={aiError}
          onRunAiRetouch={handleRunAiRetouch}
          onRunAiGrade={handleRunAiGrade}
          onSelectPreset={handleSelectPreset}
          onPresetIntensityChange={handlePresetIntensityChange}
          onCommitHistory={() => commitHistory()}
        />

        <CanvasViewport
          photo={activePhoto}
          originalCanvas={originalCanvasRef.current}
          processedCanvas={processedCanvasRef.current}
          renderVersion={renderVersion}
          compareMode={compareMode}
          onCompareModeChange={setCompareMode}
          holdingBefore={holdingBefore}
          onHoldBeforeChange={setHoldingBefore}
          showSkinMask={showSkinMask}
          onToggleSkinMask={() => setShowSkinMask((v) => !v)}
          canUndo={canUndo}
          canRedo={canRedo}
          hasCopiedSettings={copiedSettings !== null}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onResetPhoto={handleResetPhoto}
          onCopySettings={handleCopySettings}
          onPasteSettings={handlePasteSettings}
          onSyncAll={handleSyncAll}
          onUploadFiles={handleUploadFiles}
          isProcessing={isProcessing}
        />

        <RightInspector
          activeTab={inspectorTab}
          onTabChange={setInspectorTab}
          settings={activePhoto.settings}
          histogram={histogram}
          photoWidth={activePhoto.width}
          photoHeight={activePhoto.height}
          photoMeta={activePhoto.metaLabel}
          showSkinMask={showSkinMask}
          onToggleSkinMask={() => setShowSkinMask((v) => !v)}
          onUpdateRetouch={handleUpdateRetouch}
          onUpdateColor={handleUpdateColor}
          onUpdateHsl={handleUpdateHsl}
          onResetHsl={handleResetHsl}
          onUpdateGrading={handleUpdateGrading}
          onUpdateCurves={handleUpdateCurves}
          onCommitHistory={() => commitHistory()}
        />
      </div>

      {/* Bottom Project Filmstrip */}
      <FilmstripBar
        photos={photos}
        activeId={activePhoto.id}
        onSelect={setActiveId}
        onUploadFiles={handleUploadFiles}
        onRemovePhoto={handleRemovePhoto}
        onSyncAll={handleSyncAll}
      />

      {/* Full-Resolution Export Modal */}
      <ExportModal
        isOpen={exportOpen}
        onClose={() => setExportOpen(false)}
        activePhoto={activePhoto}
        allPhotos={photos}
        onExportComplete={(msg) => showToast(msg)}
      />

      {/* Windows 11 Installation & Desktop Packaging Modal */}
      <WindowsInstallModal
        isOpen={installModalOpen}
        onClose={() => setInstallModalOpen(false)}
        isInstallable={isInstallable}
        isInstalled={isInstalled}
        isIOS={isIOS}
        onTriggerPWAInstall={triggerPWAInstall}
        onNotify={(msg) => showToast(msg)}
      />

      {/* Offline Mode Notice */}
      {!isOnline && (
        <div
          role="status"
          className="fixed bottom-24 left-4 z-50 px-3.5 py-2 rounded-lg bg-[#272013] border border-[#E5B03B]/40 text-xs font-medium text-[#F4D992] shadow-lg"
        >
          Chế độ ngoại tuyến — Làm mịn da &amp; chỉnh màu vẫn hoạt động bình thường.
        </div>
      )}

      {/* Quiet Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg bg-[#1C1C24] border border-[#343440] text-xs font-medium text-[#F4F4F6] shadow-xl"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
