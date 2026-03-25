
import React, { useEffect, useRef } from "react";
import { MikasaMood } from "../types";

export interface MikasaCoreProps {
  status: 'standby' | 'listening' | 'thinking' | 'speaking' | 'observing' | 'attentive';
  mood?: MikasaMood;
  inputAnalyser?: AnalyserNode | null;
  outputAnalyser?: AnalyserNode | null;
  size?: number;
  className?: string;
}

const MikasaCore: React.FC<MikasaCoreProps> = ({
  status,
  mood = 'Friendly',
  inputAnalyser,
  outputAnalyser,
  size = 120,
  className = ""
}) => {

  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d")!;
    let animationFrame: number;
    let angle = 0;

    // ✅ Hi-DPI / TV FIX
    const dpr = window.devicePixelRatio || 1;
    canvas.width = size * 2 * dpr;
    canvas.height = size * 2 * dpr;
    ctx.scale(dpr, dpr);

    const draw = () => {
      animationFrame = requestAnimationFrame(draw);

      const w = size * 2;
      const h = size * 2;
      ctx.clearRect(0, 0, w, h);

      const centerX = w / 2;
      const centerY = h / 2;
      const time = Date.now();

      // ===== AUDIO ANALYSIS =====
      let outVol = 0;
      if (outputAnalyser) {
        const data = new Uint8Array(outputAnalyser.frequencyBinCount);
        outputAnalyser.getByteFrequencyData(data);
        outVol = data.reduce((a, b) => a + b, 0) / data.length;
      }

      let inVol = 0;
      if (inputAnalyser) {
        const data = new Uint8Array(inputAnalyser.frequencyBinCount);
        inputAnalyser.getByteFrequencyData(data);
        inVol = data.reduce((a, b) => a + b, 0) / data.length;
      }

      // ===== BREATHING SCALE =====
      const breathe = Math.sin(time / 1500) * 0.15;
      const scale = 1 + breathe + (outVol / 40) + (inVol / 80);

      // ===== COLOR SYSTEM =====
      let color = "16,163,127";

      if (mood === 'Annoyed' || mood === 'Jealous' || mood === 'Angry') color = "225,29,72";
      else if (mood === 'Caring' || mood === 'Romantic') color = "251,146,60";
      else if (mood === 'Sleepy') color = "99,102,241";
      else if (mood === 'Excited') color = "236,72,153";
      else if (mood === 'Playful') color = "255,215,0";

      if (status === 'thinking') color = "255,255,255";
      else if (status === 'observing' || status === 'attentive') color = "56,189,248";


      // ===== INNER GLOW =====
      const innerGrad = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, size / 4);
      innerGrad.addColorStop(0, `rgba(${color},0.8)`);
      innerGrad.addColorStop(0.5, `rgba(${color},0.2)`);
      innerGrad.addColorStop(1, `rgba(${color},0)`);

      ctx.fillStyle = innerGrad;
      ctx.beginPath();
      ctx.arc(centerX, centerY, (size / 3.5) * scale, 0, Math.PI * 2);
      ctx.fill();

      // ===== JARVIS HOLOGRAM RING =====
      ctx.beginPath();
      ctx.strokeStyle = `rgba(${color},0.15)`;
      ctx.lineWidth = 2;
      ctx.setLineDash([2, 8]);

      const haloRadius =
        (size / 2.2) +
        Math.sin(time / 400) * 6 +
        (status === "listening" ? inVol / 10 : 0);

      ctx.arc(centerX, centerY, haloRadius, angle, angle + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // ===== ORBITAL LAYERS =====
      for (let i = 0; i < 4; i++) {

        const layerScale = 1 + (i * 0.2) * scale;
        const layerAlpha = (status === 'listening' ? 0.6 : 0.4) - (i * 0.1);
        const rotationSpeed = (i % 2 === 0 ? 1 : -1) * (0.01 + (i * 0.005)) + (outVol / 1000);

        ctx.beginPath();
        ctx.strokeStyle = `rgba(${color},${layerAlpha})`;
        ctx.lineWidth = 1.5 + (inVol / 20);
        ctx.setLineDash([10 + i * 5, 20 + i * 10]);

        const r = (size / 3) * layerScale;
        const startAngle = angle * (1 + i * 0.5);
        ctx.arc(centerX, centerY, r, startAngle, startAngle + Math.PI * 1.2);
        ctx.stroke();
      }

      // ===== SPEAKING ENERGY WAVES =====
      if (status === "speaking" || status === "attentive") {
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          const isAttentive = status === 'attentive';
          const waveOpacity = isAttentive ? 0.6 - i * 0.15 : 0.25 - i * 0.07;
          ctx.strokeStyle = `rgba(${color},${waveOpacity})`;
          ctx.lineWidth = isAttentive ? 3 : 2;

          const waveRadius =
            (size / 3) +
            i * (isAttentive ? 30 : 20) +
            Math.sin(time / (isAttentive ? 300 : 200) + i) * (isAttentive ? 15 : outVol / 8);

          ctx.arc(centerX, centerY, waveRadius, 0, Math.PI * 2);
          ctx.stroke();
        }
      }


      // ===== CENTRAL GLOW =====
      const glowGrad = ctx.createRadialGradient(
        centerX,
        centerY,
        0,
        centerX,
        centerY,
        size / 5
      );

      glowGrad.addColorStop(0, `rgba(${color},1)`);
      glowGrad.addColorStop(1, `rgba(${color},0)`);

      ctx.fillStyle = glowGrad;
      ctx.beginPath();
      ctx.arc(centerX, centerY, size / 4, 0, Math.PI * 2);
      ctx.fill();

      // ===== SOUL CORE =====
      ctx.shadowBlur = 30 + (outVol / 2);
      ctx.shadowColor = `rgba(${color},1)`;
      ctx.fillStyle = `rgba(${color},1)`;

      ctx.beginPath();
      ctx.arc(centerX, centerY, (size / 10) * scale, 0, Math.PI * 2);
      ctx.fill();

      ctx.shadowBlur = 0;

      // ===== SPEED CONTROL =====
      let speed = 0.02;

      if (status === "thinking") speed = 0.09;
      else if (status === "speaking") speed = 0.05;
      else if (status === "listening") speed = 0.06 + inVol / 500;
      else if (status === "attentive") speed = 0.12;
      else if (mood === "Excited") speed = 0.05;

      angle += speed;
    };

    draw();
    return () => cancelAnimationFrame(animationFrame);

  }, [status, mood, inputAnalyser, outputAnalyser, size]);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      style={{ width: size, height: size }}
    />
  );
};

export default MikasaCore;
