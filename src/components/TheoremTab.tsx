import React, { useMemo, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
} from 'lucide-react';
import {
  Complex,
  c,
  div,
  exp,
  mul,
  add,
  sub,
  ONE,
  formatComplex,
  formatSymbolicMultipleOfTwoPiI,
} from '../math/complex';
import {
  ContourConfig,
  ContourShape,
  classifyPointRelativeToContour,
  computeContourIntegral,
} from '../math/contour';
import { TheoremCanvas } from './TheoremCanvas';
import { ComparisonCards } from './ComparisonCards';

type PresetId = 'z2' | 'invZ' | 'expZ' | 'invZ2' | 'resVar';

interface TheoremPreset {
  id: PresetId;
  label: string;
  formulaHtml: string;
  hasPole: boolean;
  description: string;
  buildFn: (pole: Complex) => (z: Complex) => Complex;
}

const PRESETS: TheoremPreset[] = [
  {
    id: 'z2',
    label: 'z²',
    formulaHtml: 'z²',
    hasPole: false,
    description: 'Função inteira (holomorfa em todo o plano complexo ℂ).',
    buildFn: () => (z) => mul(z, z),
  },
  {
    id: 'invZ',
    label: '1 / (z − z₀)',
    formulaHtml: '1 / (z − z₀)',
    hasPole: true,
    description: 'Polo simples em z₀ com resíduo 1. Vale 2πi quando z₀ está dentro de C.',
    buildFn: (pole) => (z) => div(ONE, sub(z, pole)),
  },
  {
    id: 'expZ',
    label: 'eᶻ',
    formulaHtml: 'eᶻ',
    hasPole: false,
    description: 'Exponencial complexa: holomorfa em todo ℂ, sempre com integral fechada nula.',
    buildFn: () => (z) => exp(z),
  },
  {
    id: 'invZ2',
    label: '1 / (z − z₀)²',
    formulaHtml: '1 / (z − z₀)²',
    hasPole: true,
    description: 'Polo duplo em z₀, mas com resíduo 0 — possui primitiva −1/(z − z₀) fora de z₀!',
    buildFn: (pole) => (z) => {
      const d = sub(z, pole);
      return div(ONE, mul(d, d));
    },
  },
  {
    id: 'resVar',
    label: '(z + 1) / (z − z₀)',
    formulaHtml: '(z + 1) / (z − z₀)',
    hasPole: true,
    description: 'Polo simples em z₀ com resíduo (z₀ + 1): o valor da integral depende da posição de z₀.',
    buildFn: (pole) => (z) => div(add(z, ONE), sub(z, pole)),
  },
];

const SHAPES: { id: ContourShape; label: string }[] = [
  { id: 'circle', label: 'Círculo' },
  { id: 'ellipse', label: 'Elipse' },
  { id: 'blob', label: 'Laço livre' },
  { id: 'rectangle', label: 'Retângulo' },
];

interface TheoremTabProps {
  onOpenFunctionLab: (expression: string) => void;
}

