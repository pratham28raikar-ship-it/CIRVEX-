import React, { useMemo, useRef, useState } from 'react';
import {
  Copy,
  Download,
  FolderOpen,
  Plus,
  Search,
  Settings,
  Trash2,
  Upload,
} from 'lucide-react';
import { CATEGORY_LABELS, COMPONENT_LIBRARY } from '../../data/componentLibrary';
import { CIRCUIT_TEMPLATES } from '../../data/templates';
import { downloadTextFile, validateImportedProjectJson } from '../../storage/projectStorage';
import { CircuitProject, ComponentCategory, UserSettings } from '../../types/circuit';
import { CirvexLogo } from '../common/CirvexLogo';
import { SchematicSymbolArtwork } from '../schematic/SchematicSymbols';

interface HomeDashboardProps {
  projects: CircuitProject[];
  settings: UserSettings;
  onCreateNewProject: (name: string, description: string, initialMode: 'schematic' | 'breadboard') => void;
  onOpenProject: (project: CircuitProject) => void;
  onOpenTemplate: (template: CircuitProject) => void;
  onDuplicateProject: (project: CircuitProject) => void;
  onRenameProject: (id: string, newName: string) => void;
  onDeleteProject: (id: string) => void;
  onImportProject: (project: CircuitProject) => void;
  onUpdateSettings: (settings: UserSettings) => void;
}

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  projects,
  settings,
  onCreateNewProject,
  onOpenProject,
  onOpenTemplate,
  onDuplicateProject,
  onRenameProject,
  onDeleteProject,
  onImportProject,
  onUpdateSettings,
}) => {
  const [section, setSection] = useState<'projects' | 'templates' | 'catalog'>('projects');
  const [search, setSearch] = useState('');
  const [catalogCat, setCatalogCat] = useState<ComponentCategory | 'all'>('all');
  const [showNewModal, setShowNewModal] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newMode, setNewMode] = useState<'schematic' | 'breadboard'>('schematic');
  const [importError, setImportError] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filteredProjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter(
      (p) => p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q)
    );
  }, [projects, search]);

  const filteredCatalog = useMemo(() => {
    const q = search.trim().toLowerCase();
    return COMPONENT_LIBRARY.filter((c) => {
      if (catalogCat !== 'all' && c.category !== catalogCat) return false;
      if (!q) return true;
      return c.name.toLowerCase().includes(q) || c.shortName.toLowerCase().includes(q);
    });
  }, [catalogCat, search]);

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const txt = await file.text();
      const parsed = JSON.parse(txt);
      const validated = validateImportedProjectJson(parsed);
      if (!validated) {
        setImportError('Invalid CIRVEX project JSON structure.');
        return;
      }
      setImportError('');
      onImportProject(validated);
    } catch {
      setImportError('Failed to parse JSON project file.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Clean 3-Zone Top Bar Contract */}
      <header className="bg-white border-b border-slate-200 px-8 h-16 flex items-center justify-between gap-8">
        <a href="#top" className="whitespace-nowrap shrink-0">
          <CirvexLogo size={30} />
        </a>

        <nav className="flex items-center gap-6 text-sm font-medium text-slate-600">
          <button
            type="button"
            onClick={() => setSection('projects')}
            className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
              section === 'projects' ? 'border-blue-600 text-slate-900' : 'border-transparent hover:text-slate-900'
            }`}
          >
            Projects
          </button>
          <button
            type="button"
            onClick={() => setSection('templates')}
            className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
              section === 'templates' ? 'border-blue-600 text-slate-900' : 'border-transparent hover:text-slate-900'
            }`}
          >
            Circuit Templates
          </button>
          <button
            type="button"
            onClick={() => setSection('catalog')}
            className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
              section === 'catalog' ? 'border-blue-600 text-slate-900' : 'border-transparent hover:text-slate-900'
            }`}
          >
            Component Catalog
          </button>
          <button
            type="button"
            onClick={() => setShowSettings(true)}
            className="whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:text-slate-900"
          >
            Settings
          </button>
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={() => {
              setNewName('Untitled Circuit');
              setNewDesc('');
              setShowNewModal(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-slate-900 text-white rounded-md hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            New Project
          </button>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="max-w-6xl w-full mx-auto px-8 py-8 flex-1 space-y-8">
        {/* Search & Quick Action Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-slate-200">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">
              {section === 'projects'
                ? 'Engineering Workbench'
                : section === 'templates'
                  ? 'Verified Reference Circuits'
                  : 'Electronic Component Library'}
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Unified schematic capture, solderless breadboard prototyping, and SPICE electrical simulation.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                aria-label="Search projects or components"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search projects..."
                className="pl-9 pr-3 py-2 text-xs bg-white border border-slate-300 rounded-md w-64 focus:outline-none focus:border-blue-600"
              />
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={handleImportFile}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-slate-300 rounded-md text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              Import JSON
            </button>
          </div>
        </div>

        {importError && (
          <div className="px-4 py-2.5 bg-rose-50 border border-rose-200 rounded text-xs text-rose-800">
            {importError}
          </div>
        )}

        {/* Section 1: Recent Projects + Featured Templates */}
        {section === 'projects' && (
          <div className="space-y-8">
            <section>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-semibold text-slate-800">Recent Projects</h2>
                <span className="text-xs font-mono-tabular text-slate-500">{filteredProjects.length} saved locally</span>
              </div>

              {filteredProjects.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-md p-8 text-center">
                  <p className="text-sm text-slate-600 mb-3">No matching projects found in local workspace.</p>
                  <button
                    type="button"
                    onClick={() => setShowNewModal(true)}
                    className="px-4 py-2 text-xs font-semibold bg-blue-600 text-white rounded-md hover:bg-blue-700"
                  >
                    Create New Circuit
                  </button>
                </div>
              ) : (
                <div className="bg-white border border-slate-200 rounded-md overflow-hidden divide-y divide-slate-200">
                  {filteredProjects.map((proj) => (
                    <div
                      key={proj.id}
                      className="px-4 py-3 flex items-center justify-between gap-4 hover:bg-slate-50/80 transition-colors"
                    >
                      <div className="min-w-0 flex-1">
                        {renamingId === proj.id ? (
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              autoFocus
                              value={renameText}
                              onChange={(e) => setRenameText(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' && renameText.trim()) {
                                  onRenameProject(proj.id, renameText.trim());
                                  setRenamingId(null);
                                } else if (e.key === 'Escape') {
                                  setRenamingId(null);
                                }
                              }}
                              className="px-2 py-1 text-sm border border-blue-500 rounded"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (renameText.trim()) onRenameProject(proj.id, renameText.trim());
                                setRenamingId(null);
                              }}
                              className="px-2 py-1 text-xs bg-blue-600 text-white rounded"
                            >
                              Save
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onOpenProject(proj)}
                            className="text-left group"
                          >
                            <div className="text-sm font-semibold text-slate-900 group-hover:text-blue-700">
                              {proj.name}
                            </div>
                            <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-2">
                              <span className="truncate max-w-md">{proj.description}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono-tabular">{proj.components.length} components</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono-tabular">{proj.simulationConfig.mode.toUpperCase()}</span>
                            </div>
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onOpenProject(proj)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-slate-900 text-white rounded hover:bg-slate-800 whitespace-nowrap"
                        >
                          <FolderOpen className="w-3.5 h-3.5" />
                          Open
                        </button>
                        <button
                          type="button"
                          title={`Rename ${proj.name}`}
                          onClick={() => {
                            setRenamingId(proj.id);
                            setRenameText(proj.name);
                          }}
                          className="px-2.5 py-1.5 text-xs text-slate-600 border border-slate-200 rounded hover:bg-slate-100"
                        >
                          Rename
                        </button>
                        <button
                          type="button"
                          title={`Duplicate ${proj.name}`}
                          aria-label={`Duplicate ${proj.name}`}
                          onClick={() => onDuplicateProject(proj)}
                          className="p-1.5 text-slate-600 border border-slate-200 rounded hover:bg-slate-100"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title={`Export ${proj.name}`}
                          aria-label={`Export ${proj.name}`}
                          onClick={() =>
                            downloadTextFile(
                              `${proj.name.replace(/\s+/g, '_')}.cirvex.json`,
                              JSON.stringify(proj, null, 2),
                              'application/json'
                            )
                          }
                          className="p-1.5 text-slate-600 border border-slate-200 rounded hover:bg-slate-100"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title={`Delete ${proj.name}`}
                          aria-label={`Delete ${proj.name}`}
                          onClick={() => onDeleteProject(proj.id)}
                          className="p-1.5 text-rose-600 border border-slate-200 rounded hover:bg-rose-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-semibold text-slate-800">Standard Verification &amp; Reference Circuits</h2>
                <button
                  type="button"
                  onClick={() => setSection('templates')}
                  className="text-xs font-medium text-blue-700 hover:underline"
                >
                  View all 7 circuits
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {CIRCUIT_TEMPLATES.slice(0, 6).map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => onOpenTemplate(tpl)}
                    className="bg-white border border-slate-200 rounded-md p-4 text-left hover:border-blue-600 transition-colors flex flex-col justify-between"
                  >
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{tpl.name}</div>
                      <p className="text-xs text-slate-600 mt-1 line-clamp-2">{tpl.description}</p>
                    </div>
                    <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] font-mono-tabular text-slate-500">
                      <span>{tpl.components.length} parts · {tpl.simulationConfig.mode.toUpperCase()}</span>
                      <span className="text-blue-700 font-semibold">Launch →</span>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* Section 2: Full Reference Templates View */}
        {section === 'templates' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {CIRCUIT_TEMPLATES.map((tpl) => (
              <div
                key={tpl.id}
                className="bg-white border border-slate-200 rounded-md p-4 flex items-center justify-between gap-4"
              >
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">{tpl.name}</h3>
                  <p className="text-xs text-slate-600 mt-1">{tpl.description}</p>
                  <div className="text-[11px] font-mono-tabular text-slate-500 mt-2">
                    Schematic &amp; Breadboard Mapped · {tpl.components.length} components · Analysis:{' '}
                    {tpl.simulationConfig.mode.toUpperCase()}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenTemplate(tpl)}
                  className="px-3.5 py-2 text-xs font-semibold bg-slate-900 text-white rounded hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  Open Circuit
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Section 3: Full Component Catalog */}
        {section === 'catalog' && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {(['all', 'passive', 'semiconductor', 'power', 'switches', 'ic', 'output', 'instruments'] as const).map(
                (cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCatalogCat(cat)}
                    className={`px-3 py-1.5 text-xs font-medium rounded border transition-colors ${
                      catalogCat === cat
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {CATEGORY_LABELS[cat]}
                  </button>
                )
              )}
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {filteredCatalog.map((def) => (
                <div key={def.typeId} className="bg-white border border-slate-200 rounded-md p-3">
                  <div className="h-16 bg-[#faf8f0] border border-slate-200 rounded-sm flex items-center justify-center mb-2">
                    <svg viewBox="-65 -65 130 130" className="w-16 h-14">
                      <SchematicSymbolArtwork typeId={def.typeId} showPinNames={false} />
                    </svg>
                  </div>
                  <div className="text-xs font-semibold text-slate-900">{def.name}</div>
                  <div className="text-[11px] font-mono-tabular text-slate-500 mt-0.5">
                    {def.shortName} · {def.pins.length} pins · {def.spicePrefix || 'REF'}
                  </div>
                  <p className="text-[11px] text-slate-600 mt-1 line-clamp-2">{def.description}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* Create New Project Modal */}
      {showNewModal && (
        <div className="fixed inset-0 bg-slate-900/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white border border-slate-300 rounded-md shadow-xl w-full max-w-md p-5 space-y-4">
            <h2 className="text-base font-semibold text-slate-900">Create New Circuit Project</h2>
            <div className="space-y-3 text-xs">
              <div>
                <label htmlFor="new-proj-name" className="block font-medium text-slate-700 mb-1">
                  Project Name
                </label>
                <input
                  id="new-proj-name"
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded focus:outline-none focus:border-blue-600"
                />
              </div>
              <div>
                <label htmlFor="new-proj-desc" className="block font-medium text-slate-700 mb-1">
                  Engineering Notes / Description
                </label>
                <input
                  id="new-proj-desc"
                  type="text"
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Optional circuit specification"
                  className="w-full px-3 py-2 border border-slate-300 rounded focus:outline-none focus:border-blue-600"
                />
              </div>
              <div>
                <span className="block font-medium text-slate-700 mb-1">Initial Workspace View</span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setNewMode('schematic')}
                    className={`py-2 px-3 rounded border font-medium ${
                      newMode === 'schematic'
                        ? 'border-blue-600 bg-blue-50 text-blue-900'
                        : 'border-slate-300 bg-white text-slate-700'
                    }`}
                  >
                    Schematic Capture
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewMode('breadboard')}
                    className={`py-2 px-3 rounded border font-medium ${
                      newMode === 'breadboard'
                        ? 'border-blue-600 bg-blue-50 text-blue-900'
                        : 'border-slate-300 bg-white text-slate-700'
                    }`}
                  >
                    Breadboard Bench
                  </button>
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded border border-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const trimmed = newName.trim() || 'Untitled Circuit';
                  setShowNewModal(false);
                  onCreateNewProject(trimmed, newDesc.trim() || 'Custom CIRVEX project', newMode);
                }}
                className="px-4 py-1.5 text-xs font-semibold bg-slate-900 text-white rounded hover:bg-slate-800"
              >
                Create Project
              </button>
            </div>
          </div>
        </div>
      )}

      {/* User Settings Modal */}
      {showSettings && (
        <div className="fixed inset-0 bg-slate-900/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white border border-slate-300 rounded-md shadow-xl w-full max-w-md p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Settings className="w-4 h-4 text-slate-700" />
              <h2 className="text-base font-semibold text-slate-900">CIRVEX Workspace Settings</h2>
            </div>
            <div className="space-y-3 text-xs">
              <label className="flex items-center justify-between py-1">
                <span className="font-medium text-slate-700">Snap Components &amp; Wires to 20px Grid</span>
                <input
                  type="checkbox"
                  checked={settings.defaultGridSnap}
                  onChange={(e) => onUpdateSettings({ ...settings, defaultGridSnap: e.target.checked })}
                  className="h-4 w-4 accent-blue-600"
                />
              </label>
              <label className="flex items-center justify-between py-1">
                <span className="font-medium text-slate-700">Automatic IndexedDB Autosave</span>
                <input
                  type="checkbox"
                  checked={settings.autosaveEnabled}
                  onChange={(e) => onUpdateSettings({ ...settings, autosaveEnabled: e.target.checked })}
                  className="h-4 w-4 accent-blue-600"
                />
              </label>
              <div className="flex items-center justify-between py-1">
                <label htmlFor="set-tran-dur" className="font-medium text-slate-700">
                  Default Transient Duration (s)
                </label>
                <input
                  id="set-tran-dur"
                  type="number"
                  step="0.005"
                  min="0.0001"
                  value={settings.defaultTranDuration}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, defaultTranDuration: Math.max(0.0001, Number(e.target.value)) })
                  }
                  className="w-24 px-2 py-1 border border-slate-300 rounded font-mono-tabular"
                />
              </div>
            </div>
            <div className="flex justify-end pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setShowSettings(false)}
                className="px-4 py-1.5 text-xs font-semibold bg-slate-900 text-white rounded hover:bg-slate-800"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
