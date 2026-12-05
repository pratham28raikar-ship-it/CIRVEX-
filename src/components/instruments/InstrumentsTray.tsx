import React, { useState } from 'react';
import { Activity, AlertTriangle, CheckCircle2, Copy, Download, FileCode2, Gauge, Sliders } from 'lucide-react';
import { downloadTextFile } from '../../storage/projectStorage';
import { AnalysisMode, CircuitProject, ConnectivityResult, SimulationResult } from '../../types/circuit';
import { formatEngineering } from '../../utils/formatters';
import { OscilloscopePanel } from './OscilloscopePanel';

interface InstrumentsTrayProps {
  project: CircuitProject;
  connectivity: ConnectivityResult;
  simulationResult: SimulationResult | null;
  liveNetlist: string;
  activeTab: 'scope' | 'multimeter' | 'settings' | 'netlist' | 'diagnostics';
  onTabChange: (tab: 'scope' | 'multimeter' | 'settings' | 'netlist' | 'diagnostics') => void;
  onUpdateSimConfig: (patch: Partial<CircuitProject['simulationConfig']>) => void;
}

export const InstrumentsTray: React.FC<InstrumentsTrayProps> = ({
  project,
  connectivity,
  simulationResult,
  liveNetlist,
  activeTab,
  onTabChange,
  onUpdateSimConfig,
}) => {
  const [dmmMode, setDmmMode] = useState<'voltage' | 'current' | 'resistance'>('voltage');
  const [dmmPosNet, setDmmPosNet] = useState<string>('');
  const [dmmNegNet, setDmmNegNet] = useState<string>('GND (0)');
  const [dmmBranchCompId, setDmmBranchCompId] = useState<string>('');
  const [copiedNetlist, setCopiedNetlist] = useState(false);

  const netNames = Object.keys(simulationResult?.nodeVoltages ?? { 'GND (0)': 0 });
  const activePosNet = dmmPosNet && netNames.includes(dmmPosNet) ? dmmPosNet : netNames.find((n) => n !== 'GND (0)') || 'GND (0)';
  const activeNegNet = dmmNegNet && netNames.includes(dmmNegNet) ? dmmNegNet : 'GND (0)';

  const dmmVoltageDiff =
    simulationResult?.success
      ? (simulationResult.nodeVoltages[activePosNet] ?? 0) - (simulationResult.nodeVoltages[activeNegNet] ?? 0)
      : null;

  const selectedBranchComp =
    project.components.find((c) => c.id === dmmBranchCompId) ||
    project.components.find((c) => c.typeId === 'resistor' || c.typeId === 'led') ||
    project.components[0];

  const branchOp = selectedBranchComp && simulationResult?.success ? simulationResult.componentOp[selectedBranchComp.id] : undefined;

  let dmmDisplay = '---';
  if (simulationResult?.success) {
    if (dmmMode === 'voltage' && dmmVoltageDiff !== null) {
      dmmDisplay = formatEngineering(dmmVoltageDiff, 'V', 3);
    } else if (dmmMode === 'current' && branchOp) {
      dmmDisplay = formatEngineering(branchOp.current, 'A', 3);
    } else if (dmmMode === 'resistance' && selectedBranchComp) {
      if (selectedBranchComp.typeId === 'resistor') {
        dmmDisplay = formatEngineering(Number(selectedBranchComp.properties.resistance ?? 1000), 'Ω', 2);
      } else if (branchOp && Math.abs(branchOp.current) > 1e-9) {
        dmmDisplay = formatEngineering(Math.abs(branchOp.voltageDrop / branchOp.current), 'Ω', 2);
      } else {
        dmmDisplay = 'OL';
      }
    }
  }

  return (
    <section className="h-72 shrink-0 bg-white border-t border-slate-300 flex flex-col">
      {/* Tray Header Tabs */}
      <div className="px-3 bg-slate-100 border-b border-slate-200 flex items-center justify-between">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onTabChange('scope')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap ${
              activeTab === 'scope'
                ? 'border-blue-600 text-blue-800 bg-white'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            Oscilloscope
          </button>

          <button
            type="button"
            onClick={() => onTabChange('multimeter')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap ${
              activeTab === 'multimeter'
                ? 'border-blue-600 text-blue-800 bg-white'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Gauge className="w-3.5 h-3.5" />
            Multimeter &amp; Measurements
          </button>

          <button
            type="button"
            onClick={() => onTabChange('settings')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap ${
              activeTab === 'settings'
                ? 'border-blue-600 text-blue-800 bg-white'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            Analysis Setup ({project.simulationConfig.mode.toUpperCase()})
          </button>

          <button
            type="button"
            onClick={() => onTabChange('netlist')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap ${
              activeTab === 'netlist'
                ? 'border-blue-600 text-blue-800 bg-white'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileCode2 className="w-3.5 h-3.5" />
            SPICE Netlist
          </button>

          <button
            type="button"
            onClick={() => onTabChange('diagnostics')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap ${
              activeTab === 'diagnostics'
                ? 'border-blue-600 text-blue-800 bg-white'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            {simulationResult && !simulationResult.success ? (
              <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            )}
            Diagnostics
            {simulationResult && !simulationResult.success && (
              <span className="text-[10px] font-mono-tabular text-rose-700 font-semibold">
                ({simulationResult.errors.length})
              </span>
            )}
          </button>
        </div>

        {/* Status Summary */}
        <div className="text-[11px] font-mono-tabular text-slate-600 flex items-center gap-3">
          <span>Topology: {connectivity.sourceMode.toUpperCase()}</span>
          {simulationResult && (
            <span className={simulationResult.success ? 'text-emerald-700 font-semibold' : 'text-rose-700 font-semibold'}>
              {simulationResult.success
                ? `Converged (${simulationResult.solveDurationMs.toFixed(1)} ms)`
                : 'Simulation Error'}
            </span>
          )}
        </div>
      </div>

      {/* Tray Content */}
      <div className="flex-1 overflow-hidden">
        {activeTab === 'scope' && <OscilloscopePanel result={simulationResult} />}

        {activeTab === 'multimeter' && (
          <div className="h-full grid grid-cols-12 gap-4 p-3 overflow-y-auto">
            {/* Digital Multimeter Bench Instrument */}
            <div className="col-span-4 border border-slate-300 rounded bg-slate-50 p-3 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800">Digital Multimeter (DMM)</span>
                <div className="flex items-center gap-1 bg-slate-200 p-0.5 rounded">
                  {(['voltage', 'current', 'resistance'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setDmmMode(m)}
                      className={`px-2 py-0.5 text-[11px] font-mono-tabular rounded ${
                        dmmMode === m ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-300/60'
                      }`}
                    >
                      {m === 'voltage' ? 'V' : m === 'current' ? 'A' : 'Ω'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Segmented Readout Screen */}
              <div className="my-2 px-3 py-2.5 bg-[#14532d] border-2 border-slate-700 rounded text-right">
                <div className="text-[10px] font-mono-tabular text-emerald-300 uppercase">
                  {dmmMode} · {simulationResult?.success ? (project.simulationConfig.mode === 'tran' ? 'FINAL SAMPLE' : 'DC OPERATING POINT') : 'STANDBY'}
                </div>
                <div
                  data-testid="dmm-readout"
                  className="text-2xl font-mono-tabular font-bold text-[#86efac] tracking-wide"
                >
                  {dmmDisplay}
                </div>
              </div>

              {dmmMode === 'voltage' ? (
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div>
                    <label htmlFor="dmm-pos" className="block text-slate-500 mb-0.5">Red Probe (+)</label>
                    <select
                      id="dmm-pos"
                      value={activePosNet}
                      onChange={(e) => setDmmPosNet(e.target.value)}
                      className="w-full px-1.5 py-1 border border-slate-300 rounded bg-white font-mono-tabular"
                    >
                      {netNames.map((n) => (
                        <option key={n} value={n}>{n}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="dmm-neg" className="block text-slate-500 mb-0.5">Black Probe (−)</label>
                    <select
                      id="dmm-neg"
                      value={activeNegNet}
                      onChange={(e) => setDmmNegNet(e.target.value)}
                      className="w-full px-1.5 py-1 border border-slate-300 rounded bg-white font-mono-tabular"
                    >
                      {netNames.map((n) => (
                        <option key={n} value={n}>{n}</option>
                      ))}
                    </select>
                  </div>
                </div>
              ) : (
                <div className="text-[11px]">
                  <label htmlFor="dmm-branch" className="block text-slate-500 mb-0.5">Target Component</label>
                  <select
                    id="dmm-branch"
                    value={selectedBranchComp?.id || ''}
                    onChange={(e) => setDmmBranchCompId(e.target.value)}
                    className="w-full px-2 py-1 border border-slate-300 rounded bg-white font-mono-tabular"
                  >
                    {project.components.map((c) => (
                      <option key={c.id} value={c.id}>{c.ref} ({c.typeId})</option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Node Voltages Table */}
            <div className="col-span-3 border border-slate-200 rounded overflow-hidden flex flex-col">
              <div className="px-2.5 py-1.5 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-700">
                Node Voltages
              </div>
              <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
                {!simulationResult?.success ? (
                  <div className="p-3 text-xs text-slate-400">Run simulation to inspect node potentials.</div>
                ) : (
                  Object.entries(simulationResult.nodeVoltages).map(([netName, v]) => (
                    <div key={netName} className="px-2.5 py-1 flex justify-between text-xs font-mono-tabular">
                      <span className="text-slate-700">{netName}</span>
                      <span className="font-semibold text-slate-900">{formatEngineering(v, 'V', 3)}</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Component Branch Currents & Power Table */}
            <div className="col-span-5 border border-slate-200 rounded overflow-hidden flex flex-col">
              <div className="px-2.5 py-1.5 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-700">
                Branch Currents &amp; Dissipation
              </div>
              <div className="flex-1 overflow-y-auto">
                {!simulationResult?.success ? (
                  <div className="p-3 text-xs text-slate-400">Run simulation to compute branch currents.</div>
                ) : (
                  <table className="w-full text-xs font-mono-tabular">
                    <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="text-left px-2.5 py-1 font-medium">Ref</th>
                        <th className="text-right px-2.5 py-1 font-medium">ΔV</th>
                        <th className="text-right px-2.5 py-1 font-medium">Current</th>
                        <th className="text-right px-2.5 py-1 font-medium">Power</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {Object.values(simulationResult.componentOp)
                        .filter((op) => op.typeId !== 'ground')
                        .map((op) => (
                          <tr key={op.componentId} className="hover:bg-slate-50">
                            <td className="px-2.5 py-1 font-semibold text-slate-800">{op.ref}</td>
                            <td className="px-2.5 py-1 text-right text-slate-700">{formatEngineering(op.voltageDrop, 'V')}</td>
                            <td className="px-2.5 py-1 text-right text-blue-800">{formatEngineering(op.current, 'A')}</td>
                            <td className="px-2.5 py-1 text-right text-slate-600">{formatEngineering(op.power, 'W')}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'settings' && (
          <div className="h-full p-4 overflow-y-auto">
            <div className="max-w-3xl grid grid-cols-3 gap-4 text-xs">
              <div>
                <label htmlFor="sim-mode" className="block font-semibold text-slate-700 mb-1">
                  Analysis Type
                </label>
                <select
                  id="sim-mode"
                  value={project.simulationConfig.mode}
                  onChange={(e) => onUpdateSimConfig({ mode: e.target.value as AnalysisMode })}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                >
                  <option value="op">DC Operating Point (.op)</option>
                  <option value="tran">Transient Time Domain (.tran)</option>
                  <option value="ac">AC Small-Signal Sweep (.ac)</option>
                </select>
              </div>

              {project.simulationConfig.mode === 'tran' && (
                <>
                  <div>
                    <label htmlFor="sim-dur" className="block font-semibold text-slate-700 mb-1">
                      Stop Time (s)
                    </label>
                    <input
                      id="sim-dur"
                      type="number"
                      step="0.001"
                      min="0.00001"
                      value={project.simulationConfig.tranDuration}
                      onChange={(e) => onUpdateSimConfig({ tranDuration: Math.max(1e-6, Number(e.target.value)) })}
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono-tabular"
                    />
                  </div>
                  <div>
                    <label htmlFor="sim-step" className="block font-semibold text-slate-700 mb-1">
                      Time Step (s)
                    </label>
                    <input
                      id="sim-step"
                      type="number"
                      step="0.00005"
                      min="1e-7"
                      value={project.simulationConfig.tranStep}
                      onChange={(e) => onUpdateSimConfig({ tranStep: Math.max(1e-7, Number(e.target.value)) })}
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono-tabular"
                    />
                  </div>
                </>
              )}

              {project.simulationConfig.mode === 'ac' && (
                <>
                  <div>
                    <label htmlFor="sim-fstart" className="block font-semibold text-slate-700 mb-1">
                      Start Frequency (Hz)
                    </label>
                    <input
                      id="sim-fstart"
                      type="number"
                      min="0.1"
                      value={project.simulationConfig.acStartFreq}
                      onChange={(e) => onUpdateSimConfig({ acStartFreq: Math.max(0.1, Number(e.target.value)) })}
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono-tabular"
                    />
                  </div>
                  <div>
                    <label htmlFor="sim-fstop" className="block font-semibold text-slate-700 mb-1">
                      Stop Frequency (Hz)
                    </label>
                    <input
                      id="sim-fstop"
                      type="number"
                      min="1"
                      value={project.simulationConfig.acStopFreq}
                      onChange={(e) => onUpdateSimConfig({ acStopFreq: Math.max(1, Number(e.target.value)) })}
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono-tabular"
                    />
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {activeTab === 'netlist' && (
          <div className="h-full flex flex-col p-2.5 bg-slate-50">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-semibold text-slate-700">
                Generated SPICE3 Netlist ({connectivity.sourceMode} topology)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(liveNetlist);
                    setCopiedNetlist(true);
                    setTimeout(() => setCopiedNetlist(false), 1500);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs bg-white border border-slate-300 rounded hover:bg-slate-100"
                >
                  <Copy className="w-3 h-3" />
                  {copiedNetlist ? 'Copied' : 'Copy Netlist'}
                </button>
                <button
                  type="button"
                  onClick={() => downloadTextFile(`${project.name.replace(/\s+/g, '_')}.cir`, liveNetlist)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs bg-slate-900 text-white rounded hover:bg-slate-800"
                >
                  <Download className="w-3 h-3" />
                  Export .cir
                </button>
              </div>
            </div>
            <pre className="flex-1 overflow-auto p-2.5 bg-white border border-slate-300 rounded text-[11px] font-mono-tabular text-slate-800 leading-relaxed">
              {liveNetlist}
            </pre>
          </div>
        )}

        {activeTab === 'diagnostics' && (
          <div className="h-full p-3 overflow-y-auto space-y-2 text-xs">
            {simulationResult?.errors.map((err, i) => (
              <div key={i} className="px-3 py-2 bg-rose-50 border border-rose-200 rounded text-rose-800 font-medium">
                Error: {err}
              </div>
            ))}
            {(simulationResult?.warnings || connectivity.diagnostics).map((w, i) => (
              <div key={i} className="px-3 py-2 bg-amber-50 border border-amber-200 rounded text-amber-900">
                Warning: {w}
              </div>
            ))}
            {(!simulationResult || simulationResult.success) &&
              (simulationResult?.warnings?.length ?? 0) === 0 &&
              connectivity.diagnostics.length === 0 && (
                <div className="px-3 py-2 bg-emerald-50 border border-emerald-200 rounded text-emerald-900">
                  Electrical net check passed. {connectivity.nets.length} net(s) resolved cleanly with 0 errors.
                </div>
              )}
          </div>
        )}
      </div>
    </section>
  );
};
