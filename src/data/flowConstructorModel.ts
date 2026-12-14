export const CANVAS_WIDTH = 1360;
export const CANVAS_HEIGHT = 760;
export const BLOCK_WIDTH = 288;
export const BLOCK_HEIGHT = 278;

export interface FlowBlock {
  id: string;
  title: string;
  wantText: string;
  nextText: string;
  x: number;
  y: number;
}

export interface FlowConnection {
  id: string;
  fromId: string;
  toId: string;
}

export interface FlowState {
  blocks: FlowBlock[];
  connections: FlowConnection[];
}

export interface BezierEdgeGeometry {
  path: string;
  midX: number;
  midY: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
}

export const INITIAL_FLOW_STATE: FlowState = {
  blocks: [
    {
      id: 'block-1',
      title: 'Блок 1 · Начало ночи орды',
      wantText: 'На 2-ю ночь у базы игрока начинается тревога и спавнится первая волна зомби.',
      nextText: 'Через 5 секунд появляется 20 зомби орды по 3 моба за тик без просадок TPS.',
      x: 48,
      y: 64,
    },
    {
      id: 'block-2',
      title: 'Блок 2 · Прорыв обороны',
      wantText: 'Элитные зомби пробивают деревянные двери, а подрывник идёт к стене дома.',
      nextText: 'Если дверь сломана, вся волна переключается на игрока в радиусе 80 блоков.',
      x: 420,
      y: 210,
    },
    {
      id: 'block-3',
      title: 'Блок 3 · Рассвет и итог',
      wantText: 'После рассвета выжившие мобы отступают или сгорают, а игрок получает награду.',
      nextText: 'Счётчик дней сбрасывается и запускается таймер до следующей орды.',
      x: 800,
      y: 80,
    },
  ],
  connections: [
    { id: 'conn-1-2', fromId: 'block-1', toId: 'block-2' },
    { id: 'conn-2-3', fromId: 'block-2', toId: 'block-3' },
  ],
};

export function clampBlockPosition(x: number, y: number): { x: number; y: number } {
  const minPad = 16;
  const maxX = CANVAS_WIDTH - BLOCK_WIDTH - minPad;
  const maxY = CANVAS_HEIGHT - BLOCK_HEIGHT - minPad;
  return {
    x: Math.round(Math.max(minPad, Math.min(maxX, x))),
    y: Math.round(Math.max(minPad, Math.min(maxY, y))),
  };
}

function overlapsExisting(blocks: FlowBlock[], x: number, y: number): boolean {
  const gap = 24;
  return blocks.some(
    (b) =>
      x < b.x + BLOCK_WIDTH + gap &&
      x + BLOCK_WIDTH + gap > b.x &&
      y < b.y + BLOCK_HEIGHT + gap &&
      y + BLOCK_HEIGHT + gap > b.y
  );
}

