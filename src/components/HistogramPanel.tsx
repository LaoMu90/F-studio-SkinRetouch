import React, {useEffect, useRef} from 'react';
import {HistogramData} from '../types/editor';

interface HistogramPanelProps {
  histogram: HistogramData | null;
  width: number;
  height: number;
  metaLabel: string;
}

export const HistogramPanel: React.FC<HistogramPanelProps> = ({
  histogram,
  width,
  height,
  metaLabel,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const cw = 300;
    const ch = 76;
    canvas.width = cw * dpr;
    canvas.height = ch * dpr;
    ctx.scale(dpr, dpr);

    // Clear darkroom background
    ctx.fillStyle = '#0F0F13';
    ctx.fillRect(0, 0, cw, ch);

    // Subtle zone grid lines (Blacks / Shadows / Exposure / Highlights / Whites)
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      const gx = (cw / 4) * i;
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, ch);
      ctx.stroke();
    }

    if (!histogram || histogram.maxCount <= 0) return;

    const drawChannel = (bins: Uint32Array, fill: string, stroke: string) => {
      ctx.beginPath();
      ctx.moveTo(0, ch);
      for (let i = 0; i < 256; i++) {
        const x = (i / 255) * cw;
        const ratio = Math.min(1, bins[i] / histogram.maxCount);
        // Gentle sqrt compression so midtone shape is readable
        const y = ch - Math.pow(ratio, 0.72) * (ch - 6);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(cw, ch);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1;
      ctx.stroke();
    };

    ctx.globalCompositeOperation = 'screen';
    drawChannel(histogram.r, 'rgba(239, 68, 68, 0.34)', 'rgba(248, 113, 113, 0.75)');
    drawChannel(histogram.g, 'rgba(34, 197, 94, 0.34)', 'rgba(74, 222, 128, 0.75)');
    drawChannel(histogram.b, 'rgba(59, 130, 246, 0.34)', 'rgba(96, 165, 250, 0.75)');
    ctx.globalCompositeOperation = 'source-over';
    drawChannel(histogram.luma, 'rgba(244, 244, 246, 0.14)', 'rgba(244, 244, 246, 0.48)');
  }, [histogram]);

  return (
    <div className="px-4 pt-3 pb-3 border-b border-[#23232A]">
      <div className="rounded-md overflow-hidden border border-[#23232A] bg-[#0F0F13]">
        <canvas
          ref={canvasRef}
          className="w-full h-[76px] block"
          aria-label="Biểu đồ ánh sáng RGB trực tiếp"
        />
      </div>
      <div className="mt-2 flex items-center justify-between text-[11px] text-[#8E8E9A] font-mono-num">
        <span className="truncate">
          {width} × {height} px
        </span>
        <span aria-hidden="true" className="mx-1.5 text-[#3F3F4B]">
          ·
        </span>
        <span className="truncate">{metaLabel}</span>
      </div>
    </div>
  );
};
