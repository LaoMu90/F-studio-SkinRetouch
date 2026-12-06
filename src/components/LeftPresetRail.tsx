import React, {useState} from 'react';
import {Loader2, SendHorizontal, Wand2} from 'lucide-react';
import {PRO_PRESETS} from '../data/presets';
import {EditSettings, PresetItem} from '../types/editor';
import {StudioSlider} from './StudioSlider';

interface LeftPresetRailProps {
  settings: EditSettings;
  aiSummary?: string;
  isAnalyzing: boolean;
  isGrading: boolean;
  aiError: string | null;
  onRunAiRetouch: (styleMode: 'natural' | 'studio' | 'editorial') => void;
  onRunAiGrade: (prompt: string) => void;
  onSelectPreset: (preset: PresetItem) => void;
  onPresetIntensityChange: (intensity: number) => void;
  onCommitHistory: () => void;
}

const GRADE_PROMPTS = [
  'Hàn Quốc trong trẻo, da trắng hồng',
  'Film Kodak Portra 400 ấm áp',
  'Tạp chí thời trang tương phản sâu',
  'Ngoại cảnh dịu mát kiểu Nhật',
];

export const LeftPresetRail: React.FC<LeftPresetRailProps> = ({
  settings,
  aiSummary,
  isAnalyzing,
  isGrading,
  aiError,
  onRunAiRetouch,
  onRunAiGrade,
  onSelectPreset,
  onPresetIntensityChange,
  onCommitHistory,
}) => {
  const [aiStyle, setAiStyle] = useState<'natural' | 'studio' | 'editorial'>('studio');
  const [gradePrompt, setGradePrompt] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'studio' | 'film' | 'editorial'>(
    'all'
  );

  const filteredPresets =
    categoryFilter === 'all'
      ? PRO_PRESETS
      : PRO_PRESETS.filter((p) => p.category === categoryFilter || p.id === 'original');

  const handleGradeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!gradePrompt.trim() || isGrading) return;
    onRunAiGrade(gradePrompt.trim());
  };

  return (
    <aside className="w-[272px] shrink-0 bg-[#121216] border-r border-[#23232A] flex flex-col min-h-0">
      <div className="flex-1 overflow-y-auto studio-scroll divide-y divide-[#23232A]">
        {/* Section 1: AI Auto Portrait Retouch */}
        <section className="p-4 space-y-3">
          <div>
            <h2 className="text-[13px] font-semibold text-[#F4F4F6]">Tự động Làm đẹp AI</h2>
            <p className="text-[11.5px] text-[#8E8E9A] mt-0.5 leading-relaxed">
              Phân tích vùng da, bảo vệ mắt &amp; môi và tự động tối ưu ánh sáng.
            </p>
          </div>

          {/* Interactive mode segmented selector */}
          <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#0B0B0D] border border-[#23232A]">
            {(
              [
                {id: 'natural', label: 'Tự nhiên'},
                {id: 'studio', label: 'Studio'},
                {id: 'editorial', label: 'Tạp chí'},
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setAiStyle(m.id)}
                className={`py-1.5 px-2 rounded-md text-[11.5px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  aiStyle === m.id
                    ? 'bg-[#23232A] text-[#F4F4F6]'
                    : 'text-[#8E8E9A] hover:text-[#D4D4DC]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onRunAiRetouch(aiStyle)}
            disabled={isAnalyzing || isGrading}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#E5B03B] hover:bg-[#EEBF55] disabled:opacity-60 text-[#0B0B0D] text-[12.5px] font-semibold transition-colors whitespace-nowrap"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                <span>Đang phân tích khuôn mặt...</span>
              </>
            ) : (
              <>
                <Wand2 className="w-4 h-4 shrink-0" />
                <span>Tự động chỉnh ảnh AI</span>
              </>
            )}
          </button>

          {aiError && (
            <div className="rounded-lg border border-red-900/60 bg-red-950/35 px-3 py-2 text-[11.5px] text-red-300 leading-relaxed">
              {aiError}
            </div>
          )}

          {aiSummary && !aiError && (
            <div className="rounded-lg border border-[#27272E] bg-[#18181E] px-3 py-2.5">
              <div className="text-[11px] font-medium text-[#E5B03B] mb-1">
                Phân tích từ AI Studio
              </div>
              <p className="text-[11.5px] text-[#C8C8D2] leading-relaxed">{aiSummary}</p>
            </div>
          )}
        </section>

        {/* Section 2: Natural-Language AI Color Grading */}
        <section className="p-4 space-y-2.5">
          <div>
            <h2 className="text-[13px] font-semibold text-[#F4F4F6]">Chỉnh màu theo mô tả AI</h2>
            <p className="text-[11.5px] text-[#8E8E9A] mt-0.5">
              Nhập tông màu mong muốn để tạo công thức HSL &amp; ánh sáng riêng.
            </p>
          </div>

          <form onSubmit={handleGradeSubmit} className="space-y-2">
            <div className="flex items-center gap-1.5 rounded-lg border border-[#27272E] bg-[#0B0B0D] px-2.5 py-1.5 focus-within:border-[#E5B03B] transition-colors">
              <input
                type="text"
                value={gradePrompt}
                onChange={(e) => setGradePrompt(e.target.value)}
                placeholder="VD: Tone phim Nhật trong trẻo..."
                className="flex-1 bg-transparent text-xs text-[#F4F4F6] placeholder:text-[#686875] focus:outline-none min-w-0"
              />
              <button
                type="submit"
                disabled={isGrading || isAnalyzing || !gradePrompt.trim()}
                aria-label="Áp dụng chỉnh màu AI"
                className="p-1.5 rounded-md text-[#E5B03B] hover:bg-[#23232A] disabled:opacity-40 transition-colors shrink-0"
              >
                {isGrading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <SendHorizontal className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </form>

          <div className="space-y-1">
            {GRADE_PROMPTS.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                disabled={isGrading || isAnalyzing}
                onClick={() => {
                  setGradePrompt(suggestion);
                  onRunAiGrade(suggestion);
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-md text-[11.5px] text-[#9E9EA8] hover:text-[#F4F4F6] hover:bg-[#1C1C22] transition-colors truncate"
              >
                {suggestion}
              </button>
            ))}
          </div>
        </section>

        {/* Section 3: Curated Professional Color Presets / LUTs */}
        <section className="p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[13px] font-semibold text-[#F4F4F6]">Bộ màu Preset Studio</h2>
            <span className="text-[11px] text-[#7C7C88] font-mono-num">
              {filteredPresets.length} mẫu
            </span>
          </div>

          <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#0B0B0D] border border-[#23232A]">
            {(
              [
                {id: 'all', label: 'Tất cả'},
                {id: 'studio', label: 'Studio'},
                {id: 'film', label: 'Film'},
                {id: 'editorial', label: 'Tạp chí'},
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategoryFilter(tab.id)}
                className={`flex-1 py-1 px-1.5 rounded text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  categoryFilter === tab.id
                    ? 'bg-[#23232A] text-[#F4F4F6]'
                    : 'text-[#8E8E9A] hover:text-[#D4D4DC]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {settings.activePresetId !== 'original' && (
            <div className="pt-0.5">
              <StudioSlider
                label="Cường độ Preset"
                value={settings.presetIntensity}
                min={0}
                max={100}
                defaultValue={100}
                unit="%"
                onChange={onPresetIntensityChange}
                onCommit={onCommitHistory}
              />
            </div>
          )}

          <div className="space-y-1.5">
            {filteredPresets.map((preset) => {
              const isActive = settings.activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onSelectPreset(preset)}
                  className={`w-full flex items-center gap-3 p-2.5 rounded-lg border text-left transition-colors ${
                    isActive
                      ? 'bg-[#1D1D24] border-[#E5B03B]'
                      : 'bg-[#15151A] border-[#23232A] hover:border-[#3A3A46] hover:bg-[#191920]'
                  }`}
                >
                  {/* 3-tone photographic LUT swatch */}
                  <div className="w-9 h-9 rounded-md overflow-hidden shrink-0 border border-white/10 flex flex-col">
                    <div className="flex-1" style={{backgroundColor: preset.swatchColors[0]}} />
                    <div className="flex-1" style={{backgroundColor: preset.swatchColors[1]}} />
                    <div className="flex-1" style={{backgroundColor: preset.swatchColors[2]}} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div
                      className={`text-[12.5px] font-medium truncate ${
                        isActive ? 'text-[#E5B03B]' : 'text-[#F4F4F6]'
                      }`}
                    >
                      {preset.name}
                    </div>
                    <div className="text-[11px] text-[#8E8E9A] truncate mt-0.5">
                      {preset.subtitle}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </aside>
  );
};
