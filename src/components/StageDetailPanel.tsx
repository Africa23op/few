import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Circle,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
} from 'lucide-react';
import {
  computeStageStatus,
  type ProgressStage,
  type StepStatus,
} from '../data/progressModel';
import { downloadJarWithVerification } from '../utils/jarDownload';

interface StageDetailPanelProps {
  stage: ProgressStage;
  totalStages: number;
  hasPrev: boolean;
  hasNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  onToggleMiniStep: (stageId: string, miniStepId: string) => void;
}

function StatusLabel({ status }: { status: StepStatus }) {
  if (status === 'done') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
        <Check className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
        Выполнено
      </span>
    );
  }
  if (status === 'in_progress') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700">
        <span className="w-2.5 h-2.5 rounded-full bg-blue-600 inline-block" aria-hidden="true" />
        В процессе
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
      <Circle className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
      Осталось сделать
    </span>
  );
}

export function StageDetailPanel({
  stage,
  totalStages,
  hasPrev,
  hasNext,
  onPrev,
  onNext,
  onToggleMiniStep,
}: StageDetailPanelProps) {
  const status = computeStageStatus(stage);
  const doneMini = stage.miniSteps.filter((m) => m.done).length;
  const remainingMini = stage.miniSteps.length - doneMini;
  const deliverables = stage.deliverables ?? [];

  const [openDeliverableId, setOpenDeliverableId] = useState<string | null>(
    deliverables[0]?.id ?? null
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadedId, setDownloadedId] = useState<string | null>(null);
  const [downloadFailedId, setDownloadFailedId] = useState<string | null>(null);

  useEffect(() => {
    setOpenDeliverableId(stage.deliverables?.[0]?.id ?? null);
    setCopiedId(null);
    setDownloadingId(null);
    setDownloadedId(null);
    setDownloadFailedId(null);
  }, [stage.id, stage.deliverables]);

  const handleCopy = async (id: string, code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 1800);
    } catch {
      // Clipboard may be blocked in restricted headless frames
      setCopiedId(id);
    }
  };

  const handleDownloadJar = async (id: string, url: string) => {
    setDownloadingId(id);
    setDownloadFailedId(null);
    const result = await downloadJarWithVerification(url);
    setDownloadingId((prev) => (prev === id ? null : prev));
    if (result.ok) {
      setDownloadedId(id);
      window.setTimeout(() => {
        setDownloadedId((prev) => (prev === id ? null : prev));
      }, 2500);
    } else {
      setDownloadFailedId(id);
    }
  };

  return (
    <section
      aria-label={`Детали этапа ${stage.order}: ${stage.title}`}
      className="bg-white border border-slate-200 rounded-xl p-6"
    >
      {/* Stage header */}
      <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4 pb-5 border-b border-slate-200">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="font-mono-tabular">
              Этап 0{stage.order} из 0{totalStages}
            </span>
            <span aria-hidden="true">·</span>
            <span>{stage.category}</span>
            <span aria-hidden="true">·</span>
            <StatusLabel status={status} />
          </div>
          <h3 className="mt-1.5 text-xl font-semibold text-slate-900">
            {stage.order}. {stage.title}
          </h3>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onPrev}
            disabled={!hasPrev}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Предыдущий
          </button>
          <button
            type="button"
            onClick={onNext}
            disabled={!hasNext}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 cursor-pointer"
          >
            Следующий
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Done vs Remaining summary */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 py-5 border-b border-slate-200">
        <div>
          <p className="text-xs font-semibold text-emerald-700">
            Что уже сделано на этом этапе
          </p>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
            {stage.summaryDone}
          </p>
        </div>
        <div>
          <p className="text-xs font-semibold text-slate-700">
            Что осталось сделать
          </p>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
            {remainingMini === 0
              ? 'Все мини-этапы этого этапа отмечены как выполненные.'
              : stage.summaryRemaining}
          </p>
        </div>
      </div>

      {/* Mini-stages list */}
      <div className="pt-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h4 className="text-sm font-semibold text-slate-900">
            Мини-этапы внутри точки
          </h4>
          <span className="text-xs text-slate-500 tabular-nums">
            Закрашено: {doneMini} · Осталось: {remainingMini}
          </span>
        </div>

        <ul className="divide-y divide-slate-200 border border-slate-200 rounded-lg overflow-hidden">
          {stage.miniSteps.map((step, idx) => (
            <li key={step.id}>
              <button
                type="button"
                onClick={() => onToggleMiniStep(stage.id, step.id)}
                aria-pressed={step.done}
                className="w-full flex items-start justify-between gap-4 px-4 py-3.5 text-left hover:bg-slate-50 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 cursor-pointer"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span
                    className={`mt-0.5 flex items-center justify-center w-5 h-5 rounded-full border-2 shrink-0 transition-colors ${
                      step.done
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'bg-white border-slate-300 text-transparent'
                    }`}
                    aria-hidden="true"
                  >
                    <Check className="w-3 h-3 stroke-[3]" />
                  </span>
                  <div className="min-w-0">
                    <div
                      className={`text-sm font-medium ${
                        step.done ? 'text-slate-900' : 'text-slate-800'
                      }`}
                    >
                      <span className="font-mono-tabular text-xs text-slate-400 mr-2">
                        {stage.order}.{idx + 1}
                      </span>
                      {step.title}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">
                      {step.detail}
                    </p>
                  </div>
                </div>

                <span
                  className={`text-xs font-medium whitespace-nowrap shrink-0 mt-0.5 ${
                    step.done ? 'text-emerald-700' : 'text-slate-500'
                  }`}
                >
                  {step.done ? 'Закрашена (готово)' : 'Не закрашена (осталось)'}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      {/* Deliverables / Ready patches and commands */}
      {deliverables.length > 0 && (
        <div className="pt-6 mt-6 border-t border-slate-200">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h4 className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900">
              <FileCode2 className="w-4 h-4 text-slate-500" aria-hidden="true" />
              Готовые файлы и команды
            </h4>
            <span className="text-xs text-slate-500 tabular-nums">
              Материалов: {deliverables.length}
            </span>
          </div>

          <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg overflow-hidden">
            {deliverables.map((item) => {
              const isOpen = openDeliverableId === item.id;
              const isCopied = copiedId === item.id;
              const isDownloading = downloadingId === item.id;
              const isDownloaded = downloadedId === item.id;
              const isDownloadFailed = downloadFailedId === item.id;

              return (
                <div key={item.id} className="bg-white">
                  <div className="flex items-center justify-between gap-3 px-4 py-3 bg-slate-50/70">
                    <button
                      type="button"
                      onClick={() =>
                        setOpenDeliverableId(isOpen ? null : item.id)
                      }
                      aria-expanded={isOpen}
                      className="flex items-center gap-2.5 min-w-0 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded cursor-pointer"
                    >
                      <ChevronDown
                        className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${
                          isOpen ? 'rotate-0' : '-rotate-90'
                        }`}
                        aria-hidden="true"
                      />
                      <span className="text-xs font-semibold text-slate-900 truncate">
                        {item.label}
                      </span>
                    </button>

                    <div className="flex items-center gap-2 shrink-0">
                      {item.downloadUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            handleDownloadJar(item.id, item.downloadUrl!)
                          }
                          disabled={isDownloading}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-white bg-emerald-600 rounded-md hover:bg-emerald-700 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 cursor-pointer"
                        >
                          {isDownloaded ? (
                            <>
                              <Check className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Скачано</span>
                            </>
                          ) : (
                            <>
                              <Download className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>
                                {isDownloading
                                  ? 'Скачивание...'
                                  : (item.downloadLabel ?? 'Скачать файл')}
                              </span>
                            </>
                          )}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleCopy(item.id, item.code)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 cursor-pointer"
                      >
                        {isCopied ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                            <span className="text-emerald-700">Скопировано</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                            <span>Копировать</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {isDownloadFailed && item.downloadUrl && (
                    <div
                      role="alert"
                      className="px-4 py-3 border-t border-amber-200 bg-amber-50 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900"
                    >
                      <div className="flex items-start gap-2 min-w-0">
                        <AlertTriangle
                          className="w-4 h-4 text-amber-600 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span>
                          Прокси AI Studio вернул страницу проверки cookie вместо файла .jar. Откройте ссылку в новой вкладке, чтобы пройти проверку и скачать мод:
                        </span>
                      </div>
                      <a
                        href={item.downloadUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 font-medium text-amber-950 bg-white border border-amber-300 rounded-md hover:bg-amber-100 whitespace-nowrap shrink-0"
                      >
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Открыть в новой вкладке</span>
                      </a>
                    </div>
                  )}

                  {isOpen && (
                    <div className="px-4 py-3 border-t border-slate-200 space-y-2">
                      <div className="text-xs text-slate-500 font-mono break-all">
                        {item.path}
                      </div>
                      <p className="text-xs text-slate-600">{item.note}</p>
                      <pre className="p-3 rounded-lg bg-slate-900 text-slate-100 text-xs font-mono overflow-x-auto leading-relaxed">
                        <code>{item.code}</code>
                      </pre>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
