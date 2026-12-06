import React from 'react';

interface StudioSliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  defaultValue?: number;
  unit?: string;
  gradientTrack?: string;
  onChange: (value: number) => void;
  onCommit?: () => void;
}

export const StudioSlider: React.FC<StudioSliderProps> = ({
  label,
  value,
  min,
  max,
  step = 1,
  defaultValue = 0,
  unit = '',
  gradientTrack,
  onChange,
  onCommit,
}) => {
  const isModified = Math.abs(value - defaultValue) > 0.0001;
  const formatted =
    step < 1
      ? `${value > 0 ? '+' : ''}${value.toFixed(2)}${unit}`
      : `${value > 0 && min < 0 ? '+' : ''}${Math.round(value)}${unit}`;

  const percent = ((value - min) / (max - min)) * 100;
  const zeroPercent = min < 0 ? ((0 - min) / (max - min)) * 100 : 0;

  return (
    <div className="group py-1.5 select-none">
      <div className="flex items-center justify-between gap-2 mb-1">
        <button
          type="button"
          onDoubleClick={() => {
            onChange(defaultValue);
            onCommit?.();
          }}
          title="Nhấp đúp để đặt lại mặc định"
          className="text-[12.5px] font-medium text-[#C8C8D2] group-hover:text-[#F4F4F6] transition-colors text-left truncate"
        >
          {label}
        </button>
        <button
          type="button"
          onClick={() => {
            if (isModified) {
              onChange(defaultValue);
              onCommit?.();
            }
          }}
          title={isModified ? 'Nhấn để đặt lại giá trị gốc' : undefined}
          className={`font-mono-num text-[11.5px] px-1 rounded transition-colors shrink-0 ${
            isModified
              ? 'text-[#E5B03B] hover:bg-[#27272E]'
              : 'text-[#7C7C88]'
          }`}
        >
          {formatted}
        </button>
      </div>

      <div className="relative flex items-center h-[18px]">
        {/* Visual fill bar */}
        <div
          className="pointer-events-none absolute left-0 right-0 h-[3px] rounded-full overflow-hidden bg-[#27272E]"
          style={gradientTrack ? {background: gradientTrack} : undefined}
        >
          {!gradientTrack && (
            <div
              className="absolute top-0 bottom-0 bg-[#E5B03B]/90"
              style={{
                left: `${Math.min(zeroPercent, percent)}%`,
                width: `${Math.abs(percent - zeroPercent)}%`,
              }}
            />
          )}
        </div>

        {/* Center notch for bipolar sliders */}
        {min < 0 && max > 0 && (
          <div
            className="pointer-events-none absolute w-[1px] h-[7px] bg-[#52525E]"
            style={{left: `${zeroPercent}%`}}
          />
        )}

        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          aria-label={label}
          onChange={(e) => onChange(parseFloat(e.target.value))}
          onMouseUp={() => onCommit?.()}
          onTouchEnd={() => onCommit?.()}
          onKeyUp={() => onCommit?.()}
          onDoubleClick={() => {
            onChange(defaultValue);
            onCommit?.();
          }}
          className="studio-slider relative z-10"
        />
      </div>
    </div>
  );
};
