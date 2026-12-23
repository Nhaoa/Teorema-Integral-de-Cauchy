import React, { useEffect, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';

interface ComparisonCardsProps {
  onLoadHolomorphic: () => void;
  onLoadSingularity: () => void;
}

export const ComparisonCards: React.FC<ComparisonCardsProps> = ({
  onLoadHolomorphic,
  onLoadSingularity,
}) => {
  const [angle, setAngle] = useState(0);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      setAngle((prev) => (prev + dt * 1.15) % (Math.PI * 2));
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const cx = 74;
  const cy = 78;
  const r = 44;
  const px = cx + r * Math.cos(angle);
  const py = cy - r * Math.sin(angle);

  return (
    <section id="casos-classicos" className="mt-14 space-y-8">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-7 items-stretch">
        {/* Card 1: Holomorphic inside (Cobalt blue theme matching reference) */}
        <article className="flex flex-col justify-between rounded-2xl border-2 border-[#0B3D91] bg-white p-6 sm:p-7">
          <div>
            <div className="inline-flex items-center justify-center rounded-xl bg-[#0B3D91] px-6 py-2.5 mb-6">
              <h3 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                Holomorfa no interior
              </h3>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-6">
              {/* Animated SVG unit circle */}
              <svg
                viewBox="0 0 185 156"
                className="w-44 h-36 shrink-0"
                role="img"
                aria-label="Círculo unitário sem singularidades no interior"
              >
                {/* Axes */}
                <line x1="16" y1={cy} x2="152" y2={cy} stroke="#0F172A" strokeWidth="2" />
                <polygon points="156,78 147,73 147,83" fill="#0F172A" />
                <line x1={cx} y1="142" x2={cx} y2="18" stroke="#0F172A" strokeWidth="2" />
                <polygon points="74,14 69,23 79,23" fill="#0F172A" />

                {/* Labels */}
                <text x="82" y="24" fontSize="14" fontWeight="600" fill="#0F172A" fontFamily="Fraunces, serif">
                  Im(z)
                </text>
                <text x="150" y="96" fontSize="14" fontWeight="600" fill="#0F172A" fontFamily="Fraunces, serif">
                  Re(z)
                </text>
                <text x="61" y="94" fontSize="13" fontWeight="600" fill="#475569">
                  0
                </text>
                <text x="116" y="136" fontSize="14" fontWeight="600" fill="#0F172A">
                  |z| = 1
                </text>

                {/* Unit circle C */}
                <circle
                  cx={cx}
                  cy={cy}
                  r={r}
                  fill="rgba(29, 78, 216, 0.08)"
                  stroke="#1D4ED8"
                  strokeWidth="3"
                />
                {/* Orientation arrow at top */}
                <polygon points="69,34 80,29 77,39" fill="#1D4ED8" />

                {/* Animated moving point z(t) */}
                <circle cx={px} cy={py} r="8" fill="rgba(29, 78, 216, 0.25)" />
                <circle cx={px} cy={py} r="4.5" fill="#1D4ED8" stroke="#FFFFFF" strokeWidth="1.5" />
              </svg>

              {/* Big mathematical formula */}
              <div className="flex-1 text-center sm:text-left">
                <p className="font-math-display text-3xl sm:text-4xl font-semibold text-[#0F172A] leading-tight">
                  <span className="inline-block align-middle text-4xl sm:text-5xl mr-1">∮</span>
                  <sub className="text-sm font-sans font-semibold not-italic mr-2">|z|=1</sub>
                  <span className="italic">z</span>
                  <sup className="text-xl">2</sup>{' '}
                  <span className="italic">dz</span> = 0
                </p>
                <p className="mt-3 text-base sm:text-lg text-slate-600 leading-relaxed">
                  A função <span className="font-math font-semibold text-slate-900">z²</span> é diferenciável em todo o plano complexo, portanto a integral fechada é exatamente zero.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-5 border-t border-slate-100 flex justify-end">
            <button
              type="button"
              onClick={onLoadHolomorphic}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#EEF4FF] text-[#0B3D91] font-semibold text-base hover:bg-[#DCE8FF] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Carregar z² no simulador
              <ArrowUpRight className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </article>

        {/* Card 2: Singularity inside (Burnt orange theme matching reference) */}
        <article className="flex flex-col justify-between rounded-2xl border-2 border-[#D95D00] bg-white p-6 sm:p-7">
          <div>
            <div className="inline-flex items-center justify-center rounded-xl bg-[#D95D00] px-6 py-2.5 mb-6">
              <h3 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                Singularidade no interior
              </h3>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-6">
              {/* Animated SVG unit circle with orange pole at z = 0 */}
              <svg
                viewBox="0 0 212 156"
                className="w-52 h-36 shrink-0"
                role="img"
                aria-label="Círculo unitário com polo em z igual a zero no interior"
              >
                {/* Axes */}
                <line x1="16" y1={cy} x2="152" y2={cy} stroke="#0F172A" strokeWidth="2" />
                <polygon points="156,78 147,73 147,83" fill="#0F172A" />
                <line x1={cx} y1="142" x2={cx} y2="18" stroke="#0F172A" strokeWidth="2" />
                <polygon points="74,14 69,23 79,23" fill="#0F172A" />

                {/* Labels */}
                <text x="30" y="24" fontSize="14" fontWeight="600" fill="#0F172A" fontFamily="Fraunces, serif">
                  Im(z)
                </text>
                <text x="150" y="96" fontSize="14" fontWeight="600" fill="#0F172A" fontFamily="Fraunces, serif">
                  Re(z)
                </text>
                <text x="61" y="95" fontSize="13" fontWeight="600" fill="#475569">
                  0
                </text>
                <text x="116" y="136" fontSize="14" fontWeight="600" fill="#0F172A">
                  |z| = 1
                </text>

                {/* Unit circle C */}
                <circle
                  cx={cx}
                  cy={cy}
                  r={r}
                  fill="rgba(234, 88, 12, 0.08)"
                  stroke="#1D4ED8"
                  strokeWidth="3"
                />
                {/* Orientation arrow */}
                <polygon points="69,34 80,29 77,39" fill="#1D4ED8" />

                {/* Pole callout box */}
                <line x1="120" y1="42" x2="81" y2="71" stroke="#D95D00" strokeWidth="2.2" />
                <polygon points="78,74 87,71 81,65" fill="#D95D00" />
                <rect x="116" y="18" width="90" height="25" rx="6" fill="#FFFFFF" stroke="#D95D00" strokeWidth="1.8" />
                <text x="161" y="35" textAnchor="middle" fontSize="12" fontWeight="700" fill="#9A3412">
                  polo em z = 0
                </text>

                {/* Pole dot */}
                <circle cx={cx} cy={cy} r="10" fill="rgba(217, 93, 0, 0.22)" />
                <circle cx={cx} cy={cy} r="5.5" fill="#D95D00" />

                {/* Animated moving point z(t) */}
                <circle cx={px} cy={py} r="8" fill="rgba(217, 93, 0, 0.25)" />
                <circle cx={px} cy={py} r="4.5" fill="#D95D00" stroke="#FFFFFF" strokeWidth="1.5" />
              </svg>

              {/* Big mathematical formula */}
              <div className="flex-1 text-center sm:text-left">
                <p className="font-math-display text-3xl sm:text-4xl font-semibold text-[#0F172A] leading-tight">
                  <span className="inline-block align-middle text-4xl sm:text-5xl mr-1">∮</span>
                  <sub className="text-sm font-sans font-semibold not-italic mr-2">|z|=1</sub>
                  <span className="inline-flex flex-col items-center align-middle leading-none mx-1 text-2xl sm:text-3xl">
                    <span className="border-b-2 border-[#0F172A] px-1 pb-0.5">1</span>
                    <span className="italic pt-0.5">z</span>
                  </span>{' '}
                  <span className="italic">dz</span> = 2π<span className="italic">i</span>
                </p>
                <p className="mt-3 text-base sm:text-lg text-slate-600 leading-relaxed">
                  O polo simples em <span className="font-math font-semibold text-slate-900">z = 0</span> está dentro do contorno, quebrando a hipótese de holomorfia e gerando resíduo não nulo.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-5 border-t border-slate-100 flex justify-end">
            <button
              type="button"
              onClick={onLoadSingularity}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FFF4EB] text-[#B84E00] font-semibold text-base hover:bg-[#FFE4CC] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Carregar 1/z no simulador
              <ArrowUpRight className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </article>
      </div>

      {/* Concluding Takeaway Banner (matching reference soft peach banner) */}
      <div className="rounded-2xl border-2 border-[#D95D00] bg-[#FFF4EB] px-6 py-6 sm:px-10 sm:py-7 text-center">
        <p className="font-math-display text-2xl sm:text-3xl font-semibold text-[#0F172A] leading-snug text-balance">
          Sem singularidades dentro de um contorno fechado → integral nula
          <span className="block text-lg sm:text-xl font-sans font-medium text-slate-700 mt-1.5">
            (sob as hipóteses do teorema em um domínio simplesmente conexo)
          </span>
        </p>
      </div>
    </section>
  );
};
