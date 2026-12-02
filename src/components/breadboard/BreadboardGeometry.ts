/**
 * Exact physical & electrical layout of a standard 63-column solderless breadboard.
 * - Top rails: '+' (TP_1..TP_50) and '-' (TN_1..TN_50), electrically continuous per rail
 * - Upper terminal strips: rows A..E, columns 1..63 (5 holes connected vertically per column)
 * - Central IC separation channel (between E and F)
 * - Lower terminal strips: rows F..J, columns 1..63 (5 holes connected vertically per column)
 * - Bottom rails: '+' (BP_1..BP_50) and '-' (BN_1..BN_50), electrically continuous per rail
 */

export const BB_PITCH = 16; // 16px center-to-center (standard 0.1" scaled)
export const BB_LEFT_MARGIN = 52;
export const BB_TOP_MARGIN = 40;
export const BB_COLS = 63;

export const UPPER_ROWS = ['A', 'B', 'C', 'D', 'E'] as const;
export const LOWER_ROWS = ['F', 'G', 'H', 'I', 'J'] as const;
export const ALL_STRIP_ROWS = [...UPPER_ROWS, ...LOWER_ROWS] as const;

export const BB_BOARD_WIDTH = BB_LEFT_MARGIN * 2 + (BB_COLS - 1) * BB_PITCH; // ~1096px
export const BB_BOARD_HEIGHT = 316;

export interface BreadboardHole {
  id: string;
  x: number;
  y: number;
  stripId: string;
  kind: 'top-pos' | 'top-neg' | 'upper-strip' | 'lower-strip' | 'bot-pos' | 'bot-neg';
  label: string;
  colIndex: number;
}

/** Generate the 50 rail column indices (10 groups of 5 holes with 1-column gap between groups) */
export function getRailColumnPositions(): number[] {
  const cols: number[] = [];
  // 10 blocks of 5 holes across 63 columns: starts at col 2, gap of 1 between blocks
  for (let block = 0; block < 10; block++) {
    const startCol = 2 + block * 6;
    for (let i = 0; i < 5; i++) {
      cols.push(startCol + i);
    }
  }
  return cols;
}

const RAIL_COLS = getRailColumnPositions();

export function buildBreadboardHoles(): BreadboardHole[] {
  const holes: BreadboardHole[] = [];

  const topNegY = BB_TOP_MARGIN;
  const topPosY = BB_TOP_MARGIN + BB_PITCH;

  const upperStartY = BB_TOP_MARGIN + BB_PITCH * 2 + 24;
  const lowerStartY = upperStartY + 5 * BB_PITCH + 20; // central IC channel

  const botPosY = lowerStartY + 5 * BB_PITCH + 24;
  const botNegY = botPosY + BB_PITCH;

  // Top '-' rail and '+' rail
  RAIL_COLS.forEach((col, idx) => {
    const x = BB_LEFT_MARGIN + (col - 1) * BB_PITCH;
    holes.push({
      id: `TN_${idx + 1}`,
      x,
      y: topNegY,
      stripId: 'RAIL_TOP_NEG',
      kind: 'top-neg',
      label: `Top - (${idx + 1})`,
      colIndex: col,
    });
    holes.push({
      id: `TP_${idx + 1}`,
      x,
      y: topPosY,
      stripId: 'RAIL_TOP_POS',
      kind: 'top-pos',
      label: `Top + (${idx + 1})`,
      colIndex: col,
    });
  });

  // Upper terminal strips A..E (columns 1..63)
  UPPER_ROWS.forEach((row, rIdx) => {
    const y = upperStartY + rIdx * BB_PITCH;
    for (let col = 1; col <= BB_COLS; col++) {
      const x = BB_LEFT_MARGIN + (col - 1) * BB_PITCH;
      holes.push({
        id: `${row}${col}`,
        x,
        y,
        stripId: `STRIP_U_${col}`,
        kind: 'upper-strip',
        label: `${row}${col}`,
        colIndex: col,
      });
    }
  });

  // Lower terminal strips F..J (columns 1..63)
  LOWER_ROWS.forEach((row, rIdx) => {
    const y = lowerStartY + rIdx * BB_PITCH;
    for (let col = 1; col <= BB_COLS; col++) {
      const x = BB_LEFT_MARGIN + (col - 1) * BB_PITCH;
      holes.push({
        id: `${row}${col}`,
        x,
        y,
        stripId: `STRIP_L_${col}`,
        kind: 'lower-strip',
        label: `${row}${col}`,
        colIndex: col,
      });
    }
  });

  // Bottom '+' rail and '-' rail
  RAIL_COLS.forEach((col, idx) => {
    const x = BB_LEFT_MARGIN + (col - 1) * BB_PITCH;
    holes.push({
      id: `BP_${idx + 1}`,
      x,
      y: botPosY,
      stripId: 'RAIL_BOT_POS',
      kind: 'bot-pos',
      label: `Bottom + (${idx + 1})`,
      colIndex: col,
    });
    holes.push({
      id: `BN_${idx + 1}`,
      x,
      y: botNegY,
      stripId: 'RAIL_BOT_NEG',
      kind: 'bot-neg',
      label: `Bottom - (${idx + 1})`,
      colIndex: col,
    });
  });

  return holes;
}

export const BREADBOARD_HOLES: BreadboardHole[] = buildBreadboardHoles();

export const BREADBOARD_HOLE_MAP: Record<string, BreadboardHole> = Object.fromEntries(
  BREADBOARD_HOLES.map((h) => [h.id, h])
);

export const BREADBOARD_STRIPS: Record<string, string[]> = BREADBOARD_HOLES.reduce(
  (acc, hole) => {
    if (!acc[hole.stripId]) acc[hole.stripId] = [];
    acc[hole.stripId].push(hole.id);
    return acc;
  },
  {} as Record<string, string[]>
);

export function getConnectedHolesInStrip(holeId: string): string[] {
  const hole = BREADBOARD_HOLE_MAP[holeId];
  if (!hole) return [];
  return BREADBOARD_STRIPS[hole.stripId] || [];
}

export function findNearestBreadboardHole(x: number, y: number, maxDist = 14): BreadboardHole | null {
  let best: BreadboardHole | null = null;
  let bestD2 = maxDist * maxDist;
  for (const h of BREADBOARD_HOLES) {
    const dx = h.x - x;
    const dy = h.y - y;
    const d2 = dx * dx + dy * dy;
    if (d2 <= bestD2) {
      bestD2 = d2;
      best = h;
    }
  }
  return best;
}

export function getStripYBounds() {
  const upperStartY = BB_TOP_MARGIN + BB_PITCH * 2 + 24;
  const lowerStartY = upperStartY + 5 * BB_PITCH + 20;
  const botPosY = lowerStartY + 5 * BB_PITCH + 24;
  return {
    topNegY: BB_TOP_MARGIN,
    topPosY: BB_TOP_MARGIN + BB_PITCH,
    upperStartY,
    channelY: upperStartY + 4 * BB_PITCH + 10,
    lowerStartY,
    botPosY,
    botNegY: botPosY + BB_PITCH,
  };
}
