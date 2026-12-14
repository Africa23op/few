import { useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  GripVertical,
  Link2,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import {
  BLOCK_HEIGHT,
  BLOCK_WIDTH,
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  INITIAL_FLOW_STATE,
  addFlowConnection,
  buildSpecFromFlow,
  computeBezierEdge,
  createFlowBlock,
  deleteFlowBlock,
  moveFlowBlock,
  removeFlowConnection,
  updateFlowBlock,
  type FlowBlock,
  type FlowState,
} from '../data/flowConstructorModel';

interface FlowConstructorTabProps {
  flowState: FlowState;
  onChange: (next: FlowState) => void;
}

interface DragSession {
  blockId: string;
  startClientX: number;
  startClientY: number;
  originX: number;
  originY: number;
}

export function FlowConstructorTab({ flowState, onChange }: FlowConstructorTabProps) {
  const [connectingFromId, setConnectingFromId] = useState<string | null>(null);
  const [pointerPreview, setPointerPreview] = useState<{ x: number; y: number } | null>(null);
  const [copiedSpec, setCopiedSpec] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<DragSession | null>(null);
  const latestBlocksRef = useRef<FlowBlock[]>(flowState.blocks);
  latestBlocksRef.current = flowState.blocks;

  const blockMap = new Map<string, FlowBlock>(flowState.blocks.map((b) => [b.id, b]));
  const specText = buildSpecFromFlow(flowState);

  const getStageCoords = (clientX: number, clientY: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: clientX - rect.left,
      y: clientY - rect.top,
    };
  };

  const handleStartDrag = (e: React.PointerEvent<HTMLDivElement>, block: FlowBlock) => {
    if (e.button !== 0) return;
    e.preventDefault();
    dragRef.current = {
      blockId: block.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      originX: block.x,
      originY: block.y,
    };

    const handlePointerMove = (moveEvent: PointerEvent) => {
      const session = dragRef.current;
      if (!session) return;
      const dx = moveEvent.clientX - session.startClientX;
      const dy = moveEvent.clientY - session.startClientY;
      onChange({
        ...flowState,
        blocks: moveFlowBlock(
          latestBlocksRef.current,
          session.blockId,
          session.originX + dx,
          session.originY + dy
        ),
      });
    };

    const handlePointerUp = () => {
      dragRef.current = null;
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
  };

  const handleCreateBlock = () => {
    const newBlock = createFlowBlock(flowState.blocks);
    onChange({
      ...flowState,
      blocks: [...flowState.blocks, newBlock],
    });
  };

  const handleConnectAction = (blockId: string) => {
    if (connectingFromId === null) {
      setConnectingFromId(blockId);
      const src = blockMap.get(blockId);
      if (src) {
        setPointerPreview({
          x: src.x + BLOCK_WIDTH + 48,
          y: src.y + BLOCK_HEIGHT / 2,
        });
      }
      return;
    }

    if (connectingFromId === blockId) {
      setConnectingFromId(null);
      setPointerPreview(null);
      return;
    }

    onChange({
      ...flowState,
      connections: addFlowConnection(flowState.connections, connectingFromId, blockId),
    });
    setConnectingFromId(null);
    setPointerPreview(null);
  };

  const handleCopySpec = async () => {
    try {
      await navigator.clipboard.writeText(specText);
    } catch {
      // Clipboard may be restricted in headless mode
    }
    setCopiedSpec(true);
    window.setTimeout(() => setCopiedSpec(false), 1800);
  };

  const sourceBlock = connectingFromId ? blockMap.get(connectingFromId) ?? null : null;

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <section
        aria-label="Управление конструктором сценариев"
        className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
      >
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Конструктор блоков и стрелок
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Создавайте блоки, перетаскивайте их за верхнюю шапку, пишите «Чего я хочу» и «Что случится дальше» и соединяйте стрелками — затем скопируйте ТЗ для реализации.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCreateBlock}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Создать блок
          </button>

          {connectingFromId && (
            <button
              type="button"
              onClick={() => {
                setConnectingFromId(null);
                setPointerPreview(null);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              Отменить стрелку
            </button>
          )}

          <button
            type="button"
            onClick={handleCopySpec}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copiedSpec ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                <span className="text-emerald-700">ТЗ скопировано</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                <span>Скопировать ТЗ</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setConnectingFromId(null);
              setPointerPreview(null);
              onChange(INITIAL_FLOW_STATE);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Сбросить пример
          </button>
        </div>
      </section>

      {connectingFromId && sourceBlock && (
        <div
          role="status"
          className="px-4 py-2.5 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-900 flex items-center justify-between gap-2"
        >
          <span>
            Режим стрелки из блока «<strong>{sourceBlock.title || sourceBlock.id}</strong>»: нажмите «Сюда ←» на целевом блоке.
          </span>
          <span className="text-blue-700 font-medium">Блоков: {flowState.blocks.length}</span>
        </div>
      )}

      {/* Movable Node-and-Arrow Canvas */}
      <section
        aria-label="Холст конструктора блоков"
        className="bg-white border border-slate-200 rounded-xl overflow-hidden"
      >
        <div className="px-4 py-2.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            Блоков: <strong className="text-slate-900 font-mono-tabular">{flowState.blocks.length}</strong> · Стрелок:{' '}
            <strong className="text-slate-900 font-mono-tabular">{flowState.connections.length}</strong>
          </span>
          <span>Нажмите на крестик посередине стрелки, чтобы её удалить</span>
        </div>

        <div className="overflow-auto bg-slate-50 max-h-[680px]">
          <div
            ref={stageRef}
            onPointerMove={(e) => {
              if (connectingFromId) {
                setPointerPreview(getStageCoords(e.clientX, e.clientY));
              }
            }}
            className="relative select-none"
            style={{ width: CANVAS_WIDTH, height: CANVAS_HEIGHT }}
          >
            {/* SVG grid + arrows layer */}
            <svg
              className="absolute inset-0 w-full h-full pointer-events-none"
              viewBox={`0 0 ${CANVAS_WIDTH} ${CANVAS_HEIGHT}`}
              aria-hidden="true"
            >
              <defs>
                <pattern
                  id="constructor-dot-grid"
                  width="24"
                  height="24"
                  patternUnits="userSpaceOnUse"
                >
                  <circle cx="2" cy="2" r="1.15" fill="#cbd5e1" />
                </pattern>
                <marker
                  id="flow-arrowhead"
                  viewBox="0 0 10 10"
                  refX="8.5"
                  refY="5"
                  markerWidth="7"
                  markerHeight="7"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#2563eb" />
                </marker>
                <marker
                  id="flow-arrowhead-preview"
                  viewBox="0 0 10 10"
                  refX="8.5"
                  refY="5"
                  markerWidth="7"
                  markerHeight="7"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#64748b" />
                </marker>
              </defs>

              <rect width="100%" height="100%" fill="url(#constructor-dot-grid)" />

              {flowState.connections.map((conn) => {
                const from = blockMap.get(conn.fromId);
                const to = blockMap.get(conn.toId);
                if (!from || !to) return null;
                const edge = computeBezierEdge(from, to);
                return (
                  <path
                    key={conn.id}
                    d={edge.path}
                    fill="none"
                    stroke="#2563eb"
                    strokeWidth="2.5"
                    markerEnd="url(#flow-arrowhead)"
                  />
                );
              })}

              {sourceBlock && pointerPreview && (
                <path
                  d={`M ${sourceBlock.x + BLOCK_WIDTH} ${sourceBlock.y + BLOCK_HEIGHT / 2} C ${
                    sourceBlock.x + BLOCK_WIDTH + 80
                  } ${sourceBlock.y + BLOCK_HEIGHT / 2}, ${pointerPreview.x - 80} ${
                    pointerPreview.y
                  }, ${pointerPreview.x} ${pointerPreview.y}`}
                  fill="none"
                  stroke="#64748b"
                  strokeWidth="2"
                  strokeDasharray="6 4"
                  markerEnd="url(#flow-arrowhead-preview)"
                />
              )}
            </svg>

            {/* Arrow midpoint delete buttons */}
            {flowState.connections.map((conn) => {
              const from = blockMap.get(conn.fromId);
              const to = blockMap.get(conn.toId);
              if (!from || !to) return null;
              const edge = computeBezierEdge(from, to);
              return (
                <button
                  key={`del-${conn.id}`}
                  type="button"
                  onClick={() =>
                    onChange({
                      ...flowState,
                      connections: removeFlowConnection(flowState.connections, conn.id),
                    })
                  }
                  aria-label={`Удалить стрелку от ${from.title} к ${to.title}`}
                  title="Удалить стрелку"
                  style={{
                    left: edge.midX - 11,
                    top: edge.midY - 11,
                  }}
                  className="absolute z-10 w-[22px] h-[22px] rounded-full bg-white border border-slate-300 text-slate-500 hover:text-red-600 hover:border-red-400 flex items-center justify-center shadow-xs transition-colors cursor-pointer"
                >
                  <X className="w-3 h-3" aria-hidden="true" />
                </button>
              );
            })}

            {/* Draggable Block Cards */}
            {flowState.blocks.map((block) => {
              const isSource = connectingFromId === block.id;
              const isTargetCandidate =
                connectingFromId !== null && connectingFromId !== block.id;

              return (
                <article
                  key={block.id}
                  aria-label={`Блок: ${block.title}`}
                  style={{
                    width: BLOCK_WIDTH,
                    height: BLOCK_HEIGHT,
                    left: block.x,
                    top: block.y,
                  }}
                  className={`absolute z-20 bg-white rounded-xl border flex flex-col overflow-hidden transition-shadow ${
                    isSource
                      ? 'border-blue-600 ring-4 ring-blue-100 shadow-md'
                      : isTargetCandidate
                        ? 'border-emerald-500 ring-2 ring-emerald-100 shadow-sm'
                        : 'border-slate-200 shadow-xs hover:shadow-sm'
                  }`}
                >
                  {/* Drag Handle Header */}
                  <div
                    onPointerDown={(e) => handleStartDrag(e, block)}
                    className="flex items-center gap-1.5 px-2.5 py-2 bg-slate-100 border-b border-slate-200 cursor-grab active:cursor-grabbing"
                  >
                    <GripVertical
                      className="w-4 h-4 text-slate-400 shrink-0"
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      aria-label="Название блока"
                      value={block.title}
                      onPointerDown={(e) => e.stopPropagation()}
                      onChange={(e) =>
                        onChange({
                          ...flowState,
                          blocks: updateFlowBlock(flowState.blocks, block.id, {
                            title: e.target.value,
                          }),
                        })
                      }
                      className="flex-1 min-w-0 bg-transparent text-xs font-semibold text-slate-900 focus:outline-none focus:bg-white px-1.5 py-0.5 rounded"
                    />
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={() => {
                        if (connectingFromId === block.id) {
                          setConnectingFromId(null);
                          setPointerPreview(null);
                        }
                        onChange(deleteFlowBlock(flowState, block.id));
                      }}
                      aria-label={`Удалить ${block.title}`}
                      className="p-1 text-slate-400 hover:text-red-600 rounded hover:bg-white transition-colors cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  {/* Fields: What I want & What happens next */}
                  <div className="flex-1 p-2.5 space-y-2 flex flex-col justify-between bg-white">
                    <label className="block">
                      <span className="text-[11px] font-semibold text-slate-700">
                        Чего я хочу
                      </span>
                      <textarea
                        rows={3}
                        value={block.wantText}
                        placeholder="Например: на 3-й день спавнится волна элитных зомби..."
                        onPointerDown={(e) => e.stopPropagation()}
                        onChange={(e) =>
                          onChange({
                            ...flowState,
                            blocks: updateFlowBlock(flowState.blocks, block.id, {
                              wantText: e.target.value,
                            }),
                          })
                        }
                        className="mt-0.5 w-full px-2 py-1 text-xs text-slate-800 bg-slate-50 border border-slate-200 rounded-md resize-none focus:outline-none focus:bg-white focus:ring-2 focus:ring-blue-600 leading-snug"
                      />
                    </label>

                    <label className="block">
                      <span className="text-[11px] font-semibold text-emerald-700">
                        Что случится дальше
                      </span>
                      <textarea
                        rows={3}
                        value={block.nextText}
                        placeholder="Например: ломают двери и преследуют игроков..."
                        onPointerDown={(e) => e.stopPropagation()}
                        onChange={(e) =>
                          onChange({
                            ...flowState,
                            blocks: updateFlowBlock(flowState.blocks, block.id, {
                              nextText: e.target.value,
                            }),
                          })
                        }
                        className="mt-0.5 w-full px-2 py-1 text-xs text-slate-800 bg-slate-50 border border-slate-200 rounded-md resize-none focus:outline-none focus:bg-white focus:ring-2 focus:ring-blue-600 leading-snug"
                      />
                    </label>

                    {/* Footer connection actions */}
                    <div className="pt-1 flex items-center justify-between gap-2 border-t border-slate-100">
                      <span className="text-[11px] text-slate-400 font-mono-tabular">
                        x:{block.x} y:{block.y}
                      </span>

                      <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={() => handleConnectAction(block.id)}
                        className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          isSource
                            ? 'bg-blue-600 text-white'
                            : isTargetCandidate
                              ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {isSource ? (
                          <>
                            <Link2 className="w-3 h-3" aria-hidden="true" />
                            Выбран источник
                          </>
                        ) : isTargetCandidate ? (
                          <>
                            <ArrowRight className="w-3 h-3" aria-hidden="true" />
                            Сюда ←
                          </>
                        ) : (
                          <>
                            <Link2 className="w-3 h-3" aria-hidden="true" />
                            Соединить →
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Exported Spec Preview */}
      <section
        aria-label="Сформированное ТЗ по блокам"
        className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Готовое задание из вашего конструктора
            </h3>
            <p className="text-xs text-slate-500">
              Скопируйте этот текст и отправьте мне в чат — я реализую всю цепочку в моде Undead Nights.
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopySpec}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copiedSpec ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                <span className="text-emerald-700">Скопировано</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                <span>Скопировать ТЗ</span>
              </>
            )}
          </button>
        </div>

        <pre className="p-3.5 rounded-lg bg-slate-900 text-slate-100 text-xs font-mono overflow-x-auto leading-relaxed whitespace-pre-wrap">
          <code>{specText}</code>
        </pre>
      </section>
    </div>
  );
}
