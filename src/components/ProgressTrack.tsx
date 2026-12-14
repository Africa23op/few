import { Check } from 'lucide-react';
import {
  computeStageStatus,
  type ProgressStage,
  type StepStatus,
} from '../data/progressModel';

interface ProgressTrackProps {
  stages: ProgressStage[];
  selectedStageId: string;
  onSelectStage: (stageId: string) => void;
}

function getStatusText(status: StepStatus): string {
  if (status === 'done') return 'Выполнено';
  if (status === 'in_progress') return 'В работе';
  return 'Осталось';
}

export function ProgressTrack({
  stages,
  selectedStageId,
  onSelectStage,
}: ProgressTrackProps) {
  const totalCount = stages.length;
  const doneCount = stages.filter((s) => computeStageStatus(s) === 'done').length;
  const inProgressCount = stages.filter(
    (s) => computeStageStatus(s) === 'in_progress'
  ).length;

  // Progress line width stretches between dot centers (index 0 .. totalCount - 1)
  const completedSegments =
    doneCount === 0 && inProgressCount === 0
      ? 0
      : Math.max(0, doneCount - 1 + (inProgressCount > 0 ? 0.5 : 0));
  const progressRatio =
    totalCount <= 1 ? 0 : Math.min(1, completedSegments / (totalCount - 1));

  const edgePercent = totalCount > 0 ? 50 / totalCount : 0;
  const spanPercent = totalCount > 0 ? 100 / totalCount : 0;

  return (
    <section
      aria-label="Линия прогресса проекта"
      className="bg-white border border-slate-200 rounded-xl p-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Линия прогресса по этапам
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Нажмите на любую точку на линии, чтобы открыть мини-этапы и детали
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600 shrink-0">
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span
              className="w-3 h-3 rounded-full bg-emerald-600 inline-block"
              aria-hidden="true"
            />
            Закрашена — выполнено
          </span>
          <span aria-hidden="true" className="hidden sm:inline text-slate-300">
            ·
          </span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span
              className="w-3 h-3 rounded-full border-2 border-slate-400 bg-white inline-block"
              aria-hidden="true"
            />
            Не закрашена — осталось
          </span>
        </div>
      </div>

      <div className="overflow-x-auto pb-2 -mx-2 px-2">
        <div className="relative min-w-[920px] pt-4 pb-2">
          {/* Continuous base line spanning between first and last dot centers */}
          <div
            className="absolute top-[30px] h-[3px] bg-slate-200 rounded-full"
            style={{ left: `${edgePercent}%`, right: `${edgePercent}%` }}
            aria-hidden="true"
          />
          {/* Filled completed segment of the line */}
          <div
            className="absolute top-[30px] h-[3px] bg-emerald-600 rounded-full transition-all duration-200"
            style={{
              left: `${edgePercent}%`,
              width: `calc(${progressRatio} * (100% - ${spanPercent}%))`,
            }}
            aria-hidden="true"
          />

          <ol
            className="relative grid gap-2"
            style={{ gridTemplateColumns: `repeat(${totalCount}, minmax(0, 1fr))` }}
          >
            {stages.map((stage) => {
              const status = computeStageStatus(stage);
              const isSelected = stage.id === selectedStageId;
              const doneMini = stage.miniSteps.filter((m) => m.done).length;
              const totalMini = stage.miniSteps.length;
              const statusText = getStatusText(status);

              return (
                <li key={stage.id} className="flex flex-col items-center">
                  <button
                    type="button"
                    onClick={() => onSelectStage(stage.id)}
                    aria-expanded={isSelected}
                    aria-label={`Этап ${stage.order}: ${stage.title}. Статус: ${statusText}. Выполнено ${doneMini} из ${totalMini}`}
                    className={`group flex flex-col items-center w-full px-1.5 py-2 rounded-lg transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 cursor-pointer ${
                      isSelected ? 'bg-slate-50' : 'hover:bg-slate-50/70'
                    }`}
                  >
                    {/* Dot node */}
                    <span
                      className={`relative z-10 flex items-center justify-center w-8 h-8 rounded-full border-2 transition-transform duration-150 ${
                        status === 'done'
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : status === 'in_progress'
                            ? 'bg-white border-blue-600 text-blue-600'
                            : 'bg-white border-slate-300 text-slate-400 group-hover:border-slate-400'
                      } ${
                        isSelected
                          ? 'ring-4 ring-blue-100 scale-110'
                          : 'group-hover:scale-105'
                      }`}
                    >
                      {status === 'done' ? (
                        <Check className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
                      ) : status === 'in_progress' ? (
                        <span
                          className="w-3 h-3 rounded-full bg-blue-600"
                          aria-hidden="true"
                        />
                      ) : (
                        <span className="sr-only">Не закрашена</span>
                      )}
                    </span>

                    {/* Stage number + label */}
                    <span
                      className={`mt-3 text-xs font-mono-tabular ${
                        isSelected ? 'text-blue-700 font-semibold' : 'text-slate-500'
                      }`}
                    >
                      0{stage.order}
                    </span>
                    <span
                      className={`mt-1 text-xs text-center leading-snug max-w-[120px] ${
                        isSelected
                          ? 'font-semibold text-slate-900'
                          : 'font-medium text-slate-700'
                      }`}
                    >
                      {stage.shortLabel}
                    </span>

                    {/* Status + mini progress count as unboxed text */}
                    <span className="mt-1 text-[11px] text-slate-500 tabular-nums whitespace-nowrap">
                      {statusText} · {doneMini}/{totalMini}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}
