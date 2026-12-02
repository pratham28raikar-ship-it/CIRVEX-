import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Columns2,
  Copy,
  Download,
  FileCode2,
  Grid,
  Image as ImageIcon,
  Layers,
  Pause,
  Play,
  Redo2,
  RotateCcw,
  Save,
  Square,
  Undo2,
} from 'lucide-react';
import { getComponentDef } from '../../data/componentLibrary';
import { resolveCircuitConnectivity } from '../../engine/connectivity';
import { generateSpiceNetlist } from '../../simulation/netlistGenerator';
import { downloadTextFile } from '../../storage/projectStorage';
import {
  AnalysisMode,
  CircuitProject,
  ComponentDefinition,
  PlacedComponent,
  Point2D,
  SimulationResult,
  WorkspaceMode,
} from '../../types/circuit';
import { getNextComponentRef } from '../../utils/formatters';
import { BreadboardEditor } from '../breadboard/BreadboardEditor';
import { BREADBOARD_HOLE_MAP } from '../breadboard/BreadboardGeometry';
import { CirvexLogo } from '../common/CirvexLogo';
import { InstrumentsTray } from '../instruments/InstrumentsTray';
import { PropertiesPanel } from '../inspector/PropertiesPanel';
import { ComponentLibraryPanel } from '../library/ComponentLibraryPanel';
import { SchematicEditor, SchematicTool } from '../schematic/SchematicEditor';

interface WorkspaceProps {
  project: CircuitProject;
  onSaveProject: (project: CircuitProject) => Promise<CircuitProject>;
  onSaveAsProject: (project: CircuitProject) => Promise<void>;
  onBackToDashboard: () => void;
}

