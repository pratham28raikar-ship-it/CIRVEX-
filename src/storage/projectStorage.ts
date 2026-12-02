import { CIRCUIT_TEMPLATES } from '../data/templates';
import { CircuitProject, UserSettings } from '../types/circuit';

const DB_NAME = 'cirvex_eda_db';
const DB_VERSION = 1;
const STORE_PROJECTS = 'projects';
const STORE_META = 'meta';

const SETTINGS_KEY = 'cirvex_user_settings';
const ACTIVE_PROJECT_KEY = 'cirvex_active_project_id';

export const DEFAULT_USER_SETTINGS: UserSettings = {
  defaultGridSnap: true,
  autosaveEnabled: true,
  defaultTranDuration: 0.01,
  defaultWireColor: '#15803d',
};

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_PROJECTS)) {
        db.createObjectStore(STORE_PROJECTS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function listProjects(): Promise<CircuitProject[]> {
  try {
    const db = await openDb();
    const items = await new Promise<CircuitProject[]>((resolve, reject) => {
      const tx = db.transaction(STORE_PROJECTS, 'readonly');
      const store = tx.objectStore(STORE_PROJECTS);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as CircuitProject[]) || []);
      req.onerror = () => reject(req.error);
    });

    if (items.length === 0) {
      // Seed initial showcase projects from templates on first launch so Recent Projects is populated
      const seeded = CIRCUIT_TEMPLATES.slice(0, 3).map((tpl) => ({
        ...structuredClone(tpl),
        id: `saved_${tpl.id}`,
        updatedAt: new Date().toISOString(),
      }));
      for (const p of seeded) {
        await saveProject(p);
      }
      return seeded;
    }

    return items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch {
    return [];
  }
}

export async function getProjectById(id: string): Promise<CircuitProject | null> {
  try {
    const db = await openDb();
    return await new Promise<CircuitProject | null>((resolve, reject) => {
      const tx = db.transaction(STORE_PROJECTS, 'readonly');
      const req = tx.objectStore(STORE_PROJECTS).get(id);
      req.onsuccess = () => resolve((req.result as CircuitProject) || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function saveProject(project: CircuitProject): Promise<CircuitProject> {
  const updated: CircuitProject = {
    ...project,
    updatedAt: new Date().toISOString(),
  };
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_PROJECTS, 'readwrite');
      tx.objectStore(STORE_PROJECTS).put(updated);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Fallback ignored if IndexedDB is blocked
  }
  return updated;
}

export async function deleteProject(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_PROJECTS, 'readwrite');
      tx.objectStore(STORE_PROJECTS).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export function getActiveProjectId(): string | null {
  try {
    return localStorage.getItem(ACTIVE_PROJECT_KEY);
  } catch {
    return null;
  }
}

export function setActiveProjectId(id: string | null): void {
  try {
    if (id) localStorage.setItem(ACTIVE_PROJECT_KEY, id);
    else localStorage.removeItem(ACTIVE_PROJECT_KEY);
  } catch {
    // ignore
  }
}

export function loadUserSettings(): UserSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_USER_SETTINGS;
    return { ...DEFAULT_USER_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_USER_SETTINGS;
  }
}

export function saveUserSettings(settings: UserSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export function downloadTextFile(filename: string, content: string, mimeType = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function validateImportedProjectJson(raw: unknown): CircuitProject | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.name !== 'string' || !Array.isArray(obj.components)) return null;
  const now = new Date().toISOString();
  return {
    schemaVersion: typeof obj.schemaVersion === 'string' ? obj.schemaVersion : '1.0.0',
    id: `imp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: obj.name,
    description: typeof obj.description === 'string' ? obj.description : 'Imported CIRVEX project',
    createdAt: typeof obj.createdAt === 'string' ? obj.createdAt : now,
    updatedAt: now,
    components: obj.components as CircuitProject['components'],
    schematicWires: Array.isArray(obj.schematicWires) ? (obj.schematicWires as CircuitProject['schematicWires']) : [],
    schematicJunctions: Array.isArray(obj.schematicJunctions)
      ? (obj.schematicJunctions as CircuitProject['schematicJunctions'])
      : [],
    schematicNetLabels: Array.isArray(obj.schematicNetLabels)
      ? (obj.schematicNetLabels as CircuitProject['schematicNetLabels'])
      : [],
    breadboardWires: Array.isArray(obj.breadboardWires) ? (obj.breadboardWires as CircuitProject['breadboardWires']) : [],
    simulationConfig: (obj.simulationConfig as CircuitProject['simulationConfig']) || {
      mode: 'tran',
      tranDuration: 0.01,
      tranStep: 0.0001,
      acStartFreq: 10,
      acStopFreq: 100000,
      acPointsPerDecade: 20,
      temperature: 27,
    },
    preferences: (obj.preferences as CircuitProject['preferences']) || {
      activeMode: 'schematic',
      gridSnap: true,
      showGrid: true,
      showPinNames: true,
      showProbeValues: true,
      wireColor: '#15803d',
    },
    activeTopology: obj.activeTopology === 'breadboard' ? 'breadboard' : 'schematic',
  };
}
