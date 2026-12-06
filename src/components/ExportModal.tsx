import React, {useState} from 'react';
import {Download, Loader2, X} from 'lucide-react';
import {PhotoItem} from '../types/editor';
import {exportProcessedPhoto} from '../engine/imageProcessor';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  activePhoto: PhotoItem;
  allPhotos: PhotoItem[];
  onExportComplete: (message: string) => void;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Không thể tải ảnh nguồn để xuất.'));
    img.src = src;
  });
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2500);
}

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  onClose,
  activePhoto,
  allPhotos,
  onExportComplete,
}) => {
  const [scope, setScope] = useState<'current' | 'all'>('current');
  const [format, setFormat] = useState<'image/jpeg' | 'image/png' | 'image/webp'>('image/jpeg');
  const [quality, setQuality] = useState<number>(94);
  const [resolution, setResolution] = useState<'original' | '2400' | '1600'>('original');
  const [isExporting, setIsExporting] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const ext = format === 'image/png' ? 'png' : format === 'image/webp' ? 'webp' : 'jpg';
  const maxDim = resolution === 'original' ? null : Number(resolution);

  const handleExport = async () => {
    setIsExporting(true);
    setErrorMsg(null);
    const targets = scope === 'all' ? allPhotos : [activePhoto];

    try {
      for (let i = 0; i < targets.length; i++) {
        const item = targets[i];
        setProgressText(`Đang kết xuất (${i + 1}/${targets.length}): ${item.name}`);
        const img = await loadImageElement(item.src);
        const blob = await exportProcessedPhoto(
          img,
          item.settings,
          item.faceRegions,
          format,
          quality,
          maxDim
        );
        const safeName = item.name
          .toLowerCase()
          .replace(/[^a-z0-9\u00C0-\u024F\u1E00-\u1EFF]+/gi, '-')
          .replace(/(^-|-$)/g, '');
        triggerBlobDownload(blob, `${safeName || 'f-studio'}-retouched.${ext}`);
        // Small gap for multi-download browser stability
        if (targets.length > 1) {
          await new Promise((r) => setTimeout(r, 260));
        }
      }

      onExportComplete(
        targets.length > 1
          ? `Đã xuất thành công ${targets.length} ảnh chất lượng cao.`
          : `Đã xuất ảnh "${activePhoto.name}" thành công.`
      );
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Có lỗi xảy ra trong quá trình xuất ảnh.'
      );
    } finally {
      setIsExporting(false);
      setProgressText('');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
    >
      <div className="w-full max-w-md rounded-xl bg-[#141418] border border-[#27272E] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#23232A]">
          <h2 id="export-modal-title" className="text-[15px] font-semibold text-[#F4F4F6]">
            Xuất ảnh hoàn thiện
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={isExporting}
            className="p-1.5 rounded-md text-[#8E8E9A] hover:text-[#F4F4F6] hover:bg-[#23232A] transition-colors"
            aria-label="Đóng hộp thoại xuất ảnh"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Scope */}
          <div className="space-y-2">
            <label className="block text-xs font-medium text-[#A1A1AE]">Phạm vi xuất</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setScope('current')}
                className={`px-3 py-2.5 rounded-lg text-xs font-medium border transition-colors text-left ${
                  scope === 'current'
                    ? 'bg-[#23232A] border-[#E5B03B] text-[#F4F4F6]'
                    : 'bg-[#0F0F13] border-[#23232A] text-[#9E9EA8] hover:text-[#F4F4F6]'
                }`}
              >
                <div className="font-semibold">Ảnh hiện tại</div>
                <div className="text-[11px] text-[#8E8E9A] truncate mt-0.5">{activePhoto.name}</div>
              </button>
              <button
                type="button"
                onClick={() => setScope('all')}
                className={`px-3 py-2.5 rounded-lg text-xs font-medium border transition-colors text-left ${
                  scope === 'all'
                    ? 'bg-[#23232A] border-[#E5B03B] text-[#F4F4F6]'
                    : 'bg-[#0F0F13] border-[#23232A] text-[#9E9EA8] hover:text-[#F4F4F6]'
                }`}
              >
                <div className="font-semibold">Xuất hàng loạt</div>
                <div className="text-[11px] text-[#8E8E9A] mt-0.5">
                  Tất cả {allPhotos.length} ảnh trong dự án
                </div>
              </button>
            </div>
          </div>

          {/* Format */}
          <div className="space-y-2">
            <label className="block text-xs font-medium text-[#A1A1AE]">Định dạng tệp</label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  {id: 'image/jpeg', label: 'JPEG', note: 'Chuẩn in & web'},
                  {id: 'image/png', label: 'PNG', note: 'Không nén 100%'},
                  {id: 'image/webp', label: 'WebP', note: 'Nhẹ, sắc nét'},
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFormat(opt.id)}
                  className={`px-3 py-2 rounded-lg text-left border transition-colors ${
                    format === opt.id
                      ? 'bg-[#23232A] border-[#E5B03B] text-[#F4F4F6]'
                      : 'bg-[#0F0F13] border-[#23232A] text-[#9E9EA8] hover:text-[#F4F4F6]'
                  }`}
                >
                  <div className="text-xs font-semibold">{opt.label}</div>
                  <div className="text-[10.5px] text-[#7C7C88]">{opt.note}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Quality */}
          {format !== 'image/png' && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#A1A1AE]">Chất lượng nén</span>
                <span className="font-mono-num text-[#E5B03B]">{quality}%</span>
              </div>
              <input
                type="range"
                min={70}
                max={100}
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
                className="studio-slider"
              />
            </div>
          )}

          {/* Resolution */}
          <div className="space-y-2">
            <label className="block text-xs font-medium text-[#A1A1AE]">Độ phân giải</label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  {id: 'original', label: 'Gốc 100%'},
                  {id: '2400', label: '2400 px'},
                  {id: '1600', label: '1600 px'},
                ] as const
              ).map((resOpt) => (
                <button
                  key={resOpt.id}
                  type="button"
                  onClick={() => setResolution(resOpt.id)}
                  className={`px-3 py-2 rounded-lg text-xs font-medium border transition-colors ${
                    resolution === resOpt.id
                      ? 'bg-[#23232A] border-[#E5B03B] text-[#F4F4F6]'
                      : 'bg-[#0F0F13] border-[#23232A] text-[#9E9EA8] hover:text-[#F4F4F6]'
                  }`}
                >
                  {resOpt.label}
                </button>
              ))}
            </div>
          </div>

          {errorMsg && (
            <p className="text-xs text-red-400 bg-red-950/40 border border-red-900/60 rounded-lg px-3 py-2">
              {errorMsg}
            </p>
          )}

          {isExporting && progressText && (
            <div className="flex items-center gap-2 text-xs text-[#E5B03B]">
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              <span className="truncate">{progressText}</span>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 px-5 py-4 border-t border-[#23232A] bg-[#101014]">
          <button
            type="button"
            onClick={onClose}
            disabled={isExporting}
            className="px-4 py-2 text-xs font-medium text-[#C8C8D2] hover:text-[#F4F4F6] hover:bg-[#23232A] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={handleExport}
            disabled={isExporting}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#0B0B0D] bg-[#E5B03B] hover:bg-[#EEBF55] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {isExporting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            {scope === 'all' ? `Tải xuống ${allPhotos.length} ảnh` : 'Tải ảnh xuống'}
          </button>
        </div>
      </div>
    </div>
  );
};
