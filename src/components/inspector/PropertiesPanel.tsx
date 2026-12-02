import React, { useState } from 'react';
import { FlipHorizontal2, RotateCw, Trash2 } from 'lucide-react';
import { getComponentDef } from '../../data/componentLibrary';
import {
  ComponentOperatingPoint,
  ConnectivityResult,
  PlacedComponent,
  WorkspaceMode,
} from '../../types/circuit';
import { formatComponentValueSummary, formatEngineering } from '../../utils/formatters';
import { SchematicSymbolArtwork } from '../schematic/SchematicSymbols';
import { BREADBOARD_HOLE_MAP } from '../breadboard/BreadboardGeometry';

interface PropertiesPanelProps {
  components: PlacedComponent[];
  selectedIds: string[];
  connectivity: ConnectivityResult;
  componentOp: Record<string, ComponentOperatingPoint>;
  workspaceMode: WorkspaceMode;
  onSelectComponent: (id: string) => void;
  onUpdateComponentProperty: (id: string, key: string, value: string | number | boolean) => void;
  onUpdateComponentRef: (id: string, ref: string) => void;
  onUpdatePinHole: (id: string, pinId: string, holeId: string) => void;
  onRotateSelected: () => void;
  onMirrorSelected: () => void;
  onDeleteSelected: () => void;
}

