import { Complex, ZERO, add, mul, abs, isFiniteComplex, scale } from './complex';

export type ContourShape = 'circle' | 'ellipse' | 'rectangle' | 'blob';
export type ContourOrientation = 'ccw' | 'cw';

export interface ContourConfig {
  shape: ContourShape;
  center: Complex;
  radius: number;
  orientation: ContourOrientation;
}

export interface ContourPoint {
  z: Complex;
  dz: Complex; // dz/dt
  t: number; // parameter in [0, 2*pi]
}

export interface ContourIntegralResult {
  total: Complex;
  cumulative: Complex[];
  points: Complex[];
  hasPoleOnContour: boolean;
  maxMagnitudeOnContour: number;
}

export interface DetectedPole {
  location: Complex;
  strength: number;
  insideContour: boolean;
}

/**
 * Evaluates z(t) and dz/dt for t in [0, 2*pi] on a closed contour.
 */
export function evaluateContourPoint(config: ContourConfig, rawT: number): ContourPoint {
  const dir = config.orientation === 'ccw' ? 1 : -1;
  const t = dir * rawT;
  const R = config.radius;
  const { re: cx, im: cy } = config.center;

  switch (config.shape) {
    case 'circle': {
      const re = cx + R * Math.cos(t);
      const im = cy + R * Math.sin(t);
      const dre = -R * Math.sin(t) * dir;
      const dim = R * Math.cos(t) * dir;
      return { z: { re, im }, dz: { re: dre, im: dim }, t: rawT };
    }

    case 'ellipse': {
      const rx = R * 1.32;
      const ry = R * 0.78;
      const re = cx + rx * Math.cos(t);
      const im = cy + ry * Math.sin(t);
      const dre = -rx * Math.sin(t) * dir;
      const dim = ry * Math.cos(t) * dir;
      return { z: { re, im }, dz: { re: dre, im: dim }, t: rawT };
    }

    case 'blob': {
      // Smooth deformed Jordan curve (simple closed curve)
      const rOfT = R * (1 + 0.19 * Math.cos(2 * t - 0.4) + 0.11 * Math.sin(3 * t + 0.7));
      const drDt =
        R * (-0.38 * Math.sin(2 * t - 0.4) + 0.33 * Math.cos(3 * t + 0.7));
      const cosT = Math.cos(t);
      const sinT = Math.sin(t);
      const re = cx + rOfT * cosT;
      const im = cy + rOfT * sinT;
      const dre = (drDt * cosT - rOfT * sinT) * dir;
      const dim = (drDt * sinT + rOfT * cosT) * dir;
      return { z: { re, im }, dz: { re: dre, im: dim }, t: rawT };
    }

    case 'rectangle': {
      // Smoothly parameterized square/rectangle around center, traversed in 4 linear segments
      const halfW = R * 1.15;
      const halfH = R * 0.85;
      const twoPi = 2 * Math.PI;
      const wrapped = ((t % twoPi) + twoPi) % twoPi;
      const u = (wrapped / twoPi) * 4; // [0, 4)
      const speedFactor = (4 / twoPi) * dir;

      if (u < 1) {
        // Bottom edge: left -> right
        const s = u;
        return {
          z: { re: cx - halfW + 2 * halfW * s, im: cy - halfH },
          dz: { re: 2 * halfW * speedFactor, im: 0 },
          t: rawT,
        };
      }
      if (u < 2) {
        // Right edge: bottom -> top
        const s = u - 1;
        return {
          z: { re: cx + halfW, im: cy - halfH + 2 * halfH * s },
          dz: { re: 0, im: 2 * halfH * speedFactor },
          t: rawT,
        };
      }
      if (u < 3) {
        // Top edge: right -> left
        const s = u - 2;
        return {
          z: { re: cx + halfW - 2 * halfW * s, im: cy + halfH },
          dz: { re: -2 * halfW * speedFactor, im: 0 },
          t: rawT,
        };
      }
      // Left edge: top -> bottom
      const s = u - 3;
      return {
        z: { re: cx - halfW, im: cy + halfH - 2 * halfH * s },
        dz: { re: 0, im: -2 * halfH * speedFactor },
        t: rawT,
      };
    }
  }
}