export function createFlowBlock(
  existingBlocks: FlowBlock[],
  partial?: Partial<Pick<FlowBlock, 'title' | 'wantText' | 'nextText' | 'x' | 'y'>>
): FlowBlock {
  const index = existingBlocks.length + 1;
  let chosenX = partial?.x;
  let chosenY = partial?.y;

  if (chosenX === undefined || chosenY === undefined) {
    const candidateYs = [64, 380, 220];
    const candidateXs = [48, 380, 712, 1044];
    let found = false;
    for (const cy of candidateYs) {
      for (const cx of candidateXs) {
        if (!overlapsExisting(existingBlocks, cx, cy)) {
          chosenX = cx;
          chosenY = cy;
          found = true;
          break;
        }
      }
      if (found) break;
    }
    if (!found) {
      chosenX = 64 + ((existingBlocks.length * 44) % 700);
      chosenY = 64 + ((existingBlocks.length * 44) % 360);
    }
  }

  const clamped = clampBlockPosition(chosenX ?? 64, chosenY ?? 64);

  return {
    id: `block-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    title: partial?.title ?? `Блок ${index}`,
    wantText: partial?.wantText ?? '',
    nextText: partial?.nextText ?? '',
    x: clamped.x,
    y: clamped.y,
  };
}

export function moveFlowBlock(
  blocks: FlowBlock[],
  blockId: string,
  x: number,
  y: number
): FlowBlock[] {
  const clamped = clampBlockPosition(x, y);
  return blocks.map((b) => (b.id === blockId ? { ...b, x: clamped.x, y: clamped.y } : b));
}

export function updateFlowBlock(
  blocks: FlowBlock[],
  blockId: string,
  patch: Partial<Pick<FlowBlock, 'title' | 'wantText' | 'nextText'>>
): FlowBlock[] {
  return blocks.map((b) => (b.id === blockId ? { ...b, ...patch } : b));
}

export function deleteFlowBlock(
  state: FlowState,
  blockId: string
): FlowState {
  return {
    blocks: state.blocks.filter((b) => b.id !== blockId),
    connections: state.connections.filter(
      (c) => c.fromId !== blockId && c.toId !== blockId
    ),
  };
}

export function addFlowConnection(
  connections: FlowConnection[],
  fromId: string,
  toId: string
): FlowConnection[] {
  if (!fromId || !toId || fromId === toId) {
    return connections;
  }
  const duplicate = connections.some((c) => c.fromId === fromId && c.toId === toId);
  if (duplicate) {
    return connections;
  }
  return [
    ...connections,
    {
      id: `conn-${fromId}-${toId}-${Date.now()}`,
      fromId,
      toId,
    },
  ];
}

export function removeFlowConnection(
  connections: FlowConnection[],
  connectionId: string
): FlowConnection[] {
  return connections.filter((c) => c.id !== connectionId);
}

export function computeBezierEdge(
  fromBlock: FlowBlock,
  toBlock: FlowBlock
): BezierEdgeGeometry {
  const fromCenterX = fromBlock.x + BLOCK_WIDTH / 2;
  const toCenterX = toBlock.x + BLOCK_WIDTH / 2;

  const forward = toCenterX >= fromCenterX - 40;
  const startX = forward ? fromBlock.x + BLOCK_WIDTH : fromBlock.x;
  const startY = fromBlock.y + BLOCK_HEIGHT / 2;
  const endX = forward ? toBlock.x : toBlock.x + BLOCK_WIDTH;
  const endY = toBlock.y + BLOCK_HEIGHT / 2;

  const dx = Math.abs(endX - startX);
  const handleOffset = Math.max(60, Math.min(200, dx * 0.55));
  const c1x = forward ? startX + handleOffset : startX - handleOffset;
  const c1y = startY;
  const c2x = forward ? endX - handleOffset : endX + handleOffset;
  const c2y = endY;

  // Midpoint of cubic Bezier at t = 0.5
  const midX = 0.125 * startX + 0.375 * c1x + 0.375 * c2x + 0.125 * endX;
  const midY = 0.125 * startY + 0.375 * c1y + 0.375 * c2y + 0.125 * endY;

  return {
    path: `M ${startX} ${startY} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${endX} ${endY}`,
    midX,
    midY,
    startX,
    startY,
    endX,
    endY,
  };
}

export function buildSpecFromFlow(state: FlowState): string {
  if (state.blocks.length === 0) {
    return 'Блоков пока нет. Нажмите «Создать блок», заполните поля и соедините стрелками.';
  }

  const blockMap = new Map<string, FlowBlock>(state.blocks.map((b) => [b.id, b]));
  const lines: string[] = [
    'Сценарий для реализации в моде Undead Nights (1.21.11-Fabric):',
    '',
  ];

  state.blocks.forEach((block, index) => {
    const outgoing = state.connections
      .filter((c) => c.fromId === block.id)
      .map((c) => blockMap.get(c.toId)?.title || c.toId);

    lines.push(`${index + 1}. [${block.title || `Блок ${index + 1}`}]`);
    lines.push(`   - Чего я хочу: ${block.wantText.trim() || '(не заполнено)'}`);
    lines.push(`   - Что случится дальше: ${block.nextText.trim() || '(не заполнено)'}`);
    if (outgoing.length > 0) {
      lines.push(`   - Стрелки дальше -> ${outgoing.join(', ')}`);
    }
    lines.push('');
  });

  return lines.join('\n').trim();
}
