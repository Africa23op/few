import { useEffect, useState } from 'react';
import { ActionsSummaryTab } from './components/ActionsSummaryTab';
import { FlowConstructorTab } from './components/FlowConstructorTab';
import { HordeBuilderTab } from './components/HordeBuilderTab';
import { ProgressTrack } from './components/ProgressTrack';
import { StageDetailPanel } from './components/StageDetailPanel';
import {
  INITIAL_FLOW_STATE,
  type FlowState,
} from './data/flowConstructorModel';
import {
  DEFAULT_SENSORY_CONFIG,
  HORDE_PRESETS,
  type HordeConfigState,
} from './data/hordeBuilderModel';
import {
  INITIAL_STAGES,
  computeOverallStats,
  toggleMiniStep,
  type ActionFilter,
  type ProgressStage,
} from './data/progressModel';

type ActiveTab = 'timeline' | 'actions' | 'hordes' | 'constructor';

const STORAGE_KEY = 'undeadnights_progress_stages_v4';
const HORDE_STORAGE_KEY = 'undeadnights_horde_config_v2';
const FLOW_STORAGE_KEY = 'undeadnights_flow_constructor_v1';

function loadInitialStages(): ProgressStage[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_STAGES;
    const parsed = JSON.parse(raw) as ProgressStage[];
    if (!Array.isArray(parsed) || parsed.length !== INITIAL_STAGES.length) {
      return INITIAL_STAGES;
    }
    return parsed;
  } catch {
    return INITIAL_STAGES;
  }
}

function loadInitialHordeConfig(): HordeConfigState {
  try {
    const raw = window.localStorage.getItem(HORDE_STORAGE_KEY);
    if (!raw) return HORDE_PRESETS[0].config;
    const parsed = JSON.parse(raw) as HordeConfigState;
    if (!parsed || !Array.isArray(parsed.mobs)) {
      return HORDE_PRESETS[0].config;
    }
    return {
      ...HORDE_PRESETS[0].config,
      ...parsed,
      sensory: {
        ...DEFAULT_SENSORY_CONFIG,
        ...(parsed.sensory ?? {}),
      },
    };
  } catch {
    return HORDE_PRESETS[0].config;
  }
}

function loadInitialFlowState(): FlowState {
  try {
    const raw = window.localStorage.getItem(FLOW_STORAGE_KEY);
    if (!raw) return INITIAL_FLOW_STATE;
    const parsed = JSON.parse(raw) as FlowState;
    if (!parsed || !Array.isArray(parsed.blocks) || !Array.isArray(parsed.connections)) {
      return INITIAL_FLOW_STATE;
    }
    return parsed;
  } catch {
    return INITIAL_FLOW_STATE;
  }
}