export type PointRelation = 'inside' | 'boundary' | 'outside';

/**
 * Classifies a point relative to the contour using signed winding / geometry.
 */
export function classifyPointRelativeToContour(
  point: Complex,
  config: ContourConfig,
  boundaryTolerance = 0.08
): PointRelation {
  const dx = point.re - config.center.re;
  const dy = point.im - config.center.im;
  const R = config.radius;

  if (config.shape === 'circle') {
    const d = Math.hypot(dx, dy);
    if (Math.abs(d - R) <= boundaryTolerance) return 'boundary';
    return d < R ? 'inside' : 'outside';
  }

  if (config.shape === 'ellipse') {
    const rx = R * 1.32;
    const ry = R * 0.78;
    const norm = Math.hypot(dx / rx, dy / ry);
    const tol = boundaryTolerance / Math.min(rx, ry);
    if (Math.abs(norm - 1) <= tol) return 'boundary';
    return norm < 1 ? 'inside' : 'outside';
  }

  if (config.shape === 'rectangle') {
    const halfW = R * 1.15;
    const halfH = R * 0.85;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    const onVertical =
      Math.abs(absX - halfW) <= boundaryTolerance && absY <= halfH + boundaryTolerance;
    const onHorizontal =
      Math.abs(absY - halfH) <= boundaryTolerance && absX <= halfW + boundaryTolerance;
    if (onVertical || onHorizontal) return 'boundary';
    return absX < halfW && absY < halfH ? 'inside' : 'outside';
  }

  // Blob: polar comparison r(theta)
  const theta = Math.atan2(dy, dx);
  const rBoundary =
    R * (1 + 0.19 * Math.cos(2 * theta - 0.4) + 0.11 * Math.sin(3 * theta + 0.7));
  const d = Math.hypot(dx, dy);
  if (Math.abs(d - rBoundary) <= boundaryTolerance) return 'boundary';
  return d < rBoundary ? 'inside' : 'outside';
}

/**
 * Computes the closed contour integral ∮_C f(z) dz numerically via midpoint rule
 * (exponentially accurate on smooth periodic contours, and exact on piecewise linear contours).
 */
export function computeContourIntegral(
  fn: (z: Complex) => Complex,
  config: ContourConfig,
  steps = 360
): ContourIntegralResult {
  const twoPi = 2 * Math.PI;
  const dt = twoPi / steps;

  let acc: Complex = ZERO;
  const cumulative: Complex[] = [ZERO];
  const points: Complex[] = [];
  let hasPoleOnContour = false;
  let maxMag = 0;
  let sumMag = 0;
  let finiteCount = 0;

  for (let k = 0; k < steps; k++) {
    const tMid = (k + 0.5) * dt;
    const pt = evaluateContourPoint(config, tMid);
    points.push(pt.z);
    const fz = fn(pt.z);
    if (!isFiniteComplex(fz)) {
      hasPoleOnContour = true;
      cumulative.push(acc);
      continue;
    }
    const mag = abs(fz);
    if (mag > maxMag) maxMag = mag;
    sumMag += mag;
    finiteCount++;
    if (mag > 450) {
      hasPoleOnContour = true;
    }
    const term = scale(mul(fz, pt.dz), dt);
    acc = add(acc, term);
    cumulative.push(acc);
  }

  // Also check exact vertices (k * dt) so poles at cardinal angles (0, pi/2, pi, 3pi/2) are never straddled
  if (!hasPoleOnContour) {
    const avgMag = finiteCount > 0 ? sumMag / finiteCount : 0;
    for (let k = 0; k < 16; k++) {
      const pt = evaluateContourPoint(config, (k / 16) * twoPi);
      const fz = fn(pt.z);
      if (!isFiniteComplex(fz) || abs(fz) > Math.max(80, avgMag * 25)) {
        hasPoleOnContour = true;
        break;
      }
    }
    if (!hasPoleOnContour && maxMag > 35 && maxMag > avgMag * 18) {
      hasPoleOnContour = true;
    }
  }

  return {
    total: hasPoleOnContour ? { re: Number.NaN, im: Number.NaN } : acc,
    cumulative,
    points,
    hasPoleOnContour,
    maxMagnitudeOnContour: maxMag,
  };
}

