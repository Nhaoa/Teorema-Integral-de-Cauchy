import React, { useEffect, useMemo, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import {
  c,
  abs,
  arg,
  formatComplex,
  formatSymbolicMultipleOfTwoPiI,
  isFiniteComplex,
} from '../math/complex';
import { parseComplexExpression } from '../math/parser';
import {
  ContourConfig,
  ContourShape,
  computeContourIntegral,
  detectSingularities,
} from '../math/contour';
import {
  FunctionLabCanvas,
  LabViewMode,
  ProbeReading,
} from './FunctionLabCanvas';

interface ExampleItem {
  expr: string;
  label: string;
  note: string;
}

const EXAMPLES: ExampleItem[] = [
  { expr: 'z^2', label: 'z²', note: 'Holomorfa' },
  { expr: '1/z', label: '1/z', note: 'Polo em 0' },
  { expr: '1/(z - 0.5)', label: '1/(z − 0.5)', note: 'Polo em 0.5' },
  { expr: '1/(z^2 + 1)', label: '1/(z² + 1)', note: 'Polos ±i' },
  { expr: 'sin(z)', label: 'sin(z)', note: 'Inteira' },
  { expr: 'exp(z)', label: 'exp(z)', note: 'Exponencial' },
  { expr: '(z + 1)/(z - 0.5i)', label: '(z+1)/(z−0.5i)', note: 'Polo imaginário' },
  { expr: 'z^3 - z', label: 'z³ − z', note: 'Polinômio' },
];

const VIEW_MODES: { id: LabViewMode; label: string }[] = [
  { id: 'mapping', label: 'Mapeamento z → f(z)' },
  { id: 'domain', label: 'Coloração de Domínio' },
  { id: 'integral', label: 'Integral de Contorno' },
];

const CONTOUR_SHAPES: { id: ContourShape; label: string }[] = [
  { id: 'circle', label: 'Círculo' },
  { id: 'ellipse', label: 'Elipse' },
  { id: 'blob', label: 'Laço livre' },
  { id: 'rectangle', label: 'Retângulo' },
];

interface FunctionLabTabProps {
  initialExpression: string;
}

export const FunctionLabTab: React.FC<FunctionLabTabProps> = ({ initialExpression }) => {
  const [draftExpr, setDraftExpr] = useState(initialExpression);
  const [activeExpr, setActiveExpr] = useState(initialExpression);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<LabViewMode>('mapping');
  const [contour, setContour] = useState<ContourConfig>({
    shape: 'circle',
    center: c(0, 0),
    radius: 1.0,
    orientation: 'ccw',
  });
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState(1.0);
  const [resetCounter, setResetCounter] = useState(0);
  const [probe, setProbe] = useState<ProbeReading | null>(null);

  useEffect(() => {
    setDraftExpr(initialExpression);
    const parsed = parseComplexExpression(initialExpression);
    if (parsed.ok) {
      setActiveExpr(initialExpression);
      setErrorMsg(null);
    }
  }, [initialExpression]);

  const parsedActive = useMemo(() => {
    const res = parseComplexExpression(activeExpr);
    if (res.ok) return res;
    // Fallback strictly for type-safety; activeExpr is only updated after validation succeeds
    return parseComplexExpression('z^2');
  }, [activeExpr]);

  const evalFn = parsedActive.ok ? parsedActive.evaluate : (z: ReturnType<typeof c>) => z;

  const integralResult = useMemo(
    () => computeContourIntegral(evalFn, contour, 360),
    [evalFn, contour]
  );

  const detectedPoles = useMemo(
    () => detectSingularities(evalFn, contour, 2.8),
    [evalFn, contour]
  );

  const polesInside = useMemo(
    () => detectedPoles.filter((p) => p.insideContour),
    [detectedPoles]
  );

  const symbolicIntegral = useMemo(() => {
    if (integralResult.hasPoleOnContour) return 'indefinida';
    return (
      formatSymbolicMultipleOfTwoPiI(integralResult.total) ??
      formatComplex(integralResult.total, 2)
    );
  }, [integralResult]);

  const isZeroIntegral =
    !integralResult.hasPoleOnContour && abs(integralResult.total) < 0.05;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const check = parseComplexExpression(draftExpr);
    if (!check.ok) {
      setErrorMsg(check.error);
      return;
    }
    setErrorMsg(null);
    setActiveExpr(draftExpr.trim());
    setResetCounter((n) => n + 1);
  };

  const handlePickExample = (expr: string) => {
    setDraftExpr(expr);
    setActiveExpr(expr);
    setErrorMsg(null);
    setResetCounter((n) => n + 1);
  };

  const handleReset = () => {
    setContour({ shape: 'circle', center: c(0, 0), radius: 1.0, orientation: 'ccw' });
    setSpeed(1.0);
    setIsPlaying(true);
    setResetCounter((n) => n + 1);
  };

  return (
    <div className="animate-fade-in space-y-8">
      {/* Header */}
      <section className="max-w-4xl mx-auto text-center pt-4">
        <h1 className="font-math-display text-4xl sm:text-5xl font-bold tracking-tight text-[#0F172A] leading-tight text-balance">
          Laboratório de Funções Complexas
        </h1>
        <p className="mt-3 text-xl sm:text-2xl text-slate-700 leading-relaxed text-balance">
          Escreva qualquer função <span className="font-math font-semibold text-slate-900">f(z)</span> para visualizar o mapeamento no plano complexo, as singularidades e a integral de contorno em tempo real.
        </p>
      </section>

      {/* Expression Input Card */}
      <section
        aria-label="Editor de função complexa"
        className="rounded-2xl border-2 border-slate-200 bg-white p-5 sm:p-7 space-y-5"
      >
        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <label
            htmlFor="function-input"
            className="font-math-display text-2xl sm:text-3xl font-bold text-[#0F172A] whitespace-nowrap shrink-0 flex items-center"
          >
            <span className="italic">f</span>(<span className="italic">z</span>) =
          </label>
          <input
            id="function-input"
            type="text"
            value={draftExpr}
            onChange={(e) => {
              setDraftExpr(e.target.value);
              if (errorMsg) setErrorMsg(null);
            }}
            placeholder="Ex.: 1/(z - 0.5), sin(z), z^2 + 1"
            autoComplete="off"
            spellCheck={false}
            aria-invalid={errorMsg ? 'true' : 'false'}
            aria-describedby="function-syntax-hint"
            className={`flex-1 px-4 py-3.5 rounded-xl border-2 font-mono text-xl sm:text-2xl font-medium text-[#0F172A] bg-white focus:outline-none transition-colors ${
              errorMsg
                ? 'border-red-600 focus:border-red-600'
                : 'border-slate-300 focus:border-[#0B3D91]'
            }`}
          />
          <button
            type="submit"
            className="px-7 py-3.5 rounded-xl bg-[#D95D00] text-white font-bold text-lg hover:bg-[#B84E00] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Visualizar
          </button>
        </form>

        {errorMsg ? (
          <div
            role="alert"
            data-testid="function-error"
            className="flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-base font-medium text-red-800"
          >
            <AlertCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        ) : (
          <p id="function-syntax-hint" className="text-base text-slate-600">
            Operadores suportados: <span className="font-mono text-slate-800">+ − * / ^</span> · Constantes: <span className="font-mono text-slate-800">i, pi, e</span> · Funções: <span className="font-mono text-slate-800">sin, cos, tan, exp, ln, sqrt, sinh, cosh, conj</span>
          </p>
        )}

        {/* Quick Examples */}
        <div className="pt-2 border-t border-slate-100">
          <p className="text-sm font-semibold text-slate-500 mb-2.5">Exemplos rápidos:</p>
          <div className="flex flex-wrap gap-2.5">
            {EXAMPLES.map((ex) => {
              const active = activeExpr === ex.expr;
              return (
                <button
                  key={ex.expr}
                  type="button"
                  onClick={() => handlePickExample(ex.expr)}
                  className={`px-3.5 py-2 rounded-xl border text-base font-mono font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#0B3D91] text-white border-[#0B3D91]'
                      : 'bg-white text-slate-800 border-slate-200 hover:border-slate-400 hover:bg-slate-50'
                  }`}
                >
                  {ex.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Visualization Mode Switcher + Main Workspace */}
      <section className="space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          {/* Segmented Visualization Mode Buttons */}
          <div
            role="group"
            aria-label="Modo de visualização"
            className="inline-flex flex-wrap items-center gap-1.5 p-1.5 bg-slate-100 rounded-xl"
          >
            {VIEW_MODES.map((m) => {
              const selected = viewMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setViewMode(m.id)}
                  aria-pressed={selected}
                  className={`px-4 py-2.5 rounded-lg text-base font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    selected
                      ? 'bg-white text-[#0F172A] shadow-xs'
                      : 'text-slate-600 hover:text-[#0F172A]'
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>

          {/* Live Contour Integral Banner */}
          <div
            data-testid="lab-integral-summary"
            className={`inline-flex items-center gap-3 px-5 py-2.5 rounded-xl border-2 ${
              integralResult.hasPoleOnContour
                ? 'border-amber-500 bg-amber-50 text-amber-900'
                : isZeroIntegral
                  ? 'border-[#0B3D91] bg-[#F5F9FF] text-[#0F172A]'
                  : 'border-[#D95D00] bg-[#FFF4EB] text-[#0F172A]'
            }`}
          >
            {integralResult.hasPoleOnContour || !isZeroIntegral ? (
              <AlertTriangle className="w-5 h-5 text-[#D95D00] shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-[#0B3D91] shrink-0" aria-hidden="true" />
            )}
            <span className="text-base sm:text-lg font-semibold whitespace-nowrap">
              ∮<sub className="italic">C</sub> f(z) dz ={' '}
              <span className="font-mono font-bold tabular-nums">{symbolicIntegral}</span>
            </span>
          </div>
        </div>

        {/* Main Canvas */}
        <FunctionLabCanvas
          fn={evalFn}
          expressionKey={activeExpr}
          viewMode={viewMode}
          contour={contour}
          poles={detectedPoles}
          integralResult={integralResult}
          isPlaying={isPlaying}
          speed={speed}
          resetCounter={resetCounter}
          onMoveContour={(center) => setContour((prev) => ({ ...prev, center }))}
          onProbeChange={setProbe}
        />

        {/* Controls & Live Inspector Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Playback & Contour Parameters */}
          <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0B3D91] text-white font-semibold text-base hover:bg-[#082E6F] transition-colors cursor-pointer whitespace-nowrap"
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
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-800 font-semibold text-base hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
                {contour.orientation === 'ccw' ? 'Anti-horário (+)' : 'Horário (−)'}
              </button>

              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 font-semibold text-base hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                Centralizar C
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2 border-t border-slate-100">
              <div>
                <div className="flex items-center justify-between text-base font-semibold text-slate-800 mb-2">
                  <label htmlFor="lab-radius">Raio do contorno R</label>
                  <span className="font-mono tabular-nums text-[#0B3D91]">
                    {contour.radius.toFixed(2)}
                  </span>
                </div>
                <input
                  id="lab-radius"
                  type="range"
                  min={0.4}
                  max={2.0}
                  step={0.05}
                  value={contour.radius}
                  onChange={(e) =>
                    setContour((prev) => ({ ...prev, radius: Number(e.target.value) }))
                  }
                  className="cauchy-slider w-full"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-base font-semibold text-slate-800 mb-2">
                  <label htmlFor="lab-speed">Velocidade</label>
                  <span className="font-mono tabular-nums text-[#0B3D91]">
                    {speed.toFixed(1)}x
                  </span>
                </div>
                <input
                  id="lab-speed"
                  type="range"
                  min={0.2}
                  max={2.4}
                  step={0.2}
                  value={speed}
                  onChange={(e) => setSpeed(Number(e.target.value))}
                  className="cauchy-slider w-full"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-base font-semibold text-slate-700 mr-2">Contorno:</span>
              {CONTOUR_SHAPES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setContour((prev) => ({ ...prev, shape: s.id }))}
                  className={`px-3.5 py-2 rounded-xl text-sm sm:text-base font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                    contour.shape === s.id
                      ? 'bg-[#0F172A] text-white border-[#0F172A]'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {/* Behavior Inspector (Numerical Integral, Poles & Live Cursor Probe) */}
          <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
            <h2 className="font-sans text-xl font-bold text-[#0F172A]">
              Análise em tempo real
            </h2>

            <div className="space-y-2.5 text-base">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-slate-600 font-medium">Integral numérica:</span>
                <span
                  data-testid="lab-numeric-integral"
                  className="font-mono font-semibold tabular-nums text-[#0F172A]"
                >
                  {integralResult.hasPoleOnContour
                    ? 'indefinida'
                    : formatComplex(integralResult.total, 3)}
                </span>
              </div>

              <div className="flex items-baseline justify-between gap-2">
                <span className="text-slate-600 font-medium">Singularidades detectadas:</span>
                <span
                  data-testid="lab-poles-count"
                  className="font-mono font-semibold tabular-nums text-[#D95D00]"
                >
                  {detectedPoles.length === 0
                    ? 'Nenhuma na janela'
                    : `${detectedPoles.length} (${polesInside.length} dentro de C)`}
                </span>
              </div>

              {detectedPoles.length > 0 && (
                <div className="pt-2 border-t border-slate-100 text-sm sm:text-base text-slate-700 space-y-1">
                  {detectedPoles.map((p, idx) => (
                    <div key={idx} className="flex items-center justify-between font-mono tabular-nums">
                      <span>z₀ ≈ {formatComplex(p.location, 2)}</span>
                      <span
                        className={
                          p.insideContour
                            ? 'font-sans font-semibold text-[#D95D00]'
                            : 'font-sans font-medium text-slate-500'
                        }
                      >
                        {p.insideContour ? 'Dentro de C' : 'Fora de C'}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Live Hover Probe */}
              <div className="pt-3 border-t border-slate-100">
                <p className="text-sm font-semibold text-slate-500 mb-1.5">
                  Sonda do cursor (passe o mouse no plano z):
                </p>
                {probe ? (
                  <div className="grid grid-cols-2 gap-2 font-mono text-sm tabular-nums text-slate-800">
                    <div>z = {formatComplex(probe.z, 2)}</div>
                    <div>
                      f(z) = {isFiniteComplex(probe.w) ? formatComplex(probe.w, 2) : '∞'}
                    </div>
                    <div>|f(z)| = {isFiniteComplex(probe.w) ? abs(probe.w).toFixed(2) : '∞'}</div>
                    <div>
                      arg = {isFiniteComplex(probe.w) ? `${((arg(probe.w) * 180) / Math.PI).toFixed(0)}°` : '—'}
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-slate-500">
                    Arraste o contorno C ou passe o cursor sobre o plano z para medir z e f(z).
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
