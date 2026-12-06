import React, {useState} from 'react';
import {Eye, RotateCcw} from 'lucide-react';
import {
  ColorGradingSettings,
  ColorSettings,
  EditSettings,
  HistogramData,
  HSLColorKey,
  InspectorTab,
  RetouchSettings,
  ToneCurves,
} from '../types/editor';
import {HistogramPanel} from './HistogramPanel';
import {StudioSlider} from './StudioSlider';
import {ToneCurveEditor} from './ToneCurveEditor';

interface RightInspectorProps {
  activeTab: InspectorTab;
  onTabChange: (tab: InspectorTab) => void;
  settings: EditSettings;
  histogram: HistogramData | null;
  photoWidth: number;
  photoHeight: number;
  photoMeta: string;
  showSkinMask: boolean;
  onToggleSkinMask: () => void;
  onUpdateRetouch: (patch: Partial<RetouchSettings>) => void;
  onUpdateColor: (patch: Partial<ColorSettings>) => void;
  onUpdateHsl: (channel: HSLColorKey, patch: Partial<{h: number; s: number; l: number}>) => void;
  onResetHsl: () => void;
  onUpdateGrading: (patch: Partial<ColorGradingSettings>) => void;
  onUpdateCurves: (curves: ToneCurves) => void;
  onCommitHistory: () => void;
}

const HSL_SWATCHES: Array<{key: HSLColorKey; label: string; hex: string}> = [
  {key: 'red', label: 'Đỏ', hex: '#EF4444'},
  {key: 'orange', label: 'Cam (Da)', hex: '#F97316'},
  {key: 'yellow', label: 'Vàng', hex: '#EAB308'},
  {key: 'green', label: 'Lục', hex: '#22C55E'},
  {key: 'aqua', label: 'Lam ngọc', hex: '#06B6D4'},
  {key: 'blue', label: 'Xanh dương', hex: '#3B82F6'},
  {key: 'purple', label: 'Tím', hex: '#A855F7'},
  {key: 'magenta', label: 'Hồng', hex: '#EC4899'},
];

