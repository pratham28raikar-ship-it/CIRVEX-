import React, { useEffect, useMemo, useRef, useState } from 'react';
import Plotly from 'plotly.js-dist-min';
import { SimulationResult } from '../../types/circuit';
import { formatEngineering } from '../../utils/formatters';

interface OscilloscopePanelProps {
  result: SimulationResult | null;
}

const TRACE_COLORS = ['#ca8a04', '#2563eb', '#059669', '#dc2626', '#7c3aed', '#0891b2'];

export const OscilloscopePanel: React.FC<OscilloscopePanelProps> = ({ result }) => {
  const plotRef = useRef<HTMLDivElement | null>(null);
  const [selectedTraceIds, setSelectedTraceIds] = useState<string[]>([]);
  const [cursor1Idx, setCursor1Idx] = useState<number>(0);
  const [cursor2Idx, setCursor2Idx] = useState<number>(10);
  const [cursorTraceId, setCursorTraceId] = useState<string>('');
  const [showCursors, setShowCursors] = useState(true);

  const waveforms = useMemo(() => result?.waveforms ?? [], [result]);
  const xAxis = useMemo(() => result?.xAxis ?? [], [result]);

  // Auto-select sensible default traces whenever a new simulation result arrives
  useEffect(() => {
    if (!result || !result.success || waveforms.length === 0) return;
    const voltageWaves = waveforms.filter((w) => w.unit === 'V' || w.unit === 'dB');
    const defaults = (voltageWaves.length > 0 ? voltageWaves : waveforms).slice(0, 3).map((w) => w.id);
    setSelectedTraceIds(defaults);
    setCursorTraceId(defaults[0] || waveforms[0].id);
    if (xAxis.length > 4) {
      setCursor1Idx(Math.floor(xAxis.length * 0.15));
      setCursor2Idx(Math.floor(xAxis.length * 0.35));
    }
  }, [result, waveforms, xAxis.length]);

  const activeTraces = useMemo(() => {
    const picked = waveforms.filter((w) => selectedTraceIds.includes(w.id));
    return picked.length > 0 ? picked : waveforms.slice(0, 1);
  }, [waveforms, selectedTraceIds]);

  const primaryTrace = useMemo(() => {
    return waveforms.find((w) => w.id === cursorTraceId) || activeTraces[0];
  }, [waveforms, cursorTraceId, activeTraces]);

  const c1Idx = Math.min(Math.max(0, cursor1Idx), Math.max(0, xAxis.length - 1));
  const c2Idx = Math.min(Math.max(0, cursor2Idx), Math.max(0, xAxis.length - 1));

  const c1X = xAxis[c1Idx] ?? 0;
  const c2X = xAxis[c2Idx] ?? 0;
  const c1Y = primaryTrace?.values[c1Idx] ?? 0;
  const c2Y = primaryTrace?.values[c2Idx] ?? 0;
  const diffX = c2X - c1X;
  const diffY = c2Y - c1Y;
  const freq = Math.abs(diffX) > 1e-12 ? 1 / Math.abs(diffX) : 0;
  const slope = Math.abs(diffX) > 1e-12 ? diffY / diffX : 0;

  useEffect(() => {
    const el = plotRef.current;
    if (!el || !result || !result.success || xAxis.length === 0 || activeTraces.length === 0) return;

    const isAc = result.mode === 'ac';
    const xDisplay = isAc ? xAxis : xAxis.map((t) => t * 1000); // ms for transient
    const xTitle = isAc ? 'Frequency (Hz)' : 'Time (ms)';

    const traces: Plotly.Data[] = activeTraces.map((wf, idx) => ({
      x: xDisplay,
      y: wf.values,
      type: 'scatter',
      mode: 'lines',
      name: `${wf.label} (${wf.unit})`,
      line: {
        color: TRACE_COLORS[idx % TRACE_COLORS.length],
        width: 2,
      },
    }));

    const shapes: Partial<Plotly.Shape>[] = [];
    const annotations: Partial<Plotly.Annotation>[] = [];

    if (showCursors && xDisplay.length > 0) {
      const cx1 = xDisplay[c1Idx];
      const cx2 = xDisplay[c2Idx];
      shapes.push(
        {
          type: 'line',
          x0: cx1,
          x1: cx1,
          y0: 0,
          y1: 1,
          yref: 'paper',
          line: { color: '#334155', width: 1.2, dash: 'dot' },
        },
        {
          type: 'line',
          x0: cx2,
          x1: cx2,
          y0: 0,
          y1: 1,
          yref: 'paper',
          line: { color: '#dc2626', width: 1.2, dash: 'dot' },
        }
      );
      annotations.push(
        {
          x: cx1,
          y: c1Y,
          text: '1',
          showarrow: false,
          bgcolor: '#fef08a',
          bordercolor: '#334155',
          font: { size: 10, color: '#0f172a', family: 'IBM Plex Mono' },
        },
        {
          x: cx2,
          y: c2Y,
          text: '2',
          showarrow: false,
          bgcolor: '#fecaca',
          bordercolor: '#991b1b',
          font: { size: 10, color: '#0f172a', family: 'IBM Plex Mono' },
        }
      );
    }

    const layout: Partial<Plotly.Layout> = {
      margin: { l: 54, r: 18, t: 18, b: 36 },
      paper_bgcolor: '#ffffff',
      plot_bgcolor: '#ffffff',
      font: { family: 'IBM Plex Mono, monospace', size: 10, color: '#334155' },
      xaxis: {
        title: { text: xTitle, font: { size: 10 } },
        type: isAc ? 'log' : 'linear',
        gridcolor: '#e2e8f0',
        zerolinecolor: '#94a3b8',
      },
      yaxis: {
        title: { text: isAc ? 'Magnitude (dB)' : 'Amplitude', font: { size: 10 } },
        gridcolor: '#e2e8f0',
        zerolinecolor: '#94a3b8',
      },
      legend: {
        orientation: 'h',
        x: 0.5,
        xanchor: 'center',
        y: 1.12,
        font: { size: 10 },
      },
      shapes,
      annotations,
      hovermode: 'x unified',
    };

    Plotly.react(el, traces, layout, {
      responsive: true,
      displaylogo: false,
      modeBarButtonsToRemove: ['lasso2d', 'select2d'],
    });
  }, [result, xAxis, activeTraces, showCursors, c1Idx, c2Idx, c1Y, c2Y]);

  if (!result) {
    return (
      <div className="h-full flex items-center justify-center text-xs text-slate-500">
        Run a Transient or AC simulation to capture oscilloscope waveforms.
      </div>
    );
  }

  if (!result.success) {
    return (
      <div className="h-full flex items-center justify-center text-xs text-rose-700 bg-rose-50/40 p-4">
        Simulation failed: {result.errors.join(' ')}
      </div>
    );
  }

  if (result.mode === 'op' || waveforms.length === 0) {
    return (
      <div className="h-full flex items-center justify-center text-xs text-slate-500">
        DC Operating Point completed ({result.solveDurationMs.toFixed(1)}ms). Switch analysis mode to Transient or AC Sweep to view time/frequency waveforms.
      </div>
    );
  }

  return (
    <div className="h-full flex gap-3 px-2.5 py-1.5 bg-white overflow-hidden">
      {/* Left Channel Selector & LTspice-style Cursor Readout */}
      <div className="w-72 shrink-0 flex flex-col gap-1.5 border-r border-slate-200 pr-2.5 overflow-y-auto">
        <div>
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-semibold text-slate-700">Channels</span>
            <label className="inline-flex items-center gap-1 text-[11px] text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={showCursors}
                onChange={(e) => setShowCursors(e.target.checked)}
                className="accent-blue-600"
              />
              Cursors
            </label>
          </div>
          <div className="flex flex-wrap gap-1 max-h-12 overflow-y-auto">
            {waveforms.map((wf) => {
              const active = selectedTraceIds.includes(wf.id);
              return (
                <button
                  key={wf.id}
                  type="button"
                  onClick={() => {
                    setSelectedTraceIds((prev) =>
                      prev.includes(wf.id)
                        ? prev.length > 1
                          ? prev.filter((x) => x !== wf.id)
                          : prev
                        : [...prev, wf.id]
                    );
                    setCursorTraceId(wf.id);
                  }}
                  className={`px-1.5 py-0.5 text-[10px] font-mono-tabular rounded border transition-colors ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  {wf.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* LTspice XVII Dual Cursor Readout Box */}
        {showCursors && primaryTrace && (
          <div className="border border-slate-300 rounded bg-slate-50 px-2 py-1.5 space-y-1 text-[10px] font-mono-tabular">
            <div className="flex items-center justify-between border-b border-slate-200 pb-0.5">
              <span className="font-semibold text-slate-800">Cursors · {primaryTrace.label}</span>
              <select
                aria-label="Cursor trace"
                value={primaryTrace.id}
                onChange={(e) => setCursorTraceId(e.target.value)}
                className="text-[10px] bg-white border border-slate-300 rounded px-1"
              >
                {activeTraces.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between text-slate-700 leading-tight">
                <span>C1:</span>
                <span>
                  {result.mode === 'ac' ? formatEngineering(c1X, 'Hz') : formatEngineering(c1X, 's')} |{' '}
                  {formatEngineering(c1Y, primaryTrace.unit)}
                </span>
              </div>
              <input
                type="range"
                aria-label="Cursor 1 position"
                min={0}
                max={Math.max(0, xAxis.length - 1)}
                value={c1Idx}
                onChange={(e) => setCursor1Idx(Number(e.target.value))}
                className="w-full h-1 accent-slate-700 block my-0.5"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-rose-800 leading-tight">
                <span>C2:</span>
                <span>
                  {result.mode === 'ac' ? formatEngineering(c2X, 'Hz') : formatEngineering(c2X, 's')} |{' '}
                  {formatEngineering(c2Y, primaryTrace.unit)}
                </span>
              </div>
              <input
                type="range"
                aria-label="Cursor 2 position"
                min={0}
                max={Math.max(0, xAxis.length - 1)}
                value={c2Idx}
                onChange={(e) => setCursor2Idx(Number(e.target.value))}
                className="w-full h-1 accent-rose-600 block my-0.5"
              />
            </div>

            <div className="pt-1 border-t border-slate-200 grid grid-cols-2 gap-x-2 gap-y-0.5 text-slate-700 leading-tight">
              <span>ΔX: {result.mode === 'ac' ? formatEngineering(diffX, 'Hz') : formatEngineering(diffX, 's')}</span>
              <span>ΔY: {formatEngineering(diffY, primaryTrace.unit)}</span>
              {result.mode === 'tran' && (
                <>
                  <span>Freq: {freq > 0 ? formatEngineering(freq, 'Hz', 1) : '—'}</span>
                  <span>Slope: {formatEngineering(slope, `${primaryTrace.unit}/s`, 1)}</span>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Plotly Waveform Canvas */}
      <div className="flex-1 h-full min-w-0">
        <div ref={plotRef} className="w-full h-full" data-testid="oscilloscope-plot" />
      </div>
    </div>
  );
};
