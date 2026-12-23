import React from 'react';

export type AppTab = 'theorem' | 'lab';

interface HeaderProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onJumpToComparison: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onSelectTab,
  onJumpToComparison,
}) => {
  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 sm:h-20 flex items-center justify-between gap-3 sm:gap-8">
        {/* Zone 1: Single-line display wordmark */}
        <a
          href="#topo"
          onClick={(e) => {
            e.preventDefault();
            onSelectTab('theorem');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="font-math-display text-lg sm:text-2xl font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0"
        >
          Teorema de Cauchy
        </a>

        {/* Zone 2: Clean single-line navigation links */}
        <nav
          aria-label="Navegação principal"
          className="hidden md:flex items-center gap-7 text-base font-medium text-slate-600"
        >
          <button
            type="button"
            onClick={() => onSelectTab('theorem')}
            aria-current={activeTab === 'theorem' ? 'page' : undefined}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
              activeTab === 'theorem'
                ? 'text-[#0B3D91] border-[#0B3D91] font-semibold'
                : 'border-transparent hover:text-[#0F172A]'
            }`}
          >
            Teorema Interativo
          </button>
          <button
            type="button"
            onClick={onJumpToComparison}
            className="py-1 border-b-2 border-transparent hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Casos Clássicos
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('lab')}
            aria-current={activeTab === 'lab' ? 'page' : undefined}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
              activeTab === 'lab'
                ? 'text-[#D95D00] border-[#D95D00] font-semibold'
                : 'border-transparent hover:text-[#0F172A]'
            }`}
          >
            Laboratório de Funções
          </button>
        </nav>

        {/* Zone 3: Single primary CTA */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => onSelectTab(activeTab === 'theorem' ? 'lab' : 'theorem')}
            className={`px-3.5 sm:px-5 py-2 sm:py-2.5 text-sm sm:text-base font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 ${
              activeTab === 'theorem'
                ? 'bg-[#D95D00] text-white hover:bg-[#B84E00] focus-visible:outline-[#D95D00]'
                : 'bg-[#0B3D91] text-white hover:bg-[#082E6F] focus-visible:outline-[#0B3D91]'
            }`}
          >
            {activeTab === 'theorem' ? 'Escrever Funções' : 'Voltar ao Teorema'}
          </button>
        </div>
      </div>
    </header>
  );
};
