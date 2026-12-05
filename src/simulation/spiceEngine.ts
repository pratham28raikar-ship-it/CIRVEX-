import { getComponentDef } from '../data/componentLibrary';
import {
  CircuitProject,
  ComponentOperatingPoint,
  PlacedComponent,
  SimulationResult,
  WaveformSeries,
} from '../types/circuit';
import { generateSpiceNetlist } from './netlistGenerator';

const VT = 0.02585; // Thermal voltage at 300K (kT/q)
const GMIN = 1e-12;

interface CompiledComponent {
  comp: PlacedComponent;
  nodes: Record<string, number>; // pinId -> MNA node index (0 = ground, 1..N = unknown voltages)
}

interface VoltageSourceEntry {
  compId: string;
  ref: string;
  typeId: string;
  pNode: number;
  nNode: number;
  branchIndex: number; // row/col offset in MNA matrix (N + branchIndex)
  seriesR: number;
  evalVoltage: (t: number) => number;
  acMag: number;
  acPhaseRad: number;
}

interface InductorEntry {
  compId: string;
  ref: string;
  pNode: number;
  nNode: number;
  inductance: number;
  seriesR: number;
  prevCurrent: number;
  prevVoltage: number;
}

interface CapacitorState {
  compId: string;
  pNode: number;
  nNode: number;
  capacitance: number;
  prevVoltage: number;
  prevCurrent: number;
}

interface Ne555State {
  compId: string;
  latchQ: boolean; // Q=true -> OUT high, DISCH off; Q=false -> OUT low, DISCH conducting to GND
}

/** Real Gaussian elimination with partial pivoting for dense MxM system Ax = b */
function solveLinearSystem(A: number[][], b: number[]): number[] | null {
  const n = b.length;
  if (n === 0) return [];
  const M = A.map((row, i) => [...row, b[i]]);

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxVal = Math.abs(M[col][col]);
    for (let r = col + 1; r < n; r++) {
      const v = Math.abs(M[r][col]);
      if (v > maxVal) {
        maxVal = v;
        pivotRow = r;
      }
    }
    if (maxVal < 1e-15) {
      return null; // Singular matrix
    }
    if (pivotRow !== col) {
      const tmp = M[col];
      M[col] = M[pivotRow];
      M[pivotRow] = tmp;
    }
    const pivot = M[col][col];
    for (let r = col + 1; r < n; r++) {
      const factor = M[r][col] / pivot;
      if (factor === 0) continue;
      for (let c = col; c <= n; c++) {
        M[r][c] -= factor * M[col][c];
      }
    }
  }

  const x = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let sum = M[i][n];
    for (let j = i + 1; j < n; j++) {
      sum -= M[i][j] * x[j];
    }
    x[i] = sum / M[i][i];
  }
  return x;
}

interface Complex {
  re: number;
  im: number;
}

function cAdd(a: Complex, b: Complex): Complex {
  return { re: a.re + b.re, im: a.im + b.im };
}
function cSub(a: Complex, b: Complex): Complex {
  return { re: a.re - b.re, im: a.im - b.im };
}
function cMul(a: Complex, b: Complex): Complex {
  return { re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re };
}
function cDiv(a: Complex, b: Complex): Complex {
  const d = b.re * b.re + b.im * b.im;
  if (d < 1e-30) return { re: 0, im: 0 };
  return { re: (a.re * b.re + a.im * b.im) / d, im: (a.im * b.re - a.re * b.im) / d };
}
function cAbs(a: Complex): number {
  return Math.hypot(a.re, a.im);
}

function solveComplexLinearSystem(A: Complex[][], b: Complex[]): Complex[] | null {
  const n = b.length;
  if (n === 0) return [];
  const M: Complex[][] = A.map((row, i) => [...row.map((c) => ({ ...c })), { ...b[i] }]);

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxVal = cAbs(M[col][col]);
    for (let r = col + 1; r < n; r++) {
      const v = cAbs(M[r][col]);
      if (v > maxVal) {
        maxVal = v;
        pivotRow = r;
      }
    }
    if (maxVal < 1e-18) return null;
    if (pivotRow !== col) {
      const tmp = M[col];
      M[col] = M[pivotRow];
      M[pivotRow] = tmp;
    }
    const pivot = M[col][col];
    for (let r = col + 1; r < n; r++) {
      const factor = cDiv(M[r][col], pivot);
      for (let c = col; c <= n; c++) {
        M[r][c] = cSub(M[r][c], cMul(factor, M[col][c]));
      }
    }
  }

  const x: Complex[] = new Array(n);
  for (let i = n - 1; i >= 0; i--) {
    let sum = M[i][n];
    for (let j = i + 1; j < n; j++) {
      sum = cSub(sum, cMul(M[i][j], x[j]));
    }
    x[i] = cDiv(sum, M[i][i]);
  }
  return x;
}

/** Shockley PN junction current and linearized conductance (with smooth limiting) */
function evalDiodeIV(vdRaw: number, isVal: number, nCoeff: number, bv?: number): { id: number; gd: number } {
  const nVt = nCoeff * VT;
  const vd = Math.max(-200, Math.min(2.5, vdRaw));
  const vCrit = nVt * Math.log(nVt / (Math.SQRT2 * isVal));

  let id = 0;
  let gd = 0;

  // Forward / standard exponential region (linearized smoothly above vCrit)
  if (vd <= vCrit) {
    const expVal = Math.exp(Math.min(50, vd / nVt));
    id = isVal * (expVal - 1) + vd * GMIN;
    gd = (isVal / nVt) * expVal + GMIN;
  } else {
    const expCrit = Math.exp(vCrit / nVt);
    const idCrit = isVal * (expCrit - 1);
    const gdCrit = (isVal / nVt) * expCrit;
    id = idCrit + gdCrit * (vd - vCrit) + vd * GMIN;
    gd = gdCrit + GMIN;
  }

  // Zener reverse breakdown
  if (bv && bv > 0 && vd < -bv + 0.5) {
    const vRev = -vd - bv;
    const revExp = Math.exp(Math.min(40, vRev / (2 * VT)));
    const iRev = 1e-4 * revExp;
    const gRev = (1e-4 / (2 * VT)) * revExp;
    id -= iRev;
    gd += gRev;
  }

  return { id, gd };
}

