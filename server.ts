import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { generateSpiceNetlist } from './src/simulation/netlistGenerator';
import { runSpiceSimulation } from './src/simulation/spiceEngine';
import { CircuitProject } from './src/types/circuit';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT || 3000);

  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'cirvex-simulation-engine',
      engine: 'cirvex-mna',
      build: 'bjt-op-diagnostic-2026-12-06',
    });
  });

  app.post('/api/netlist', (req, res) => {
    try {
      const { project, topologyMode } = req.body as {
        project?: CircuitProject;
        topologyMode?: 'schematic' | 'breadboard';
      };
      if (!project || !Array.isArray(project.components)) {
        res.status(400).json({ error: 'Invalid circuit project payload.' });
        return;
      }
      const out = generateSpiceNetlist(project, topologyMode);
      res.json(out);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Netlist generation failed.' });
    }
  });

  app.post('/api/simulate', (req, res) => {
    try {
      const { project, topologyMode } = req.body as {
        project?: CircuitProject;
        topologyMode?: 'schematic' | 'breadboard';
      };
      if (!project || !Array.isArray(project.components) || !project.simulationConfig) {
        res.status(400).json({ error: 'Invalid simulation request payload.' });
        return;
      }
      const result = runSpiceSimulation(project, topologyMode);
      res.json(result);
    } catch (err) {
      res.status(500).json({
        success: false,
        errors: [err instanceof Error ? err.message : 'Internal simulation error.'],
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CIRVEX EDA server listening on http://localhost:${PORT}`);
  });
}

startServer();
