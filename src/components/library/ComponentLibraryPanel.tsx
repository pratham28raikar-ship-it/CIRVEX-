import React, { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { CATEGORY_LABELS, COMPONENT_LIBRARY } from '../../data/componentLibrary';
import { ComponentCategory, ComponentDefinition } from '../../types/circuit';
import { SchematicSymbolArtwork } from '../schematic/SchematicSymbols';

interface ComponentLibraryPanelProps {
  activePlacementTypeId: string | null;
  onSelectForPlacement: (def: ComponentDefinition | null) => void;
}

const CATEGORIES: (ComponentCategory | 'all')[] = [
  'all',
  'passive',
  'semiconductor',
  'power',
  'switches',
  'ic',
  'output',
  'instruments',
];

export const ComponentLibraryPanel: React.FC<ComponentLibraryPanelProps> = ({
  activePlacementTypeId,
  onSelectForPlacement,
}) => {
  const [category, setCategory] = useState<ComponentCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return COMPONENT_LIBRARY.filter((c) => {
      if (category !== 'all' && c.category !== category) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.shortName.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q)
      );
    });
  }, [category, searchQuery]);

  return (
    <aside className="w-72 shrink-0 bg-white border-l border-slate-300 flex flex-col h-full select-none">
      <div className="px-3 py-2.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-800 tracking-wide">Component Library</span>
        <span className="text-[11px] font-mono-tabular text-slate-500">{filtered.length} parts</span>
      </div>

      <div className="p-2.5 space-y-2 border-b border-slate-200 bg-white">
        <div>
          <label htmlFor="lib-category" className="block text-[11px] font-medium text-slate-600 mb-1">
            Category
          </label>
          <select
            id="lib-category"
            value={category}
            onChange={(e) => setCategory(e.target.value as ComponentCategory | 'all')}
            className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded text-slate-800 focus:outline-none focus:border-blue-600"
          >
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {CATEGORY_LABELS[cat]}
              </option>
            ))}
          </select>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            aria-label="Search components"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search resistor, 555, LED..."
            className="w-full pl-8 pr-7 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded text-slate-800 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-600"
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="Clear component search"
              onClick={() => setSearchQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {activePlacementTypeId && (
          <div className="flex items-center justify-between px-2.5 py-1.5 bg-blue-50 border border-blue-200 rounded text-xs text-blue-900">
            <span className="truncate font-medium">
              Placing: {COMPONENT_LIBRARY.find((c) => c.typeId === activePlacementTypeId)?.name}
            </span>
            <button
              type="button"
              onClick={() => onSelectForPlacement(null)}
              className="text-[11px] font-semibold text-blue-700 hover:underline ml-2 shrink-0"
            >
              Cancel
            </button>
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-2.5">
        {filtered.length === 0 ? (
          <div className="text-center py-8 text-xs text-slate-500">
            No matching components found.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {filtered.map((def) => {
              const isActive = activePlacementTypeId === def.typeId;
              return (
                <button
                  key={def.typeId}
                  type="button"
                  onClick={() => onSelectForPlacement(isActive ? null : def)}
                  title={def.description}
                  className={`flex flex-col items-center p-2 rounded border text-center transition-colors ${
                    isActive
                      ? 'bg-blue-50 border-blue-600 ring-1 ring-blue-600'
                      : 'bg-slate-50/70 border-slate-200 hover:bg-white hover:border-slate-400'
                  }`}
                >
                  <div className="w-full h-14 flex items-center justify-center bg-[#faf8f0] border border-slate-200/80 rounded-sm mb-1.5 overflow-hidden">
                    <svg viewBox="-65 -65 130 130" className="w-16 h-12">
                      <SchematicSymbolArtwork typeId={def.typeId} showPinNames={false} />
                    </svg>
                  </div>
                  <span className="text-[11px] font-medium text-slate-800 leading-tight line-clamp-2">
                    {def.name}
                  </span>
                  <span className="text-[10px] font-mono-tabular text-slate-400 mt-0.5">
                    {def.shortName} · {def.pins.length}p
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
};
