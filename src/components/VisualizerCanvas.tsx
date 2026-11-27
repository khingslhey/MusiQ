import { useEffect, useRef } from 'react';
import { useAudioEngine } from '../audio/AudioEngineContext';
import { useAuth } from '../context/AuthContext';

interface VisualizerCanvasProps {
  height?: number;
  bars?: number;
  gap?: number;
  showPeaks?: boolean;
  className?: string;
}

export function VisualizerCanvas({
  height = 44,
  bars = 36,
  gap = 3,
  showPeaks = true,
  className = '',
}: VisualizerCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const smoothedRef = useRef<Float32Array>(new Float32Array(bars));
  const peaksRef = useRef<Float32Array>(new Float32Array(bars));
  const { isPlaying, getFrequencyData } = useAudioEngine();
  const { settings } = useAuth();
  const enabled = settings.appearance.visualizer;
  const accentSetting = settings.appearance.accentColor;

  useEffect(() => {
    if (smoothedRef.current.length !== bars) {
      smoothedRef.current = new Float32Array(bars);
      peaksRef.current = new Float32Array(bars);
    }
  }, [bars]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !enabled) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const buffer = new Uint8Array(128);
    let rafId = 0;

    const drawFrame = () => {
      const dpr = window.devicePixelRatio || 1;
      const width = canvas.clientWidth || 160;
      if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      if (isPlaying) {
        getFrequencyData(buffer);
      }

      const accent =
        getComputedStyle(document.documentElement).getPropertyValue('--musiq-accent').trim() ||
        accentSetting ||
        '#B7FF45';
      const barWidth = Math.max(2, (width - gap * (bars - 1)) / bars);
      const smoothed = smoothedRef.current;
      const peaks = peaksRef.current;

      let stillAnimating = isPlaying;

      for (let i = 0; i < bars; i++) {
        // Perceptual frequency mapping across the 128 FFT bins (focusing on 20Hz–14kHz musical spectrum)
        const ratio = i / Math.max(1, bars - 1);
        const binIndex = Math.min(
          buffer.length - 1,
          Math.floor(Math.pow(ratio, 1.35) * (buffer.length * 0.72))
        );
        const target = isPlaying ? buffer[binIndex] / 255 : 0.06;

        smoothed[i] = smoothed[i] * 0.42 + target * 0.58;
        if (Math.abs(smoothed[i] - target) > 0.01) {
          stillAnimating = true;
        }

        if (smoothed[i] >= peaks[i]) {
          peaks[i] = smoothed[i];
        } else {
          peaks[i] = Math.max(smoothed[i], peaks[i] - 0.018);
        }

        const val = smoothed[i];
        const barHeight = Math.max(3, val * (height - (showPeaks ? 5 : 2)));
        const x = i * (barWidth + gap);
        const y = height - barHeight;

        ctx.fillStyle = accent;
        ctx.globalAlpha = isPlaying ? 0.38 + val * 0.62 : 0.25;
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barHeight, Math.min(2, barWidth / 2));
        ctx.fill();

        if (showPeaks && isPlaying && peaks[i] > 0.14) {
          const peakY = Math.max(1, height - peaks[i] * (height - 5) - 3);
          ctx.globalAlpha = 0.9;
          ctx.beginPath();
          ctx.roundRect(x, peakY, barWidth, 2, 1);
          ctx.fill();
        }
      }

      ctx.restore();

      if ((isPlaying || stillAnimating) && !prefersReduced) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    drawFrame();
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [accentSetting, bars, enabled, gap, getFrequencyData, height, isPlaying, showPeaks]);

  if (!enabled) return null;

  return <canvas ref={canvasRef} style={{ height }} className={`w-full block ${className}`} aria-hidden="true" />;
}
