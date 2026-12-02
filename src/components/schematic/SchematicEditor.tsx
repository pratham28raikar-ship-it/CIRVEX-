import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Crosshair,
  Maximize2,
  MousePointer2,
  PencilLine,
  Tag,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { getComponentDef, getTransformedPinPosition } from '../../data/componentLibrary';
import {
  CircuitProject,
  ComponentDefinition,
  ConnectivityResult,
  PlacedComponent,
  Point2D,
  SimulationResult,
} from '../../types/circuit';
import { formatComponentValueSummary, formatEngineering } from '../../utils/formatters';
import { SchematicSymbolArtwork } from './SchematicSymbols';

export type SchematicTool = 'select' | 'wire' | 'junction' | 'label' | 'delete';

interface SchematicEditorProps {
  project: CircuitProject;
  connectivity: ConnectivityResult;
  simulationResult: SimulationResult | null;
  selectedIds: string[];
  activePlacementDef: ComponentDefinition | null;
  activeTool: SchematicTool;
  svgRef?: React.RefObject<SVGSVGElement | null>;
  onToolChange: (tool: SchematicTool) => void;
  onSelectIds: (ids: string[]) => void;
  onPlaceComponent: (def: ComponentDefinition, x: number, y: number) => void;
  onMoveComponents: (deltas: Record<string, { x: number; y: number }>) => void;
  onAddWire: (points: Point2D[], autoJunctionAt?: Point2D) => void;
  onDeleteWire: (wireId: string) => void;
  onAddJunction: (pt: Point2D) => void;
  onDeleteJunction: (junctionId: string) => void;
  onAddNetLabel: (name: string, pt: Point2D) => void;
  onDeleteNetLabel: (id: string) => void;
  onToggleSwitch: (compId: string) => void;
  onDeleteSelected: () => void;
}

const GRID = 20;
const SHEET_W = 1200;
const SHEET_H = 760;