const QUICK_SKIN_MODES: Array<{
  id: string;
  label: string;
  values: Partial<RetouchSettings>;
}> = [
  {
    id: 'off',
    label: 'Tắt',
    values: {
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
  },
  {
    id: 'light',
    label: 'Nhẹ nhàng',
    values: {
      skinSmoothing: 34,
      textureRestore: 78,
      blemishRemoval: 36,
      skinEvenness: 30,
      oilControl: 40,
      skinRadiance: 8,
      underEye: 24,
      eyeClarity: 22,
      lipNatural: 14,
    },
  },
  {
    id: 'studio',
    label: 'Studio',
    values: {
      skinSmoothing: 56,
      textureRestore: 70,
      blemishRemoval: 62,
      skinEvenness: 48,
      oilControl: 64,
      skinRadiance: 14,
      underEye: 36,
      eyeClarity: 34,
      lipNatural: 22,
    },
  },
  {
    id: 'beauty',
    label: 'Cao cấp',
    values: {
      skinSmoothing: 76,
      textureRestore: 62,
      blemishRemoval: 80,
      skinEvenness: 66,
      oilControl: 76,
      skinRadiance: 20,
      underEye: 48,
      eyeClarity: 42,
      lipNatural: 28,
    },
  },
];

export const RightInspector: React.FC<RightInspectorProps> = ({
  activeTab,
  onTabChange,
  settings,
  histogram,
  photoWidth,
  photoHeight,
  photoMeta,
  showSkinMask,
  onToggleSkinMask,
  onUpdateRetouch,
  onUpdateColor,
  onUpdateHsl,
  onResetHsl,
  onUpdateGrading,
  onUpdateCurves,
  onCommitHistory,
}) => {
  const [selectedHsl, setSelectedHsl] = useState<HSLColorKey>('orange');
  const [gradingZone, setGradingZone] = useState<'shadow' | 'midtone' | 'highlight'>('shadow');

  const currentHsl = settings.hsl[selectedHsl];
  const currentHslMeta = HSL_SWATCHES.find((s) => s.key === selectedHsl)!;

  const hasAnyHsl = Object.values(settings.hsl).some(
    (v) => v.h !== 0 || v.s !== 0 || v.l !== 0
  );

  return (
    <aside className="w-[336px] shrink-0 bg-[#121216] border-l border-[#23232A] flex flex-col min-h-0">
      {/* Live RGB Histogram */}
      <HistogramPanel
        histogram={histogram}
        width={photoWidth}
        height={photoHeight}
        metaLabel={photoMeta}
      />

      {/* Inspector Segmented Tab Navigation */}
      <div className="px-4 py-2.5 border-b border-[#23232A]">
        <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#0B0B0D] border border-[#23232A]">
          {(
            [
              {id: 'retouch', label: 'Làm đẹp da'},
              {id: 'color', label: 'Màu sắc'},
              {id: 'advanced', label: 'Chuyên sâu'},
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              className={`py-1.5 px-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTab === tab.id
                  ? 'bg-[#23232A] text-[#F4F4F6]'
                  : 'text-[#8E8E9A] hover:text-[#D4D4DC]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Scrollable Inspector Controls */}
      <div className="flex-1 overflow-y-auto studio-scroll divide-y divide-[#23232A]">
        {activeTab === 'retouch' && (
          <>
            {/* Quick Skin Smoothing Presets */}
            <section className="p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[12.5px] font-semibold text-[#F4F4F6]">
                  Mức độ làm mịn nhanh
                </h3>
                <button
                  type="button"
                  onClick={onToggleSkinMask}
                  className={`inline-flex items-center gap-1.5 px-2 py-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    showSkinMask
                      ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                      : 'text-[#9E9EA8] hover:text-[#F4F4F6] hover:bg-[#1E1E25]'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Vùng da AI</span>
                </button>
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {QUICK_SKIN_MODES.map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => {
                      onUpdateRetouch(mode.values);
                      onCommitHistory();
                    }}
                    className="py-1.5 px-2 rounded-md bg-[#18181E] hover:bg-[#23232C] border border-[#27272E] text-[11.5px] font-medium text-[#D4D4DC] hover:text-[#F4F4F6] transition-colors whitespace-nowrap shrink-0"
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </section>

            {/* Frequency Separation & Skin Surface */}
            <section className="p-4 space-y-1">
              <h3 className="text-[12.5px] font-semibold text-[#F4F4F6] mb-2">
                Tách tần số &amp; Kết cấu da
              </h3>
              <StudioSlider
                label="Làm mịn da (Frequency Separation)"
                value={settings.retouch.skinSmoothing}
                min={0}
                max={100}
                defaultValue={0}
                onChange={(v) => onUpdateRetouch({skinSmoothing: v})}
                onCommit={onCommitHistory}
              />
              <StudioSlider
                label="Giữ chi tiết lỗ chân lông"
                value={settings.retouch.textureRestore}
                min={0}
                max={100}
                defaultValue={65}
                onChange={(v) => onUpdateRetouch({textureRestore: v})}
                onCommit={onCommitHistory}
              />
              <StudioSlider
                label="Xóa mụn &amp; khuyết điểm"
                value={settings.retouch.blemishRemoval}
                min={0}
                max={100}
                defaultValue={0}
                onChange={(v) => onUpdateRetouch({blemishRemoval: v})}
                onCommit={onCommitHistory}
              />
              <StudioSlider
                label="Đều màu da tự nhiên"
                value={settings.retouch.skinEvenness}
                min={0}
                max={100}
                defaultValue={0}
                onChange={(v) => onUpdateRetouch({skinEvenness: v})}
                onCommit={onCommitHistory}
              />
              <StudioSlider
                label="Giảm bóng dầu vùng trán &amp; mũi"
                value={settings.retouch.oilControl}
                min={0}
                max={100}
                defaultValue={0}
                onChange={(v) => onUpdateRetouch({oilControl: v})}
                onCommit={onCommitHistory}
              />
            </section>

            {/* Skin Tone & Radiance */}
            <section className="p-4 space-y-1">
              <h3 className="text-[12.5px] font-semibold text-[#F4F4F6] mb-2">
                Sắc tố &amp; Độ rạng rỡ làn da
              </h3>
              <StudioSlider
                label="Làm sáng da (Radiance)"
                value={settings.retouch.skinRadiance}
                min={-40}
                max={50}
                defaultValue={0}
                onChange={(v) => onUpdateRetouch({skinRadiance: v})}
                onCommit={onCommitHistory}
              />
              <StudioSlider
                label="Tông da trắng hồng / Ấm"
                value={settings.retouch.skinWarmth}
                min={-40}
                max={40}
                defaultValue={0}
                gradientTrack="linear-gradient(90deg, #E8B4C4 0%, #27272E 50%, #D99B5E 100%)"
                onChange={(v) => onUpdateRetouch({skinWarmth: v})}
                onCommit={onCommitHistory}
              />
            </section>

            {/* Facial Detail Accents */}
            <section className="p-4 space-y-1">
              <h3 className="text-[12.5px] font-semibold text-[#F4F4F6] mb-2">
                Chi tiết mắt &amp; môi
              </h3>
              <StudioSlider
                label="Giảm quầng thâm mắt"
                value={settings.retouch.underEye}
                min={0}
                max={100}
                defaultValue={0}
                onChange={(v) => onUpdateRetouch({underEye: v})}
                onCommit={onCommitHistory}
              />
              <StudioSlider
                label="Làm sáng &amp; sắc nét mắt"
                value={settings.retouch.eyeClarity}
                min={0}
                max={100}
                defaultValue={0}
                onChange={(v) => onUpdateRetouch({eyeClarity: v})}
                onCommit={onCommitHistory}
              />
              <StudioSlider
                label="Sắc môi tự nhiên"
                value={settings.retouch.lipNatural}
                min={0}
                max={100}
                defaultValue={0}
                onChange={(v) => onUpdateRetouch({lipNatural: v})}
                onCommit={onCommitHistory}
              />
            </section>
          </>
        )}

        {activeTab === 'color' && (
          <>
            {/* White Balance */}
            <section className="p-4 space-y-1">
              <h3 className="text-[12.5px] font-semibold text-[#F4F4F6] mb-2">
                Cân bằng trắng (White Balance)
              </h3>
              <StudioSlider
                label="Nhiệt độ màu (Temp)"
                value={settings.color.temp}
                min={-100}
                max={100}
                defaultValue={0}
                gradientTrack="linear-gradient(90deg, #3B82F6 0%, #27272E 50%, #F59E0B 100%)"
                onChange={(v) => onUpdateColor({temp: v})}
                onCommit={onCommitHistory}
              />
              <StudioSlider
                label="Sắc thái (Tint)"
                value={settings.color.tint}
                min={-100}
                max={100}
                defaultValue={0}
                gradientTrack="linear-gradient(90deg, #22C55E 0%, #27272E 50%, #EC4899 100%)"
                onChange={(v) => onUpdateColor({tint: v})}
                onCommit={onCommitHistory}
              />
            </section>

            {/* Light / Exposure */}
            <section className="p-4 space-y-1">
              <h3 className="text-[12.5px] font-semibold text-[#F4F4F6] mb-2">
                Ánh sáng &amp; Tương phản
              </h3>
              <StudioSlider
                label="Phơi sáng (Exposure)"
                value={settings.color.exposure}
                min={-2}
                max={2}
                step={0.05}
                defaultValue={0}
                unit=" EV"
                onChange={(v) => onUpdateColor({exposure: v})}
                onCommit={onCommitHistory}
              />
              <StudioSlider
                label="Tương phản (Contrast)"
                value={settings.color.contrast}
                min={-100}
                max={100}
                defaultValue={0}
                onChange={(v) => onUpdateColor({contrast: v})}
                onCommit={onCommitHistory}
              />
              <StudioSlider
                label="Vùng sáng (Highlights)"
                value={settings.color.highlights}
                min={-100}
                max={100}
                defaultValue={0}
                onChange={(v) => onUpdateColor({highlights: v})}
                onCommit={onCommitHistory}
              />
              <StudioSlider
                label="Vùng tối (Shadows)"
                value={settings.color.shadows}
                min={-100}
                max={100}
                defaultValue={0}
                onChange={(v) => onUpdateColor({shadows: v})}
                onCommit={onCommitHistory}
              />
              <StudioSlider
                label="Điểm trắng (Whites)"
                value={settings.color.whites}
                min={-100}
                max={100}
                defaultValue={0}
                onChange={(v) => onUpdateColor({whites: v})}
                onCommit={onCommitHistory}
              />
              <StudioSlider
                label="Điểm đen (Blacks)"
                value={settings.color.blacks}
                min={-100}
                max={100}
                defaultValue={0}
                onChange={(v) => onUpdateColor({blacks: v})}
                onCommit={onCommitHistory}
              />
            </section>

            {/* Presence & Color Intensity */}
            <section className="p-4 space-y-1">
              <h3 className="text-[12.5px] font-semibold text-[#F4F4F6] mb-2">
                Hiện diện &amp; Sắc màu
              </h3>
              <StudioSlider
                label="Độ trong trẻo (Clarity)"
                value={settings.color.clarity}
                min={-100}
                max={100}
                defaultValue={0}
                onChange={(v) => onUpdateColor({clarity: v})}
                onCommit={onCommitHistory}
              />
              <StudioSlider
                label="Khử sương mù (Dehaze)"
                value={settings.color.dehaze}
                min={-50}
                max={50}
                defaultValue={0}
                onChange={(v) => onUpdateColor({dehaze: v})}
                onCommit={onCommitHistory}
              />
              <StudioSlider
                label="Độ rực tự nhiên (Vibrance)"
                value={settings.color.vibrance}
                min={-100}
                max={100}
                defaultValue={0}
                onChange={(v) => onUpdateColor({vibrance: v})}
                onCommit={onCommitHistory}
              />
              <StudioSlider
                label="Độ bão hòa (Saturation)"
                value={settings.color.saturation}
                min={-100}
                max={100}
                defaultValue={0}
                onChange={(v) => onUpdateColor({saturation: v})}
                onCommit={onCommitHistory}
              />
            </section>

            {/* Finishing */}
            <section className="p-4 space-y-1">
              <h3 className="text-[12.5px] font-semibold text-[#F4F4F6] mb-2">
                Hoàn thiện chi tiết
              </h3>
              <StudioSlider
                label="Độ sắc nét (Sharpening)"
                value={settings.color.sharpening}
                min={0}
                max={100}
                defaultValue={0}
                onChange={(v) => onUpdateColor({sharpening: v})}
                onCommit={onCommitHistory}
              />
              <StudioSlider
                label="Hạt phim (Film Grain)"
                value={settings.color.grain}
                min={0}
                max={100}
                defaultValue={0}
                onChange={(v) => onUpdateColor({grain: v})}
                onCommit={onCommitHistory}
              />
              <StudioSlider
                label="Tối bốn góc (Vignette)"
                value={settings.color.vignette}
                min={-100}
                max={100}
                defaultValue={0}
                onChange={(v) => onUpdateColor({vignette: v})}
                onCommit={onCommitHistory}
              />
            </section>
          </>
        )}

        {activeTab === 'advanced' && (
          <>
            {/* Interactive Tone Curve */}
            <section className="p-4 space-y-2.5">
              <h3 className="text-[12.5px] font-semibold text-[#F4F4F6]">
                Đường cong Tone Curve
              </h3>
              <ToneCurveEditor
                curves={settings.curves}
                onChange={onUpdateCurves}
                onCommit={onCommitHistory}
              />
            </section>

            {/* 8-Channel HSL Color Mixer */}
            <section className="p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[12.5px] font-semibold text-[#F4F4F6]">
                  Bộ trộn màu HSL (8 kênh)
                </h3>
                {hasAnyHsl && (
                  <button
                    type="button"
                    onClick={() => {
                      onResetHsl();
                      onCommitHistory();
                    }}
                    title="Đặt lại toàn bộ kênh HSL"
                    className="inline-flex items-center gap-1 text-[11px] text-[#8E8E9A] hover:text-[#F4F4F6] transition-colors"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Đặt lại</span>
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between gap-1.5 py-1">
                {HSL_SWATCHES.map((sw) => {
                  const isSel = selectedHsl === sw.key;
                  const ch = settings.hsl[sw.key];
                  const touched = ch.h !== 0 || ch.s !== 0 || ch.l !== 0;
                  return (
                    <button
                      key={sw.key}
                      type="button"
                      onClick={() => setSelectedHsl(sw.key)}
                      title={sw.label}
                      aria-label={`Chọn kênh màu ${sw.label}`}
                      className={`relative w-7 h-7 rounded-full flex items-center justify-center transition-transform ${
                        isSel
                          ? 'ring-2 ring-[#F4F4F6] ring-offset-2 ring-offset-[#121216] scale-105'
                          : 'hover:scale-105 opacity-80 hover:opacity-100'
                      }`}
                      style={{backgroundColor: sw.hex}}
                    >
                      {touched && (
                        <span className="w-1.5 h-1.5 rounded-full bg-white shadow" />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="text-[11.5px] font-medium text-[#A1A1AE]">
                Kênh đang chọn: <span className="text-[#F4F4F6]">{currentHslMeta.label}</span>
              </div>

              <div className="space-y-1">
                <StudioSlider
                  label="Sắc độ (Hue)"
                  value={currentHsl.h}
                  min={-100}
                  max={100}
                  defaultValue={0}
                  onChange={(v) => onUpdateHsl(selectedHsl, {h: v})}
                  onCommit={onCommitHistory}
                />
                <StudioSlider
                  label="Độ bão hòa (Saturation)"
                  value={currentHsl.s}
                  min={-100}
                  max={100}
                  defaultValue={0}
                  onChange={(v) => onUpdateHsl(selectedHsl, {s: v})}
                  onCommit={onCommitHistory}
                />
                <StudioSlider
                  label="Độ sáng (Luminance)"
                  value={currentHsl.l}
                  min={-100}
                  max={100}
                  defaultValue={0}
                  onChange={(v) => onUpdateHsl(selectedHsl, {l: v})}
                  onCommit={onCommitHistory}
                />
              </div>
            </section>

            {/* 3-Way Color Grading (Shadows / Midtones / Highlights) */}
            <section className="p-4 space-y-3">
              <h3 className="text-[12.5px] font-semibold text-[#F4F4F6]">
                Phân cấp màu (Color Grading)
              </h3>

              <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#0B0B0D] border border-[#23232A]">
                {(
                  [
                    {id: 'shadow', label: 'Vùng tối'},
                    {id: 'midtone', label: 'Trung tính'},
                    {id: 'highlight', label: 'Vùng sáng'},
                  ] as const
                ).map((z) => (
                  <button
                    key={z.id}
                    type="button"
                    onClick={() => setGradingZone(z.id)}
                    className={`py-1.5 px-2 rounded text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                      gradingZone === z.id
                        ? 'bg-[#23232A] text-[#F4F4F6]'
                        : 'text-[#8E8E9A] hover:text-[#D4D4DC]'
                    }`}
                  >
                    {z.label}
                  </button>
                ))}
              </div>

              {gradingZone === 'shadow' && (
                <div className="space-y-1">
                  <StudioSlider
                    label="Tông màu vùng tối (Hue)"
                    value={settings.grading.shadowHue}
                    min={0}
                    max={360}
                    defaultValue={215}
                    unit="°"
                    gradientTrack="linear-gradient(90deg, #ef4444, #eab308, #22c55e, #06b6d4, #3b82f6, #a855f7, #ef4444)"
                    onChange={(v) => onUpdateGrading({shadowHue: v})}
                    onCommit={onCommitHistory}
                  />
                  <StudioSlider
                    label="Cường độ vùng tối"
                    value={settings.grading.shadowSat}
                    min={0}
                    max={100}
                    defaultValue={0}
                    onChange={(v) => onUpdateGrading({shadowSat: v})}
                    onCommit={onCommitHistory}
                  />
                </div>
              )}

              {gradingZone === 'midtone' && (
                <div className="space-y-1">
                  <StudioSlider
                    label="Tông màu trung tính (Hue)"
                    value={settings.grading.midtoneHue}
                    min={0}
                    max={360}
                    defaultValue={35}
                    unit="°"
                    gradientTrack="linear-gradient(90deg, #ef4444, #eab308, #22c55e, #06b6d4, #3b82f6, #a855f7, #ef4444)"
                    onChange={(v) => onUpdateGrading({midtoneHue: v})}
                    onCommit={onCommitHistory}
                  />
                  <StudioSlider
                    label="Cường độ trung tính"
                    value={settings.grading.midtoneSat}
                    min={0}
                    max={100}
                    defaultValue={0}
                    onChange={(v) => onUpdateGrading({midtoneSat: v})}
                    onCommit={onCommitHistory}
                  />
                </div>
              )}

              {gradingZone === 'highlight' && (
                <div className="space-y-1">
                  <StudioSlider
                    label="Tông màu vùng sáng (Hue)"
                    value={settings.grading.highlightHue}
                    min={0}
                    max={360}
                    defaultValue={45}
                    unit="°"
                    gradientTrack="linear-gradient(90deg, #ef4444, #eab308, #22c55e, #06b6d4, #3b82f6, #a855f7, #ef4444)"
                    onChange={(v) => onUpdateGrading({highlightHue: v})}
                    onCommit={onCommitHistory}
                  />
                  <StudioSlider
                    label="Cường độ vùng sáng"
                    value={settings.grading.highlightSat}
                    min={0}
                    max={100}
                    defaultValue={0}
                    onChange={(v) => onUpdateGrading({highlightSat: v})}
                    onCommit={onCommitHistory}
                  />
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </aside>
  );
};