function getDiodeParams(comp: PlacedComponent): { isVal: number; nCoeff: number; rs: number; bv?: number } {
  if (comp.typeId === 'led') {
    const vf = Math.max(1.2, Number(comp.properties.forwardVoltage ?? 2.0));
    // Calibrate Is and N so that at I = 15mA, Vd ≈ vf
    const nCoeff = vf / (VT * Math.log(0.015 / 1e-14));
    return { isVal: 1e-14, nCoeff: Math.max(1.5, nCoeff), rs: 4.0 };
  }
  if (comp.typeId === 'zener') {
    const bv = Math.max(1.8, Number(comp.properties.zenerVoltage ?? 5.1));
    return { isVal: 2.5e-9, nCoeff: 1.6, rs: 1.0, bv };
  }
  // Standard rectifier / Schottky diode
  const model = String(comp.properties.model ?? '1N4148');
  if (model === '1N5819') {
    return { isVal: 2e-6, nCoeff: 1.2, rs: 0.2 };
  }
  const vf = Number(comp.properties.forwardVoltage ?? 0.7);
  const nCoeff = Math.max(1.0, vf / (VT * Math.log(0.01 / 2.52e-9)));
  return { isVal: 2.52e-9, nCoeff, rs: 0.5 };
}

function stampConductance(G: number[][], a: number, b: number, g: number) {
  if (a > 0) G[a - 1][a - 1] += g;
  if (b > 0) G[b - 1][b - 1] += g;
  if (a > 0 && b > 0) {
    G[a - 1][b - 1] -= g;
    G[b - 1][a - 1] -= g;
  }
}

function stampCurrentSource(I: number[], a: number, b: number, currentFromAToB: number) {
  if (a > 0) I[a - 1] -= currentFromAToB;
  if (b > 0) I[b - 1] += currentFromAToB;
}

