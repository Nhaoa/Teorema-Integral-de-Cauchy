import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Complex, abs, arg, isFiniteComplex } from '../math/complex';
import {
  ContourConfig,
  ContourIntegralResult,
  DetectedPole,
  evaluateContourPoint,
} from '../math/contour';

export type LabViewMode = 'mapping' | 'domain' | 'integral';

export interface ProbeReading {
  z: Complex;
  w: Complex;
}

interface FunctionLabCanvasProps {
  fn: (z: Complex) => Complex;
  expressionKey: string;
  viewMode: LabViewMode;
  contour: ContourConfig;
  poles: DetectedPole[];
  integralResult: ContourIntegralResult;
  isPlaying: boolean;
  speed: number;
  resetCounter: number;
  onMoveContour: (center: Complex) => void;
  onProbeChange: (probe: ProbeReading | null) => void;
}

const INPUT_RANGE = 2.8;

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return [
    Math.round((r + m) * 255),
    Math.round((g + m) * 255),
    Math.round((b + m) * 255),
  ];
}

export const FunctionLabCanvas: React.FC<FunctionLabCanvasProps> = ({
  fn,
  expressionKey,
  viewMode,
  contour,
  poles,
  integralResult,
  isPlaying,
  speed,
  resetCounter,
  onMoveContour,
  onProbeChange,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const progressRef = useRef(0);
  const pulseRef = useRef(0);
  const isDraggingRef = useRef(false);
  const dragOffsetRef = useRef<Complex>({ re: 0, im: 0 });
  const hoverZRef = useRef<Complex | null>(null);
  const [cursorStyle, setCursorStyle] = useState<'grab' | 'grabbing'>('grab');

  const propsRef = useRef({
    fn,
    viewMode,
    contour,
    poles,
    integralResult,
    isPlaying,
    speed,
  });
  propsRef.current = {
    fn,
    viewMode,
    contour,
    poles,
    integralResult,
    isPlaying,
    speed,
  };

  useEffect(() => {
    progressRef.current = 0;
  }, [resetCounter, expressionKey]);

  // Precompute domain coloring bitmap covering a wide complex viewport (aspect ~2.4:1) so it fills the full stage edge-to-edge
  const domainBitmap = useMemo(() => {
    if (typeof document === 'undefined') return null;
    const bw = 420;
    const bh = 210;
    const reHalf = INPUT_RANGE * 2.1;
    const imHalf = INPUT_RANGE * 1.05;
    const off = document.createElement('canvas');
    off.width = bw;
    off.height = bh;
    const octx = off.getContext('2d');
    if (!octx) return null;
    const img = octx.createImageData(bw, bh);
    const data = img.data;

    for (let py = 0; py < bh; py++) {
      const im = imHalf - (py / (bh - 1)) * (2 * imHalf);
      for (let px = 0; px < bw; px++) {
        const re = -reHalf + (px / (bw - 1)) * (2 * reHalf);
        const w = fn({ re, im });
        const idx = (py * bw + px) * 4;

        if (!isFiniteComplex(w)) {
          data[idx] = 255;
          data[idx + 1] = 255;
          data[idx + 2] = 255;
          data[idx + 3] = 255;
          continue;
        }

        const r = abs(w);
        const theta = arg(w);
        const hue = ((theta * 180) / Math.PI + 360) % 360;

        const logMag = Math.log2(r + 1e-6);
        const frac = logMag - Math.floor(logMag);
        const contourShade = frac < 0.08 ? -0.09 : 0;
        const baseL = 0.28 + 0.62 * (2 / Math.PI) * Math.atan(Math.pow(r, 0.55));
        const lightness = Math.max(0.16, Math.min(0.95, baseL + contourShade));
        const sat = 0.68;

        const [R, G, B] = hslToRgb(hue, sat, lightness);
        data[idx] = R;
        data[idx + 1] = G;
        data[idx + 2] = B;
        data[idx + 3] = 225;
      }
    }
    octx.putImageData(img, 0, 0);
    return { canvas: off, reHalf, imHalf };
  }, [fn, expressionKey]);

  const domainBitmapRef = useRef<{ canvas: HTMLCanvasElement; reHalf: number; imHalf: number } | null>(null);
  domainBitmapRef.current = domainBitmap;

  const getLayout = (width: number, height: number, mode: LabViewMode) => {
    const dual = mode === 'mapping' || mode === 'integral';
    const stacked = dual && width < 680;
    if (!dual) {
      return {
        dual: false,
        left: { x: 0, y: 0, w: width, h: height },
        right: null as null | { x: number; y: number; w: number; h: number },
      };
    }
    if (stacked) {
      const halfH = height / 2;
      return {
        dual: true,
        left: { x: 0, y: 0, w: width, h: halfH },
        right: { x: 0, y: halfH, w: width, h: halfH },
      };
    }
    const halfW = width / 2;
    return {
      dual: true,
      left: { x: 0, y: 0, w: halfW, h: height },
      right: { x: halfW, y: 0, w: halfW, h: height },
    };
  };

  const makeTransform = (
    box: { x: number; y: number; w: number; h: number },
    range: number
  ) => {
    const scale = Math.min(box.w - 44, box.h - 66) / (2 * range);
    const ox = box.x + box.w / 2;
    const oy = box.y + box.h / 2 + 10;
    return {
      scale,
      ox,
      oy,
      toScreen: (z: Complex) => ({
        x: ox + z.re * scale,
        y: oy - z.im * scale,
      }),
      toComplex: (sx: number, sy: number): Complex => ({
        re: (sx - ox) / scale,
        im: (oy - sy) / scale,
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

    const drawAxes = (
      box: { x: number; y: number; w: number; h: number },
      tf: ReturnType<typeof makeTransform>,
      reLabel: string,
      imLabel: string,
      title: string,
      darkOnLight = true
    ) => {
      ctx.save();
      // Header label inside panel
      ctx.font = '700 16px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = darkOnLight ? '#0F172A' : '#FFFFFF';
      if (!darkOnLight) {
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        const tw = ctx.measureText(title).width;
        ctx.beginPath();
        ctx.roundRect(box.x + 14, box.y + 12, tw + 20, 30, 8);
        ctx.fill();
        ctx.fillStyle = '#0F172A';
        ctx.fillText(title, box.x + 24, box.y + 32);
      } else {
        ctx.fillText(title, box.x + 18, box.y + 28);
      }

      // Axes lines
      ctx.strokeStyle = darkOnLight ? '#334155' : 'rgba(15, 23, 42, 0.85)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(box.x + 18, tf.oy);
      ctx.lineTo(box.x + box.w - 18, tf.oy);
      ctx.moveTo(tf.ox, box.y + box.h - 16);
      ctx.lineTo(tf.ox, box.y + 42);
      ctx.stroke();

      // Axis labels
      ctx.font = 'italic 600 15px Fraunces, Georgia, serif';
      ctx.fillStyle = '#0F172A';
      ctx.fillText(reLabel, box.x + box.w - 58, tf.oy - 8);
      ctx.fillText(imLabel, tf.ox + 8, box.y + 54);
      ctx.restore();
    };

    const drawContourAndPoles = (
      tf: ReturnType<typeof makeTransform>,
      cfg: ContourConfig,
      detectedPoles: DetectedPole[],
      progress: number
    ) => {
      const steps = 160;
      const pts: { x: number; y: number }[] = [];
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const t = (i / steps) * 2 * Math.PI;
        const cp = evaluateContourPoint(cfg, t);
        const sp = tf.toScreen(cp.z);
        pts.push(sp);
        if (i === 0) ctx.moveTo(sp.x, sp.y);
        else ctx.lineTo(sp.x, sp.y);
      }
      ctx.closePath();
      ctx.fillStyle = 'rgba(11, 61, 145, 0.08)';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#0B3D91';
      ctx.stroke();

      // Active wake
      const wakeEnd = Math.max(2, Math.floor(progress * steps));
      ctx.beginPath();
      for (let i = 0; i <= wakeEnd; i++) {
        if (i === 0) ctx.moveTo(pts[i].x, pts[i].y);
        else ctx.lineTo(pts[i].x, pts[i].y);
      }
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = '#1D4ED8';
      ctx.stroke();

      // Direction arrow at t = pi/2
      const arrowPt = evaluateContourPoint(cfg, Math.PI * 0.5);
      const asp = tf.toScreen(arrowPt.z);
      const ang = Math.atan2(-arrowPt.dz.im, arrowPt.dz.re);
      ctx.save();
      ctx.translate(asp.x, asp.y);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(9, 0);
      ctx.lineTo(-6, -6);
      ctx.lineTo(-3, 0);
      ctx.lineTo(-6, 6);
      ctx.closePath();
      ctx.fillStyle = '#0B3D91';
      ctx.fill();
      ctx.restore();

      // Detected poles
      for (const p of detectedPoles) {
        const ps = tf.toScreen(p.location);
        ctx.beginPath();
        ctx.arc(ps.x, ps.y, 12, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(217, 93, 0, 0.22)';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(ps.x, ps.y, 6, 0, Math.PI * 2);
        ctx.fillStyle = '#D95D00';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#FFFFFF';
        ctx.stroke();
      }

      // Moving point z(t)
      const active = evaluateContourPoint(cfg, progress * 2 * Math.PI);
      const sp = tf.toScreen(active.z);
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 11, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(29, 78, 216, 0.25)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 6, 0, Math.PI * 2);
      ctx.fillStyle = '#1D4ED8';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();

      return active.z;
    };

    const renderFrame = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const {
        fn: evalFn,
        viewMode: mode,
        contour: cfg,
        poles: detectedPoles,
        integralResult: intRes,
        isPlaying: playing,
        speed: spd,
      } = propsRef.current;

      if (playing && !prefersReducedMotion) {
        progressRef.current = (progressRef.current + dt * 0.2 * spd) % 1;
        pulseRef.current += dt * 2.2;
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(300, Math.round(rect.width));
      const height = Math.max(320, Math.round(rect.height));

      if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);

      const layout = getLayout(width, height, mode);

      if (mode === 'mapping' && layout.right) {
        const leftTf = makeTransform(layout.left, INPUT_RANGE);

        // Clip left panel
        ctx.save();
        ctx.beginPath();
        ctx.rect(layout.left.x, layout.left.y, layout.left.w, layout.left.h);
        ctx.clip();

        // Subtle colored coordinate grid in z-plane
        for (let g = -2; g <= 2; g += 0.5) {
          const isInt = Math.abs(g - Math.round(g)) < 1e-6;
          ctx.strokeStyle = isInt ? '#E2E8F0' : '#F1F5F9';
          ctx.lineWidth = isInt ? 1.2 : 1;
          const v1 = leftTf.toScreen({ re: g, im: -3 });
          const v2 = leftTf.toScreen({ re: g, im: 3 });
          ctx.beginPath();
          ctx.moveTo(v1.x, v1.y);
          ctx.lineTo(v2.x, v2.y);
          ctx.stroke();

          const h1 = leftTf.toScreen({ re: -3, im: g });
          const h2 = leftTf.toScreen({ re: 3, im: g });
          ctx.beginPath();
          ctx.moveTo(h1.x, h1.y);
          ctx.lineTo(h2.x, h2.y);
          ctx.stroke();
        }

        drawAxes(layout.left, leftTf, 'Re(z)', 'Im(z)', 'Plano de entrada z');
        const activeZ = drawContourAndPoles(leftTf, cfg, detectedPoles, progressRef.current);

        // Optional hover marker in z-plane
        if (hoverZRef.current) {
          const hs = leftTf.toScreen(hoverZRef.current);
          ctx.beginPath();
          ctx.arc(hs.x, hs.y, 5, 0, Math.PI * 2);
          ctx.fillStyle = '#0F766E';
          ctx.fill();
        }
        ctx.restore();

        // Divider between panels
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 2;
        ctx.beginPath();
        if (layout.right.x > 0) {
          ctx.moveTo(layout.right.x, 0);
          ctx.lineTo(layout.right.x, height);
        } else {
          ctx.moveTo(0, layout.right.y);
          ctx.lineTo(width, layout.right.y);
        }
        ctx.stroke();

        // Compute image curve f(C) & adaptive scale
        const imgSamples = 200;
        const imgCurve: (Complex | null)[] = [];
        const mags: number[] = [];
        for (let i = 0; i <= imgSamples; i++) {
          const t = (i / imgSamples) * 2 * Math.PI;
          const pt = evaluateContourPoint(cfg, t);
          const w = evalFn(pt.z);
          if (isFiniteComplex(w) && abs(w) < 60) {
            imgCurve.push(w);
            mags.push(abs(w));
          } else {
            imgCurve.push(null);
          }
        }
        mags.sort((a, b) => a - b);
        const p90 = mags.length > 0 ? mags[Math.floor(mags.length * 0.92)] : 2.5;
        const outRange = Math.max(1.6, Math.min(12, p90 * 1.35));
        const rightTf = makeTransform(layout.right, outRange);

        // Clip right panel
        ctx.save();
        ctx.beginPath();
        ctx.rect(layout.right.x, layout.right.y, layout.right.w, layout.right.h);
        ctx.clip();

        // Transformed conformal grid lines (subtle teal & slate curves showing geometry of f(z))
        const gridVals = [-1.5, -1, -0.5, 0.5, 1, 1.5];
        ctx.lineWidth = 1;
        for (const fixed of gridVals) {
          // Vertical line z = fixed + i*y -> teal tint
          ctx.strokeStyle = 'rgba(15, 138, 114, 0.22)';
          ctx.beginPath();
          let started = false;
          for (let s = -2; s <= 2; s += 0.08) {
            const w = evalFn({ re: fixed, im: s });
            if (!isFiniteComplex(w) || abs(w) > outRange * 2.5) {
              started = false;
              continue;
            }
            const sp = rightTf.toScreen(w);
            if (!started) {
              ctx.moveTo(sp.x, sp.y);
              started = true;
            } else {
              ctx.lineTo(sp.x, sp.y);
            }
          }
          ctx.stroke();

          // Horizontal line z = x + i*fixed -> blue tint
          ctx.strokeStyle = 'rgba(29, 78, 216, 0.16)';
          ctx.beginPath();
          started = false;
          for (let s = -2; s <= 2; s += 0.08) {
            const w = evalFn({ re: s, im: fixed });
            if (!isFiniteComplex(w) || abs(w) > outRange * 2.5) {
              started = false;
              continue;
            }
            const sp = rightTf.toScreen(w);
            if (!started) {
              ctx.moveTo(sp.x, sp.y);
              started = true;
            } else {
              ctx.lineTo(sp.x, sp.y);
            }
          }
          ctx.stroke();
        }

        drawAxes(layout.right, rightTf, 'Re(w)', 'Im(w)', 'Imagem transformada w = f(z)');

        // Full f(C) ghost curve
        ctx.beginPath();
        let started = false;
        for (let i = 0; i <= imgSamples; i++) {
          const w = imgCurve[i];
          if (!w) {
            started = false;
            continue;
          }
          const sp = rightTf.toScreen(w);
          if (!started) {
            ctx.moveTo(sp.x, sp.y);
            started = true;
          } else {
            ctx.lineTo(sp.x, sp.y);
          }
        }
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = 'rgba(217, 93, 0, 0.35)';
        ctx.stroke();

        // Animated progressive trail of f(C)
        const endIdx = Math.max(2, Math.floor(progressRef.current * imgSamples));
        ctx.beginPath();
        started = false;
        for (let i = 0; i <= endIdx; i++) {
          const w = imgCurve[i];
          if (!w) {
            started = false;
            continue;
          }
          const sp = rightTf.toScreen(w);
          if (!started) {
            ctx.moveTo(sp.x, sp.y);
            started = true;
          } else {
            ctx.lineTo(sp.x, sp.y);
          }
        }
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#D95D00';
        ctx.stroke();

        // Active image particle w(t) = f(z(t))
        const activeW = evalFn(activeZ);
        if (isFiniteComplex(activeW) && abs(activeW) < outRange * 2.5) {
          const wsp = rightTf.toScreen(activeW);
          ctx.beginPath();
          ctx.arc(wsp.x, wsp.y, 12, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(217, 93, 0, 0.25)';
          ctx.fill();
          ctx.beginPath();
          ctx.arc(wsp.x, wsp.y, 6.5, 0, Math.PI * 2);
          ctx.fillStyle = '#D95D00';
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = '#FFFFFF';
          ctx.stroke();
        }

        // Hover mirror dot in w-plane
        if (hoverZRef.current) {
          const hw = evalFn(hoverZRef.current);
          if (isFiniteComplex(hw) && abs(hw) < outRange * 2) {
            const hsp = rightTf.toScreen(hw);
            ctx.beginPath();
            ctx.arc(hsp.x, hsp.y, 5.5, 0, Math.PI * 2);
            ctx.fillStyle = '#0F766E';
            ctx.fill();
          }
        }
        ctx.restore();
      } else if (mode === 'domain') {
        const tf = makeTransform(layout.left, INPUT_RANGE);

        if (domainBitmapRef.current) {
          const { canvas: bmp, reHalf, imHalf } = domainBitmapRef.current;
          const topLeft = tf.toScreen({ re: -reHalf, im: imHalf });
          const botRight = tf.toScreen({ re: reHalf, im: -imHalf });
          ctx.drawImage(
            bmp,
            topLeft.x,
            topLeft.y,
            botRight.x - topLeft.x,
            botRight.y - topLeft.y
          );
        }

        // Animated complex vector field arrows overlaid seamlessly across the visible plane
        const visReHalf = Math.min(5.4, Math.ceil((layout.left.w / (2 * tf.scale)) * 2) / 2);
        const visImHalf = Math.min(2.6, Math.ceil((layout.left.h / (2 * tf.scale)) * 2) / 2);
        const gridStep = 0.55;
        const pulseScale = prefersReducedMotion ? 1 : 0.88 + 0.14 * Math.sin(pulseRef.current);
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
        ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
        ctx.lineWidth = 1.4;
        for (let y = -visImHalf; y <= visImHalf + 0.01; y += gridStep) {
          for (let x = -visReHalf; x <= visReHalf + 0.01; x += gridStep) {
            const w = evalFn({ re: x, im: y });
            if (!isFiniteComplex(w)) continue;
            const m = abs(w);
            if (m < 1e-4) continue;
            const sp = tf.toScreen({ re: x, im: y });
            const len = Math.min(20, 8 + Math.log1p(m) * 6) * pulseScale;
            const ang = Math.atan2(-w.im, w.re);
            const ex = sp.x + Math.cos(ang) * len;
            const ey = sp.y + Math.sin(ang) * len;
            ctx.beginPath();
            ctx.moveTo(sp.x, sp.y);
            ctx.lineTo(ex, ey);
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(ex, ey, 2, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        drawAxes(
          layout.left,
          tf,
          'Re(z)',
          'Im(z)',
          'Coloração de Domínio (fase = cor, módulo = brilho) e Campo Vetorial',
          false
        );
        drawContourAndPoles(tf, cfg, detectedPoles, progressRef.current);
      } else if (mode === 'integral' && layout.right) {
        const leftTf = makeTransform(layout.left, INPUT_RANGE);
        ctx.save();
        ctx.beginPath();
        ctx.rect(layout.left.x, layout.left.y, layout.left.w, layout.left.h);
        ctx.clip();

        // Grid
        ctx.strokeStyle = '#F1F5F9';
        ctx.lineWidth = 1;
        for (let g = -2.5; g <= 2.5; g += 0.5) {
          const v1 = leftTf.toScreen({ re: g, im: -3 });
          const v2 = leftTf.toScreen({ re: g, im: 3 });
          ctx.beginPath();
          ctx.moveTo(v1.x, v1.y);
          ctx.lineTo(v2.x, v2.y);
          ctx.stroke();
          const h1 = leftTf.toScreen({ re: -3, im: g });
          const h2 = leftTf.toScreen({ re: 3, im: g });
          ctx.beginPath();
          ctx.moveTo(h1.x, h1.y);
          ctx.lineTo(h2.x, h2.y);
          ctx.stroke();
        }
        drawAxes(layout.left, leftTf, 'Re(z)', 'Im(z)', 'Contorno C no plano z');
        drawContourAndPoles(leftTf, cfg, detectedPoles, progressRef.current);
        ctx.restore();

        // Divider
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 2;
        ctx.beginPath();
        if (layout.right.x > 0) {
          ctx.moveTo(layout.right.x, 0);
          ctx.lineTo(layout.right.x, height);
        } else {
          ctx.moveTo(0, layout.right.y);
          ctx.lineTo(width, layout.right.y);
        }
        ctx.stroke();

        // Right panel: Cumulative integral path ∫₀ᵗ f(z) dz
        let maxR = 1.2;
        for (const p of intRes.cumulative) {
          const m = abs(p);
          if (Number.isFinite(m) && m > maxR) maxR = m;
        }
        const rightTf = makeTransform(layout.right, maxR * 1.28);

        ctx.save();
        ctx.beginPath();
        ctx.rect(layout.right.x, layout.right.y, layout.right.w, layout.right.h);
        ctx.clip();

        drawAxes(
          layout.right,
          rightTf,
          'Re(∫)',
          'Im(∫)',
          'Acúmulo da integral ∫₀ᵗ f(z) dz'
        );

        // Origin target marker
        const orig = rightTf.toScreen({ re: 0, im: 0 });
        ctx.beginPath();
        ctx.arc(orig.x, orig.y, 5, 0, Math.PI * 2);
        ctx.fillStyle = '#0F172A';
        ctx.fill();
        ctx.font = '600 13px "IBM Plex Mono", monospace';
        ctx.fillText('0', orig.x + 8, orig.y + 16);

        if (!intRes.hasPoleOnContour && intRes.cumulative.length > 2) {
          const cum = intRes.cumulative;
          const isZero = abs(intRes.total) < 0.05;

          // Ghost complete path
          ctx.beginPath();
          for (let i = 0; i < cum.length; i++) {
            const sp = rightTf.toScreen(cum[i]);
            if (i === 0) ctx.moveTo(sp.x, sp.y);
            else ctx.lineTo(sp.x, sp.y);
          }
          ctx.lineWidth = 2;
          ctx.strokeStyle = isZero ? 'rgba(11, 61, 145, 0.2)' : 'rgba(217, 93, 0, 0.25)';
          ctx.stroke();

          // Animated active cumulative path
          const endIdx = Math.min(
            cum.length - 1,
            Math.max(1, Math.floor(progressRef.current * (cum.length - 1)))
          );
          ctx.beginPath();
          for (let i = 0; i <= endIdx; i++) {
            const sp = rightTf.toScreen(cum[i]);
            if (i === 0) ctx.moveTo(sp.x, sp.y);
            else ctx.lineTo(sp.x, sp.y);
          }
          ctx.lineWidth = 4;
          ctx.strokeStyle = isZero ? '#0B3D91' : '#D95D00';
          ctx.stroke();

          // Vector from origin to current partial integral
          const head = cum[endIdx];
          const hsp = rightTf.toScreen(head);
          ctx.beginPath();
          ctx.setLineDash([5, 5]);
          ctx.moveTo(orig.x, orig.y);
          ctx.lineTo(hsp.x, hsp.y);
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = '#64748B';
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.beginPath();
          ctx.arc(hsp.x, hsp.y, 7, 0, Math.PI * 2);
          ctx.fillStyle = isZero ? '#0B3D91' : '#D95D00';
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = '#FFFFFF';
          ctx.stroke();
        } else {
          ctx.font = '600 17px "Plus Jakarta Sans", sans-serif';
          ctx.fillStyle = '#B45309';
          ctx.textAlign = 'center';
          ctx.fillText(
            'Contorno passa muito perto de uma singularidade',
            layout.right.x + layout.right.w / 2,
            layout.right.y + layout.right.h / 2
          );
          ctx.textAlign = 'left';
        }
        ctx.restore();
      }

      ctx.restore();
      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const pointerToLeftComplex = (e: React.PointerEvent<HTMLCanvasElement>): Complex | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const layout = getLayout(rect.width, rect.height, viewMode);
    if (
      x < layout.left.x ||
      x > layout.left.x + layout.left.w ||
      y < layout.left.y ||
      y > layout.left.y + layout.left.h
    ) {
      return null;
    }
    const tf = makeTransform(layout.left, INPUT_RANGE);
    return tf.toComplex(x, y);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const z = pointerToLeftComplex(e);
    if (!z) return;
    isDraggingRef.current = true;
    dragOffsetRef.current = {
      re: z.re - contour.center.re,
      im: z.im - contour.center.im,
    };
    setCursorStyle('grabbing');
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const z = pointerToLeftComplex(e);
    if (!z) {
      hoverZRef.current = null;
      onProbeChange(null);
      return;
    }

    hoverZRef.current = z;
    onProbeChange({ z, w: fn(z) });

    if (isDraggingRef.current) {
      const nextRe = Math.max(
        -1.8,
        Math.min(1.8, Number((z.re - dragOffsetRef.current.re).toFixed(2)))
      );
      const nextIm = Math.max(
        -1.8,
        Math.min(1.8, Number((z.im - dragOffsetRef.current.im).toFixed(2)))
      );
      onMoveContour({ re: nextRe, im: nextIm });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    isDraggingRef.current = false;
    setCursorStyle('grab');
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handlePointerLeave = () => {
    hoverZRef.current = null;
    onProbeChange(null);
  };

  return (
    <div className="relative w-full h-[500px] sm:h-[540px] rounded-2xl border-2 border-slate-200 bg-white overflow-hidden">
      <canvas
        ref={canvasRef}
        data-testid="lab-canvas"
        aria-label="Visualizador interativo de funções complexas"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={handlePointerLeave}
        style={{ cursor: cursorStyle, touchAction: 'none' }}
        className="w-full h-full block"
      />
    </div>
  );
};
