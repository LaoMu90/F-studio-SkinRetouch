import React, {useRef, useState} from 'react';
import {RotateCcw} from 'lucide-react';
import {CurvePoint, ToneCurves} from '../types/editor';

type ChannelKey = keyof ToneCurves;

interface ToneCurveEditorProps {
  curves: ToneCurves;
  onChange: (curves: ToneCurves) => void;
  onCommit: () => void;
}

const CHANNEL_META: Array<{key: ChannelKey; label: string; stroke: string}> = [
  {key: 'rgb', label: 'RGB', stroke: '#F4F4F6'},
  {key: 'r', label: 'Đỏ', stroke: '#F87171'},
  {key: 'g', label: 'Lục', stroke: '#4ADE80'},
  {key: 'b', label: 'Lam', stroke: '#60A5FA'},
];

function buildSvgSmoothPath(points: CurvePoint[], size: number): string {
  const sorted = [...points].sort((a, b) => a.x - b.x);
  if (sorted.length < 2) return '';
  const coords = sorted.map((p) => ({x: p.x * size, y: (1 - p.y) * size}));
  let d = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[Math.max(0, i - 1)];
    const p1 = coords[i];
    const p2 = coords[i + 1];
    const p3 = coords[Math.min(coords.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = Math.max(0, Math.min(size, p1.y + (p2.y - p0.y) / 6));
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = Math.max(0, Math.min(size, p2.y - (p3.y - p1.y) / 6));
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

export const ToneCurveEditor: React.FC<ToneCurveEditorProps> = ({
  curves,
  onChange,
  onCommit,
}) => {
  const [channel, setChannel] = useState<ChannelKey>('rgb');
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const size = 220;
  const activePoints = curves[channel];
  const activeMeta = CHANNEL_META.find((m) => m.key === channel)!;

  const updatePointFromClient = (clientX: number, clientY: number, idx: number) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, 1 - (clientY - rect.top) / rect.height));

    const nextPoints = activePoints.map((pt, i) => {
      if (i !== idx) return pt;
      // Keep endpoints x pinned to 0 and 1, allow interior points to move between neighbors
      if (i === 0) return {x: 0, y: ny};
      if (i === activePoints.length - 1) return {x: 1, y: ny};
      const minX = activePoints[i - 1].x + 0.04;
      const maxX = activePoints[i + 1].x - 0.04;
      return {x: Math.max(minX, Math.min(maxX, nx)), y: ny};
    });

    onChange({...curves, [channel]: nextPoints});
  };

  const resetChannel = () => {
    const defaultPts =
      channel === 'rgb'
        ? [
            {x: 0, y: 0},
            {x: 0.25, y: 0.25},
            {x: 0.5, y: 0.5},
            {x: 0.75, y: 0.75},
            {x: 1, y: 1},
          ]
        : [
            {x: 0, y: 0},
            {x: 0.5, y: 0.5},
            {x: 1, y: 1},
          ];
    onChange({...curves, [channel]: defaultPts});
    onCommit();
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 p-0.5 rounded-md bg-[#0F0F13] border border-[#23232A]">
          {CHANNEL_META.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setChannel(item.key)}
              className={`px-2.5 py-1 text-[11.5px] font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                channel === item.key
                  ? 'bg-[#23232A] text-[#F4F4F6]'
                  : 'text-[#8E8E9A] hover:text-[#D4D4DC]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={resetChannel}
          title="Đặt lại đường cong kênh hiện tại"
          className="p-1.5 text-[#8E8E9A] hover:text-[#F4F4F6] hover:bg-[#23232A] rounded transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="rounded-md border border-[#23232A] bg-[#0F0F13] p-2">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${size} ${size}`}
          className="w-full h-[180px] select-none touch-none cursor-crosshair"
          onPointerMove={(e) => {
            if (dragIndex !== null) {
              updatePointFromClient(e.clientX, e.clientY, dragIndex);
            }
          }}
          onPointerUp={() => {
            if (dragIndex !== null) {
              setDragIndex(null);
              onCommit();
            }
          }}
          onPointerLeave={() => {
            if (dragIndex !== null) {
              setDragIndex(null);
              onCommit();
            }
          }}
        >
          {/* 4x4 darkroom grid */}
          {[0.25, 0.5, 0.75].map((t) => (
            <React.Fragment key={t}>
              <line
                x1={t * size}
                y1={0}
                x2={t * size}
                y2={size}
                stroke="rgba(255,255,255,0.06)"
                strokeWidth={1}
              />
              <line
                x1={0}
                y1={t * size}
                x2={size}
                y2={t * size}
                stroke="rgba(255,255,255,0.06)"
                strokeWidth={1}
              />
            </React.Fragment>
          ))}

          {/* Diagonal baseline */}
          <line
            x1={0}
            y1={size}
            x2={size}
            y2={0}
            stroke="rgba(255,255,255,0.14)"
            strokeDasharray="3 3"
            strokeWidth={1}
          />

          {/* Smooth curve */}
          <path
            d={buildSvgSmoothPath(activePoints, size)}
            fill="none"
            stroke={activeMeta.stroke}
            strokeWidth={2}
          />

          {/* Draggable control nodes */}
          {activePoints.map((pt, idx) => (
            <circle
              key={idx}
              cx={pt.x * size}
              cy={(1 - pt.y) * size}
              r={dragIndex === idx ? 6.5 : 5}
              fill={dragIndex === idx ? '#E5B03B' : '#0F0F13'}
              stroke={activeMeta.stroke}
              strokeWidth={2}
              className="cursor-grab active:cursor-grabbing"
              onPointerDown={(e) => {
                e.stopPropagation();
                (e.target as SVGCircleElement).setPointerCapture(e.pointerId);
                setDragIndex(idx);
              }}
            />
          ))}
        </svg>
        <p className="mt-1.5 text-[11px] text-[#7C7C88]">
          Kéo các điểm neo để định hình độ tương phản vùng tối, trung tính và vùng sáng.
        </p>
      </div>
    </div>
  );
};
