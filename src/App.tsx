import { useCallback, useEffect, useState } from 'react';
import { CIRCUIT_TEMPLATES, createBlankProject } from './data/templates';
import { HomeDashboard } from './components/dashboard/HomeDashboard';
import { Workspace } from './components/workspace/Workspace';
import {
  deleteProject,
  getActiveProjectId,
  getProjectById,
  listProjects,
  loadUserSettings,
  saveProject,
  saveUserSettings,
  setActiveProjectId,
} from './storage/projectStorage';
import { CircuitProject, UserSettings } from './types/circuit';

export default function App() {
  const [projects, setProjects] = useState<CircuitProject[]>([]);
  const [activeProject, setActiveProject] = useState<CircuitProject | null>(null);
  const [settings, setSettings] = useState<UserSettings>(() => loadUserSettings());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const list = await listProjects();
      if (!mounted) return;
      setProjects(list);

      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        const defaultTpl = structuredClone(CIRCUIT_TEMPLATES[4]); // RC Charging Circuit ready to simulate
        defaultTpl.id = `saved_${defaultTpl.id}`;
        await saveProject(defaultTpl);
        setActiveProjectId(defaultTpl.id);
        setActiveProject(defaultTpl);
        setLoading(false);
        return;
      }

      const lastId = getActiveProjectId();
      if (lastId) {
        const found = await getProjectById(lastId);
        if (found && mounted) {
          setActiveProject(found);
        }
      }
      if (mounted) setLoading(false);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const refreshProjects = useCallback(async () => {
    const list = await listProjects();
    setProjects(list);
  }, []);

  const handleSaveProject = useCallback(
    async (proj: CircuitProject): Promise<CircuitProject> => {
      const saved = await saveProject(proj);
      setProjects((prev) => {
        const idx = prev.findIndex((p) => p.id === saved.id);
        if (idx === -1) return [saved, ...prev];
        const copy = [...prev];
        copy[idx] = saved;
        return copy.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      });
      return saved;
    },
    []
  );

  const handleOpenProject = useCallback((proj: CircuitProject) => {
    setActiveProjectId(proj.id);
    setActiveProject(proj);
  }, []);

  const handleCreateNewProject = useCallback(
    async (name: string, description: string, initialMode: 'schematic' | 'breadboard') => {
      const blank = createBlankProject(name, description);
      blank.preferences.activeMode = initialMode;
      blank.preferences.gridSnap = settings.defaultGridSnap;
      blank.simulationConfig.tranDuration = settings.defaultTranDuration;
      const saved = await handleSaveProject(blank);
      setActiveProjectId(saved.id);
      setActiveProject(saved);
    },
    [handleSaveProject, settings]
  );

  const handleOpenTemplate = useCallback(
    async (tpl: CircuitProject) => {
      const clone: CircuitProject = {
        ...structuredClone(tpl),
        id: `proj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      const saved = await handleSaveProject(clone);
      setActiveProjectId(saved.id);
      setActiveProject(saved);
    },
    [handleSaveProject]
  );

  const handleSaveAsProject = useCallback(
    async (proj: CircuitProject) => {
      const copy: CircuitProject = {
        ...structuredClone(proj),
        id: `proj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: `${proj.name} (Copy)`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      const saved = await handleSaveProject(copy);
      setActiveProjectId(saved.id);
      setActiveProject(saved);
    },
    [handleSaveProject]
  );

  const handleDuplicateProject = useCallback(
    async (proj: CircuitProject) => {
      const copy: CircuitProject = {
        ...structuredClone(proj),
        id: `proj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: `${proj.name} (Copy)`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      await handleSaveProject(copy);
    },
    [handleSaveProject]
  );

  const handleRenameProject = useCallback(
    async (id: string, newName: string) => {
      const target = projects.find((p) => p.id === id);
      if (!target) return;
      await handleSaveProject({ ...target, name: newName });
    },
    [projects, handleSaveProject]
  );

  const handleDeleteProject = useCallback(
    async (id: string) => {
      await deleteProject(id);
      await refreshProjects();
    },
    [refreshProjects]
  );

  const handleImportProject = useCallback(
    async (imported: CircuitProject) => {
      const saved = await handleSaveProject(imported);
      setActiveProjectId(saved.id);
      setActiveProject(saved);
    },
    [handleSaveProject]
  );

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-slate-50 text-xs font-mono-tabular text-slate-500">
        Initializing CIRVEX workspace...
      </div>
    );
  }

  if (activeProject) {
    return (
      <Workspace
        project={activeProject}
        onSaveProject={handleSaveProject}
        onSaveAsProject={handleSaveAsProject}
        onBackToDashboard={() => {
          setActiveProjectId(null);
          setActiveProject(null);
          refreshProjects();
        }}
      />
    );
  }

  return (
    <HomeDashboard
      projects={projects}
      settings={settings}
      onCreateNewProject={handleCreateNewProject}
      onOpenProject={handleOpenProject}
      onOpenTemplate={handleOpenTemplate}
      onDuplicateProject={handleDuplicateProject}
      onRenameProject={handleRenameProject}
      onDeleteProject={handleDeleteProject}
      onImportProject={handleImportProject}
      onUpdateSettings={(next) => {
        setSettings(next);
        saveUserSettings(next);
      }}
    />
  );
}
