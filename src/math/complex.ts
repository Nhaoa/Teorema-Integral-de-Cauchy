export interface Complex {
  re: number;
  im: number;
}

export const ZERO: Complex = { re: 0, im: 0 };
export const ONE: Complex = { re: 1, im: 0 };
export const I: Complex = { re: 0, im: 1 };

export function c(re: number, im = 0): Complex {
  return { re, im };
}

export function isFiniteComplex(z: Complex): boolean {
  return Number.isFinite(z.re) && Number.isFinite(z.im);
}

export function add(a: Complex, b: Complex): Complex {
  return { re: a.re + b.re, im: a.im + b.im };
}

export function sub(a: Complex, b: Complex): Complex {
  return { re: a.re - b.re, im: a.im - b.im };
}

export function neg(a: Complex): Complex {
  return { re: -a.re, im: -a.im };
}

export function mul(a: Complex, b: Complex): Complex {
  return {
    re: a.re * b.re - a.im * b.im,
    im: a.re * b.im + a.im * b.re,
  };
}

export function scale(a: Complex, s: number): Complex {
  return { re: a.re * s, im: a.im * s };
}

export function div(a: Complex, b: Complex): Complex {
  const denom = b.re * b.re + b.im * b.im;
  if (denom === 0) {
    return { re: Number.NaN, im: Number.NaN };
  }
  return {
    re: (a.re * b.re + a.im * b.im) / denom,
    im: (a.im * b.re - a.re * b.im) / denom,
  };
}

export function abs(z: Complex): number {
  return Math.hypot(z.re, z.im);
}

export function absSq(z: Complex): number {
  return z.re * z.re + z.im * z.im;
}

export function arg(z: Complex): number {
  return Math.atan2(z.im, z.re);
}

export function conj(z: Complex): Complex {
  return { re: z.re, im: -z.im };
}

export function exp(z: Complex): Complex {
  const er = Math.exp(z.re);
  return { re: er * Math.cos(z.im), im: er * Math.sin(z.im) };
}

export function log(z: Complex): Complex {
  const r = abs(z);
  if (r === 0) return { re: Number.NaN, im: Number.NaN };
  return { re: Math.log(r), im: arg(z) };
}

export function sqrt(z: Complex): Complex {
  const r = abs(z);
  const theta = arg(z) / 2;
  const sr = Math.sqrt(r);
  return { re: sr * Math.cos(theta), im: sr * Math.sin(theta) };
}

export function pow(a: Complex, b: Complex): Complex {
  // Fast and exact integer power for real integer exponents (avoids branch cut artifacts at a = 0)
  if (Math.abs(b.im) < 1e-12 && Number.isInteger(b.re) && Math.abs(b.re) <= 20) {
    const n = b.re;
    if (n === 0) return ONE;
    if (n < 0) {
      const pos = pow(a, { re: -n, im: 0 });
      return div(ONE, pos);
    }
    let result = ONE;
    let base = a;
    let expInt = n;
    while (expInt > 0) {
      if (expInt & 1) result = mul(result, base);
      base = mul(base, base);
      expInt >>= 1;
    }
    return result;
  }
  if (a.re === 0 && a.im === 0) {
    if (b.re > 0) return ZERO;
    return { re: Number.NaN, im: Number.NaN };
  }
  return exp(mul(b, log(a)));
}

export function sin(z: Complex): Complex {
  return {
    re: Math.sin(z.re) * Math.cosh(z.im),
    im: Math.cos(z.re) * Math.sinh(z.im),
  };
}

export function cos(z: Complex): Complex {
  return {
    re: Math.cos(z.re) * Math.cosh(z.im),
    im: -Math.sin(z.re) * Math.sinh(z.im),
  };
}

export function tan(z: Complex): Complex {
  return div(sin(z), cos(z));
}

export function sinh(z: Complex): Complex {
  return {
    re: Math.sinh(z.re) * Math.cos(z.im),
    im: Math.cosh(z.re) * Math.sin(z.im),
  };
}

export function cosh(z: Complex): Complex {
  return {
    re: Math.cosh(z.re) * Math.cos(z.im),
    im: Math.sinh(z.re) * Math.sin(z.im),
  };
}

export function formatComplex(z: Complex, decimals = 3): string {
  if (!isFiniteComplex(z)) return 'indefinido';
  const re = Math.abs(z.re) < 5e-4 ? 0 : z.re;
  const im = Math.abs(z.im) < 5e-4 ? 0 : z.im;
  const reStr = re.toFixed(decimals);
  const sign = im < 0 ? '−' : '+';
  const imStr = Math.abs(im).toFixed(decimals);
  return `${reStr} ${sign} ${imStr}i`;
}

export function formatSymbolicMultipleOfTwoPiI(z: Complex): string | null {
  if (!isFiniteComplex(z)) return null;
  if (abs(z) < 0.04) return '0';
  const twoPi = 2 * Math.PI;
  // Purely imaginary multiple of 2*pi*i
  if (Math.abs(z.re) < 0.06) {
    const k = z.im / twoPi;
    const rounded = Math.round(k * 2) / 2;
    if (Math.abs(k - rounded) < 0.04 && rounded !== 0) {
      if (rounded === 1) return '2πi';
      if (rounded === -1) return '−2πi';
      if (Number.isInteger(rounded)) {
        return rounded > 0 ? `${rounded * 2}πi` : `−${Math.abs(rounded * 2)}πi`;
      }
      const mult = rounded * 2;
      return mult > 0 ? `${mult}πi` : `−${Math.abs(mult)}πi`;
    }
  }
  // Purely real multiple of 2*pi
  if (Math.abs(z.im) < 0.06) {
    const k = z.re / twoPi;
    const rounded = Math.round(k * 2) / 2;
    if (Math.abs(k - rounded) < 0.04 && rounded !== 0) {
      if (rounded === 1) return '2π';
      if (rounded === -1) return '−2π';
      const mult = rounded * 2;
      return mult > 0 ? `${mult}π` : `−${Math.abs(mult)}π`;
    }
  }
  return null;
}
