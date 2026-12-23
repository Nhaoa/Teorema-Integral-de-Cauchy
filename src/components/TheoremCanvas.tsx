import React, { useEffect, useRef, useState } from 'react';
import { Complex, abs } from '../math/complex';
import {
  ContourConfig,
  ContourIntegralResult,
  PointRelation,
  evaluateContourPoint,
} from '../math/contour';

interface TheoremCanvasProps {
  contour: ContourConfig;
  pole: Complex | null;
  poleRelation: PointRelation | 'none';
  integralResult: ContourIntegralResult;
  isPlaying: boolean;
  speed: number;
  resetCounter: number;
  onMoveContour: (center: Complex) => void;
  onMovePole: (pole: Complex) => void;
}

const VIEW_RANGE = 2.8;

export const TheoremCanvas: React.FC<TheoremCanvasProps> = ({
  contour,
  pole,
  poleRelation,
  integralResult,
  isPlaying,
  speed,
  resetCounter,
  onMoveContour,
  onMovePole,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const progressRef = useRef<number>(0);
  const breathRef = useRef<number>(0);
  const dragModeRef = useRef<'none' | 'pole' | 'contour'>('none');
  const dragOffsetRef = useRef<Complex>({ re: 0, im: 0 });
  const [cursorStyle, setCursorStyle] = useState<'default' | 'grab' | 'grabbing'>('default');

  // Keep latest props in refs so the RAF loop never tears down
  const propsRef = useRef({
    contour,
    pole,
    poleRelation,
    integralResult,
    isPlaying,
    speed,
  });
  propsRef.current = {
    contour,
    pole,
    poleRelation,
    integralResult,
    isPlaying,
    speed,
  };

  useEffect(() => {
    progressRef.current = 0;
  }, [resetCounter]);

  const getPlaneTransform = (width: number, height: number) => {
    // Center the main complex plane slightly left on wide viewports so the bottom-right cumulative inset never obscures the origin
    const scale = Math.min(width, height) / (2 * VIEW_RANGE);
    const originX = width * 0.48;
    const originY = height * 0.52;
    return {
      scale,
      originX,
      originY,
      toScreen: (z: Complex) => ({
        x: originX + z.re * scale,
        y: originY - z.im * scale,
      }),
      toComplex: (sx: number, sy: number): Complex => ({
        re: (sx - originX) / scale,
        im: (originY - sy) / scale,
      }),
    };
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const renderFrame = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const {
        contour: cfg,
        pole: currentPole,
        poleRelation: rel,
        integralResult: intRes,
        isPlaying: playing,
        speed: spd,
      } = propsRef.current;

      if (playing && !prefersReducedMotion) {
        progressRef.current = (progressRef.current + dt * 0.22 * spd) % 1;
        breathRef.current += dt * 1.4;
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(300, Math.round(rect.width));
      const height = Math.max(300, Math.round(rect.height));

      if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      // Pure white stage background
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);

      const tf = getPlaneTransform(width, height);

      // 1. Subtle coordinate grid
      ctx.strokeStyle = '#F1F5F9';
      ctx.lineWidth = 1;
      for (let g = -3; g <= 3; g += 0.5) {
        const p1 = tf.toScreen({ re: g, im: -4 });
        const p2 = tf.toScreen({ re: g, im: 4 });
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();

        const q1 = tf.toScreen({ re: -4, im: g });
        const q2 = tf.toScreen({ re: 4, im: g });
        ctx.beginPath();
        ctx.moveTo(q1.x, q1.y);
        ctx.lineTo(q2.x, q2.y);
        ctx.stroke();
      }

      // 2. Simply connected domain D (mint-teal organic region matching reference)
      const pulse = prefersReducedMotion ? 0 : Math.sin(breathRef.current) * 0.035;
      const domainRx = Math.max(cfg.radius * 1.65, 1.55) + pulse;
      const domainRy = Math.max(cfg.radius * 1.32, 1.25) - pulse * 0.6;
      const domainCx = cfg.center.re;
      const domainCy = cfg.center.im;

      ctx.beginPath();
      const domainSteps = 120;
      for (let i = 0; i <= domainSteps; i++) {
        const a = (i / domainSteps) * 2 * Math.PI;
        const wobble =
          1 + 0.11 * Math.sin(2 * a + 0.5) + 0.07 * Math.cos(3 * a - 0.8);
        const pt = tf.toScreen({
          re: domainCx + domainRx * wobble * Math.cos(a),
          im: domainCy + domainRy * wobble * Math.sin(a),
        });
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.closePath();
      ctx.fillStyle = rel === 'inside' ? 'rgba(255, 244, 235, 0.85)' : 'rgba(214, 245, 238, 0.72)';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = rel === 'inside' ? '#EA580C' : '#0F8A72';
      ctx.stroke();

      // Label D inside domain
      const labelDPos = tf.toScreen({
        re: domainCx - domainRx * 0.78,
        im: domainCy + domainRy * 0.65,
      });
      ctx.font = 'italic 700 24px Fraunces, Georgia, serif';
      ctx.fillStyle = rel === 'inside' ? '#C2410C' : '#0F766E';
      ctx.fillText('D', labelDPos.x, labelDPos.y);

      // 3. Coordinate axes Re(z) and Im(z)
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 2;

      // Real axis
      ctx.beginPath();
      ctx.moveTo(28, tf.originY);
      ctx.lineTo(width - 28, tf.originY);
      ctx.stroke();
      // Arrowhead Re(z)
      ctx.beginPath();
      ctx.moveTo(width - 24, tf.originY);
      ctx.lineTo(width - 36, tf.originY - 6);
      ctx.lineTo(width - 36, tf.originY + 6);
      ctx.closePath();
      ctx.fillStyle = '#1E293B';
      ctx.fill();

      // Imaginary axis
      ctx.beginPath();
      ctx.moveTo(tf.originX, height - 24);
      ctx.lineTo(tf.originX, 28);
      ctx.stroke();
      // Arrowhead Im(z)
      ctx.beginPath();
      ctx.moveTo(tf.originX, 24);
      ctx.lineTo(tf.originX - 6, 36);
      ctx.lineTo(tf.originX + 6, 36);
      ctx.closePath();
      ctx.fill();

      // Axis ticks & unit labels
      ctx.font = '600 13px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#64748B';
      for (let tick = -2; tick <= 2; tick++) {
        if (tick === 0) continue;
        const px = tf.toScreen({ re: tick, im: 0 });
        ctx.beginPath();
        ctx.moveTo(px.x, tf.originY - 4);
        ctx.lineTo(px.x, tf.originY + 4);
        ctx.strokeStyle = '#64748B';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillText(String(tick), px.x - 5, tf.originY + 20);

        const py = tf.toScreen({ re: 0, im: tick });
        ctx.beginPath();
        ctx.moveTo(tf.originX - 4, py.y);
        ctx.lineTo(tf.originX + 4, py.y);
        ctx.stroke();
        ctx.fillText(`${tick}i`, tf.originX + 10, py.y + 4);
      }

      // Axis titles
      ctx.font = '600 18px Fraunces, Georgia, serif';
      ctx.fillStyle = '#0F172A';
      ctx.fillText('Re(z)', width - 76, tf.originY - 12);
      ctx.fillText('Im(z)', tf.originX + 14, 38);

      // 4. Closed contour C (vibrant cobalt blue)
      const contourSamples = 200;
      const contourScreenPts: { x: number; y: number }[] = [];
      ctx.beginPath();
      for (let i = 0; i <= contourSamples; i++) {
        const t = (i / contourSamples) * 2 * Math.PI;
        const cp = evaluateContourPoint(cfg, t);
        const sp = tf.toScreen(cp.z);
        contourScreenPts.push(sp);
        if (i === 0) ctx.moveTo(sp.x, sp.y);
        else ctx.lineTo(sp.x, sp.y);
      }
      ctx.closePath();
      ctx.fillStyle =
        rel === 'inside'
          ? 'rgba(234, 88, 12, 0.08)'
          : 'rgba(29, 78, 216, 0.07)';
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#0B3D91';
      ctx.stroke();

      // Animated tracer wake along C from 0 to progress
      const currentT = progressRef.current * 2 * Math.PI;
      const wakeSteps = Math.max(2, Math.floor(progressRef.current * contourSamples));
      ctx.beginPath();
      for (let i = 0; i <= wakeSteps; i++) {
        const sp = contourScreenPts[i];
        if (i === 0) ctx.moveTo(sp.x, sp.y);
        else ctx.lineTo(sp.x, sp.y);
      }
      ctx.lineWidth = 5;
      ctx.strokeStyle = rel === 'inside' ? '#EA580C' : '#1D4ED8';
      ctx.stroke();

      // Orientation arrows along contour C
      const arrowFractions = [0.25, 0.75];
      for (const frac of arrowFractions) {
        const pt = evaluateContourPoint(cfg, frac * 2 * Math.PI);
        const sp = tf.toScreen(pt.z);
        const angle = Math.atan2(-pt.dz.im, pt.dz.re);
        ctx.save();
        ctx.translate(sp.x, sp.y);
        ctx.rotate(angle);
        ctx.beginPath();
        ctx.moveTo(10, 0);
        ctx.lineTo(-7, -7);
        ctx.lineTo(-4, 0);
        ctx.lineTo(-7, 7);
        ctx.closePath();
        ctx.fillStyle = '#0B3D91';
        ctx.fill();
        ctx.restore();
      }

      // Label C near top-right of contour
      const labelCPt = evaluateContourPoint(cfg, Math.PI * 0.28);
      const labelCScreen = tf.toScreen(labelCPt.z);
      ctx.font = 'italic 700 24px Fraunces, Georgia, serif';
      ctx.fillStyle = '#0B3D91';
      ctx.fillText('C', labelCScreen.x + 12, labelCScreen.y - 10);

      // Center handle (subtle crosshair so users know they can drag contour C)
      const centerScreen = tf.toScreen(cfg.center);
      ctx.beginPath();
      ctx.arc(centerScreen.x, centerScreen.y, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(11, 61, 145, 0.35)';
      ctx.fill();

      // Text inside contour matching the reference diagram (offset cleanly from Re(z) axis)
      if (cfg.radius >= 0.75) {
        const statusPhrase =
          rel === 'inside'
            ? 'Singularidade em C'
            : rel === 'boundary'
              ? 'Polo sobre C'
              : 'f(z) holomorfa em D';
        ctx.font = '600 16px "Plus Jakarta Sans", sans-serif';
        const labelW = ctx.measureText(statusPhrase).width + 18;
        const labelY =
          currentPole &&
          abs({ re: currentPole.re - cfg.center.re, im: currentPole.im - cfg.center.im }) < 0.4
            ? centerScreen.y + 42
            : centerScreen.y - 26;

        ctx.fillStyle = 'rgba(255, 255, 255, 0.86)';
        ctx.beginPath();
        ctx.roundRect(centerScreen.x - labelW / 2, labelY - 17, labelW, 25, 6);
        ctx.fill();

        ctx.fillStyle = rel === 'inside' ? '#9A3412' : '#0F172A';
        ctx.textAlign = 'center';
        ctx.fillText(statusPhrase, centerScreen.x, labelY);
        ctx.textAlign = 'left';
      }

      // 5. Singularity pole z0 (draggable burnt orange point)
      if (currentPole) {
        const poleScreen = tf.toScreen(currentPole);
        const haloRadius = rel === 'inside' ? 18 + Math.sin(breathRef.current * 2.5) * 3 : 14;

        ctx.beginPath();
        ctx.arc(poleScreen.x, poleScreen.y, haloRadius, 0, Math.PI * 2);
        ctx.fillStyle =
          rel === 'inside'
            ? 'rgba(217, 93, 0, 0.22)'
            : 'rgba(100, 116, 139, 0.16)';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(poleScreen.x, poleScreen.y, 9, 0, Math.PI * 2);
        ctx.fillStyle = rel === 'inside' ? '#D95D00' : '#EA580C';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#FFFFFF';
        ctx.stroke();

        // Callout tag for pole (matching reference orange-bordered callout box)
        const tagText = `polo em z₀ = ${currentPole.re.toFixed(1)}${currentPole.im >= 0 ? '+' : '−'}${Math.abs(currentPole.im).toFixed(1)}i`;
        ctx.font = '600 14px "IBM Plex Mono", monospace';
        const textWidth = ctx.measureText(tagText).width;
        const boxW = textWidth + 18;
        const boxH = 28;
        const boxX = Math.min(Math.max(poleScreen.x + 18, 12), width - boxW - 12);
        const boxY = Math.max(poleScreen.y - 44, 14);

        // Connector line
        ctx.beginPath();
        ctx.moveTo(poleScreen.x + 8, poleScreen.y - 8);
        ctx.lineTo(boxX + 10, boxY + boxH);
        ctx.strokeStyle = '#D95D00';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Callout box
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#D95D00';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(boxX, boxY, boxW, boxH, 7);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#9A3412';
        ctx.fillText(tagText, boxX + 9, boxY + 19);
      }

      // 6. Animated moving tracer particle z(t)
      const activePt = evaluateContourPoint(cfg, currentT);
      const activeScreen = tf.toScreen(activePt.z);

      ctx.beginPath();
      ctx.arc(activeScreen.x, activeScreen.y, 12, 0, Math.PI * 2);
      ctx.fillStyle = rel === 'inside' ? 'rgba(234, 88, 12, 0.25)' : 'rgba(29, 78, 216, 0.22)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(activeScreen.x, activeScreen.y, 6.5, 0, Math.PI * 2);
      ctx.fillStyle = rel === 'inside' ? '#EA580C' : '#1D4ED8';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();

      // 7. Mini cumulative integral inset (bottom-right) showing ∫₀ᵗ f(z) dz closing to 0 or landing at 2πi!
      if (width >= 460) {
        const insetW = 168;
        const insetH = 148;
        const insetX = width - insetW - 16;
        const insetY = height - insetH - 16;

        ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
        ctx.strokeStyle = '#CBD5E1';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(insetX, insetY, insetW, insetH, 12);
        ctx.fill();
        ctx.stroke();

        ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
        ctx.fillStyle = '#334155';
        ctx.fillText('Soma acumulada ∫ f(z)dz', insetX + 10, insetY + 19);

        const cum = intRes.cumulative;
        let maxR = 0.8;
        for (const p of cum) {
          const m = abs(p);
          if (Number.isFinite(m) && m > maxR) maxR = m;
        }
        const plotCx = insetX + insetW / 2;
        const plotCy = insetY + 86;
        const plotScale = 44 / maxR;

        // Inset axes
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(insetX + 12, plotCy);
        ctx.lineTo(insetX + insetW - 12, plotCy);
        ctx.moveTo(plotCx, insetY + 28);
        ctx.lineTo(plotCx, insetY + insetH - 10);
        ctx.stroke();

        // Origin dot in inset
        ctx.beginPath();
        ctx.arc(plotCx, plotCy, 3, 0, Math.PI * 2);
        ctx.fillStyle = '#0F172A';
        ctx.fill();

        // Draw cumulative trail up to progress
        if (!intRes.hasPoleOnContour && cum.length > 2) {
          const endIdx = Math.min(
            cum.length - 1,
            Math.max(1, Math.floor(progressRef.current * (cum.length - 1)))
          );
          ctx.beginPath();
          for (let i = 0; i <= endIdx; i++) {
            const sx = plotCx + cum[i].re * plotScale;
            const sy = plotCy - cum[i].im * plotScale;
            if (i === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
          }
          ctx.lineWidth = 2.5;
          ctx.strokeStyle = rel === 'inside' ? '#D95D00' : '#0B3D91';
          ctx.stroke();

          const head = cum[endIdx];
          const hx = plotCx + head.re * plotScale;
          const hy = plotCy - head.im * plotScale;
          ctx.beginPath();
          ctx.arc(hx, hy, 4.5, 0, Math.PI * 2);
          ctx.fillStyle = rel === 'inside' ? '#D95D00' : '#0B3D91';
          ctx.fill();
        } else {
          ctx.font = '500 12px "Plus Jakarta Sans", sans-serif';
          ctx.fillStyle = '#B45309';
          ctx.fillText('Diverge no polo', insetX + 36, plotCy + 4);
        }
      }

      ctx.restore();
      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const getPointerComplex = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const tf = getPlaneTransform(rect.width, rect.height);
    return { screenX: x, screenY: y, z: tf.toComplex(x, y), tf };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const info = getPointerComplex(e);
    if (!info) return;

    // Check pole hit first (within 24px)
    if (pole) {
      const poleScreen = info.tf.toScreen(pole);
      if (Math.hypot(info.screenX - poleScreen.x, info.screenY - poleScreen.y) <= 26) {
        dragModeRef.current = 'pole';
        setCursorStyle('grabbing');
        e.currentTarget.setPointerCapture(e.pointerId);
        return;
      }
    }

    // Otherwise drag contour C
    dragModeRef.current = 'contour';
    dragOffsetRef.current = {
      re: info.z.re - contour.center.re,
      im: info.z.im - contour.center.im,
    };
    setCursorStyle('grabbing');
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const info = getPointerComplex(e);
    if (!info) return;

    if (dragModeRef.current === 'pole') {
      const clampedRe = Math.max(-2.1, Math.min(2.1, Number(info.z.re.toFixed(2))));
      const clampedIm = Math.max(-2.1, Math.min(2.1, Number(info.z.im.toFixed(2))));
      onMovePole({ re: clampedRe, im: clampedIm });
      return;
    }

    if (dragModeRef.current === 'contour') {
      const nextRe = Math.max(
        -1.6,
        Math.min(1.6, Number((info.z.re - dragOffsetRef.current.re).toFixed(2)))
      );
      const nextIm = Math.max(
        -1.6,
        Math.min(1.6, Number((info.z.im - dragOffsetRef.current.im).toFixed(2)))
      );
      onMoveContour({ re: nextRe, im: nextIm });
      return;
    }

    // Hover feedback
    if (pole) {
      const poleScreen = info.tf.toScreen(pole);
      if (Math.hypot(info.screenX - poleScreen.x, info.screenY - poleScreen.y) <= 26) {
        setCursorStyle('grab');
        return;
      }
    }
    setCursorStyle('grab');
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    dragModeRef.current = 'none';
    setCursorStyle('grab');
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  return (
    <div className="relative w-full h-[460px] sm:h-[540px] rounded-2xl border-2 border-slate-200 bg-white overflow-hidden">
      <canvas
        ref={canvasRef}
        data-testid="theorem-canvas"
        aria-label="Plano complexo interativo do Teorema Integral de Cauchy"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={{ cursor: cursorStyle, touchAction: 'none' }}
        className="w-full h-full block"
      />
      <div className="pointer-events-none absolute top-4 left-4 bg-white/92 backdrop-blur-xs border border-slate-200 rounded-xl px-3.5 py-2 text-sm font-medium text-slate-700">
        {pole
          ? 'Arraste o polo laranja ou o contorno azul C no plano'
          : 'Arraste o contorno azul C pelo domínio D'}
      </div>
    </div>
  );
};