export const PropertiesPanel: React.FC<PropertiesPanelProps> = ({
  components,
  selectedIds,
  connectivity,
  componentOp,
  workspaceMode,
  onSelectComponent,
  onUpdateComponentProperty,
  onUpdateComponentRef,
  onUpdatePinHole,
  onRotateSelected,
  onMirrorSelected,
  onDeleteSelected,
}) => {
  const [tab, setTab] = useState<'devices' | 'nets'>('devices');
  const selectedComp = selectedIds.length === 1 ? components.find((c) => c.id === selectedIds[0]) : undefined;
  const selectedDef = selectedComp ? getComponentDef(selectedComp.typeId) : undefined;
  const selectedOp = selectedComp ? componentOp[selectedComp.id] : undefined;

  return (
    <aside className="w-72 shrink-0 bg-white border-r border-slate-300 flex flex-col h-full select-none">
      {/* Proteus-style Preview & Orientation Widget */}
      <div className="p-2.5 border-b border-slate-200 bg-slate-50">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[11px] font-semibold text-slate-700">
            {selectedComp ? `${selectedComp.ref} · ${selectedDef?.shortName}` : 'Inspector Preview'}
          </span>
          {selectedComp && (
            <span className="text-[11px] font-mono-tabular text-slate-500">
              {selectedComp.schematic.rotation}° {selectedComp.schematic.mirror ? '· Mirror' : ''}
            </span>
          )}
        </div>

        <div className="h-24 bg-[#faf8f0] border border-slate-300 rounded-sm flex items-center justify-center relative overflow-hidden">
          {selectedComp ? (
            <svg viewBox="-80 -65 160 130" className="w-full h-full">
              <g
                transform={`rotate(${selectedComp.schematic.rotation}) scale(${
                  selectedComp.schematic.mirror ? -1 : 1
                }, 1)`}
              >
                <SchematicSymbolArtwork
                  typeId={selectedComp.typeId}
                  properties={selectedComp.properties}
                  showPinNames={true}
                  op={selectedOp}
                />
              </g>
            </svg>
          ) : (
            <span className="text-[11px] text-slate-400">Select a component on canvas</span>
          )}
        </div>

        {selectedComp && (
          <div className="flex items-center gap-1.5 mt-2">
            <button
              type="button"
              onClick={onRotateSelected}
              className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1 text-[11px] font-medium bg-white border border-slate-300 rounded text-slate-700 hover:bg-slate-100 whitespace-nowrap"
            >
              <RotateCw className="w-3 h-3" />
              Rotate 90°
            </button>
            <button
              type="button"
              onClick={onMirrorSelected}
              className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1 text-[11px] font-medium bg-white border border-slate-300 rounded text-slate-700 hover:bg-slate-100 whitespace-nowrap"
            >
              <FlipHorizontal2 className="w-3 h-3" />
              Mirror
            </button>
            <button
              type="button"
              aria-label={`Delete ${selectedComp.ref}`}
              onClick={onDeleteSelected}
              className="inline-flex items-center justify-center px-2 py-1 text-[11px] font-medium bg-white border border-rose-200 rounded text-rose-700 hover:bg-rose-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Selected Component Properties Editor */}
      {selectedComp && selectedDef && (
        <div className="p-2.5 border-b border-slate-200 overflow-y-auto max-h-72 space-y-2.5 bg-white">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-800">Properties</span>
            <span className="text-[10px] text-slate-500 truncate max-w-[140px]">
              {selectedDef.datasheetNote}
            </span>
          </div>

          <div className="grid grid-cols-3 items-center gap-2">
            <label htmlFor="prop-ref" className="text-[11px] font-medium text-slate-600">
              Designator
            </label>
            <input
              id="prop-ref"
              type="text"
              value={selectedComp.ref}
              onChange={(e) => onUpdateComponentRef(selectedComp.id, e.target.value)}
              className="col-span-2 px-2 py-1 text-xs font-mono-tabular border border-slate-300 rounded bg-slate-50 focus:bg-white focus:outline-none focus:border-blue-600"
            />
          </div>

          {selectedDef.propertySchema.map((field) => {
            const val = selectedComp.properties[field.key] ?? selectedDef.defaultProperties[field.key];
            const inputId = `prop-${field.key}`;
            return (
              <div key={field.key} className="grid grid-cols-3 items-center gap-2">
                <label htmlFor={inputId} className="text-[11px] font-medium text-slate-600 truncate" title={field.label}>
                  {field.label}
                </label>
                {field.type === 'select' ? (
                  <select
                    id={inputId}
                    value={String(val)}
                    onChange={(e) => onUpdateComponentProperty(selectedComp.id, field.key, e.target.value)}
                    className="col-span-2 px-2 py-1 text-xs border border-slate-300 rounded bg-white focus:outline-none focus:border-blue-600"
                  >
                    {field.options?.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                ) : field.type === 'boolean' ? (
                  <div className="col-span-2 flex items-center">
                    <input
                      id={inputId}
                      type="checkbox"
                      checked={Boolean(val)}
                      onChange={(e) => onUpdateComponentProperty(selectedComp.id, field.key, e.target.checked)}
                      className="h-4 w-4 accent-blue-600 rounded"
                    />
                    <span className="ml-2 text-xs text-slate-700 font-mono-tabular">
                      {Boolean(val) ? 'Closed' : 'Open'}
                    </span>
                  </div>
                ) : field.type === 'number' ? (
                  <div className="col-span-2 flex items-center gap-1">
                    <input
                      id={inputId}
                      type="number"
                      min={field.min}
                      max={field.max}
                      step={field.step ?? 'any'}
                      value={Number(val)}
                      onChange={(e) => {
                        const num = parseFloat(e.target.value);
                        if (!Number.isNaN(num)) {
                          onUpdateComponentProperty(selectedComp.id, field.key, num);
                        }
                      }}
                      className="w-full px-2 py-1 text-xs font-mono-tabular border border-slate-300 rounded bg-slate-50 focus:bg-white focus:outline-none focus:border-blue-600"
                    />
                    {field.unit && (
                      <span className="text-[11px] font-mono-tabular text-slate-500 shrink-0">{field.unit}</span>
                    )}
                  </div>
                ) : (
                  <input
                    id={inputId}
                    type="text"
                    value={String(val)}
                    onChange={(e) => onUpdateComponentProperty(selectedComp.id, field.key, e.target.value)}
                    className="col-span-2 px-2 py-1 text-xs font-mono-tabular border border-slate-300 rounded bg-slate-50 focus:bg-white focus:outline-none focus:border-blue-600"
                  />
                )}
              </div>
            );
          })}

          {/* Breadboard Pin Hole Mappings */}
          {workspaceMode !== 'schematic' && (
            <div className="pt-2 border-t border-slate-100 space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-700">Breadboard Pin Holes</div>
              {selectedDef.pins.map((pin) => {
                const holeId = selectedComp.breadboard?.pinHoles?.[pin.id] || '';
                const valid = holeId ? Boolean(BREADBOARD_HOLE_MAP[holeId]) : false;
                return (
                  <div key={pin.id} className="grid grid-cols-3 items-center gap-2">
                    <span className="text-[11px] font-mono-tabular text-slate-600">
                      Pin {pin.name}
                    </span>
                    <input
                      type="text"
                      aria-label={`Breadboard hole for ${selectedComp.ref} pin ${pin.name}`}
                      value={holeId}
                      placeholder="e.g. E12"
                      onChange={(e) => onUpdatePinHole(selectedComp.id, pin.id, e.target.value.toUpperCase())}
                      className={`col-span-2 px-2 py-0.5 text-xs font-mono-tabular border rounded ${
                        holeId && !valid
                          ? 'border-rose-400 bg-rose-50 text-rose-800'
                          : 'border-slate-300 bg-slate-50 text-slate-800'
                      }`}
                    />
                  </div>
                );
              })}
            </div>
          )}

          {/* Live Simulated Operating Point Readout */}
          {selectedOp && (
            <div className="pt-2 border-t border-slate-200 bg-slate-50 -mx-2.5 px-2.5 py-2 space-y-1">
              <div className="text-[11px] font-semibold text-slate-700">Simulated Operating Point</div>
              <div className="flex justify-between text-[11px] font-mono-tabular">
                <span className="text-slate-500">Voltage Drop:</span>
                <span className="text-slate-900 font-medium">{formatEngineering(selectedOp.voltageDrop, 'V')}</span>
              </div>
              <div className="flex justify-between text-[11px] font-mono-tabular">
                <span className="text-slate-500">Current:</span>
                <span className="text-slate-900 font-medium">{formatEngineering(selectedOp.current, 'A')}</span>
              </div>
              <div className="flex justify-between text-[11px] font-mono-tabular">
                <span className="text-slate-500">Power:</span>
                <span className="text-slate-900 font-medium">{formatEngineering(selectedOp.power, 'W')}</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Proteus-style Devices / Nets List */}
      <div className="flex border-b border-slate-200 bg-slate-100/80">
        <button
          type="button"
          onClick={() => setTab('devices')}
          className={`flex-1 py-1.5 text-[11px] font-semibold border-b-2 transition-colors ${
            tab === 'devices'
              ? 'border-blue-600 text-blue-800 bg-white'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          Devices ({components.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('nets')}
          className={`flex-1 py-1.5 text-[11px] font-semibold border-b-2 transition-colors ${
            tab === 'nets'
              ? 'border-blue-600 text-blue-800 bg-white'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          Nets ({connectivity.nets.length})
        </button>
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
        {tab === 'devices' ? (
          components.length === 0 ? (
            <div className="p-4 text-center text-xs text-slate-400">No components placed yet.</div>
          ) : (
            components.map((c) => {
              const def = getComponentDef(c.typeId);
              const isSelected = selectedIds.includes(c.id);
              const summary = formatComponentValueSummary(c.typeId, c.properties);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onSelectComponent(c.id)}
                  className={`w-full px-3 py-1.5 flex items-center justify-between text-left text-xs transition-colors ${
                    isSelected ? 'bg-blue-50 text-blue-900 font-medium' : 'hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <span className="font-mono-tabular truncate">
                    {c.ref} <span className="text-slate-400 font-sans">· {def?.shortName}</span>
                  </span>
                  <span className="text-[11px] font-mono-tabular text-slate-500 ml-2 shrink-0">
                    {summary}
                  </span>
                </button>
              );
            })
          )
        ) : connectivity.nets.length === 0 ? (
          <div className="p-4 text-center text-xs text-slate-400">No electrical nets resolved.</div>
        ) : (
          connectivity.nets.map((net) => (
            <div key={net.id} className="px-3 py-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono-tabular font-semibold text-slate-800">{net.name}</span>
                <span className="text-[10px] font-mono-tabular text-slate-400">{net.pins.length} pins</span>
              </div>
              <div className="text-[10px] font-mono-tabular text-slate-500 truncate mt-0.5">
                {net.pins.map((p) => `${p.componentRef}.${p.pinName}`).join(', ')}
              </div>
            </div>
          ))
        )}
      </div>
    </aside>
  );
};
