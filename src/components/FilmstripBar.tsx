import React, {useRef} from 'react';
import {ImagePlus, Layers, Trash2} from 'lucide-react';
import {PhotoItem} from '../types/editor';

interface FilmstripBarProps {
  photos: PhotoItem[];
  activeId: string;
  onSelect: (id: string) => void;
  onUploadFiles: (files: FileList | File[]) => void;
  onRemovePhoto: (id: string) => void;
  onSyncAll: () => void;
}

function isPhotoEdited(photo: PhotoItem): boolean {
  const {retouch, color} = photo.settings;
  return (
    retouch.skinSmoothing > 0 ||
    retouch.blemishRemoval > 0 ||
    retouch.oilControl > 0 ||
    retouch.skinEvenness > 0 ||
    color.exposure !== 0 ||
    color.contrast !== 0 ||
    color.temp !== 0 ||
    photo.settings.activePresetId !== 'original'
  );
}

export const FilmstripBar: React.FC<FilmstripBarProps> = ({
  photos,
  activeId,
  onSelect,
  onUploadFiles,
  onRemovePhoto,
  onSyncAll,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);

  return (
    <section
      aria-label="Dải ảnh dự án"
      className="h-[88px] shrink-0 bg-[#101014] border-t border-[#23232A] px-4 flex items-center justify-between gap-4"
    >
      <input
        ref={inputRef}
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

      {/* Left: Scrollable Portrait Thumbnails */}
      <div className="flex-1 min-w-0 flex items-center gap-2.5 overflow-x-auto studio-scroll py-1.5">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="w-[54px] h-[64px] shrink-0 rounded-md border border-dashed border-[#343440] hover:border-[#E5B03B] bg-[#16161C] hover:bg-[#1C1C24] flex flex-col items-center justify-center gap-1 text-[#9E9EA8] hover:text-[#E5B03B] transition-colors"
          title="Thêm ảnh từ máy tính"
        >
          <ImagePlus className="w-4 h-4" />
          <span className="text-[10px] font-medium">Thêm</span>
        </button>

        {photos.map((photo, index) => {
          const isActive = photo.id === activeId;
          const edited = isPhotoEdited(photo);

          return (
            <div
              key={photo.id}
              className={`group relative h-[64px] w-[54px] shrink-0 rounded-md overflow-hidden border-2 transition-colors ${
                isActive
                  ? 'border-[#E5B03B]'
                  : 'border-[#23232A] hover:border-[#4A4A58]'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelect(photo.id)}
                title={photo.name}
                className="w-full h-full block bg-[#18181E] focus:outline-none"
              >
                <img
                  src={photo.src}
                  alt={photo.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent px-1 py-0.5 flex items-center justify-between">
                  <span className="font-mono-num text-[9.5px] text-white/90">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  {edited && (
                    <span
                      className="text-[9px] font-medium text-[#E5B03B]"
                      title="Đã chỉnh sửa"
                    >
                      ±
                    </span>
                  )}
                </div>
              </button>

              {!photo.isSample && photos.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemovePhoto(photo.id);
                  }}
                  aria-label={`Xóa ảnh ${photo.name}`}
                  className="opacity-0 group-hover:opacity-100 absolute top-0.5 right-0.5 p-0.5 rounded bg-black/75 text-white/80 hover:text-red-400 transition-opacity"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Right: Unboxed Project Summary & Batch Sync Action */}
      <div className="hidden md:flex items-center gap-4 shrink-0 pl-3 border-l border-[#23232A]">
        <div className="text-right">
          <div className="text-xs font-medium text-[#E4E4EA] max-w-[200px] truncate">
            {photos.find((p) => p.id === activeId)?.name}
          </div>
          <div className="text-[11px] text-[#7C7C88] font-mono-num mt-0.5">
            {photos.length} ảnh · Kéo thả để thêm mới
          </div>
        </div>

        <button
          type="button"
          onClick={onSyncAll}
          disabled={photos.length < 2}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1A1A22] hover:bg-[#23232D] border border-[#2C2C36] disabled:opacity-40 text-xs font-medium text-[#F4F4F6] transition-colors whitespace-nowrap shrink-0"
        >
          <Layers className="w-3.5 h-3.5 text-[#E5B03B]" />
          <span>Đồng bộ loạt</span>
        </button>
      </div>
    </section>
  );
};
