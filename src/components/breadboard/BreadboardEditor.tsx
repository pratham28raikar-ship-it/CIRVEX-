import React, { useMemo, useState } from 'react';
import { PencilLine, MousePointer2, Trash2 } from 'lucide-react';
import { getComponentDef } from '../../data/componentLibrary';
import {
  CircuitProject,
  ComponentDefinition,
  ConnectivityResult,
  SimulationResult,
} from '../../types/circuit';
import { BreadboardComponentGraphic } from './BreadboardComponents';
import {
  ALL_STRIP_ROWS,
  BB_BOARD_HEIGHT,
  BB_BOARD_WIDTH,
  BB_COLS,
  BB_LEFT_MARGIN,
  BB_PITCH,
  BREADBOARD_HOLES,
  BREADBOARD_HOLE_MAP,
  getConnectedHolesInStrip,
  getStripYBounds,
} from './BreadboardGeometry';

interface BreadboardEditorProps {
  project: CircuitProject;
  connectivity: ConnectivityResult;
  simulationResult: SimulationResult | null;
  selectedIds: string[];
  activePlacementDef: ComponentDefinition | null;
  wireColor: string;
  onWireColorChange: (color: string) => void;
  onSelectIds: (ids: string[]) => void;
  onPlaceComponentAtHole: (def: ComponentDefinition, holeId: string) => void;
  onAddBreadboardWire: (fromHole: string, toHole: string, color: string) => void;
  onDeleteBreadboardWire: (wireId: string) => void;
  onToggleSwitch: (compId: string) => void;
  onDeleteSelected: () => void;
}

const WIRE_COLORS = [
  { name: 'Red', hex: '#dc2626' },
  { name: 'Black', hex: '#1e293b' },
  { name: 'Green', hex: '#16a34a' },
  { name: 'Blue', hex: '#2563eb' },
  { name: 'Yellow', hex: '#ca8a04' },
  { name: 'Orange', hex: '#ea580c' },
];

