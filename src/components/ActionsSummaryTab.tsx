import { Check, Circle, Search } from 'lucide-react';
import {
  flattenActions,
  type ActionFilter,
  type ProgressStage,
} from '../data/progressModel';

interface ActionsSummaryTabProps {
  stages: ProgressStage[];
  filter: ActionFilter;
  searchQuery: string;
  onFilterChange: (nextFilter: ActionFilter) => void;
  onSearchChange: (nextQuery: string) => void;
  onJumpToStage: (stageId: string) => void;
}

export function ActionsSummaryTab({
  stages,
  filter,
  searchQuery,
  onFilterChange,
  onSearchChange,
  onJumpToStage,
}: ActionsSummaryTabProps) {
  const actions = flattenActions(stages, filter, searchQuery);
  const allCount = flattenActions(stages, 'all', '').length;
  const doneCount = flattenActions(stages, 'done', '').length;
  const pendingCount = flattenActions(stages, 'pending', '').length;

  return (
    <section
      aria-label="Краткий список всех действий"
      className="bg-white border border-slate-200 rounded-xl p-6"
    >
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Все действия кратко
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Сводка всех выполненных и оставшихся шагов с быстрым переходом к нужной точке
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          {/* Segmented filter controls */}
          <div
            role="group"
            aria-label="Фильтр статуса действий"
            className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0"
          >
            <button
              type="button"
              onClick={() => onFilterChange('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === 'all'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Все ({allCount})
            </button>
            <button
              type="button"
              onClick={() => onFilterChange('done')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === 'done'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Выполнено ({doneCount})
            </button>
            <button
              type="button"
              onClick={() => onFilterChange('pending')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === 'pending'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Осталось ({pendingCount})
            </button>
          </div>

          {/* Search input */}
          <div className="relative">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <label htmlFor="actions-search" className="sr-only">
              Поиск по действиям
            </label>
            <input
              id="actions-search"
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Поиск по действиям..."
              className="w-full sm:w-64 pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>
      </div>

      {actions.length === 0 ? (
        <div className="py-12 text-center">
          <p className="text-sm font-medium text-slate-900">
            По текущему фильтру действий не найдено
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Измените поисковый запрос или переключите фильтр статуса
          </p>
          <button
            type="button"
            onClick={() => {
              onFilterChange('all');
              onSearchChange('');
            }}
            className="mt-4 px-4 py-2 text-xs font-medium text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            Сбросить фильтр
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto mt-4">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                <th className="py-2.5 pr-4 whitespace-nowrap">Статус</th>
                <th className="py-2.5 px-4 whitespace-nowrap">Этап</th>
                <th className="py-2.5 px-4">Действие и краткий итог</th>
                <th className="py-2.5 pl-4 text-right whitespace-nowrap">Переход</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {actions.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3 pr-4 align-top whitespace-nowrap">
                    {item.done ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                        <span
                          className="w-4 h-4 rounded-full bg-emerald-600 text-white inline-flex items-center justify-center"
                          aria-hidden="true"
                        >
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                        </span>
                        Выполнено
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
                        <Circle
                          className="w-4 h-4 text-slate-400"
                          aria-hidden="true"
                        />
                        Осталось
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 align-top whitespace-nowrap">
                    <span className="text-xs font-mono-tabular text-slate-500 mr-1.5">
                      0{item.stageOrder}
                    </span>
                    <span className="text-xs font-medium text-slate-700">
                      {item.stageTitle}
                    </span>
                  </td>
                  <td className="py-3 px-4 align-top">
                    <div className="font-medium text-slate-900">{item.title}</div>
                    <div className="text-xs text-slate-600 mt-0.5">{item.detail}</div>
                  </td>
                  <td className="py-3 pl-4 align-top text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onJumpToStage(item.stageId)}
                      className="text-xs font-medium text-blue-700 hover:text-blue-900 underline-offset-4 hover:underline whitespace-nowrap cursor-pointer"
                    >
                      Открыть точку
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
