import { useState } from 'react';
import { AppTab, Header } from './components/Header';
import { TheoremTab } from './components/TheoremTab';
import { FunctionLabTab } from './components/FunctionLabTab';

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('theorem');
  const [labExpression, setLabExpression] = useState('1/(z - 0.5)');

  const handleOpenFunctionLab = (expression: string) => {
    setLabExpression(expression);
    setActiveTab('lab');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleJumpToComparison = () => {
    setActiveTab('theorem');
    setTimeout(() => {
      const el = document.getElementById('casos-classicos');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  return (
    <div className="min-h-screen bg-white text-[#0F172A] flex flex-col">
      <Header
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onJumpToComparison={handleJumpToComparison}
      />

      {/* Primary Accessible Tab Bar (large, crystal clear, mobile + desktop friendly) */}
      <div className="bg-white border-b border-slate-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-3 flex justify-center">
          <div
            role="tablist"
            aria-label="Seções do aplicativo"
            className="w-full sm:w-auto inline-flex items-center gap-1 p-1.5 rounded-2xl bg-slate-100"
          >
            <button
              id="tab-theorem"
              type="button"
              role="tab"
              aria-selected={activeTab === 'theorem'}
              aria-controls="panel-theorem"
              onClick={() => setActiveTab('theorem')}
              className={`flex-1 sm:flex-initial px-3 sm:px-7 py-2 sm:py-2.5 rounded-xl text-sm sm:text-lg font-bold transition-colors cursor-pointer whitespace-nowrap text-center ${
                activeTab === 'theorem'
                  ? 'bg-white text-[#0B3D91] shadow-xs'
                  : 'text-slate-600 hover:text-[#0F172A]'
              }`}
            >
              Teorema Interativo
            </button>
            <button
              id="tab-lab"
              type="button"
              role="tab"
              aria-selected={activeTab === 'lab'}
              aria-controls="panel-lab"
              onClick={() => setActiveTab('lab')}
              className={`flex-1 sm:flex-initial px-3 sm:px-7 py-2 sm:py-2.5 rounded-xl text-sm sm:text-lg font-bold transition-colors cursor-pointer whitespace-nowrap text-center ${
                activeTab === 'lab'
                  ? 'bg-white text-[#D95D00] shadow-xs'
                  : 'text-slate-600 hover:text-[#0F172A]'
              }`}
            >
              Laboratório de Funções
            </button>
          </div>
        </div>
      </div>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-5 sm:py-7">
        {activeTab === 'theorem' ? (
          <div id="panel-theorem" role="tabpanel" aria-labelledby="tab-theorem">
            <TheoremTab onOpenFunctionLab={handleOpenFunctionLab} />
          </div>
        ) : (
          <div id="panel-lab" role="tabpanel" aria-labelledby="tab-lab">
            <FunctionLabTab initialExpression={labExpression} />
          </div>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-base text-slate-500">
          <p>Análise Complexa Interativa · Teorema Integral de Cauchy</p>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => {
                setActiveTab('theorem');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="hover:text-[#0F172A] transition-colors cursor-pointer"
            >
              Teorema
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('lab');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="hover:text-[#0F172A] transition-colors cursor-pointer"
            >
              Laboratório de Funções
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