export function runSpiceSimulation(
  project: CircuitProject,
  overrideMode?: 'schematic' | 'breadboard'
): SimulationResult {
  const t0 = performance.now();
  const netOut = generateSpiceNetlist(project, overrideMode);
  const cfg = project.simulationConfig;

  if (!netOut.valid) {
    return {
      success: false,
      engine: 'cirvex-mna',
      mode: cfg.mode,
      timestamp: new Date().toISOString(),
      errors: netOut.errors,
      warnings: netOut.warnings,
      netlist: netOut.netlist,
      nodeVoltages: {},
      componentOp: {},
      xAxis: [],
      xLabel: cfg.mode === 'ac' ? 'Frequency' : 'Time',
      xUnit: cfg.mode === 'ac' ? 'Hz' : 's',
      waveforms: [],
      solveDurationMs: performance.now() - t0,
    };
  }

  // Assign integer MNA node indices: '0' -> 0, each non-ground net -> 1..numNodes
  const netIdToNodeIdx: Record<string, number> = {};
  const nodeIdxToNetName: Record<number, string> = { 0: 'GND (0)' };
  let numNodes = 0;

  for (const net of netOut.connectivity.nets) {
    if (net.isGround || net.id === '0') {
      netIdToNodeIdx[net.id] = 0;
    } else {
      numNodes++;
      netIdToNodeIdx[net.id] = numNodes;
      nodeIdxToNetName[numNodes] = net.name;
    }
  }

  // Also allocate isolated dummy node indices for completely unconnected pins so matrix doesn't collapse
  const compiled: CompiledComponent[] = [];
  for (const comp of project.components) {
    const def = getComponentDef(comp.typeId);
    if (!def) continue;
    const nodes: Record<string, number> = {};
    for (const pin of def.pins) {
      const netId = netOut.connectivity.pinToNet[`${comp.id}:${pin.id}`];
      if (netId && netIdToNodeIdx[netId] !== undefined) {
        nodes[pin.id] = netIdToNodeIdx[netId];
      } else {
        numNodes++;
        nodes[pin.id] = numNodes;
        nodeIdxToNetName[numNodes] = `${comp.ref}.${pin.name}`;
      }
    }
    compiled.push({ comp, nodes });
  }

  // Build list of independent voltage sources + ammeters (0V voltage sources)
  const vSources: VoltageSourceEntry[] = [];
  const ne555States: Record<string, Ne555State> = {};

  for (const item of compiled) {
    const { comp, nodes } = item;
    if (comp.typeId === 'dc_source' || comp.typeId === 'battery') {
      const v = Number(comp.properties.voltage ?? (comp.typeId === 'battery' ? 9 : 5));
      const rs = Math.max(0, Number(comp.properties.seriesResistance ?? comp.properties.internalResistance ?? 0));
      vSources.push({
        compId: comp.id,
        ref: comp.ref,
        typeId: comp.typeId,
        pNode: nodes.pos,
        nNode: nodes.neg,
        branchIndex: vSources.length,
        seriesR: rs,
        evalVoltage: () => v,
        acMag: 0,
        acPhaseRad: 0,
      });
    } else if (comp.typeId === 'vcc_terminal') {
      const v = Number(comp.properties.voltage ?? 5);
      vSources.push({
        compId: comp.id,
        ref: comp.ref,
        typeId: comp.typeId,
        pNode: nodes.vcc,
        nNode: 0,
        branchIndex: vSources.length,
        seriesR: 0,
        evalVoltage: () => v,
        acMag: 0,
        acPhaseRad: 0,
      });
    } else if (comp.typeId === 'ac_source') {
      const amp = Number(comp.properties.amplitude ?? 5);
      const freq = Number(comp.properties.frequency ?? 500);
      const dc = Number(comp.properties.dcOffset ?? 0);
      const phaseDeg = Number(comp.properties.phase ?? 0);
      const acMag = Number(comp.properties.acMagnitude ?? 1);
      const phaseRad = (phaseDeg * Math.PI) / 180;
      vSources.push({
        compId: comp.id,
        ref: comp.ref,
        typeId: comp.typeId,
        pNode: nodes.pos,
        nNode: nodes.neg,
        branchIndex: vSources.length,
        seriesR: 0,
        evalVoltage: (t: number) => dc + amp * Math.sin(2 * Math.PI * freq * t + phaseRad),
        acMag,
        acPhaseRad: phaseRad,
      });
    } else if (comp.typeId === 'pulse_source') {
      const v1 = Number(comp.properties.vInitial ?? 0);
      const v2 = Number(comp.properties.vPeak ?? 5);
      const td = Number(comp.properties.delay ?? 0);
      const tr = Math.max(1e-9, Number(comp.properties.riseTime ?? 1e-6));
      const tf = Math.max(1e-9, Number(comp.properties.fallTime ?? 1e-6));
      const pw = Math.max(1e-9, Number(comp.properties.pulseWidth ?? 0.005));
      const per = Math.max(tr + tf + pw, Number(comp.properties.period ?? 0.01));
      vSources.push({
        compId: comp.id,
        ref: comp.ref,
        typeId: comp.typeId,
        pNode: nodes.pos,
        nNode: nodes.neg,
        branchIndex: vSources.length,
        seriesR: 0,
        evalVoltage: (t: number) => {
          if (t < td) return v1;
          const tMod = (t - td) % per;
          if (tMod < tr) return v1 + (v2 - v1) * (tMod / tr);
          if (tMod < tr + pw) return v2;
          if (tMod < tr + pw + tf) return v2 - (v2 - v1) * ((tMod - tr - pw) / tf);
          return v1;
        },
        acMag: 0,
        acPhaseRad: 0,
      });
    } else if (comp.typeId === 'signal_generator') {
      const wf = String(comp.properties.waveform ?? 'sine');
      const amp = Number(comp.properties.amplitude ?? 5);
      const freq = Number(comp.properties.frequency ?? 1000);
      const dc = Number(comp.properties.dcOffset ?? 0);
      vSources.push({
        compId: comp.id,
        ref: comp.ref,
        typeId: comp.typeId,
        pNode: nodes.pos,
        nNode: nodes.neg,
        branchIndex: vSources.length,
        seriesR: 0,
        evalVoltage: (t: number) => {
          const phase = (t * freq) % 1;
          if (wf === 'square') return dc + (phase < 0.5 ? amp : -amp);
          if (wf === 'triangle') return dc + amp * (4 * Math.abs(phase - 0.5) - 1);
          return dc + amp * Math.sin(2 * Math.PI * freq * t);
        },
        acMag: 1,
        acPhaseRad: 0,
      });
    } else if (comp.typeId === 'ammeter') {
      vSources.push({
        compId: comp.id,
        ref: comp.ref,
        typeId: comp.typeId,
        pNode: nodes.pos,
        nNode: nodes.neg,
        branchIndex: vSources.length,
        seriesR: Number(comp.properties.shuntResistance ?? 0.001),
        evalVoltage: () => 0,
        acMag: 0,
        acPhaseRad: 0,
      });
    } else if (comp.typeId === 'ne555') {
      ne555States[comp.id] = { compId: comp.id, latchQ: true };
    }
  }

  // Helper: solve one Newton-Raphson nonlinear DC or Transient step at time `t`
  const solveStep = (
    t: number,
    dt: number | null, // null for DC operating point
    capStates: Map<string, CapacitorState>,
    indStates: Map<string, InductorEntry>,
    prevSolution: number[] | null
  ): number[] | null => {
    const dim = numNodes + vSources.length;
    let x = prevSolution ? [...prevSolution] : new Array(dim).fill(0);

    const getV = (vec: number[], node: number): number => (node === 0 ? 0 : vec[node - 1] ?? 0);

    // Update NE555 latch state from previous converged node voltages before solving this step
    if (dt !== null) {
      for (const item of compiled) {
        if (item.comp.typeId !== 'ne555') continue;
        const st = ne555States[item.comp.id];
        const vVcc = getV(x, item.nodes.vcc);
        const vGnd = getV(x, item.nodes.gnd);
        const vTrig = getV(x, item.nodes.trig);
        const vThres = getV(x, item.nodes.thres);
        const vReset = getV(x, item.nodes.reset);
        const vCtrl = item.nodes.ctrl > 0 && Math.abs(getV(x, item.nodes.ctrl)) > 0.1
          ? getV(x, item.nodes.ctrl)
          : vGnd + (2 / 3) * (vVcc - vGnd);
        const upperThresh = vCtrl;
        const lowerThresh = vGnd + 0.5 * (vCtrl - vGnd);

        if (vReset < vGnd + 0.7) {
          st.latchQ = false;
        } else {
          // Trigger dominates when < 1/3 Vcc (active low)
          if (vTrig < lowerThresh) {
            st.latchQ = true;
          } else if (vThres > upperThresh) {
            st.latchQ = false;
          }
        }
      }
    }

    const maxIter = 50;
    for (let iter = 0; iter < maxIter; iter++) {
      const A: number[][] = Array.from({ length: dim }, () => new Array(dim).fill(0));
      const b: number[] = new Array(dim).fill(0);

      // Tiny GMIN shunt to ground for numerical stability on weakly tied nodes
      for (let n = 1; n <= numNodes; n++) {
        A[n - 1][n - 1] += GMIN;
      }

      // Stamp linear components + nonlinear Newton-Raphson linearizations
      for (const item of compiled) {
        const { comp, nodes } = item;
        const p = comp.properties;

        switch (comp.typeId) {
          case 'resistor': {
            const g = 1 / Math.max(1e-4, Number(p.resistance ?? 1000));
            stampConductance(A, nodes.p1, nodes.p2, g);
            break;
          }
          case 'potentiometer': {
            const rTot = Math.max(10, Number(p.resistance ?? 10000));
            const pct = Math.min(99, Math.max(1, Number(p.wiperPercent ?? 50))) / 100;
            stampConductance(A, nodes.p1, nodes.wiper, 1 / (rTot * pct));
            stampConductance(A, nodes.wiper, nodes.p2, 1 / (rTot * (1 - pct)));
            break;
          }
          case 'spst_switch':
          case 'pushbutton': {
            const r = Boolean(p.closed) ? 0.01 : 1e8;
            stampConductance(A, nodes.p1, nodes.p2, 1 / r);
            break;
          }
          case 'spdt_switch': {
            const pos = String(p.position ?? 'A');
            stampConductance(A, nodes.com, nodes.no, 1 / (pos === 'A' ? 0.01 : 1e8));
            stampConductance(A, nodes.com, nodes.nc, 1 / (pos === 'B' ? 0.01 : 1e8));
            break;
          }
          case 'dc_motor': {
            const r = Math.max(0.5, Number(p.armatureResistance ?? 12));
            stampConductance(A, nodes.pos, nodes.neg, 1 / r);
            break;
          }
          case 'buzzer': {
            const r = Math.max(8, Number(p.impedance ?? 400));
            stampConductance(A, nodes.pos, nodes.neg, 1 / r);
            break;
          }
          case 'voltmeter':
          case 'multimeter': {
            stampConductance(A, nodes.pos, nodes.neg, 1 / 1e7);
            break;
          }
          case 'oscilloscope': {
            stampConductance(A, nodes.ch1, nodes.gnd, 1 / 1e7);
            stampConductance(A, nodes.ch2, nodes.gnd, 1 / 1e7);
            break;
          }
          case 'capacitor':
          case 'electrolytic_cap': {
            const p1 = comp.typeId === 'electrolytic_cap' ? nodes.pos : nodes.p1;
            const p2 = comp.typeId === 'electrolytic_cap' ? nodes.neg : nodes.p2;
            if (dt === null) {
              // DC operating point: open circuit (tiny leakage for convergence)
              stampConductance(A, p1, p2, 1e-11);
            } else {
              // Backward Euler companion model: G_eq = C / dt, I_eq = G_eq * V_prev
              const st = capStates.get(comp.id)!;
              const geq = st.capacitance / dt;
              const ieq = geq * st.prevVoltage;
              stampConductance(A, p1, p2, geq);
              // Current source from p2 to p1 of magnitude ieq (so at p1: +ieq enters, i.e. stampCurrentSource(b, p2, p1, ieq))
              stampCurrentSource(b, p2, p1, ieq);
            }
            break;
          }
          case 'inductor': {
            const st = indStates.get(comp.id)!;
            if (dt === null) {
              // DC operating point: DCR short
              const r = Math.max(0.01, st.seriesR);
              stampConductance(A, nodes.p1, nodes.p2, 1 / r);
            } else {
              // Backward Euler companion model: G_eq = dt / L, I_eq = I_prev
              const rTotal = st.seriesR + st.inductance / dt;
              const geq = 1 / rTotal;
              const ieq = (st.inductance / dt) * geq * st.prevCurrent;
              stampConductance(A, nodes.p1, nodes.p2, geq);
              stampCurrentSource(b, nodes.p1, nodes.p2, ieq);
            }
            break;
          }
          case 'diode':
          case 'zener':
          case 'led': {
            const params = getDiodeParams(comp);
            const vd = getV(x, nodes.anode) - getV(x, nodes.cathode);
            const { id, gd } = evalDiodeIV(vd, params.isVal, params.nCoeff, params.bv);
            // Effective conductance including series resistance Rs
            const gEff = gd / (1 + gd * params.rs);
            const iEq = id - gEff * vd;
            stampConductance(A, nodes.anode, nodes.cathode, gEff);
            stampCurrentSource(b, nodes.anode, nodes.cathode, iEq);
            break;
          }
          case 'seven_segment': {
            const vf = Number(comp.properties.forwardVoltage ?? 2.0);
            const nCoeff = Math.max(1.5, vf / (VT * Math.log(0.015 / 1e-14)));
            for (const seg of ['a', 'b', 'c', 'd', 'e', 'f', 'g']) {
              const vd = getV(x, nodes[seg]) - getV(x, nodes.com);
              const { id, gd } = evalDiodeIV(vd, 1e-14, nCoeff);
              const gEff = gd / (1 + gd * 10);
              const iEq = id - gEff * vd;
              stampConductance(A, nodes[seg], nodes.com, gEff);
              stampCurrentSource(b, nodes[seg], nodes.com, iEq);
            }
            break;
          }
          case 'npn': {
            const beta = Math.max(10, Number(comp.properties.beta ?? 150));
            const vbe = getV(x, nodes.base) - getV(x, nodes.emitter);
            const { id: ib, gd: gbe } = evalDiodeIV(vbe, 1e-14, 1.0);
            const ic = beta * ib;
            const gm = beta * gbe;
            // Base-Emitter diode
            stampConductance(A, nodes.base, nodes.emitter, gbe);
            stampCurrentSource(b, nodes.base, nodes.emitter, ib - gbe * vbe);
            // Collector-Emitter controlled current Ic = gm * Vbe + (ic - gm * vbe) + soft saturation
            const vce = getV(x, nodes.collector) - getV(x, nodes.emitter);
            const satScale = vce > 0.2 ? 1.0 : Math.max(0, vce / 0.2);
            const gmEff = gm * satScale;
            const icEff = ic * satScale;
            if (nodes.collector > 0) {
              if (nodes.base > 0) A[nodes.collector - 1][nodes.base - 1] += gmEff;
              if (nodes.emitter > 0) A[nodes.collector - 1][nodes.emitter - 1] -= gmEff;
              b[nodes.collector - 1] -= icEff - gmEff * vbe;
            }
            if (nodes.emitter > 0) {
              if (nodes.base > 0) A[nodes.emitter - 1][nodes.base - 1] -= gmEff;
              if (nodes.emitter > 0) A[nodes.emitter - 1][nodes.emitter - 1] += gmEff;
              b[nodes.emitter - 1] += icEff - gmEff * vbe;
            }
            stampConductance(A, nodes.collector, nodes.emitter, 1e-5);
            break;
          }
          case 'pnp': {
            const beta = Math.max(10, Number(comp.properties.beta ?? 120));
            const veb = getV(x, nodes.emitter) - getV(x, nodes.base);
            const { id: ib, gd: geb } = evalDiodeIV(veb, 1e-14, 1.0);
            const ic = beta * ib;
            const gm = beta * geb;
            stampConductance(A, nodes.emitter, nodes.base, geb);
            stampCurrentSource(b, nodes.emitter, nodes.base, ib - geb * veb);

            // PNP conventional collector current flows from emitter to collector.
            // Linearize Ic = beta * Id(Veb) and stamp its controlled-source
            // derivatives into both terminal equations for Newton-Raphson.
            const vec = getV(x, nodes.emitter) - getV(x, nodes.collector);
            const satScale = vec > 0.2 ? 1.0 : Math.max(0, vec / 0.2);
            const gmEff = gm * satScale;
            const icEff = ic * satScale;
            const iEq = icEff - gmEff * veb;
            if (nodes.emitter > 0) {
              A[nodes.emitter - 1][nodes.emitter - 1] += gmEff;
              if (nodes.base > 0) A[nodes.emitter - 1][nodes.base - 1] -= gmEff;
              b[nodes.emitter - 1] -= iEq;
            }
            if (nodes.collector > 0) {
              A[nodes.collector - 1][nodes.emitter - 1] -= gmEff;
              if (nodes.base > 0) A[nodes.collector - 1][nodes.base - 1] += gmEff;
              b[nodes.collector - 1] += iEq;
            }
            stampConductance(A, nodes.emitter, nodes.collector, 1e-5);
            break;
          }
          case 'nmos': {
            const vth = Number(comp.properties.vth ?? 2.0);
            const kp = Number(comp.properties.kp ?? 0.15);
            const vgs = getV(x, nodes.gate) - getV(x, nodes.source);
            const vds = Math.max(0, getV(x, nodes.drain) - getV(x, nodes.source));
            let ids = 0;
            let gds = 1e-6;
            if (vgs > vth) {
              const vov = vgs - vth;
              if (vds < vov) {
                ids = kp * (vov * vds - 0.5 * vds * vds);
                gds = Math.max(1e-6, kp * (vov - vds));
              } else {
                ids = 0.5 * kp * vov * vov * (1 + 0.01 * vds);
                gds = 0.5 * kp * vov * vov * 0.01 + 1e-5;
              }
            }
            stampConductance(A, nodes.drain, nodes.source, gds);
            stampCurrentSource(b, nodes.drain, nodes.source, ids - gds * vds);
            stampConductance(A, nodes.gate, nodes.source, 1e-11);
            break;
          }
          case 'opamp': {
            const aol = Number(comp.properties.openLoopGain ?? 100000);
            const vcc = getV(x, nodes.vcc);
            const vee = getV(x, nodes.vee);
            const vp = getV(x, nodes.in_p);
            const vn = getV(x, nodes.in_n);
            const vRailHi = Math.max(vcc, vee + 1) - 1.2;
            const vRailLo = Math.min(vee, vcc - 1) + 1.2;
            const vTarget = Math.max(vRailLo, Math.min(vRailHi, aol * (vp - vn)));
            // Input impedance 2Meg, output Thevenin (75Ω) towards vTarget
            stampConductance(A, nodes.in_p, nodes.in_n, 1 / 2e6);
            stampConductance(A, nodes.out, 0, 1 / 75);
            stampCurrentSource(b, 0, nodes.out, vTarget / 75);
            break;
          }
          case 'and_gate': {
            const voh = Number(comp.properties.voh ?? 5);
            const vth = Number(comp.properties.threshold ?? 2.5);
            const va = getV(x, nodes.a);
            const vb = getV(x, nodes.b);
            const outV = va >= vth && vb >= vth ? voh : 0;
            stampConductance(A, nodes.a, 0, 1e-7);
            stampConductance(A, nodes.b, 0, 1e-7);
            stampConductance(A, nodes.y, 0, 1 / 50);
            stampCurrentSource(b, 0, nodes.y, outV / 50);
            break;
          }
          case 'ne555': {
            // Internal 5k-5k-5k resistive divider between VCC and GND to CTRL
            stampConductance(A, nodes.vcc, nodes.ctrl, 1 / 5000);
            stampConductance(A, nodes.ctrl, nodes.gnd, 1 / 10000);
            stampConductance(A, nodes.trig, nodes.gnd, 1e-7);
            stampConductance(A, nodes.thres, nodes.gnd, 1e-7);
            stampConductance(A, nodes.reset, nodes.vcc, 1e-6);

            const st = ne555States[comp.id];
            const vVcc = getV(x, nodes.vcc);
            const vGnd = getV(x, nodes.gnd);
            const vOutTarget = st.latchQ ? Math.max(vGnd, vVcc - 1.2) : vGnd + 0.1;
            // Push-pull output stage (30Ω source/sink impedance)
            stampConductance(A, nodes.out, nodes.gnd, 1 / 30);
            stampCurrentSource(b, nodes.gnd, nodes.out, (vOutTarget - vGnd) / 30);
            // Pin 7 Discharge open-collector transistor to GND
            const rDisch = st.latchQ ? 1e8 : 15;
            stampConductance(A, nodes.disch, nodes.gnd, 1 / rDisch);
            break;
          }
        }
      }

      // Stamp independent voltage sources
      for (const vs of vSources) {
        const k = numNodes + vs.branchIndex;
        if (vs.pNode > 0) {
          A[vs.pNode - 1][k] += 1;
          A[k][vs.pNode - 1] += 1;
        }
        if (vs.nNode > 0) {
          A[vs.nNode - 1][k] -= 1;
          A[k][vs.nNode - 1] -= 1;
        }
        if (vs.seriesR > 0) {
          A[k][k] -= vs.seriesR;
        }
        b[k] = vs.evalVoltage(t);
      }

      const xNext = solveLinearSystem(A, b);
      if (!xNext) return null;

      // Damped step update for Newton-Raphson convergence stability
      let maxDiff = 0;
      for (let i = 0; i < dim; i++) {
        const diff = xNext[i] - x[i];
        maxDiff = Math.max(maxDiff, Math.abs(diff));
        if (i < numNodes && Math.abs(diff) > 0.5) {
          x[i] += Math.sign(diff) * 0.5;
        } else {
          x[i] = xNext[i];
        }
      }
      if (maxDiff < 1e-6) {
        return x;
      }
    }
    // Do not report the final iterate as a valid solution when Newton-Raphson
    // has exhausted its iteration budget without meeting the convergence tolerance.
    return null;
  };

  // Initialize reactive element states
  const capStates = new Map<string, CapacitorState>();
  const indStates = new Map<string, InductorEntry>();
  for (const item of compiled) {
    if (item.comp.typeId === 'capacitor' || item.comp.typeId === 'electrolytic_cap') {
      const p1 = item.comp.typeId === 'electrolytic_cap' ? item.nodes.pos : item.nodes.p1;
      const p2 = item.comp.typeId === 'electrolytic_cap' ? item.nodes.neg : item.nodes.p2;
      capStates.set(item.comp.id, {
        compId: item.comp.id,
        pNode: p1,
        nNode: p2,
        capacitance: Math.max(1e-15, Number(item.comp.properties.capacitance ?? 100e-6)),
        prevVoltage: Number(item.comp.properties.initialVoltage ?? 0),
        prevCurrent: 0,
      });
    } else if (item.comp.typeId === 'inductor') {
      indStates.set(item.comp.id, {
        compId: item.comp.id,
        ref: item.comp.ref,
        pNode: item.nodes.p1,
        nNode: item.nodes.p2,
        inductance: Math.max(1e-12, Number(item.comp.properties.inductance ?? 10e-3)),
        seriesR: Math.max(0.01, Number(item.comp.properties.seriesResistance ?? 0.5)),
        prevCurrent: Number(item.comp.properties.initialCurrent ?? 0),
        prevVoltage: 0,
      });
    }
  }

  // Always compute DC Operating Point first
  const dcSol = solveStep(0, null, capStates, indStates, null);
  if (!dcSol) {
    return {
      success: false,
      engine: 'cirvex-mna',
      mode: cfg.mode,
      timestamp: new Date().toISOString(),
      errors: [
        'Simulation failed to converge (singular matrix). Check for shorted voltage sources, missing ground, or open current loops.',
      ],
      warnings: netOut.warnings,
      netlist: netOut.netlist,
      nodeVoltages: {},
      componentOp: {},
      xAxis: [],
      xLabel: cfg.mode === 'ac' ? 'Frequency' : 'Time',
      xUnit: cfg.mode === 'ac' ? 'Hz' : 's',
      waveforms: [],
      solveDurationMs: performance.now() - t0,
    };
  }

  const getNodeV = (sol: number[], nodeIdx: number) => (nodeIdx === 0 ? 0 : sol[nodeIdx - 1] ?? 0);

  // Build DC Operating Point summary
  const nodeVoltages: Record<string, number> = { 'GND (0)': 0 };
  for (const net of netOut.connectivity.nets) {
    const idx = netIdToNodeIdx[net.id];
    if (idx !== undefined) {
      nodeVoltages[net.name] = getNodeV(dcSol, idx);
    }
  }

  const computeComponentOp = (sol: number[]): Record<string, ComponentOperatingPoint> => {
    const map: Record<string, ComponentOperatingPoint> = {};
    for (const item of compiled) {
      const { comp, nodes } = item;
      const pinVoltages: Record<string, number> = {};
      for (const [pinId, nIdx] of Object.entries(nodes)) {
        pinVoltages[pinId] = getNodeV(sol, nIdx);
      }

      let vDrop = 0;
      let current = 0;
      let stateLabel: string | undefined;

      if (comp.typeId === 'resistor' || comp.typeId === 'dc_motor' || comp.typeId === 'buzzer') {
        const va = pinVoltages.p1 ?? pinVoltages.pos ?? 0;
        const vb = pinVoltages.p2 ?? pinVoltages.neg ?? 0;
        const r =
          comp.typeId === 'resistor'
            ? Math.max(1e-4, Number(comp.properties.resistance ?? 1000))
            : comp.typeId === 'dc_motor'
              ? Math.max(0.5, Number(comp.properties.armatureResistance ?? 12))
              : Math.max(8, Number(comp.properties.impedance ?? 400));
        vDrop = va - vb;
        current = vDrop / r;
        if (comp.typeId === 'buzzer') {
          stateLabel = Math.abs(vDrop) >= Number(comp.properties.thresholdVoltage ?? 1.5) ? 'ACTIVE' : 'SILENT';
        } else if (comp.typeId === 'dc_motor') {
          stateLabel = Math.abs(vDrop) >= 0.5 ? `${Math.round((vDrop / Number(comp.properties.ratedVoltage ?? 6)) * 100)}% RPM` : 'STOPPED';
        }
      } else if (comp.typeId === 'spst_switch' || comp.typeId === 'pushbutton') {
        const va = pinVoltages.p1 ?? 0;
        const vb = pinVoltages.p2 ?? 0;
        const r = Boolean(comp.properties.closed) ? 0.01 : 1e8;
        vDrop = va - vb;
        current = vDrop / r;
        stateLabel = Boolean(comp.properties.closed) ? 'CLOSED' : 'OPEN';
      } else if (comp.typeId === 'diode' || comp.typeId === 'zener' || comp.typeId === 'led') {
        const va = pinVoltages.anode ?? 0;
        const vb = pinVoltages.cathode ?? 0;
        vDrop = va - vb;
        const params = getDiodeParams(comp);
        const { id } = evalDiodeIV(vDrop, params.isVal, params.nCoeff, params.bv);
        current = id;
        if (comp.typeId === 'led') {
          stateLabel = current > 0.0005 ? 'LIT' : 'OFF';
        }
      } else if (comp.typeId === 'capacitor' || comp.typeId === 'electrolytic_cap') {
        const va = pinVoltages.p1 ?? pinVoltages.pos ?? 0;
        const vb = pinVoltages.p2 ?? pinVoltages.neg ?? 0;
        vDrop = va - vb;
        current = capStates.get(comp.id)?.prevCurrent ?? 0;
      } else if (comp.typeId === 'inductor') {
        vDrop = (pinVoltages.p1 ?? 0) - (pinVoltages.p2 ?? 0);
        current = indStates.get(comp.id)?.prevCurrent ?? 0;
      } else if (comp.typeId === 'potentiometer') {
        const rTot = Math.max(10, Number(comp.properties.resistance ?? 10000));
        const pct = Math.min(99, Math.max(1, Number(comp.properties.wiperPercent ?? 50))) / 100;
        vDrop = (pinVoltages.p1 ?? 0) - (pinVoltages.p2 ?? 0);
        current = ((pinVoltages.p1 ?? 0) - (pinVoltages.wiper ?? 0)) / (rTot * pct);
      } else if (comp.typeId === 'npn') {
        const vbe = (pinVoltages.base ?? 0) - (pinVoltages.emitter ?? 0);
        const vce = (pinVoltages.collector ?? 0) - (pinVoltages.emitter ?? 0);
        const beta = Math.max(10, Number(comp.properties.beta ?? 150));
        const { id: ib } = evalDiodeIV(vbe, 1e-14, 1.0);
        vDrop = vce;
        current = beta * ib;
        stateLabel = current < 1e-7 ? 'CUTOFF' : vce <= 0.2 ? 'SATURATED' : 'FORWARD ACTIVE';
      } else if (comp.typeId === 'pnp') {
        const veb = (pinVoltages.emitter ?? 0) - (pinVoltages.base ?? 0);
        const vec = (pinVoltages.emitter ?? 0) - (pinVoltages.collector ?? 0);
        const beta = Math.max(10, Number(comp.properties.beta ?? 120));
        const { id: ib } = evalDiodeIV(veb, 1e-14, 1.0);
        vDrop = vec;
        current = beta * ib;
        stateLabel = current < 1e-7 ? 'CUTOFF' : vec <= 0.2 ? 'SATURATED' : 'FORWARD ACTIVE';
      } else {
        const vs = vSources.find((v) => v.compId === comp.id);
        if (vs) {
          vDrop = (pinVoltages.pos ?? pinVoltages.vcc ?? 0) - (pinVoltages.neg ?? 0);
          // MNA branch current flows from + to - inside source; supplied current is -I_branch
          current = -(sol[numNodes + vs.branchIndex] ?? 0);
        }
      }

      map[comp.id] = {
        componentId: comp.id,
        ref: comp.ref,
        typeId: comp.typeId,
        voltageDrop: vDrop,
        current,
        power: Math.abs(vDrop * current),
        pinVoltages,
        stateLabel,
      };
    }
    return map;
  };

  let componentOp = computeComponentOp(dcSol);

  // ================= TRANSIENT ANALYSIS (.tran) =================
  if (cfg.mode === 'tran') {
    const duration = Math.max(1e-6, cfg.tranDuration);
    const maxSamples = 600;
    const rawSteps = Math.max(40, Math.round(duration / Math.max(1e-7, cfg.tranStep)));
    const totalSteps = Math.min(maxSamples, rawSteps);
    const dt = duration / totalSteps;
    const transientWarnings =
      rawSteps > maxSamples
        ? [
            ...netOut.warnings,
            `Requested transient timestep was coarsened to ${dt.toExponential(3)} s to respect the ${maxSamples}-step simulation limit.`,
          ]
        : netOut.warnings;

    // Reset capacitor initial conditions ONLY if explicit IC was specified; otherwise start at 0V for RC charging or DC OP
    for (const st of capStates.values()) {
      const comp = project.components.find((c) => c.id === st.compId);
      const hasExplicitIC = comp && comp.properties.initialVoltage !== undefined && Number(comp.properties.initialVoltage) !== 0;
      if (hasExplicitIC) {
        st.prevVoltage = Number(comp!.properties.initialVoltage);
      } else {
        // Start uncharged (0V) when DC/Pulse step exists so RC charging curves show real transient charge!
        st.prevVoltage = 0;
      }
    }

    const xAxis: number[] = [];
    const nonGroundNets = netOut.connectivity.nets.filter((n) => !n.isGround && n.id !== '0');
    const netTraces: Record<string, number[]> = {};
    for (const net of nonGroundNets) {
      netTraces[net.id] = [];
    }

    // Track currents on resistors, LEDs, sources, capacitors
    const trackedComponents = compiled.filter((c) =>
      ['resistor', 'led', 'diode', 'capacitor', 'electrolytic_cap', 'inductor', 'dc_source', 'battery', 'ac_source', 'pulse_source'].includes(
        c.comp.typeId
      )
    );
    const currentTraces: Record<string, number[]> = {};
    for (const c of trackedComponents) {
      currentTraces[c.comp.id] = [];
    }

    let prevSol: number[] | null = dcSol;
    let lastValidSol: number[] = dcSol;

    for (let step = 0; step <= totalSteps; step++) {
      const t = step * dt;
      const sol = solveStep(t, dt, capStates, indStates, prevSol);
      if (!sol) {
        return {
          success: false,
          engine: 'cirvex-mna',
          mode: 'tran',
          timestamp: new Date().toISOString(),
          errors: [`Transient solver failed to converge at t = ${t.toExponential(3)} s.`],
          warnings: transientWarnings,
          netlist: netOut.netlist,
          nodeVoltages,
          componentOp,
          xAxis,
          xLabel: 'Time',
          xUnit: 's',
          waveforms: [],
          solveDurationMs: performance.now() - t0,
        };
      }
      prevSol = sol;
      lastValidSol = sol;

      xAxis.push(t);

      // Record net voltages
      for (const net of nonGroundNets) {
        const idx = netIdToNodeIdx[net.id];
        netTraces[net.id].push(getNodeV(sol, idx));
      }

      // Update capacitor & inductor states + record component currents
      for (const st of capStates.values()) {
        const vNow = getNodeV(sol, st.pNode) - getNodeV(sol, st.nNode);
        st.prevCurrent = (st.capacitance / dt) * (vNow - st.prevVoltage);
        st.prevVoltage = vNow;
      }
      for (const st of indStates.values()) {
        const vNow = getNodeV(sol, st.pNode) - getNodeV(sol, st.nNode);
        // Keep the stored inductor current consistent with the backward-Euler companion model stamped above.
        st.prevCurrent = (vNow + (st.inductance / dt) * st.prevCurrent) / (st.seriesR + st.inductance / dt);
        st.prevVoltage = vNow;
      }

      for (const item of trackedComponents) {
        const { comp, nodes } = item;
        let iVal = 0;
        if (comp.typeId === 'resistor') {
          iVal = (getNodeV(sol, nodes.p1) - getNodeV(sol, nodes.p2)) / Math.max(1e-4, Number(comp.properties.resistance ?? 1000));
        } else if (comp.typeId === 'capacitor' || comp.typeId === 'electrolytic_cap') {
          iVal = capStates.get(comp.id)?.prevCurrent ?? 0;
        } else if (comp.typeId === 'led' || comp.typeId === 'diode') {
          const params = getDiodeParams(comp);
          iVal = evalDiodeIV(getNodeV(sol, nodes.anode) - getNodeV(sol, nodes.cathode), params.isVal, params.nCoeff, params.bv).id;
        } else if (comp.typeId === 'inductor') {
          iVal = indStates.get(comp.id)?.prevCurrent ?? 0;
        } else {
          const vs = vSources.find((v) => v.compId === comp.id);
          if (vs) iVal = -(sol[numNodes + vs.branchIndex] ?? 0);
        }
        currentTraces[comp.id].push(iVal);
      }
    }

    // Update final instant operating point & node voltages for transient end state
    componentOp = computeComponentOp(lastValidSol);
    for (const net of netOut.connectivity.nets) {
      const idx = netIdToNodeIdx[net.id];
      if (idx !== undefined) {
        nodeVoltages[net.name] = getNodeV(lastValidSol, idx);
      }
    }

    const waveforms: WaveformSeries[] = [
      ...nonGroundNets.map((net) => ({
        id: `V(${net.name})`,
        label: `V(${net.name})`,
        unit: 'V' as const,
        values: netTraces[net.id],
      })),
      ...trackedComponents.map((item) => ({
        id: `I(${item.comp.ref})`,
        label: `I(${item.comp.ref})`,
        unit: 'A' as const,
        values: currentTraces[item.comp.id],
      })),
    ];

    return {
      success: true,
      engine: 'cirvex-mna',
      mode: 'tran',
      timestamp: new Date().toISOString(),
      errors: [],
      warnings: transientWarnings,
      netlist: netOut.netlist,
      nodeVoltages,
      componentOp,
      xAxis,
      xLabel: 'Time',
      xUnit: 's',
      waveforms,
      solveDurationMs: performance.now() - t0,
    };
  }

  // ================= AC SMALL-SIGNAL ANALYSIS (.ac) =================
  if (cfg.mode === 'ac') {
    const fStart = Math.max(0.1, cfg.acStartFreq);
    const fStop = Math.max(fStart * 1.1, cfg.acStopFreq);
    const decades = Math.log10(fStop / fStart);
    const totalPts = Math.min(250, Math.max(10, Math.round(decades * cfg.acPointsPerDecade)));

    const xAxis: number[] = [];
    const nonGroundNets = netOut.connectivity.nets.filter((n) => !n.isGround && n.id !== '0');
    const magTraces: Record<string, number[]> = {};
    const phaseTraces: Record<string, number[]> = {};
    for (const net of nonGroundNets) {
      magTraces[net.id] = [];
      phaseTraces[net.id] = [];
    }

    const dim = numNodes + vSources.length;

    for (let i = 0; i <= totalPts; i++) {
      const freq = fStart * Math.pow(fStop / fStart, i / totalPts);
      const omega = 2 * Math.PI * freq;
      xAxis.push(freq);

      const A: Complex[][] = Array.from({ length: dim }, () =>
        Array.from({ length: dim }, () => ({ re: 0, im: 0 }))
      );
      const b: Complex[] = Array.from({ length: dim }, () => ({ re: 0, im: 0 }));

      const stampC = (aNode: number, bNode: number, y: Complex) => {
        if (aNode > 0) A[aNode - 1][aNode - 1] = cAdd(A[aNode - 1][aNode - 1], y);
        if (bNode > 0) A[bNode - 1][bNode - 1] = cAdd(A[bNode - 1][bNode - 1], y);
        if (aNode > 0 && bNode > 0) {
          A[aNode - 1][bNode - 1] = cSub(A[aNode - 1][bNode - 1], y);
          A[bNode - 1][aNode - 1] = cSub(A[bNode - 1][aNode - 1], y);
        }
      };

      for (let n = 1; n <= numNodes; n++) {
        A[n - 1][n - 1].re += GMIN;
      }

      for (const item of compiled) {
        const { comp, nodes } = item;
        const p = comp.properties;
        if (comp.typeId === 'resistor') {
          stampC(nodes.p1, nodes.p2, { re: 1 / Math.max(1e-4, Number(p.resistance ?? 1000)), im: 0 });
        } else if (comp.typeId === 'capacitor' || comp.typeId === 'electrolytic_cap') {
          const c = Math.max(1e-15, Number(p.capacitance ?? 100e-6));
          const p1 = comp.typeId === 'electrolytic_cap' ? nodes.pos : nodes.p1;
          const p2 = comp.typeId === 'electrolytic_cap' ? nodes.neg : nodes.p2;
          stampC(p1, p2, { re: 0, im: omega * c });
        } else if (comp.typeId === 'inductor') {
          const l = Math.max(1e-12, Number(p.inductance ?? 10e-3));
          const r = Math.max(0.01, Number(p.seriesResistance ?? 0.5));
          const y = cDiv({ re: 1, im: 0 }, { re: r, im: omega * l });
          stampC(nodes.p1, nodes.p2, y);
        } else if (comp.typeId === 'diode' || comp.typeId === 'zener' || comp.typeId === 'led') {
          const params = getDiodeParams(comp);
          const vd = getNodeV(dcSol, nodes.anode) - getNodeV(dcSol, nodes.cathode);
          const { gd } = evalDiodeIV(vd, params.isVal, params.nCoeff, params.bv);
          stampC(nodes.anode, nodes.cathode, { re: gd / (1 + gd * params.rs), im: 0 });
        } else if (comp.typeId === 'dc_motor') {
          stampC(nodes.pos, nodes.neg, { re: 1 / Math.max(0.5, Number(p.armatureResistance ?? 12)), im: 0 });
        } else if (comp.typeId === 'buzzer') {
          stampC(nodes.pos, nodes.neg, { re: 1 / Math.max(8, Number(p.impedance ?? 400)), im: 0 });
        } else if (comp.typeId === 'voltmeter' || comp.typeId === 'multimeter') {
          stampC(nodes.pos, nodes.neg, { re: 1e-7, im: 0 });
        } else if (comp.typeId === 'spst_switch' || comp.typeId === 'pushbutton') {
          stampC(nodes.p1, nodes.p2, { re: 1 / (Boolean(p.closed) ? 0.01 : 1e8), im: 0 });
        }
      }

      for (const vs of vSources) {
        const k = numNodes + vs.branchIndex;
        if (vs.pNode > 0) {
          A[vs.pNode - 1][k].re += 1;
          A[k][vs.pNode - 1].re += 1;
        }
        if (vs.nNode > 0) {
          A[vs.nNode - 1][k].re -= 1;
          A[k][vs.nNode - 1].re -= 1;
        }
        if (vs.seriesR > 0) {
          A[k][k].re -= vs.seriesR;
        }
        b[k] = {
          re: vs.acMag * Math.cos(vs.acPhaseRad),
          im: vs.acMag * Math.sin(vs.acPhaseRad),
        };
      }

      const sol = solveComplexLinearSystem(A, b);
      if (!sol) {
        return {
          success: false,
          engine: 'cirvex-mna',
          mode: 'ac',
          timestamp: new Date().toISOString(),
          errors: [`AC analysis failed to solve the MNA system at ${freq.toExponential(3)} Hz.`],
          warnings: netOut.warnings,
          netlist: netOut.netlist,
          nodeVoltages,
          componentOp,
          xAxis,
          xLabel: 'Frequency',
          xUnit: 'Hz',
          waveforms: [],
          solveDurationMs: performance.now() - t0,
        };
      }

      for (const net of nonGroundNets) {
        const idx = netIdToNodeIdx[net.id];
        const v = idx === 0 ? { re: 0, im: 0 } : sol[idx - 1];
        const mag = cAbs(v);
        const db = 20 * Math.log10(Math.max(1e-12, mag));
        const phase = (Math.atan2(v.im, v.re) * 180) / Math.PI;
        magTraces[net.id].push(db);
        phaseTraces[net.id].push(phase);
      }
    }

    const waveforms: WaveformSeries[] = nonGroundNets.map((net) => ({
      id: `dB(V(${net.name}))`,
      label: `V(${net.name}) Mag`,
      unit: 'dB' as const,
      values: magTraces[net.id],
      phaseValues: phaseTraces[net.id],
    }));

    return {
      success: true,
      engine: 'cirvex-mna',
      mode: 'ac',
      timestamp: new Date().toISOString(),
      errors: [],
      warnings: netOut.warnings,
      netlist: netOut.netlist,
      nodeVoltages,
      componentOp,
      xAxis,
      xLabel: 'Frequency',
      xUnit: 'Hz',
      waveforms,
      solveDurationMs: performance.now() - t0,
    };
  }

  // ================= DC OPERATING POINT (.op) =================
  return {
    success: true,
    engine: 'cirvex-mna',
    mode: 'op',
    timestamp: new Date().toISOString(),
    errors: [],
    warnings: netOut.warnings,
    netlist: netOut.netlist,
    nodeVoltages,
    componentOp,
    xAxis: [],
    xLabel: 'Operating Point',
    xUnit: '',
    waveforms: [],
    solveDurationMs: performance.now() - t0,
  };
}
