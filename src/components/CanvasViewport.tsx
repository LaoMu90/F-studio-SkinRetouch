import React, {useEffect, useRef, useState} from 'react';
import {
  Columns2,
  Copy,
  ClipboardPaste,
  Eye,
  ImagePlus,
  Layers,
  Maximize2,
  Redo2,
  RotateCcw,
  SplitSquareHorizontal,
  Square,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {CompareMode, PhotoItem} from '../types/editor';

interface CanvasViewportProps {
  photo: PhotoItem;
  originalCanvas: HTMLCanvasElement | null;
  processedCanvas: HTMLCanvasElement | null;
  renderVersion: number;
  compareMode: CompareMode;
  onCompareModeChange: (mode: CompareMode) => void;
  holdingBefore: boolean;
  onHoldBeforeChange: (holding: boolean) => void;
  showSkinMask: boolean;
  onToggleSkinMask: () => void;
  canUndo: boolean;
  canRedo: boolean;
  hasCopiedSettings: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onResetPhoto: () => void;
  onCopySettings: () => void;
  onPasteSettings: () => void;
  onSyncAll: () => void;
  onUploadFiles: (files: FileList | File[]) => void;
  isProcessing: boolean;
}

export const CanvasViewport: React.FC<CanvasViewportProps> = ({
  photo,
  originalCanvas,
  processedCanvas,
  renderVersion,
  compareMode,
  onCompareModeChange,
  holdingBefore,
  onHoldBeforeChange,
  showSkinMask,
  onToggleSkinMask,
  canUndo,
  canRedo,
  hasCopiedSettings,
  onUndo,
  onRedo,
  onResetPhoto,
  onCopySettings,
  onPasteSettings,
  onSyncAll,
  onUploadFiles,
  isProcessing,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const beforeDisplayRef = useRef<HTMLCanvasElement | null>(null);
  const afterDisplayRef = useRef<HTMLCanvasElement | null>(null);

  const [splitPos, setSplitPos] = useState(50); // percentage 0..100
  const [isDraggingSplit, setIsDraggingSplit] = useState(false);
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{x: number; y: number}>({x: 0, y: 0});
  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef<{mx: number; my: number; px: number; py: number}>({
    mx: 0,
    my: 0,
    px: 0,
    py: 0,
  });
  const [isDragOver, setIsDragOver] = useState(false);

  // Reset pan when returning to Fit zoom or switching photos
  useEffect(() => {
    setZoom(1);
    setPan({x: 0, y: 0});
  }, [photo.id]);

  // Paint offscreen original & processed canvases onto visible DOM canvases
  useEffect(() => {
    if (beforeDisplayRef.current && originalCanvas) {
      const c = beforeDisplayRef.current;
      if (c.width !== originalCanvas.width || c.height !== originalCanvas.height) {
        c.width = originalCanvas.width;
        c.height = originalCanvas.height;
      }
      const ctx = c.getContext('2d');
      ctx?.drawImage(originalCanvas, 0, 0);
    }

    if (afterDisplayRef.current && processedCanvas) {
      const c = afterDisplayRef.current;
      if (c.width !== processedCanvas.width || c.height !== processedCanvas.height) {
        c.width = processedCanvas.width;
        c.height = processedCanvas.height;
      }
      const ctx = c.getContext('2d');
      ctx?.drawImage(processedCanvas, 0, 0);
    }
  }, [originalCanvas, processedCanvas, renderVersion, compareMode]);

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isDraggingSplit) return;
    if (zoom > 1) {
      setIsPanning(true);
      panStartRef.current = {mx: e.clientX, my: e.clientY, px: pan.x, py: pan.y};
      (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
    }
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isDraggingSplit && stageRef.current) {
      const rect = stageRef.current.getBoundingClientRect();
      const pct = ((e.clientX - rect.left) / rect.width) * 100;
      setSplitPos(Math.max(2, Math.min(98, pct)));
      return;
    }
    if (isPanning) {
      const dx = e.clientX - panStartRef.current.mx;
      const dy = e.clientY - panStartRef.current.my;
      setPan({x: panStartRef.current.px + dx, y: panStartRef.current.py + dy});
    }
  };

  const handleStagePointerUp = () => {
    setIsDraggingSplit(false);
    setIsPanning(false);
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.25 : -0.25;
    setZoom((prev) => {
      const next = Math.max(1, Math.min(3, Number((prev + delta).toFixed(2))));
      if (next === 1) setPan({x: 0, y: 0});
      return next;
    });
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onUploadFiles(e.dataTransfer.files);
    }
  };

  const transformStyle: React.CSSProperties = {
    transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
    transformOrigin: 'center center',
    transition: isPanning ? 'none' : 'transform 160ms cubic-bezier(0.16, 1, 0.3, 1)',
  };

  return (
    <main
      className="flex-1 min-w-0 flex flex-col bg-[#0B0B0D] relative overflow-hidden"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={handleDrop}
    >
      {/* Hidden file uploader */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onUploadFiles(e.target.files);
            e.target.value = '';
          }
        }}
      />

      {/* Compact Studio Workspace Toolbar */}
      <div className="h-11 px-4 border-b border-[#23232A] bg-[#101014] flex items-center justify-between gap-3 shrink-0 overflow-x-auto studio-scroll">
        {/* Left: Upload + History */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#1C1C23] hover:bg-[#272730] border border-[#2C2C35] text-xs font-medium text-[#F4F4F6] transition-colors whitespace-nowrap shrink-0"
          >
            <ImagePlus className="w-3.5 h-3.5 text-[#E5B03B]" />
            <span>Tải ảnh lên</span>
          </button>

          <div className="w-[1px] h-4 bg-[#27272E] mx-1" />

          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            title="Hoàn tác (Ctrl+Z)"
            aria-label="Hoàn tác"
            className="p-1.5 rounded-md text-[#A1A1AE] hover:text-[#F4F4F6] hover:bg-[#1E1E25] disabled:opacity-35 transition-colors"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            title="Làm lại (Ctrl+Y)"
            aria-label="Làm lại"
            className="p-1.5 rounded-md text-[#A1A1AE] hover:text-[#F4F4F6] hover:bg-[#1E1E25] disabled:opacity-35 transition-colors"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onResetPhoto}
            title="Đặt lại toàn bộ thông số về ảnh gốc"
            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-md text-xs text-[#A1A1AE] hover:text-[#F4F4F6] hover:bg-[#1E1E25] transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Đặt lại</span>
          </button>
        </div>

        {/* Center: Compare Mode Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="flex items-center gap-0.5 p-0.5 rounded-md bg-[#0B0B0D] border border-[#23232A]">
            <button
              type="button"
              onClick={() => onCompareModeChange('single')}
              title="Chế độ xem đơn"
              className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11.5px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                compareMode === 'single'
                  ? 'bg-[#23232A] text-[#F4F4F6]'
                  : 'text-[#8E8E9A] hover:text-[#D4D4DC]'
              }`}
            >
              <Square className="w-3 h-3" />
              <span>Đơn</span>
            </button>
            <button
              type="button"
              onClick={() => onCompareModeChange('split')}
              title="So sánh kéo thanh chia đôi (Phím \)"
              className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11.5px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                compareMode === 'split'
                  ? 'bg-[#23232A] text-[#F4F4F6]'
                  : 'text-[#8E8E9A] hover:text-[#D4D4DC]'
              }`}
            >
              <SplitSquareHorizontal className="w-3 h-3" />
              <span>Chia đôi</span>
            </button>
            <button
              type="button"
              onClick={() => onCompareModeChange('side-by-side')}
              title="So sánh song song Trước / Sau"
              className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11.5px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                compareMode === 'side-by-side'
                  ? 'bg-[#23232A] text-[#F4F4F6]'
                  : 'text-[#8E8E9A] hover:text-[#D4D4DC]'
              }`}
            >
              <Columns2 className="w-3 h-3" />
              <span>Song song</span>
            </button>
          </div>

          <button
            type="button"
            onPointerDown={() => onHoldBeforeChange(true)}
            onPointerUp={() => onHoldBeforeChange(false)}
            onPointerLeave={() => onHoldBeforeChange(false)}
            title="Nhấn giữ (hoặc giữ phím Space) để xem nhanh ảnh gốc"
            className={`px-2.5 py-1.5 rounded-md text-[11.5px] font-medium border transition-colors whitespace-nowrap shrink-0 select-none ${
              holdingBefore
                ? 'bg-[#E5B03B] text-[#0B0B0D] border-[#E5B03B]'
                : 'bg-[#16161C] text-[#C8C8D2] border-[#27272E] hover:text-[#F4F4F6]'
            }`}
          >
            Giữ xem gốc
          </button>

          <button
            type="button"
            onClick={onToggleSkinMask}
            title="Bật/tắt lớp phủ nhận diện vùng da AI"
            className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-md text-[11.5px] font-medium border transition-colors whitespace-nowrap shrink-0 ${
              showSkinMask
                ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                : 'bg-[#16161C] text-[#A1A1AE] border-[#27272E] hover:text-[#F4F4F6]'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Mặt nạ da</span>
          </button>
        </div>

        {/* Right: Batch Copy/Paste + Zoom */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onCopySettings}
            title="Sao chép công thức chỉnh sửa ảnh này"
            className="p-1.5 rounded-md text-[#A1A1AE] hover:text-[#F4F4F6] hover:bg-[#1E1E25] transition-colors"
            aria-label="Sao chép thông số"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onPasteSettings}
            disabled={!hasCopiedSettings}
            title="Dán công thức đã sao chép"
            className="p-1.5 rounded-md text-[#A1A1AE] hover:text-[#F4F4F6] hover:bg-[#1E1E25] disabled:opacity-35 transition-colors"
            aria-label="Dán thông số"
          >
            <ClipboardPaste className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onSyncAll}
            title="Đồng bộ thông số sang toàn bộ ảnh trong dự án"
            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-md text-[11.5px] text-[#C8C8D2] hover:text-[#F4F4F6] hover:bg-[#1E1E25] transition-colors whitespace-nowrap shrink-0"
          >
            <Layers className="w-3.5 h-3.5 text-[#E5B03B]" />
            <span>Đồng bộ</span>
          </button>

          <div className="w-[1px] h-4 bg-[#27272E] mx-1" />

          <button
            type="button"
            onClick={() =>
              setZoom((z) => {
                const next = Math.max(1, Number((z - 0.5).toFixed(2)));
                if (next === 1) setPan({x: 0, y: 0});
                return next;
              })
            }
            disabled={zoom <= 1}
            aria-label="Thu nhỏ"
            className="p-1.5 rounded-md text-[#A1A1AE] hover:text-[#F4F4F6] hover:bg-[#1E1E25] disabled:opacity-35 transition-colors"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              if (zoom === 1) {
                setZoom(2);
              } else {
                setZoom(1);
                setPan({x: 0, y: 0});
              }
            }}
            title="Chuyển nhanh giữa Vừa khung và Phóng đại 200% soi lỗ chân lông"
            className="font-mono-num text-[11.5px] text-[#C8C8D2] hover:text-[#F4F4F6] px-1.5 py-1 rounded hover:bg-[#1E1E25] min-w-[46px] text-center"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(3, Number((z + 0.5).toFixed(2))))}
            disabled={zoom >= 3}
            aria-label="Phóng to soi chi tiết da"
            className="p-1.5 rounded-md text-[#A1A1AE] hover:text-[#F4F4F6] hover:bg-[#1E1E25] disabled:opacity-35 transition-colors"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          {zoom > 1 && (
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setPan({x: 0, y: 0});
              }}
              title="Vừa khung hình"
              aria-label="Vừa khung hình"
              className="p-1.5 rounded-md text-[#A1A1AE] hover:text-[#F4F4F6] hover:bg-[#1E1E25] transition-colors"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Main Calibrated Darkroom Canvas Stage */}
      <div
        className={`flex-1 relative flex items-center justify-center p-5 overflow-hidden select-none ${
          zoom > 1 ? (isPanning ? 'cursor-grabbing' : 'cursor-grab') : ''
        }`}
        onWheel={handleWheel}
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerUp={handleStagePointerUp}
        onPointerLeave={handleStagePointerUp}
      >
        {/* Drag-and-drop visual frame */}
        {isDragOver && (
          <div className="pointer-events-none absolute inset-4 z-40 rounded-xl border-2 border-dashed border-[#E5B03B] bg-[#0B0B0D]/80 flex flex-col items-center justify-center gap-2">
            <ImagePlus className="w-8 h-8 text-[#E5B03B]" />
            <p className="text-sm font-semibold text-[#F4F4F6]">
              Thả ảnh chân dung vào đây để mở trong phòng tối
            </p>
          </div>
        )}

        {compareMode === 'side-by-side' ? (
          <div className="w-full h-full grid grid-cols-2 gap-4 items-center justify-items-center max-w-[1160px]">
            {/* Left: Original */}
            <div className="relative w-full h-full flex items-center justify-center overflow-hidden rounded-lg bg-[#08080A] border border-[#23232A]">
              <canvas
                ref={beforeDisplayRef}
                style={transformStyle}
                className="max-w-full max-h-full object-contain block"
              />
              <div className="pointer-events-none absolute bottom-3 left-3 px-2.5 py-1 rounded bg-black/70 text-[11px] font-medium text-[#E4E4EA]">
                Ảnh gốc
              </div>
            </div>

            {/* Right: Retouched */}
            <div className="relative w-full h-full flex items-center justify-center overflow-hidden rounded-lg bg-[#08080A] border border-[#23232A]">
              <canvas
                ref={afterDisplayRef}
                style={transformStyle}
                className="max-w-full max-h-full object-contain block"
              />
              <div className="pointer-events-none absolute bottom-3 right-3 px-2.5 py-1 rounded bg-black/70 text-[11px] font-medium text-[#E5B03B]">
                Sau chỉnh sửa
              </div>
            </div>
          </div>
        ) : (
          <div
            ref={stageRef}
            className="relative max-w-full max-h-full flex items-center justify-center shadow-2xl rounded overflow-hidden"
            style={{
              aspectRatio: `${photo.width} / ${photo.height}`,
              height: '100%',
              maxWidth: '100%',
            }}
          >
            {/* Processed (After) Canvas Layer */}
            <canvas
              ref={afterDisplayRef}
              style={transformStyle}
              className={`w-full h-full object-contain block ${
                holdingBefore ? 'opacity-0' : 'opacity-100'
              }`}
            />

            {/* Original (Before) Canvas Layer — clipped for split wipe or shown full when holdingBefore */}
            <canvas
              ref={beforeDisplayRef}
              style={{
                ...transformStyle,
                clipPath: holdingBefore
                  ? 'inset(0 0 0 0)'
                  : compareMode === 'split'
                    ? `inset(0 ${100 - splitPos}% 0 0)`
                    : 'inset(0 100% 0 0)',
              }}
              className="absolute inset-0 w-full h-full object-contain block pointer-events-none"
            />

            {/* Draggable Split Wipe Handle */}
            {compareMode === 'split' && !holdingBefore && (
              <>
                <div
                  className="absolute top-0 bottom-0 z-20 w-[2px] bg-white/90 shadow-[0_0_8px_rgba(0,0,0,0.8)] cursor-ew-resize"
                  style={{left: `${splitPos}%`}}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    setIsDraggingSplit(true);
                  }}
                >
                  <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-8 h-8 rounded-full bg-[#121216]/95 border border-white/80 shadow-lg flex items-center justify-center text-white text-[10px] font-mono-num">
                    ↔
                  </div>
                </div>

                {/* Measured scrim corner labels */}
                <div className="pointer-events-none absolute top-3 left-3 z-10 px-2.5 py-1 rounded bg-black/70 text-[11px] font-medium text-[#E4E4EA]">
                  Ảnh gốc
                </div>
                <div className="pointer-events-none absolute top-3 right-3 z-10 px-2.5 py-1 rounded bg-black/70 text-[11px] font-medium text-[#E5B03B]">
                  Sau chỉnh sửa
                </div>
              </>
            )}

            {/* Hold-to-Compare Label */}
            {holdingBefore && (
              <div className="pointer-events-none absolute top-3 left-3 z-20 px-2.5 py-1 rounded bg-black/75 text-[11px] font-medium text-[#F4F4F6]">
                Đang xem ảnh gốc
              </div>
            )}
          </div>
        )}

        {/* Quiet processing overlay only if heavy render takes a moment */}
        {isProcessing && (
          <div className="pointer-events-none absolute bottom-4 right-5 px-2.5 py-1 rounded bg-[#141418]/90 border border-[#27272E] text-[11px] text-[#C8C8D2]">
            Đang kết xuất...
          </div>
        )}
      </div>
    </main>
  );
};