export const BreadboardEditor: React.FC<BreadboardEditorProps> = ({
  project,
  connectivity,
  simulationResult,
  selectedIds,
  activePlacementDef,
  wireColor,
  onWireColorChange,
  onSelectIds,
  onPlaceComponentAtHole,
  onAddBreadboardWire,
  onDeleteBreadboardWire,
  onToggleSwitch,
  onDeleteSelected,
}) => {
  const [bbTool, setBbTool] = useState<'wire' | 'select' | 'delete'>('wire');
  const [hoveredHoleId, setHoveredHoleId] = useState<string | null>(null);
  const [wireStartHole, setWireStartHole] = useState<string | null>(null);

  const bounds = useMemo(() => getStripYBounds(), []);

  // All holes electrically connected to the hovered hole (either same physical strip or full net)
  const highlightedStripHoles = useMemo(() => {
    if (!hoveredHoleId) return new Set<string>();
    const stripHoles = getConnectedHolesInStrip(hoveredHoleId);
    const netId = connectivity.holeToNet[hoveredHoleId];
    if (netId) {
      const net = connectivity.nets.find((n) => n.id === netId);
      if (net) {
        return new Set([...stripHoles, ...net.holes]);
      }
    }
    return new Set(stripHoles);
  }, [hoveredHoleId, connectivity]);

  const hoveredHole = hoveredHoleId ? BREADBOARD_HOLE_MAP[hoveredHoleId] : undefined;
  const hoveredNetId = hoveredHoleId ? connectivity.holeToNet[hoveredHoleId] : undefined;
  const hoveredNet = hoveredNetId ? connectivity.nets.find((n) => n.id === hoveredNetId) : undefined;
  const hoveredNetVoltage =
    hoveredNet && simulationResult?.success ? simulationResult.nodeVoltages[hoveredNet.name] : undefined;

  const handleHoleClick = (holeId: string, e: React.MouseEvent) => {
    e.stopPropagation();

    if (activePlacementDef) {
      onPlaceComponentAtHole(activePlacementDef, holeId);
      return;
    }

    if (bbTool === 'wire') {
      if (!wireStartHole) {
        setWireStartHole(holeId);
      } else {
        if (wireStartHole !== holeId) {
          onAddBreadboardWire(wireStartHole, holeId, wireColor);
        }
        setWireStartHole(null);
      }
    }
  };

  // Board translation inside SVG canvas (leave 95px top bench margin for power supply & GND clip)
  const boardOffsetX = 36;
  const boardOffsetY = 92;

  return (
    <div className="flex-1 flex flex-col h-full bg-[#eef2f6] overflow-hidden select-none relative">
      {/* Tinkercad-inspired Breadboard Sub-toolbar */}
      <div className="px-2.5 py-1.5 bg-white border-b border-slate-300 flex items-center justify-between gap-2 overflow-x-auto">
        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center bg-slate-100 p-0.5 rounded border border-slate-200">
            <button
              type="button"
              onClick={() => {
                setWireStartHole(null);
                setBbTool('select');
              }}
              className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded whitespace-nowrap transition-colors ${
                bbTool === 'select' && !activePlacementDef
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <MousePointer2 className="w-3.5 h-3.5" />
              Inspect
            </button>
            <button
              type="button"
              onClick={() => setBbTool('wire')}
              className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded whitespace-nowrap transition-colors ${
                bbTool === 'wire' && !activePlacementDef
                  ? 'bg-emerald-700 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <PencilLine className="w-3.5 h-3.5" />
              Wire
            </button>
            <button
              type="button"
              onClick={() => {
                setWireStartHole(null);
                setBbTool('delete');
              }}
              className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded whitespace-nowrap transition-colors ${
                bbTool === 'delete'
                  ? 'bg-rose-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-rose-700'
              }`}
            >
              <Trash2 className="w-3.5 h-3.5" />
              Remove
            </button>
          </div>

          <div className="h-4 w-px bg-slate-300" />

          {/* Wire Color Swatches */}
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[11px] font-medium text-slate-600">Color:</span>
            {WIRE_COLORS.map((wc) => (
              <button
                key={wc.hex}
                type="button"
                aria-label={`Wire color ${wc.name}`}
                onClick={() => onWireColorChange(wc.hex)}
                className={`w-4 h-4 rounded-full border shrink-0 transition-transform ${
                  wireColor === wc.hex ? 'ring-2 ring-blue-600 ring-offset-1 scale-110 border-white' : 'border-slate-300'
                }`}
                style={{ backgroundColor: wc.hex }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Main Breadboard Interactive Canvas */}
      <div className="flex-1 overflow-auto flex items-center justify-center p-4 pb-10">
        <svg
          data-testid="breadboard-canvas"
          viewBox={`0 0 ${BB_BOARD_WIDTH + boardOffsetX * 2} ${BB_BOARD_HEIGHT + boardOffsetY + 48}`}
          className="w-full max-w-[1180px] h-auto drop-shadow-sm"
          onClick={() => {
            onSelectIds([]);
            setWireStartHole(null);
          }}
        >
          {/* Breadboard Plastic Body */}
          <g transform={`translate(${boardOffsetX}, ${boardOffsetY})`}>
            <rect
              x="0"
              y="0"
              width={BB_BOARD_WIDTH}
              height={BB_BOARD_HEIGHT}
              rx="8"
              fill="#f8fafc"
              stroke="#cbd5e1"
              strokeWidth="2"
            />

            {/* Top Power Rail Lines (- Blue, + Red) */}
            <line
              x1={BB_LEFT_MARGIN - 8}
              y1={bounds.topNegY - 12}
              x2={BB_BOARD_WIDTH - BB_LEFT_MARGIN + 8}
              y2={bounds.topNegY - 12}
              stroke="#2563eb"
              strokeWidth="2"
            />
            <line
              x1={BB_LEFT_MARGIN - 8}
              y1={bounds.topPosY + 12}
              x2={BB_BOARD_WIDTH - BB_LEFT_MARGIN + 8}
              y2={bounds.topPosY + 12}
              stroke="#dc2626"
              strokeWidth="2"
            />
            <text x="26" y={bounds.topNegY + 4} fontSize="13" fontWeight="700" fill="#2563eb" className="font-mono-tabular">
              −
            </text>
            <text x="26" y={bounds.topPosY + 4} fontSize="13" fontWeight="700" fill="#dc2626" className="font-mono-tabular">
              +
            </text>

            {/* Bottom Power Rail Lines (+ Red, - Blue) */}
            <line
              x1={BB_LEFT_MARGIN - 8}
              y1={bounds.botPosY - 12}
              x2={BB_BOARD_WIDTH - BB_LEFT_MARGIN + 8}
              y2={bounds.botPosY - 12}
              stroke="#dc2626"
              strokeWidth="2"
            />
            <line
              x1={BB_LEFT_MARGIN - 8}
              y1={bounds.botNegY + 12}
              x2={BB_BOARD_WIDTH - BB_LEFT_MARGIN + 8}
              y2={bounds.botNegY + 12}
              stroke="#2563eb"
              strokeWidth="2"
            />
            <text x="26" y={bounds.botPosY + 4} fontSize="13" fontWeight="700" fill="#dc2626" className="font-mono-tabular">
              +
            </text>
            <text x="26" y={bounds.botNegY + 4} fontSize="13" fontWeight="700" fill="#2563eb" className="font-mono-tabular">
              −
            </text>

            {/* Central IC Separation Ravine */}
            <rect
              x="16"
              y={bounds.channelY - 6}
              width={BB_BOARD_WIDTH - 32}
              height="12"
              rx="2"
              fill="#e2e8f0"
            />

            {/* Column Numbers (1, 5, 10, 15, ... 60) */}
            {Array.from({ length: BB_COLS }, (_, idx) => idx + 1)
              .filter((col) => col === 1 || col % 5 === 0)
              .map((col) => {
                const x = BB_LEFT_MARGIN + (col - 1) * BB_PITCH;
                return (
                  <g key={col} fontSize="8.5" fill="#64748b" textAnchor="middle" className="font-mono-tabular">
                    <text x={x} y={bounds.upperStartY - 11}>{col}</text>
                    <text x={x} y={bounds.lowerStartY + 5 * BB_PITCH + 2}>{col}</text>
                  </g>
                );
              })}

            {/* Row Labels A..J */}
            {ALL_STRIP_ROWS.map((row, idx) => {
              const y =
                idx < 5
                  ? bounds.upperStartY + idx * BB_PITCH + 3
                  : bounds.lowerStartY + (idx - 5) * BB_PITCH + 3;
              return (
                <g key={row} fontSize="8.5" fontWeight="600" fill="#64748b" className="font-mono-tabular">
                  <text x="28" y={y}>{row}</text>
                  <text x={BB_BOARD_WIDTH - 32} y={y}>{row}</text>
                </g>
              );
            })}

            {/* All 830 Breadboard Contact Holes */}
            {BREADBOARD_HOLES.map((hole) => {
              const isHighlighted = highlightedStripHoles.has(hole.id);
              const isWireStart = wireStartHole === hole.id;
              return (
                <g
                  key={hole.id}
                  onMouseEnter={() => setHoveredHoleId(hole.id)}
                  onMouseLeave={() => setHoveredHoleId(null)}
                  onClick={(e) => handleHoleClick(hole.id, e)}
                  className="cursor-pointer"
                >
                  {/* Invisible generous hit area */}
                  <circle cx={hole.x} cy={hole.y} r="7" fill="transparent" />
                  {isHighlighted && (
                    <circle
                      cx={hole.x}
                      cy={hole.y}
                      r="6"
                      fill="rgba(16, 185, 129, 0.18)"
                      stroke="#10b981"
                      strokeWidth="1.5"
                    />
                  )}
                  {isWireStart && (
                    <circle
                      cx={hole.x}
                      cy={hole.y}
                      r="6.5"
                      fill="rgba(37, 99, 235, 0.2)"
                      stroke="#2563eb"
                      strokeWidth="1.8"
                    />
                  )}
                  <rect
                    x={hole.x - 2.6}
                    y={hole.y - 2.6}
                    width="5.2"
                    height="5.2"
                    rx="0.8"
                    fill="#334155"
                    stroke="#cbd5e1"
                    strokeWidth="0.6"
                  />
                </g>
              );
            })}

            {/* Breadboard Jumper Wires */}
            {project.breadboardWires.map((wire) => {
              const h1 = BREADBOARD_HOLE_MAP[wire.fromHole];
              const h2 = BREADBOARD_HOLE_MAP[wire.toHole];
              if (!h1 || !h2) return null;
              const mx = (h1.x + h2.x) / 2;
              const my = Math.min(h1.y, h2.y) - Math.min(48, Math.max(18, Math.hypot(h2.x - h1.x, h2.y - h1.y) * 0.22));
              return (
                <g
                  key={wire.id}
                  onClick={(e) => {
                    if (bbTool === 'delete') {
                      e.stopPropagation();
                      onDeleteBreadboardWire(wire.id);
                    }
                  }}
                  className={bbTool === 'delete' ? 'cursor-pointer hover:opacity-70' : 'pointer-events-none'}
                >
                  <path
                    d={`M ${h1.x} ${h1.y} Q ${mx} ${my} ${h2.x} ${h2.y}`}
                    fill="none"
                    stroke="rgba(15, 23, 42, 0.18)"
                    strokeWidth="5"
                    strokeLinecap="round"
                  />
                  <path
                    d={`M ${h1.x} ${h1.y} Q ${mx} ${my} ${h2.x} ${h2.y}`}
                    fill="none"
                    stroke={wire.color || '#16a34a'}
                    strokeWidth="3.2"
                    strokeLinecap="round"
                  />
                  <circle cx={h1.x} cy={h1.y} r="2.8" fill={wire.color || '#16a34a'} />
                  <circle cx={h2.x} cy={h2.y} r="2.8" fill={wire.color || '#16a34a'} />
                </g>
              );
            })}

            {/* On-board & Off-board Components */}
            {project.components.map((comp) => {
              const def = getComponentDef(comp.typeId);
              if (!def) return null;
              const isOffBoard =
                comp.breadboard?.offBoard ||
                ['dc_source', 'ac_source', 'battery', 'pulse_source', 'signal_generator', 'ground'].includes(comp.typeId);
              // Adjust off-board y relative to the board top (-70 above board)
              const adjustedComp = isOffBoard
                ? {
                    ...comp,
                    breadboard: {
                      ...comp.breadboard,
                      x: comp.breadboard?.x ?? 100,
                      y: -66,
                    },
                  }
                : comp;

              return (
                <BreadboardComponentGraphic
                  key={comp.id}
                  comp={adjustedComp}
                  selected={selectedIds.includes(comp.id)}
                  op={simulationResult?.success ? simulationResult.componentOp[comp.id] : undefined}
                  onSelect={(id) => {
                    if (bbTool === 'delete') {
                      onSelectIds([id]);
                      onDeleteSelected();
                    } else {
                      onSelectIds([id]);
                    }
                  }}
                  onToggleSwitch={onToggleSwitch}
                />
              );
            })}
          </g>
        </svg>
      </div>

      {/* Bottom Hole & Strip Connectivity Inspector Bar */}
      <div className="absolute bottom-2 left-2 right-2 px-3 py-1 bg-white/95 border border-slate-300 rounded text-[11px] font-mono-tabular text-slate-700 flex items-center justify-between gap-3 pointer-events-none">
        <span className="truncate">
          {wireStartHole ? (
            <strong className="text-emerald-700">Wiring from {wireStartHole} → Click destination hole</strong>
          ) : hoveredHole ? (
            <>
              Hole: <strong className="text-slate-900">{hoveredHole.label}</strong>
              {hoveredNet ? (
                <>
                  {' '}· Net: <strong className="text-blue-700">{hoveredNet.name}</strong>
                </>
              ) : (
                ' · Unconnected strip'
              )}
              {hoveredNetVoltage !== undefined && (
                <>
                  {' '}· V: <strong className="text-emerald-700">{hoveredNetVoltage.toFixed(3)}V</strong>
                </>
              )}
            </>
          ) : (
            <span className="text-slate-500">Hover any hole to highlight connected strip &amp; net</span>
          )}
        </span>
        <span className="text-slate-500 shrink-0 whitespace-nowrap">830-Tie Board</span>
      </div>
    </div>
  );
};