export const Workspace: React.FC<WorkspaceProps> = ({
  project: initialProject,
  onSaveProject,
  onSaveAsProject,
  onBackToDashboard,
}) => {
  const [project, setProject] = useState<CircuitProject>(initialProject);
  const [history, setHistory] = useState<CircuitProject[]>([]);
  const [future, setFuture] = useState<CircuitProject[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [clipboard, setClipboard] = useState<PlacedComponent[]>([]);
  const [activePlacementDef, setActivePlacementDef] = useState<ComponentDefinition | null>(null);
  const [schematicTool, setSchematicTool] = useState<SchematicTool>('select');

  const [simState, setSimState] = useState<'idle' | 'running' | 'paused' | 'completed' | 'error'>('idle');
  const [simulationResult, setSimulationResult] = useState<SimulationResult | null>(null);
  const [trayTab, setTrayTab] = useState<'scope' | 'multimeter' | 'settings' | 'netlist' | 'diagnostics'>('scope');
  const [saveNotice, setSaveNotice] = useState<string>('');
  const schematicSvgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    setProject(initialProject);
    setHistory([]);
    setFuture([]);
    setSelectedIds([]);
    setSimulationResult(null);
    setSimState('idle');
  }, [initialProject.id]);

  const commitChange = useCallback(
    (updater: (prev: CircuitProject) => CircuitProject, recordHistory = true) => {
      setProject((prev) => {
        const next = updater(prev);
        if (recordHistory) {
          setHistory((h) => [...h.slice(-39), prev]);
          setFuture([]);
        }
        return next;
      });
    },
    []
  );

  const handleUndo = useCallback(() => {
    setHistory((h) => {
      if (h.length === 0) return h;
      const previous = h[h.length - 1];
      setProject((curr) => {
        setFuture((f) => [curr, ...f]);
        return previous;
      });
      return h.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setFuture((f) => {
      if (f.length === 0) return f;
      const next = f[0];
      setProject((curr) => {
        setHistory((h) => [...h, curr]);
        return next;
      });
      return f.slice(1);
    });
  }, []);

  const activeTopology = project.preferences.activeMode === 'breadboard' ? 'breadboard' : project.activeTopology;

  const connectivity = useMemo(
    () => resolveCircuitConnectivity(project, activeTopology),
    [project, activeTopology]
  );

  const netlistOutput = useMemo(
    () => generateSpiceNetlist(project, activeTopology),
    [project, activeTopology]
  );

  const handleRunSimulation = useCallback(async () => {
    setSimState('running');
    try {
      const response = await fetch('/api/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ project, topologyMode: activeTopology }),
      });
      const data = (await response.json()) as SimulationResult;
      setSimulationResult(data);
      if (!data.success) {
        setSimState('error');
        setTrayTab('diagnostics');
      } else {
        setSimState('completed');
        if (data.mode === 'op') {
          setTrayTab('multimeter');
        } else {
          setTrayTab('scope');
        }
      }
    } catch {
      setSimState('error');
      setTrayTab('diagnostics');
    }
  }, [project, activeTopology]);

  // Autosave debounce
  useEffect(() => {
    const timer = setTimeout(() => {
      onSaveProject(project);
    }, 900);
    return () => clearTimeout(timer);
  }, [project, onSaveProject]);

  const handleDeleteSelected = useCallback(() => {
    if (selectedIds.length === 0) return;
    commitChange((prev) => ({
      ...prev,
      components: prev.components.filter((c) => !selectedIds.includes(c.id)),
    }));
    setSelectedIds([]);
  }, [selectedIds, commitChange]);

  const handleRotateSelected = useCallback(() => {
    if (selectedIds.length === 0) return;
    commitChange((prev) => ({
      ...prev,
      components: prev.components.map((c) =>
        selectedIds.includes(c.id)
          ? {
              ...c,
              schematic: {
                ...c.schematic,
                rotation: (((c.schematic.rotation + 90) % 360) as 0 | 90 | 180 | 270),
              },
            }
          : c
      ),
    }));
  }, [selectedIds, commitChange]);

  const handleMirrorSelected = useCallback(() => {
    if (selectedIds.length === 0) return;
    commitChange((prev) => ({
      ...prev,
      components: prev.components.map((c) =>
        selectedIds.includes(c.id)
          ? {
              ...c,
              schematic: { ...c.schematic, mirror: !c.schematic.mirror },
            }
          : c
      ),
    }));
  }, [selectedIds, commitChange]);

  const handleCopySelected = useCallback(() => {
    const picked = project.components.filter((c) => selectedIds.includes(c.id));
    if (picked.length > 0) setClipboard(picked);
  }, [project.components, selectedIds]);

  const handlePaste = useCallback(() => {
    if (clipboard.length === 0) return;
    const newIds: string[] = [];
    commitChange((prev) => {
      const nextComps = [...prev.components];
      for (const item of clipboard) {
        const def = getComponentDef(item.typeId);
        const newId = `cmp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        newIds.push(newId);
        nextComps.push({
          ...structuredClone(item),
          id: newId,
          ref: getNextComponentRef(def?.refPrefix || 'X', nextComps),
          schematic: {
            ...item.schematic,
            x: item.schematic.x + 40,
            y: item.schematic.y + 40,
          },
        });
      }
      return { ...prev, components: nextComps };
    });
    setSelectedIds(newIds);
  }, [clipboard, commitChange]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        handleCopySelected();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        handlePaste();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        handleDeleteSelected();
      } else if (e.key.toLowerCase() === 'r') {
        handleRotateSelected();
      } else if (e.key === 'Escape') {
        setActivePlacementDef(null);
        setSchematicTool('select');
      } else if (e.key.toLowerCase() === 'w') {
        setActivePlacementDef(null);
        setSchematicTool('wire');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo, handleCopySelected, handlePaste, handleDeleteSelected, handleRotateSelected]);

  const handlePlaceSchematicComponent = (def: ComponentDefinition, x: number, y: number) => {
    const id = `cmp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    // Provide sensible initial breadboard pin holes if mountable so unified model stays ready
    const defaultPinHoles: Record<string, string> = {};
    if (def.pins.length === 2 && def.breadboardMountable) {
      defaultPinHoles[def.pins[0].id] = 'E10';
      defaultPinHoles[def.pins[1].id] = 'E15';
    } else if (def.typeId === 'ground') {
      defaultPinHoles.gnd = 'TN_1';
    } else if (def.pins.length === 2 && !def.breadboardMountable) {
      defaultPinHoles[def.pins[0].id] = 'TP_2';
      defaultPinHoles[def.pins[1].id] = 'TN_2';
    }

    commitChange((prev) => {
      const ref = getNextComponentRef(def.refPrefix, prev.components);
      const comp: PlacedComponent = {
        id,
        typeId: def.typeId,
        ref,
        properties: { ...def.defaultProperties },
        schematic: { x, y, rotation: 0, mirror: false },
        breadboard: {
          x: 100 + (prev.components.length % 4) * 95,
          y: 24,
          rotation: 0,
          pinHoles: defaultPinHoles,
          offBoard: !def.breadboardMountable,
        },
      };
      return {
        ...prev,
        activeTopology: 'schematic',
        components: [...prev.components, comp],
      };
    });
    setSelectedIds([id]);
    setActivePlacementDef(null);
  };

  const handlePlaceBreadboardComponent = (def: ComponentDefinition, holeId: string) => {
    const hole = BREADBOARD_HOLE_MAP[holeId];
    if (!hole) return;
    const id = `cmp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const pinHoles: Record<string, string> = {};

    if (def.typeId === 'ground') {
      pinHoles.gnd = holeId;
    } else if (!def.breadboardMountable) {
      pinHoles[def.pins[0].id] = holeId;
      if (def.pins[1]) pinHoles[def.pins[1].id] = 'TN_2';
    } else if (def.breadboardFootprint === 'dip8') {
      const col = Math.min(60, Math.max(1, hole.colIndex));
      const ids = def.pins.map((p) => p.id);
      // 4 bottom row F, 4 top row E
      if (ids[0]) pinHoles[ids[0]] = `F${col}`;
      if (ids[1]) pinHoles[ids[1]] = `F${col + 1}`;
      if (ids[2]) pinHoles[ids[2]] = `F${col + 2}`;
      if (ids[3]) pinHoles[ids[3]] = `F${col + 3}`;
      if (ids[4]) pinHoles[ids[4]] = `E${col + 3}`;
      if (ids[5]) pinHoles[ids[5]] = `E${col + 2}`;
      if (ids[6]) pinHoles[ids[6]] = `E${col + 1}`;
      if (ids[7]) pinHoles[ids[7]] = `E${col}`;
    } else if (def.pins.length >= 2) {
      pinHoles[def.pins[0].id] = holeId;
      const targetCol = Math.min(63, hole.colIndex + 4);
      const rowLetter = hole.id[0];
      const secondId = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'].includes(rowLetter)
        ? `${rowLetter}${targetCol}`
        : `E${targetCol}`;
      pinHoles[def.pins[1].id] = secondId;
      if (def.pins[2]) {
        pinHoles[def.pins[2].id] = `${rowLetter === 'A' ? 'B' : 'D'}${Math.min(63, hole.colIndex + 2)}`;
      }
    }

    commitChange((prev) => {
      const ref = getNextComponentRef(def.refPrefix, prev.components);
      const comp: PlacedComponent = {
        id,
        typeId: def.typeId,
        ref,
        properties: { ...def.defaultProperties },
        schematic: {
          x: 200 + (prev.components.length % 5) * 100,
          y: 200 + Math.floor(prev.components.length / 5) * 100,
          rotation: 0,
          mirror: false,
        },
        breadboard: {
          x: 100 + (prev.components.length % 4) * 95,
          y: 24,
          rotation: 0,
          pinHoles,
          offBoard: !def.breadboardMountable,
        },
      };
      return {
        ...prev,
        activeTopology: 'breadboard',
        components: [...prev.components, comp],
      };
    });
    setSelectedIds([id]);
    setActivePlacementDef(null);
  };

  const handleManualSave = async () => {
    const saved = await onSaveProject(project);
    setProject(saved);
    setSaveNotice('Saved');
    setTimeout(() => setSaveNotice(''), 1600);
  };

  const handleExportSchematicSvg = () => {
    if (!schematicSvgRef.current) return;
    const xml = new XMLSerializer().serializeToString(schematicSvgRef.current);
    downloadTextFile(`${project.name.replace(/\s+/g, '_')}_schematic.svg`, xml, 'image/svg+xml');
  };

  const handleExportJson = () => {
    downloadTextFile(`${project.name.replace(/\s+/g, '_')}.cirvex.json`, JSON.stringify(project, null, 2), 'application/json');
  };

  const handleSwitchMode = (mode: WorkspaceMode) => {
    setProject((prev) => ({
      ...prev,
      activeTopology: mode === 'breadboard' ? 'breadboard' : mode === 'schematic' ? 'schematic' : prev.activeTopology,
      preferences: { ...prev.preferences, activeMode: mode },
    }));
  };

  const handleToggleSwitch = (compId: string) => {
    commitChange((prev) => ({
      ...prev,
      components: prev.components.map((c) => {
        if (c.id !== compId) return c;
        if (c.typeId === 'spst_switch' || c.typeId === 'pushbutton') {
          return { ...c, properties: { ...c.properties, closed: !Boolean(c.properties.closed) } };
        }
        if (c.typeId === 'spdt_switch') {
          return {
            ...c,
            properties: { ...c.properties, position: c.properties.position === 'A' ? 'B' : 'A' },
          };
        }
        return c;
      }),
    }));
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-slate-100 overflow-hidden" data-testid="cirvex-workspace">
      {/* Top Engineering Menu & Toolbar */}
      <header className="h-12 shrink-0 bg-white border-b border-slate-300 px-3 flex items-center justify-between gap-3">
        {/* Left: Back + Brand + Project Name */}
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <button
            type="button"
            onClick={onBackToDashboard}
            className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded border border-slate-200 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Projects
          </button>
          <CirvexLogo size={22} compact />
          <div className="h-5 w-px bg-slate-300 shrink-0" />
          <input
            type="text"
            aria-label="Project Name"
            value={project.name}
            onChange={(e) => setProject((p) => ({ ...p, name: e.target.value }))}
            className="text-xs font-semibold text-slate-900 bg-transparent border border-transparent hover:border-slate-300 focus:border-blue-600 focus:bg-white rounded px-1.5 py-1 min-w-[110px] max-w-[190px] w-full truncate focus:outline-none"
          />
          {saveNotice && (
            <span className="text-[11px] font-mono-tabular text-emerald-700 shrink-0">{saveNotice}</span>
          )}
        </div>

        {/* Center: Mode Switcher (Schematic / Breadboard / Split) & Edit Actions */}
        <div className="flex items-center gap-2">
          <div className="flex items-center bg-slate-100 p-0.5 rounded border border-slate-300">
            <button
              type="button"
              onClick={() => handleSwitchMode('schematic')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded whitespace-nowrap transition-colors ${
                project.preferences.activeMode === 'schematic'
                  ? 'bg-white text-blue-800 shadow-sm font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              Schematic
            </button>
            <button
              type="button"
              onClick={() => handleSwitchMode('breadboard')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded whitespace-nowrap transition-colors ${
                project.preferences.activeMode === 'breadboard'
                  ? 'bg-white text-blue-800 shadow-sm font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Grid className="w-3.5 h-3.5" />
              Breadboard
            </button>
            <button
              type="button"
              onClick={() => handleSwitchMode('split')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded whitespace-nowrap transition-colors ${
                project.preferences.activeMode === 'split'
                  ? 'bg-white text-blue-800 shadow-sm font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Columns2 className="w-3.5 h-3.5" />
              Split View
            </button>
          </div>

          <div className="h-5 w-px bg-slate-300" />

          <div className="flex items-center gap-1">
            <button
              type="button"
              title="Undo (Ctrl+Z)"
              aria-label="Undo"
              disabled={history.length === 0}
              onClick={handleUndo}
              className="p-1.5 rounded text-slate-700 hover:bg-slate-100 disabled:opacity-35"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              title="Redo"
              aria-label="Redo"
              disabled={future.length === 0}
              onClick={handleRedo}
              className="p-1.5 rounded text-slate-700 hover:bg-slate-100 disabled:opacity-35"
            >
              <Redo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              title="Copy Selected (Ctrl+C)"
              aria-label="Copy"
              disabled={selectedIds.length === 0}
              onClick={handleCopySelected}
              className="p-1.5 rounded text-slate-700 hover:bg-slate-100 disabled:opacity-35"
            >
              <Copy className="w-4 h-4" />
            </button>
            <button
              type="button"
              title="Save Project"
              aria-label="Save Project"
              onClick={handleManualSave}
              className="p-1.5 rounded text-slate-700 hover:bg-slate-100"
            >
              <Save className="w-4 h-4" />
            </button>
            <button
              type="button"
              title="Save Project Copy"
              aria-label="Save As"
              onClick={() => onSaveAsProject(project)}
              className="px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 rounded border border-slate-200 whitespace-nowrap"
            >
              Save As
            </button>
            <button
              type="button"
              title="Export JSON Project"
              aria-label="Export JSON"
              onClick={handleExportJson}
              className="p-1.5 rounded text-slate-700 hover:bg-slate-100"
            >
              <Download className="w-4 h-4" />
            </button>
            <button
              type="button"
              title="Export Schematic SVG"
              aria-label="Export Schematic Image"
              onClick={handleExportSchematicSvg}
              className="p-1.5 rounded text-slate-700 hover:bg-slate-100"
            >
              <ImageIcon className="w-4 h-4" />
            </button>
            <button
              type="button"
              title="Export SPICE Netlist"
              aria-label="Export SPICE Netlist"
              onClick={() => downloadTextFile(`${project.name.replace(/\s+/g, '_')}.cir`, netlistOutput.netlist)}
              className="p-1.5 rounded text-slate-700 hover:bg-slate-100"
            >
              <FileCode2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Right: Simulation Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <select
            aria-label="Simulation Analysis Mode"
            value={project.simulationConfig.mode}
            onChange={(e) =>
              setProject((p) => ({
                ...p,
                simulationConfig: { ...p.simulationConfig, mode: e.target.value as AnalysisMode },
              }))
            }
            className="px-2 py-1 text-xs font-mono-tabular bg-slate-50 border border-slate-300 rounded text-slate-800"
          >
            <option value="op">DC (.op)</option>
            <option value="tran">Transient (.tran)</option>
            <option value="ac">AC Sweep (.ac)</option>
          </select>

          <button
            type="button"
            onClick={handleRunSimulation}
            disabled={simState === 'running'}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-emerald-700 text-white rounded hover:bg-emerald-800 disabled:opacity-60 whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            {simState === 'running' ? 'Solving...' : 'Run Simulation'}
          </button>

          <button
            type="button"
            title="Pause"
            aria-label="Pause Simulation"
            onClick={() => setSimState((s) => (s === 'completed' ? 'paused' : s))}
            className="p-1.5 rounded border border-slate-300 text-slate-700 hover:bg-slate-100"
          >
            <Pause className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            title="Stop & Clear Probes"
            aria-label="Stop Simulation"
            onClick={() => {
              setSimState('idle');
              setSimulationResult(null);
            }}
            className="p-1.5 rounded border border-slate-300 text-slate-700 hover:bg-slate-100"
          >
            <Square className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            title="Reset Simulation"
            aria-label="Reset Simulation"
            onClick={() => {
              setSimulationResult(null);
              setSimState('idle');
            }}
            className="p-1.5 rounded border border-slate-300 text-slate-700 hover:bg-slate-100"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* Main Middle Area: Left Inspector + Center Canvas(es) + Right Library */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        <PropertiesPanel
          components={project.components}
          selectedIds={selectedIds}
          connectivity={connectivity}
          componentOp={simulationResult?.success ? simulationResult.componentOp : {}}
          workspaceMode={project.preferences.activeMode}
          onSelectComponent={(id) => setSelectedIds([id])}
          onUpdateComponentProperty={(id, key, value) => {
            commitChange((prev) => ({
              ...prev,
              components: prev.components.map((c) =>
                c.id === id ? { ...c, properties: { ...c.properties, [key]: value } } : c
              ),
            }));
          }}
          onUpdateComponentRef={(id, ref) => {
            commitChange((prev) => ({
              ...prev,
              components: prev.components.map((c) => (c.id === id ? { ...c, ref } : c)),
            }));
          }}
          onUpdatePinHole={(id, pinId, holeId) => {
            commitChange((prev) => ({
              ...prev,
              activeTopology: 'breadboard',
              components: prev.components.map((c) =>
                c.id === id
                  ? {
                      ...c,
                      breadboard: {
                        ...c.breadboard,
                        pinHoles: { ...(c.breadboard?.pinHoles || {}), [pinId]: holeId },
                      },
                    }
                  : c
              ),
            }));
          }}
          onRotateSelected={handleRotateSelected}
          onMirrorSelected={handleMirrorSelected}
          onDeleteSelected={handleDeleteSelected}
        />

        {/* Center Editor Canvas(es) */}
        <main className="flex-1 flex min-w-0 overflow-hidden">
          {(project.preferences.activeMode === 'schematic' || project.preferences.activeMode === 'split') && (
            <div className="flex-1 flex min-w-0 border-r border-slate-300">
              <SchematicEditor
                project={project}
                connectivity={resolveCircuitConnectivity(project, 'schematic')}
                simulationResult={simulationResult}
                selectedIds={selectedIds}
                activePlacementDef={activePlacementDef}
                activeTool={schematicTool}
                svgRef={schematicSvgRef}
                onToolChange={(t) => {
                  setActivePlacementDef(null);
                  setSchematicTool(t);
                }}
                onSelectIds={setSelectedIds}
                onPlaceComponent={handlePlaceSchematicComponent}
                onMoveComponents={(positions) => {
                  setProject((prev) => ({
                    ...prev,
                    activeTopology: 'schematic',
                    components: prev.components.map((c) =>
                      positions[c.id]
                        ? { ...c, schematic: { ...c.schematic, x: positions[c.id].x, y: positions[c.id].y } }
                        : c
                    ),
                  }));
                }}
                onAddWire={(points: Point2D[], autoJunctionAt?: Point2D) => {
                  commitChange((prev) => ({
                    ...prev,
                    activeTopology: 'schematic',
                    schematicWires: [
                      ...prev.schematicWires,
                      { id: `w_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`, points },
                    ],
                    schematicJunctions: autoJunctionAt
                      ? [
                          ...prev.schematicJunctions,
                          { id: `j_${Date.now()}`, x: autoJunctionAt.x, y: autoJunctionAt.y },
                        ]
                      : prev.schematicJunctions,
                  }));
                }}
                onDeleteWire={(wireId) => {
                  commitChange((prev) => ({
                    ...prev,
                    schematicWires: prev.schematicWires.filter((w) => w.id !== wireId),
                  }));
                }}
                onAddJunction={(pt) => {
                  commitChange((prev) => ({
                    ...prev,
                    schematicJunctions: [
                      ...prev.schematicJunctions,
                      { id: `j_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`, x: pt.x, y: pt.y },
                    ],
                  }));
                }}
                onDeleteJunction={(jId) => {
                  commitChange((prev) => ({
                    ...prev,
                    schematicJunctions: prev.schematicJunctions.filter((j) => j.id !== jId),
                  }));
                }}
                onAddNetLabel={(name, pt) => {
                  commitChange((prev) => ({
                    ...prev,
                    schematicNetLabels: [
                      ...prev.schematicNetLabels,
                      { id: `nl_${Date.now()}`, name, x: pt.x, y: pt.y },
                    ],
                  }));
                }}
                onDeleteNetLabel={(id) => {
                  commitChange((prev) => ({
                    ...prev,
                    schematicNetLabels: prev.schematicNetLabels.filter((n) => n.id !== id),
                  }));
                }}
                onToggleSwitch={handleToggleSwitch}
                onDeleteSelected={handleDeleteSelected}
              />
            </div>
          )}

          {(project.preferences.activeMode === 'breadboard' || project.preferences.activeMode === 'split') && (
            <div className="flex-1 flex min-w-0">
              <BreadboardEditor
                project={project}
                connectivity={resolveCircuitConnectivity(project, 'breadboard')}
                simulationResult={simulationResult}
                selectedIds={selectedIds}
                activePlacementDef={activePlacementDef}
                wireColor={project.preferences.wireColor || '#dc2626'}
                onWireColorChange={(color) =>
                  setProject((p) => ({ ...p, preferences: { ...p.preferences, wireColor: color } }))
                }
                onSelectIds={setSelectedIds}
                onPlaceComponentAtHole={handlePlaceBreadboardComponent}
                onAddBreadboardWire={(fromHole, toHole, color) => {
                  commitChange((prev) => ({
                    ...prev,
                    activeTopology: 'breadboard',
                    breadboardWires: [
                      ...prev.breadboardWires,
                      { id: `bw_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`, fromHole, toHole, color },
                    ],
                  }));
                }}
                onDeleteBreadboardWire={(wireId) => {
                  commitChange((prev) => ({
                    ...prev,
                    activeTopology: 'breadboard',
                    breadboardWires: prev.breadboardWires.filter((w) => w.id !== wireId),
                  }));
                }}
                onToggleSwitch={handleToggleSwitch}
                onDeleteSelected={handleDeleteSelected}
              />
            </div>
          )}
        </main>

        <ComponentLibraryPanel
          activePlacementTypeId={activePlacementDef?.typeId ?? null}
          onSelectForPlacement={(def) => {
            setActivePlacementDef(def);
            if (def) setSchematicTool('select');
          }}
        />
      </div>

      {/* Bottom Virtual Instruments & Oscilloscope Tray */}
      <InstrumentsTray
        project={project}
        connectivity={connectivity}
        simulationResult={simulationResult}
        liveNetlist={netlistOutput.netlist}
        activeTab={trayTab}
        onTabChange={setTrayTab}
        onUpdateSimConfig={(patch) =>
          setProject((prev) => ({
            ...prev,
            simulationConfig: { ...prev.simulationConfig, ...patch },
          }))
        }
      />
    </div>
  );
};