export const SchematicEditor: React.FC<SchematicEditorProps> = ({
  project,
  connectivity,
  simulationResult,
  selectedIds,
  activePlacementDef,
  activeTool,
  svgRef: externalSvgRef,
  onToolChange,
  onSelectIds,
  onPlaceComponent,
  onMoveComponents,
  onAddWire,
  onDeleteWire,
  onAddJunction,
  onDeleteJunction,
  onAddNetLabel,
  onDeleteNetLabel,
  onToggleSwitch,
  onDeleteSelected,
}) => {
  const internalRef = useRef<SVGSVGElement | null>(null);
  const svgRef = externalSvgRef || internalRef;

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<Point2D>({ x: 20, y: 16 });
  const [cursorGrid, setCursorGrid] = useState<Point2D>({ x: 0, y: 0 });
  const [wirePoints, setWirePoints] = useState<Point2D[]>([]);
  const [hoverSnapPin, setHoverSnapPin] = useState<{ x: number; y: number; label: string } | null>(null);
  const [labelPromptPt, setLabelPromptPt] = useState<Point2D | null>(null);
  const [labelInput, setLabelInput] = useState('VOUT');
  const lastSplitCompactRef = useRef<boolean | null>(null);

  const fitToCircuit = useCallback(() => {
    const svg = svgRef.current;
    if (!svg || project.components.length === 0) {
      setZoom(1);
      setPan({ x: 20, y: 16 });
      return;
    }
    const rect = svg.getBoundingClientRect();
    if (rect.width < 80 || rect.height < 80) return;
    const xs = project.components.map((c) => c.schematic.x);
    const ys = project.components.map((c) => c.schematic.y);
    const minX = Math.min(...xs) - 100;
    const maxX = Math.max(...xs) + 120;
    const minY = Math.min(...ys) - 90;
    const maxY = Math.max(...ys) + 90;
    const spanW = Math.max(260, maxX - minX);
    const spanH = Math.max(220, maxY - minY);
    const nextZoom = Math.min(1.25, Math.max(0.45, Math.min(rect.width / spanW, rect.height / spanH) * 0.9));
    setZoom(+nextZoom.toFixed(2));
    setPan({
      x: Math.round(rect.width / 2 - ((minX + maxX) / 2) * nextZoom),
      y: Math.round(rect.height / 2 - ((minY + maxY) / 2) * nextZoom),
    });
  }, [project.components, svgRef]);

  // Fit circuit automatically when switching projects or toggling between full and split view widths
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    lastSplitCompactRef.current = rect.width < 650;
    fitToCircuit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.id]);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const isCompact = entry.contentRect.width < 650;
        if (lastSplitCompactRef.current !== null && lastSplitCompactRef.current !== isCompact) {
          lastSplitCompactRef.current = isCompact;
          fitToCircuit();
        } else {
          lastSplitCompactRef.current = isCompact;
        }
      }
    });
    observer.observe(svg);
    return () => observer.disconnect();
  }, [fitToCircuit, svgRef]);

  const dragRef = useRef<{
    type: 'comp' | 'pan' | null;
    startWorld: Point2D;
    startClient: Point2D;
    startPan: Point2D;
    initialPositions: Record<string, Point2D>;
  }>({ type: null, startWorld: { x: 0, y: 0 }, startClient: { x: 0, y: 0 }, startPan: { x: 0, y: 0 }, initialPositions: {} });

  const snap = useCallback(
    (v: number) => (project.preferences.gridSnap ? Math.round(v / GRID) * GRID : Math.round(v)),
    [project.preferences.gridSnap]
  );

  const clientToWorld = useCallback(
    (clientX: number, clientY: number): Point2D => {
      const svg = svgRef.current;
      if (!svg) return { x: 0, y: 0 };
      const rect = svg.getBoundingClientRect();
      return {
        x: (clientX - rect.left - pan.x) / zoom,
        y: (clientY - rect.top - pan.y) / zoom,
      };
    },
    [pan, zoom, svgRef]
  );

  // All pin coordinates for smart snapping during wire routing
  const allPins = useMemo(() => {
    const pts: { x: number; y: number; label: string }[] = [];
    for (const c of project.components) {
      const def = getComponentDef(c.typeId);
      if (!def) continue;
      for (const p of def.pins) {
        const pos = getTransformedPinPosition(c, p.dx, p.dy);
        pts.push({ x: pos.x, y: pos.y, label: `${c.ref}.${p.name}` });
      }
    }
    return pts;
  }, [project.components]);

  const findNearestPin = useCallback(
    (pt: Point2D) => {
      for (const pin of allPins) {
        if (Math.hypot(pin.x - pt.x, pin.y - pt.y) <= 12) {
          return pin;
        }
      }
      return null;
    },
    [allPins]
  );

  const isPointOnAnyWire = useCallback(
    (pt: Point2D): boolean => {
      for (const w of project.schematicWires) {
        for (let i = 0; i < w.points.length - 1; i++) {
          const a = w.points[i];
          const b = w.points[i + 1];
          const minX = Math.min(a.x, b.x) - 4;
          const maxX = Math.max(a.x, b.x) + 4;
          const minY = Math.min(a.y, b.y) - 4;
          const maxY = Math.max(a.y, b.y) + 4;
          if (pt.x >= minX && pt.x <= maxX && pt.y >= minY && pt.y <= maxY) {
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const len = Math.hypot(dx, dy);
            if (len < 1) continue;
            const dist = Math.abs((pt.y - a.y) * dx - (pt.x - a.x) * dy) / len;
            if (dist <= 4) return true;
          }
        }
      }
      return false;
    },
    [project.schematicWires]
  );

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const raw = clientToWorld(e.clientX, e.clientY);
    const snapped = { x: snap(raw.x), y: snap(raw.y) };
    const pinHit = findNearestPin(raw);
    setHoverSnapPin(pinHit);
    setCursorGrid(pinHit ? { x: pinHit.x, y: pinHit.y } : snapped);

    if (dragRef.current.type === 'pan') {
      setPan({
        x: dragRef.current.startPan.x + (e.clientX - dragRef.current.startClient.x),
        y: dragRef.current.startPan.y + (e.clientY - dragRef.current.startClient.y),
      });
    } else if (dragRef.current.type === 'comp') {
      const dx = snap(raw.x - dragRef.current.startWorld.x);
      const dy = snap(raw.y - dragRef.current.startWorld.y);
      const next: Record<string, Point2D> = {};
      for (const [id, initPos] of Object.entries(dragRef.current.initialPositions)) {
        next[id] = { x: initPos.x + dx, y: initPos.y + dy };
      }
      onMoveComponents(next);
    }
  };

  const handleMouseUp = () => {
    dragRef.current.type = null;
  };

  const handleCanvasMouseDown = (e: React.MouseEvent<SVGSVGElement>) => {
    if (e.button === 1 || (e.button === 0 && e.altKey)) {
      dragRef.current = {
        type: 'pan',
        startWorld: { x: 0, y: 0 },
        startClient: { x: e.clientX, y: e.clientY },
        startPan: { ...pan },
        initialPositions: {},
      };
      return;
    }

    const raw = clientToWorld(e.clientX, e.clientY);
    const snapped = hoverSnapPin ? { x: hoverSnapPin.x, y: hoverSnapPin.y } : { x: snap(raw.x), y: snap(raw.y) };

    if (activePlacementDef) {
      onPlaceComponent(activePlacementDef, snap(raw.x), snap(raw.y));
      return;
    }

    if (activeTool === 'wire') {
      if (wirePoints.length === 0) {
        setWirePoints([snapped]);
      } else {
        const last = wirePoints[wirePoints.length - 1];
        if (last.x === snapped.x && last.y === snapped.y) {
          if (wirePoints.length >= 2) {
            onAddWire(wirePoints);
          }
          setWirePoints([]);
          return;
        }
        // Create orthogonal elbow segment
        const elbow = { x: snapped.x, y: last.y };
        const nextPts =
          elbow.x === last.x || elbow.y === last.y
            ? [...wirePoints, snapped]
            : [...wirePoints, elbow, snapped];

        // If terminating on a pin or existing wire, auto-commit the wire!
        const hitWire = isPointOnAnyWire(snapped);
        if (hoverSnapPin || hitWire) {
          onAddWire(nextPts, hitWire && !hoverSnapPin ? snapped : undefined);
          setWirePoints([]);
        } else {
          setWirePoints(nextPts);
        }
      }
      return;
    }

    if (activeTool === 'junction') {
      onAddJunction(snapped);
      return;
    }

    if (activeTool === 'label') {
      setLabelPromptPt(snapped);
      return;
    }

    if (activeTool === 'select') {
      onSelectIds([]);
    }
  };

  const handleComponentMouseDown = (comp: PlacedComponent, e: React.MouseEvent) => {
    e.stopPropagation();
    if (activeTool === 'delete') {
      onSelectIds([comp.id]);
      onDeleteSelected();
      return;
    }
    if (activeTool === 'wire') {
      // Allow clicking directly on a pin during wire mode
      const raw = clientToWorld(e.clientX, e.clientY);
      const pinHit = findNearestPin(raw);
      if (pinHit) {
        const pt = { x: pinHit.x, y: pinHit.y };
        if (wirePoints.length === 0) {
          setWirePoints([pt]);
        } else {
          const last = wirePoints[wirePoints.length - 1];
          const elbow = { x: pt.x, y: last.y };
          const nextPts =
            elbow.x === last.x || elbow.y === last.y
              ? [...wirePoints, pt]
              : [...wirePoints, elbow, pt];
          onAddWire(nextPts);
          setWirePoints([]);
        }
      }
      return;
    }

    const nextSelected = e.shiftKey
      ? selectedIds.includes(comp.id)
        ? selectedIds.filter((id) => id !== comp.id)
        : [...selectedIds, comp.id]
      : selectedIds.includes(comp.id)
        ? selectedIds
        : [comp.id];

    onSelectIds(nextSelected);

    const raw = clientToWorld(e.clientX, e.clientY);
    const initialPositions: Record<string, Point2D> = {};
    for (const id of nextSelected) {
      const c = project.components.find((x) => x.id === id);
      if (c) initialPositions[id] = { x: c.schematic.x, y: c.schematic.y };
    }

    dragRef.current = {
      type: 'comp',
      startWorld: raw,
      startClient: { x: e.clientX, y: e.clientY },
      startPan: { ...pan },
      initialPositions,
    };
  };

  const wirePreviewPath = useMemo(() => {
    if (wirePoints.length === 0) return '';
    const last = wirePoints[wirePoints.length - 1];
    const pts = [...wirePoints];
    if (last.x !== cursorGrid.x && last.y !== cursorGrid.y) {
      pts.push({ x: cursorGrid.x, y: last.y });
    }
    pts.push(cursorGrid);
    return pts.map((p) => `${p.x},${p.y}`).join(' ');
  }, [wirePoints, cursorGrid]);

  return (
    <div className="flex-1 flex h-full relative bg-[#e5e7eb] overflow-hidden select-none">
      {/* Proteus-style Left Vertical Tool Strip */}
      <div className="w-10 bg-slate-100 border-r border-slate-300 flex flex-col items-center py-2 gap-1.5 z-10">
        <button
          type="button"
          title="Selection Mode (Esc)"
          aria-label="Selection Mode"
          onClick={() => {
            setWirePoints([]);
            onToolChange('select');
          }}
          className={`p-1.5 rounded ${
            activeTool === 'select' && !activePlacementDef
              ? 'bg-blue-600 text-white'
              : 'text-slate-700 hover:bg-slate-200'
          }`}
        >
          <MousePointer2 className="w-4 h-4" />
        </button>

        <button
          type="button"
          title="Wire Routing Mode (W)"
          aria-label="Wire Mode"
          onClick={() => {
            setWirePoints([]);
            onToolChange('wire');
          }}
          className={`p-1.5 rounded ${
            activeTool === 'wire' ? 'bg-emerald-700 text-white' : 'text-slate-700 hover:bg-slate-200'
          }`}
        >
          <PencilLine className="w-4 h-4" />
        </button>

        <button
          type="button"
          title="Place Wire Junction Dot (J)"
          aria-label="Junction Mode"
          onClick={() => {
            setWirePoints([]);
            onToolChange('junction');
          }}
          className={`p-1.5 rounded ${
            activeTool === 'junction' ? 'bg-emerald-700 text-white' : 'text-slate-700 hover:bg-slate-200'
          }`}
        >
          <Crosshair className="w-4 h-4" />
        </button>

        <button
          type="button"
          title="Place Net Label (L)"
          aria-label="Net Label Mode"
          onClick={() => {
            setWirePoints([]);
            onToolChange('label');
          }}
          className={`p-1.5 rounded ${
            activeTool === 'label' ? 'bg-blue-600 text-white' : 'text-slate-700 hover:bg-slate-200'
          }`}
        >
          <Tag className="w-4 h-4" />
        </button>

        <button
          type="button"
          title="Delete Mode"
          aria-label="Delete Mode"
          onClick={() => {
            setWirePoints([]);
            onToolChange('delete');
          }}
          className={`p-1.5 rounded ${
            activeTool === 'delete' ? 'bg-rose-600 text-white' : 'text-slate-700 hover:bg-rose-50 hover:text-rose-700'
          }`}
        >
          <Trash2 className="w-4 h-4" />
        </button>

        <div className="w-6 h-px bg-slate-300 my-1" />

        <button
          type="button"
          title="Zoom In"
          aria-label="Zoom In"
          onClick={() => setZoom((z) => Math.min(2.5, +(z + 0.15).toFixed(2)))}
          className="p-1.5 rounded text-slate-700 hover:bg-slate-200"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
        <button
          type="button"
          title="Zoom Out"
          aria-label="Zoom Out"
          onClick={() => setZoom((z) => Math.max(0.4, +(z - 0.15).toFixed(2)))}
          className="p-1.5 rounded text-slate-700 hover:bg-slate-200"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        <button
          type="button"
          title="Fit Circuit to View"
          aria-label="Fit Sheet"
          onClick={fitToCircuit}
          className="p-1.5 rounded text-slate-700 hover:bg-slate-200"
        >
          <Maximize2 className="w-4 h-4" />
        </button>
      </div>

      {/* Main Schematic Drafting Surface */}
      <div className="flex-1 relative overflow-hidden">
        <svg
          ref={svgRef}
          data-testid="schematic-canvas"
          className={`w-full h-full ${
            activePlacementDef || activeTool === 'wire' || activeTool === 'junction' || activeTool === 'label'
              ? 'cursor-crosshair'
              : 'cursor-default'
          }`}
          onMouseMove={handleMouseMove}
          onMouseDown={handleCanvasMouseDown}
          onMouseUp={handleMouseUp}
          onDoubleClick={() => {
            if (activeTool === 'wire' && wirePoints.length >= 2) {
              onAddWire(wirePoints);
              setWirePoints([]);
            }
          }}
          onWheel={(e) => {
            if (e.ctrlKey || e.metaKey) {
              e.preventDefault();
              const delta = e.deltaY < 0 ? 0.1 : -0.1;
              setZoom((z) => Math.min(2.5, Math.max(0.4, +(z + delta).toFixed(2))));
            }
          }}
        >
          <defs>
            <pattern id="proteus-dot-grid" width={GRID} height={GRID} patternUnits="userSpaceOnUse">
              <circle cx={0} cy={0} r="1" fill="#94a3b8" fillOpacity="0.6" />
            </pattern>
          </defs>

          <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
            {/* Warm engineering drafting sheet */}
            <rect
              x="0"
              y="0"
              width={SHEET_W}
              height={SHEET_H}
              fill="#faf8f0"
              stroke="#64748b"
              strokeWidth="1"
            />
            {project.preferences.showGrid && (
              <rect x="0" y="0" width={SHEET_W} height={SHEET_H} fill="url(#proteus-dot-grid)" />
            )}

            {/* Proteus Blue Drawing Sheet Border */}
            <rect
              x="16"
              y="16"
              width={SHEET_W - 32}
              height={SHEET_H - 32}
              fill="none"
              stroke="#1e3a8a"
              strokeWidth="1.6"
            />
            {/* Sheet Title Block in Bottom Right */}
            <g transform={`translate(${SHEET_W - 296}, ${SHEET_H - 68})`}>
              <rect width="280" height="52" fill="#faf8f0" stroke="#1e3a8a" strokeWidth="1.2" />
              <text x="10" y="18" fontSize="10" fontWeight="700" fill="#1e3a8a" className="font-mono-tabular">
                CIRVEX EDA · SCHEMATIC CAPTURE
              </text>
              <text x="10" y="34" fontSize="10" fill="#0f172a" className="font-mono-tabular">
                {project.name.slice(0, 34)}
              </text>
              <text x="10" y="46" fontSize="9" fill="#475569" className="font-mono-tabular">
                Components: {project.components.length} · Nets: {connectivity.nets.length}
              </text>
            </g>

            {/* Wires */}
            {project.schematicWires.map((wire) => (
              <g
                key={wire.id}
                onClick={(e) => {
                  if (activeTool === 'delete') {
                    e.stopPropagation();
                    onDeleteWire(wire.id);
                  } else if (activeTool === 'junction') {
                    e.stopPropagation();
                    const raw = clientToWorld(e.clientX, e.clientY);
                    onAddJunction({ x: snap(raw.x), y: snap(raw.y) });
                  }
                }}
                className={activeTool === 'delete' ? 'cursor-pointer' : ''}
              >
                {/* Invisible wider hit target */}
                <polyline
                  points={wire.points.map((p) => `${p.x},${p.y}`).join(' ')}
                  fill="none"
                  stroke="transparent"
                  strokeWidth="10"
                />
                <polyline
                  points={wire.points.map((p) => `${p.x},${p.y}`).join(' ')}
                  fill="none"
                  stroke={wire.color || project.preferences.wireColor || '#15803d'}
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              </g>
            ))}

            {/* Active wire being drawn */}
            {wirePoints.length > 0 && (
              <polyline
                points={wirePreviewPath}
                fill="none"
                stroke="#059669"
                strokeWidth="2"
                strokeDasharray="5 3"
              />
            )}

            {/* Junction Dots */}
            {project.schematicJunctions.map((j) => (
              <circle
                key={j.id}
                cx={j.x}
                cy={j.y}
                r="4"
                fill="#15803d"
                onClick={(e) => {
                  if (activeTool === 'delete') {
                    e.stopPropagation();
                    onDeleteJunction(j.id);
                  }
                }}
                className={activeTool === 'delete' ? 'cursor-pointer hover:fill-rose-600' : ''}
              />
            ))}

            {/* Net Labels */}
            {project.schematicNetLabels.map((lbl) => {
              const netV = simulationResult?.success ? simulationResult.nodeVoltages[lbl.name] : undefined;
              return (
                <g
                  key={lbl.id}
                  transform={`translate(${lbl.x}, ${lbl.y})`}
                  onClick={(e) => {
                    if (activeTool === 'delete') {
                      e.stopPropagation();
                      onDeleteNetLabel(lbl.id);
                    }
                  }}
                  className={activeTool === 'delete' ? 'cursor-pointer' : ''}
                >
                  <polygon
                    points="0,0 10,-9 68,-9 68,9 10,9"
                    fill="#fef2f2"
                    stroke="#be123c"
                    strokeWidth="1.4"
                  />
                  <text x="14" y="3.5" fontSize="9.5" fontWeight="700" fill="#be123c" className="font-mono-tabular">
                    {lbl.name}
                  </text>
                  {netV !== undefined && project.preferences.showProbeValues && (
                    <text x="14" y="-13" fontSize="9" fontWeight="600" fill="#1d4ed8" className="font-mono-tabular">
                      {formatEngineering(netV, 'V')}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Components */}
            {project.components.map((comp) => {
              const def = getComponentDef(comp.typeId);
              if (!def) return null;
              const isSelected = selectedIds.includes(comp.id);
              const op = simulationResult?.success ? simulationResult.componentOp[comp.id] : undefined;
              const valueStr = formatComponentValueSummary(comp.typeId, comp.properties);

              return (
                <g
                  key={comp.id}
                  transform={`translate(${comp.schematic.x}, ${comp.schematic.y})`}
                  onMouseDown={(e) => handleComponentMouseDown(comp, e)}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    if (comp.typeId === 'spst_switch' || comp.typeId === 'pushbutton' || comp.typeId === 'spdt_switch') {
                      onToggleSwitch(comp.id);
                    }
                  }}
                  className="cursor-move"
                >
                  {isSelected && (
                    <rect
                      x="-52"
                      y="-52"
                      width="104"
                      height="104"
                      fill="rgba(37, 99, 235, 0.06)"
                      stroke="#2563eb"
                      strokeWidth="1.2"
                      strokeDasharray="4 3"
                      rx="3"
                    />
                  )}

                  <g
                    transform={`rotate(${comp.schematic.rotation}) scale(${
                      comp.schematic.mirror ? -1 : 1
                    }, 1)`}
                  >
                    <SchematicSymbolArtwork
                      typeId={comp.typeId}
                      properties={comp.properties}
                      showPinNames={project.preferences.showPinNames}
                      op={op}
                      def={def}
                    />
                  </g>

                  {/* Pin snap terminals */}
                  {def.pins.map((pin) => {
                    const pos = getTransformedPinPosition(comp, pin.dx, pin.dy);
                    const lx = pos.x - comp.schematic.x;
                    const ly = pos.y - comp.schematic.y;
                    return (
                      <circle
                        key={pin.id}
                        cx={lx}
                        cy={ly}
                        r="3"
                        fill="#faf8f0"
                        stroke="#991b1b"
                        strokeWidth="1.2"
                        className="opacity-70 hover:opacity-100"
                      />
                    );
                  })}

                  {/* Reference Designator, Value & Live Probe Readout */}
                  {(() => {
                    const isVertical = comp.schematic.rotation === 90 || comp.schematic.rotation === 270;
                    if (isVertical && comp.typeId !== 'ground' && comp.typeId !== 'ne555') {
                      return (
                        <g className="pointer-events-none">
                          <text
                            x="24"
                            y="-8"
                            textAnchor="start"
                            fontSize="10.5"
                            fontWeight="700"
                            fill="#0f172a"
                            className="font-mono-tabular"
                          >
                            {comp.ref}
                          </text>
                          {valueStr && (
                            <text
                              x="24"
                              y="6"
                              textAnchor="start"
                              fontSize="9.5"
                              fontWeight="500"
                              fill="#1e3a8a"
                              className="font-mono-tabular"
                            >
                              {valueStr}
                            </text>
                          )}
                          {op && project.preferences.showProbeValues && (
                            <text
                              x="24"
                              y="19"
                              textAnchor="start"
                              fontSize="8.5"
                              fontWeight="600"
                              fill="#047857"
                              className="font-mono-tabular"
                            >
                              {formatEngineering(op.current, 'A')} · {formatEngineering(op.voltageDrop, 'V')}
                            </text>
                          )}
                        </g>
                      );
                    }
                    return (
                      <g className="pointer-events-none">
                        <text
                          x="0"
                          y={comp.typeId === 'ne555' ? -68 : comp.typeId === 'ground' ? 24 : -26}
                          textAnchor="middle"
                          fontSize="10.5"
                          fontWeight="700"
                          fill="#0f172a"
                          className="font-mono-tabular"
                        >
                          {comp.ref}
                        </text>
                        {valueStr && comp.typeId !== 'ground' && (
                          <text
                            x="0"
                            y={comp.typeId === 'ne555' ? 76 : 36}
                            textAnchor="middle"
                            fontSize="9.5"
                            fontWeight="500"
                            fill="#1e3a8a"
                            className="font-mono-tabular"
                          >
                            {valueStr}
                          </text>
                        )}
                        {op && project.preferences.showProbeValues && comp.typeId !== 'ground' && (
                          <text
                            x="0"
                            y={comp.typeId === 'ne555' ? 88 : 48}
                            textAnchor="middle"
                            fontSize="8.5"
                            fontWeight="600"
                            fill="#047857"
                            className="font-mono-tabular"
                          >
                            {formatEngineering(op.current, 'A')} · {formatEngineering(op.voltageDrop, 'V')}
                          </text>
                        )}
                      </g>
                    );
                  })()}
                </g>
              );
            })}

            {/* Ghost placement preview */}
            {activePlacementDef && (
              <g
                transform={`translate(${cursorGrid.x}, ${cursorGrid.y})`}
                className="pointer-events-none opacity-55"
              >
                <SchematicSymbolArtwork typeId={activePlacementDef.typeId} showPinNames={false} />
              </g>
            )}

            {/* Pin Snap Indicator */}
            {hoverSnapPin && (activeTool === 'wire' || activeTool === 'junction') && (
              <g transform={`translate(${hoverSnapPin.x}, ${hoverSnapPin.y})`} className="pointer-events-none">
                <circle r="7" fill="none" stroke="#16a34a" strokeWidth="1.8" />
                <rect x="10" y="-18" width="76" height="16" rx="2" fill="#0f172a" />
                <text x="14" y="-7" fontSize="9" fill="#f8fafc" className="font-mono-tabular">
                  {hoverSnapPin.label}
                </text>
              </g>
            )}
          </g>
        </svg>

        {/* Inline Net Label Creation Modal */}
        {labelPromptPt && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-white border border-slate-300 shadow-lg rounded p-3 flex items-center gap-2 z-20">
            <label htmlFor="net-label-input" className="text-xs font-semibold text-slate-700">
              Net Name:
            </label>
            <input
              id="net-label-input"
              type="text"
              autoFocus
              value={labelInput}
              onChange={(e) => setLabelInput(e.target.value.toUpperCase())}
              className="px-2 py-1 text-xs font-mono-tabular border border-slate-300 rounded w-28"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && labelInput.trim()) {
                  onAddNetLabel(labelInput.trim(), labelPromptPt);
                  setLabelPromptPt(null);
                } else if (e.key === 'Escape') {
                  setLabelPromptPt(null);
                }
              }}
            />
            <button
              type="button"
              onClick={() => {
                if (labelInput.trim()) {
                  onAddNetLabel(labelInput.trim(), labelPromptPt);
                }
                setLabelPromptPt(null);
              }}
              className="px-2.5 py-1 text-xs font-medium bg-blue-600 text-white rounded hover:bg-blue-700"
            >
              Add
            </button>
            <button
              type="button"
              onClick={() => setLabelPromptPt(null)}
              className="px-2 py-1 text-xs text-slate-600 hover:bg-slate-100 rounded"
            >
              Cancel
            </button>
          </div>
        )}

        {/* Proteus-style Bottom Coordinate & Tool Telemetry Strip */}
        <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between px-3 py-1 bg-white/95 border border-slate-300 rounded text-[11px] font-mono-tabular text-slate-600 pointer-events-none">
          <span>
            Tool: <strong className="text-slate-900">{activePlacementDef ? `Place ${activePlacementDef.shortName}` : activeTool.toUpperCase()}</strong>
            {wirePoints.length > 0 && ' · Click next corner or pin (double-click to finish)'}
          </span>
          <span>
            X: {cursorGrid.x} · Y: {cursorGrid.y} · Zoom: {Math.round(zoom * 100)}%
          </span>
        </div>
      </div>
    </div>
  );
};