export const TheoremTab: React.FC<TheoremTabProps> = ({ onOpenFunctionLab }) => {
  const [presetId, setPresetId] = useState<PresetId>('z2');
  const [contour, setContour] = useState<ContourConfig>({
    shape: 'blob',
    center: c(0, 0),
    radius: 1.05,
    orientation: 'ccw',
  });
  const [pole, setPole] = useState<Complex>(c(0, 0));
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState(1.0);
  const [resetCounter, setResetCounter] = useState(0);

  const activePreset = PRESETS.find((p) => p.id === presetId) ?? PRESETS[0];
  const activePole = activePreset.hasPole ? pole : null;

  const poleRelation = useMemo(() => {
    if (!activePole) return 'none' as const;
    return classifyPointRelativeToContour(activePole, contour, 0.09);
  }, [activePole, contour]);

  const integralResult = useMemo(() => {
    const fn = activePreset.buildFn(pole);
    return computeContourIntegral(fn, contour, 360);
  }, [activePreset, pole, contour]);

  const symbolicValue = useMemo(() => {
    if (integralResult.hasPoleOnContour || poleRelation === 'boundary') {
      return 'indefinida';
    }
    const sym = formatSymbolicMultipleOfTwoPiI(integralResult.total);
    if (sym) return sym;
    return formatComplex(integralResult.total, 2);
  }, [integralResult, poleRelation]);

  const isZeroIntegral =
    !integralResult.hasPoleOnContour &&
    poleRelation !== 'boundary' &&
    Math.hypot(integralResult.total.re, integralResult.total.im) < 0.05;

  const handleLoadHolomorphic = () => {
    setPresetId('z2');
    setContour({ shape: 'circle', center: c(0, 0), radius: 1.0, orientation: 'ccw' });
    setResetCounter((n) => n + 1);
    window.scrollTo({ top: 180, behavior: 'smooth' });
  };

  const handleLoadSingularity = () => {
    setPresetId('invZ');
    setPole(c(0, 0));
    setContour({ shape: 'circle', center: c(0, 0), radius: 1.0, orientation: 'ccw' });
    setResetCounter((n) => n + 1);
    window.scrollTo({ top: 180, behavior: 'smooth' });
  };

  const handleReset = () => {
    setContour({ shape: 'circle', center: c(0, 0), radius: 1.0, orientation: 'ccw' });
    setPole(c(0, 0));
    setSpeed(1.0);
    setIsPlaying(true);
    setResetCounter((n) => n + 1);
  };

  const handleSendToLab = () => {
    const exprMap: Record<PresetId, string> = {
      z2: 'z^2',
      invZ:
        pole.re === 0 && pole.im === 0
          ? '1/z'
          : `1/(z - (${pole.re.toFixed(1)} + ${pole.im.toFixed(1)}*i))`,
      expZ: 'exp(z)',
      invZ2:
        pole.re === 0 && pole.im === 0
          ? '1/z^2'
          : `1/(z - (${pole.re.toFixed(1)} + ${pole.im.toFixed(1)}*i))^2`,
      resVar: '(z + 1)/(z - 0.5)',
    };
    onOpenFunctionLab(exprMap[presetId]);
  };

  return (
    <div className="animate-fade-in">
      {/* Hero section matching the crisp white reference poster with big bold typography */}
      <section id="topo" className="text-center max-w-4xl mx-auto pt-1 pb-7">
        <h1 className="font-math-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-[#0F172A] leading-[1.08] text-balance">
          Teorema Integral de Cauchy
        </h1>
        <p className="mt-3 text-lg sm:text-2xl text-slate-700 leading-relaxed max-w-3xl mx-auto text-balance">
          Um contorno fechado resulta em zero quando a função é holomorfa em todo um domínio simplesmente conexo.
        </p>

        {/* Iconic burnt-orange bordered formula box — dynamically reflects live simulation */}
        <div className="mt-5 inline-flex flex-col items-center">
          <div
            data-testid="hero-formula-box"
            className={`rounded-2xl border-[3px] px-7 sm:px-11 py-3.5 sm:py-4 bg-white transition-colors ${
              isZeroIntegral ? 'border-[#D95D00]' : 'border-[#D95D00] bg-[#FFF9F5]'
            }`}
          >
            <div className="font-math-display text-3xl sm:text-5xl font-semibold text-[#0F172A] flex items-center justify-center gap-3 flex-wrap">
              <span>
                <span className="text-4xl sm:text-6xl align-middle mr-0.5">∮</span>
                <sub className="text-lg sm:text-2xl italic font-semibold">C</sub>
              </span>
              <span className="italic">f</span>
              <span>
                (<span className="italic">z</span>) <span className="italic">dz</span>
              </span>
              <span>=</span>
              <span
                className={`tabular-nums ${
                  isZeroIntegral ? 'text-[#0B3D91]' : 'text-[#D95D00]'
                }`}
              >
                {symbolicValue}
              </span>
            </div>
          </div>
          <p className="mt-2.5 text-sm sm:text-base text-slate-500 font-medium">
            Função ativa: <span className="font-mono text-slate-800 font-semibold">f(z) = {activePreset.formulaHtml}</span> · Orientação{' '}
            {contour.orientation === 'ccw' ? 'anti-horária (+)' : 'horária (−)'}
          </p>
        </div>
      </section>

      {/* Interactive Two-Zone Sandbox Stage */}
      <section aria-label="Simulador interativo do Teorema de Cauchy" className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Zone (65%): Live Interactive Canvas */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-5">
          <TheoremCanvas
            contour={contour}
            pole={activePole}
            poleRelation={poleRelation}
            integralResult={integralResult}
            isPlaying={isPlaying}
            speed={speed}
            resetCounter={resetCounter}
            onMoveContour={(center) => setContour((prev) => ({ ...prev, center }))}
            onMovePole={(nextPole) => setPole(nextPole)}
          />

          {/* Playback & Orientation Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 px-5 py-4">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0B3D91] text-white font-semibold text-base hover:bg-[#082E6F] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {isPlaying ? (
                  <>
                    <Pause className="w-4 h-4" aria-hidden="true" />
                    Pausar
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" aria-hidden="true" />
                    Animar
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() =>
                  setContour((prev) => ({
                    ...prev,
                    orientation: prev.orientation === 'ccw' ? 'cw' : 'ccw',
                  }))
                }
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-800 font-semibold text-base hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
                {contour.orientation === 'ccw' ? 'Sentido Anti-horário' : 'Sentido Horário'}
              </button>

              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 font-semibold text-base hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                Reiniciar
              </button>
            </div>

            <div className="flex items-center gap-3 min-w-[190px]">
              <label htmlFor="theorem-speed" className="text-sm sm:text-base font-semibold text-slate-700 whitespace-nowrap">
                Velocidade: <span className="font-mono tabular-nums text-[#0B3D91]">{speed.toFixed(1)}x</span>
              </label>
              <input
                id="theorem-speed"
                type="range"
                min={0.2}
                max={2.4}
                step={0.2}
                value={speed}
                onChange={(e) => setSpeed(Number(e.target.value))}
                className="cauchy-slider w-28"
              />
            </div>
          </div>
        </div>

        {/* Right Zone (35%): Control & Concept Deck */}
        <aside className="lg:col-span-5 xl:col-span-4 space-y-6">
          {/* Live Status & Integral Numerical Readout */}
          <div
            data-testid="theorem-status-panel"
            className={`rounded-2xl border-2 p-6 transition-colors ${
              poleRelation === 'inside'
                ? 'border-[#D95D00] bg-[#FFF4EB]'
                : poleRelation === 'boundary'
                  ? 'border-amber-500 bg-amber-50'
                  : 'border-[#0B3D91] bg-[#F5F9FF]'
            }`}
          >
            <div className="flex items-start gap-3">
              {poleRelation === 'inside' || poleRelation === 'boundary' ? (
                <AlertTriangle
                  className="w-7 h-7 text-[#D95D00] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
              ) : (
                <CheckCircle2
                  className="w-7 h-7 text-[#0B3D91] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
              )}
              <div>
                <h2 className="font-sans text-xl sm:text-2xl font-bold text-[#0F172A]">
                  {poleRelation === 'inside'
                    ? 'Singularidade no interior'
                    : poleRelation === 'boundary'
                      ? 'Polo sobre o contorno'
                      : 'Holomorfa no interior'}
                </h2>
                <p className="mt-1.5 text-base text-slate-700 leading-snug">
                  {activePreset.description}
                </p>
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-slate-200/80 grid grid-cols-1 gap-2">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-semibold text-slate-600">Valor numérico:</span>
                <span
                  data-testid="integral-numeric-value"
                  className="font-mono text-xl sm:text-2xl font-semibold tabular-nums text-[#0F172A]"
                >
                  {integralResult.hasPoleOnContour || poleRelation === 'boundary'
                    ? 'indefinido'
                    : formatComplex(integralResult.total, 3)}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-semibold text-slate-600">Forma simbólica:</span>
                <span className="font-math-display text-2xl font-bold text-[#D95D00] tabular-nums">
                  {symbolicValue}
                </span>
              </div>
            </div>
          </div>

          {/* Function Preset Selector */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
            <div>
              <h3 className="text-lg sm:text-xl font-bold text-[#0F172A] mb-3">
                1. Escolha a função f(z)
              </h3>
              <div className="grid grid-cols-2 gap-2.5">
                {PRESETS.map((preset, idx) => {
                  const selected = preset.id === presetId;
                  const spanTwo = idx === PRESETS.length - 1 && PRESETS.length % 2 === 1;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setPresetId(preset.id)}
                      className={`${spanTwo ? 'col-span-2' : ''} px-3.5 py-3 rounded-xl text-base font-mono font-semibold border transition-colors cursor-pointer text-left whitespace-nowrap ${
                        selected
                          ? preset.hasPole
                            ? 'bg-[#D95D00] text-white border-[#D95D00]'
                            : 'bg-[#0B3D91] text-white border-[#0B3D91]'
                          : 'bg-white text-slate-800 border-slate-200 hover:border-slate-400'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Contour Shape Selector (Invariance by deformation) */}
            <div>
              <h3 className="text-lg sm:text-xl font-bold text-[#0F172A] mb-3">
                2. Forma do contorno C
              </h3>
              <div className="grid grid-cols-2 gap-2.5">
                {SHAPES.map((s) => {
                  const selected = contour.shape === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setContour((prev) => ({ ...prev, shape: s.id }))}
                      className={`px-3.5 py-2.5 rounded-xl text-base font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                        selected
                          ? 'bg-[#0F172A] text-white border-[#0F172A]'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                      }`}
                    >
                      {s.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sliders */}
            <div className="space-y-4 pt-2 border-t border-slate-100">
              <div>
                <div className="flex items-center justify-between text-base font-semibold text-slate-800 mb-2">
                  <label htmlFor="contour-radius">Raio do contorno R</label>
                  <span className="font-mono tabular-nums text-[#0B3D91]">
                    {contour.radius.toFixed(2)}
                  </span>
                </div>
                <input
                  id="contour-radius"
                  type="range"
                  min={0.45}
                  max={1.9}
                  step={0.05}
                  value={contour.radius}
                  onChange={(e) =>
                    setContour((prev) => ({ ...prev, radius: Number(e.target.value) }))
                  }
                  className="cauchy-slider w-full"
                />
              </div>

              {activePreset.hasPole && (
                <>
                  <div>
                    <div className="flex items-center justify-between text-base font-semibold text-slate-800 mb-2">
                      <label htmlFor="pole-re">Posição do polo Re(z₀)</label>
                      <span className="font-mono tabular-nums text-[#D95D00]">
                        {pole.re.toFixed(2)}
                      </span>
                    </div>
                    <input
                      id="pole-re"
                      type="range"
                      min={-2.0}
                      max={2.0}
                      step={0.05}
                      value={pole.re}
                      onChange={(e) =>
                        setPole((prev) => ({ ...prev, re: Number(e.target.value) }))
                      }
                      className="cauchy-slider cauchy-slider-orange w-full"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between text-base font-semibold text-slate-800 mb-2">
                      <label htmlFor="pole-im">Posição do polo Im(z₀)</label>
                      <span className="font-mono tabular-nums text-[#D95D00]">
                        {pole.im.toFixed(2)}i
                      </span>
                    </div>
                    <input
                      id="pole-im"
                      type="range"
                      min={-2.0}
                      max={2.0}
                      step={0.05}
                      value={pole.im}
                      onChange={(e) =>
                        setPole((prev) => ({ ...prev, im: Number(e.target.value) }))
                      }
                      className="cauchy-slider cauchy-slider-orange w-full"
                    />
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={handleSendToLab}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl border-2 border-[#D95D00] text-[#B84E00] bg-white hover:bg-[#FFF4EB] font-bold text-base transition-colors cursor-pointer"
            >
              <Sparkles className="w-5 h-5" aria-hidden="true" />
              Abrir no Laboratório de Funções
            </button>
          </div>
        </aside>
      </section>

      {/* Side-by-Side Comparison Cards & Bottom Takeaway Banner */}
      <ComparisonCards
        onLoadHolomorphic={handleLoadHolomorphic}
        onLoadSingularity={handleLoadSingularity}
      />
    </div>
  );
};