export default function App() {
  const [stages, setStages] = useState<ProgressStage[]>(loadInitialStages);
  const [hordeConfig, setHordeConfig] = useState<HordeConfigState>(loadInitialHordeConfig);
  const [flowState, setFlowState] = useState<FlowState>(loadInitialFlowState);
  const [activeTab, setActiveTab] = useState<ActiveTab>('timeline');
  const [selectedStageId, setSelectedStageId] = useState<string>(
    INITIAL_STAGES[7].id
  );
  const [actionFilter, setActionFilter] = useState<ActionFilter>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stages));
    } catch {
      // Ignore storage quota errors
    }
  }, [stages]);

  useEffect(() => {
    try {
      window.localStorage.setItem(HORDE_STORAGE_KEY, JSON.stringify(hordeConfig));
    } catch {
      // Ignore storage quota errors
    }
  }, [hordeConfig]);

  useEffect(() => {
    try {
      window.localStorage.setItem(FLOW_STORAGE_KEY, JSON.stringify(flowState));
    } catch {
      // Ignore storage quota errors
    }
  }, [flowState]);

  const stats = computeOverallStats(stages);
  const selectedIndex = stages.findIndex((s) => s.id === selectedStageId);
  const activeStage = stages[selectedIndex >= 0 ? selectedIndex : 0];

  const handleToggleMiniStep = (stageId: string, miniStepId: string) => {
    setStages((prev) => toggleMiniStep(prev, stageId, miniStepId));
  };

  const handleResetAll = () => {
    setStages(INITIAL_STAGES);
    setSelectedStageId(INITIAL_STAGES[7].id);
    setActionFilter('all');
    setSearchQuery('');
    setHordeConfig(HORDE_PRESETS[0].config);
    setFlowState(INITIAL_FLOW_STATE);
  };

  const handleJumpToStage = (stageId: string) => {
    setSelectedStageId(stageId);
    setActiveTab('timeline');
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Three-zone Top Bar with 4 tabs */}
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            Undead Nights
          </span>

          <nav
            aria-label="Основные разделы"
            role="tablist"
            className="order-3 lg:order-none w-full lg:w-auto flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-medium border-t border-slate-100 lg:border-t-0 pt-2.5 lg:pt-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'timeline'}
              onClick={() => setActiveTab('timeline')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                activeTab === 'timeline'
                  ? 'border-blue-600 text-slate-900 font-semibold'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Линия прогресса
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'actions'}
              onClick={() => setActiveTab('actions')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                activeTab === 'actions'
                  ? 'border-blue-600 text-slate-900 font-semibold'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Все действия кратко
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'hordes'}
              onClick={() => setActiveTab('hordes')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                activeTab === 'hordes'
                  ? 'border-blue-600 text-slate-900 font-semibold'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Орды зомби
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'constructor'}
              onClick={() => setActiveTab('constructor')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                activeTab === 'constructor'
                  ? 'border-blue-600 text-slate-900 font-semibold'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Конструктор
            </button>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={handleResetAll}
              className="px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 cursor-pointer"
            >
              Сбросить отметки
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1200px] w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {(activeTab === 'timeline' || activeTab === 'actions') && (
          <section aria-label="Сводка прогресса">
            <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
                  Прогресс оптимизации мода Undead Nights
                </h1>
                <p className="mt-1.5 text-sm text-slate-600 max-w-2xl">
                  Закрашенные точки показывают выполненные этапы, а незакрашенные — что осталось сделать. Откройте любую точку для просмотра мини-этапов.
                </p>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 border border-slate-200 rounded-xl overflow-hidden">
              <div className="bg-white p-4">
                <div className="text-xs text-slate-500">Выполнено этапов</div>
                <div className="mt-1 text-xl font-semibold text-emerald-700 font-mono-tabular">
                  {stats.completedStages} / {stats.totalStages}
                </div>
              </div>
              <div className="bg-white p-4">
                <div className="text-xs text-slate-500">Осталось этапов</div>
                <div className="mt-1 text-xl font-semibold text-slate-900 font-mono-tabular">
                  {stats.pendingStages + stats.inProgressStages}
                </div>
              </div>
              <div className="bg-white p-4">
                <div className="text-xs text-slate-500">Мини-этапов готово</div>
                <div className="mt-1 text-xl font-semibold text-slate-900 font-mono-tabular">
                  {stats.completedMiniSteps} / {stats.totalMiniSteps}
                </div>
              </div>
              <div className="bg-white p-4">
                <div className="text-xs text-slate-500">Общий прогресс</div>
                <div className="mt-1 text-xl font-semibold text-blue-700 font-mono-tabular">
                  {stats.percentComplete}%
                </div>
              </div>
            </div>
          </section>
        )}

        {activeTab === 'timeline' && (
          <div role="tabpanel" aria-label="Линия прогресса" className="space-y-6">
            <ProgressTrack
              stages={stages}
              selectedStageId={activeStage.id}
              onSelectStage={setSelectedStageId}
            />
            <StageDetailPanel
              stage={activeStage}
              totalStages={stages.length}
              hasPrev={selectedIndex > 0}
              hasNext={selectedIndex < stages.length - 1}
              onPrev={() => {
                if (selectedIndex > 0) {
                  setSelectedStageId(stages[selectedIndex - 1].id);
                }
              }}
              onNext={() => {
                if (selectedIndex < stages.length - 1) {
                  setSelectedStageId(stages[selectedIndex + 1].id);
                }
              }}
              onToggleMiniStep={handleToggleMiniStep}
            />
          </div>
        )}

        {activeTab === 'actions' && (
          <div role="tabpanel" aria-label="Все действия кратко">
            <ActionsSummaryTab
              stages={stages}
              filter={actionFilter}
              searchQuery={searchQuery}
              onFilterChange={setActionFilter}
              onSearchChange={setSearchQuery}
              onJumpToStage={handleJumpToStage}
            />
          </div>
        )}

        {activeTab === 'hordes' && (
          <div role="tabpanel" aria-label="Орды зомби">
            <HordeBuilderTab config={hordeConfig} onChange={setHordeConfig} />
          </div>
        )}

        {activeTab === 'constructor' && (
          <div role="tabpanel" aria-label="Конструктор">
            <FlowConstructorTab flowState={flowState} onChange={setFlowState} />
          </div>
        )}
      </main>
    </div>
  );
}