/**
 * Numerically scans the visible complex region to detect probable singularities/poles of f(z)
 * by locating local minima of 1/|f(z)| that drop near zero and refining with a local grid search.
 */
export function detectSingularities(
  fn: (z: Complex) => Complex,
  contour: ContourConfig,
  bounds = 3.2
): DetectedPole[] {
  const N = 45;
  const step = (2 * bounds) / (N - 1);
  const invMag: number[][] = Array.from({ length: N }, () => new Array<number>(N).fill(1));

  for (let iy = 0; iy < N; iy++) {
    const y = -bounds + iy * step;
    for (let ix = 0; ix < N; ix++) {
      const x = -bounds + ix * step;
      const val = fn({ re: x, im: y });
      if (!isFiniteComplex(val)) {
        invMag[iy][ix] = 0;
      } else {
        const m = abs(val);
        invMag[iy][ix] = m > 1e-12 ? 1 / m : 1e12;
      }
    }
  }

  const candidates: { re: number; im: number; inv: number }[] = [];

  for (let iy = 1; iy < N - 1; iy++) {
    for (let ix = 1; ix < N - 1; ix++) {
      const v = invMag[iy][ix];
      // Must be a local minimum of 1/|f(z)| with |f(z)| >= 5 (inv <= 0.2)
      if (v > 0.2) continue;
      let isMin = true;
      for (let dy = -1; dy <= 1 && isMin; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          if (invMag[iy + dy][ix + dx] < v) {
            isMin = false;
            break;
          }
        }
      }
      if (isMin) {
        candidates.push({
          re: -bounds + ix * step,
          im: -bounds + iy * step,
          inv: v,
        });
      }
    }
  }

  // Refine each candidate with progressive local coordinate descent on 1/|f(z)|
  const refined: DetectedPole[] = [];
  for (const cand of candidates) {
    let bx = cand.re;
    let by = cand.im;
    let bestInv = cand.inv;
    let h = step * 0.5;

    for (let iter = 0; iter < 12; iter++) {
      let improved = false;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = bx + dx * h;
          const ny = by + dy * h;
          const val = fn({ re: nx, im: ny });
          const inv = !isFiniteComplex(val) ? 0 : 1 / Math.max(abs(val), 1e-12);
          if (inv < bestInv) {
            bestInv = inv;
            bx = nx;
            by = ny;
            improved = true;
          }
        }
      }
      if (!improved) h *= 0.45;
      else h *= 0.65;
    }

    // Verify true divergence near the refined point (1/|f(z)| drops below 0.012 => |f(z)| > 80)
    // and ensure it's actually sharper than nearby points (filters out exp(z) growth at boundary)
    if (bestInv < 0.012 && Math.abs(bx) < bounds - 0.15 && Math.abs(by) < bounds - 0.15) {
      const sampleRing = [
        fn({ re: bx + 0.12, im: by }),
        fn({ re: bx - 0.12, im: by }),
        fn({ re: bx, im: by + 0.12 }),
        fn({ re: bx, im: by - 0.12 }),
      ];
      const ringMags = sampleRing.map((w) => (isFiniteComplex(w) ? abs(w) : 1e6));
      const avgRing = ringMags.reduce((a, b) => a + b, 0) / 4;
      const centerMag = bestInv === 0 ? 1e6 : 1 / bestInv;

      if (centerMag > avgRing * 3.5) {
        // Deduplicate close poles
        const duplicate = refined.some(
          (p) => Math.hypot(p.location.re - bx, p.location.im - by) < 0.18
        );
        if (!duplicate) {
          const loc = { re: bx, im: by };
          const rel = classifyPointRelativeToContour(loc, contour, 0.04);
          refined.push({
            location: loc,
            strength: centerMag,
            insideContour: rel === 'inside',
          });
        }
      }
    }
  }

  return refined.slice(0, 8);
}
