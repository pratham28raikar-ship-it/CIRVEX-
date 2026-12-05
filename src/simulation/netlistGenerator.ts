import { getComponentDef } from '../data/componentLibrary';
import { resolveCircuitConnectivity } from '../engine/connectivity';
import { CircuitProject, ConnectivityResult } from '../types/circuit';

export interface NetlistOutput {
  valid: boolean;
  errors: string[];
  warnings: string[];
  netlist: string;
  connectivity: ConnectivityResult;
  nodeMap: Record<string, string>; // netId -> SPICE node name ('0', 'N1', ...)
}

function formatSpiceNum(val: number): string {
  if (val === 0) return '0';
  const abs = Math.abs(val);
  if (abs >= 1e6) return `${(val / 1e6).toPrecision(4)}Meg`;
  if (abs >= 1e3) return `${(val / 1e3).toPrecision(4)}k`;
  if (abs >= 1) return `${val.toPrecision(4)}`;
  if (abs >= 1e-3) return `${(val * 1e3).toPrecision(4)}m`;
  if (abs >= 1e-6) return `${(val * 1e6).toPrecision(4)}u`;
  if (abs >= 1e-9) return `${(val * 1e9).toPrecision(4)}n`;
  return `${(val * 1e12).toPrecision(4)}p`;
}

export function generateSpiceNetlist(
  project: CircuitProject,
  overrideMode?: 'schematic' | 'breadboard'
): NetlistOutput {
  const connectivity = resolveCircuitConnectivity(project, overrideMode);
  const errors: string[] = [];
  const warnings: string[] = [];

  if (project.components.length === 0) {
    errors.push('Circuit is empty. Place components and connect a power source and ground.');
  }

  const hasGround = connectivity.nets.some((n) => n.isGround);
  if (!hasGround && project.components.length > 0) {
    errors.push('Missing Ground (0V) reference. Place a Ground terminal and connect it to the circuit return path.');
  }

  const hasPowerSource = project.components.some((c) =>
    ['dc_source', 'ac_source', 'battery', 'pulse_source', 'signal_generator', 'vcc_terminal'].includes(c.typeId)
  );
  if (!hasPowerSource && project.components.length > 0) {
    errors.push('No power source detected. Add a DC source, Battery, AC source, Pulse source, or VCC terminal.');
  }

  // Build SPICE node name mapping
  const nodeMap: Record<string, string> = {};
  let nodeIdx = 1;
  for (const net of connectivity.nets) {
    if (net.isGround || net.id === '0') {
      nodeMap[net.id] = '0';
    } else {
      nodeMap[net.id] = `n${nodeIdx++}`;
    }
  }

  const getNode = (compId: string, pinId: string, compRef: string, pinName: string): string => {
    const netId = connectivity.pinToNet[`${compId}:${pinId}`];
    if (!netId) {
      warnings.push(`Pin ${compRef}.${pinName} is not connected to any net.`);
      return `nc_${compRef}_${pinName}`;
    }
    return nodeMap[netId] ?? `nc_${compRef}_${pinName}`;
  };

  const lines: string[] = [
    `* CIRVEX SPICE3 Netlist — Project: ${project.name}`,
    `* Topology Source: ${connectivity.sourceMode.toUpperCase()}`,
    `* Generated: ${new Date().toISOString()}`,
    '',
  ];

  const modelsUsed = new Set<string>();
  const externalSubcircuits = new Set<string>();

  for (const comp of project.components) {
    const def = getComponentDef(comp.typeId);
    if (!def) continue;

    if (comp.typeId === 'ground') continue;

    const p = comp.properties;
    const n = (pinId: string) => {
      const pinDef = def.pins.find((x) => x.id === pinId);
      return getNode(comp.id, pinId, comp.ref, pinDef?.name || pinId);
    };

    switch (comp.typeId) {
      case 'resistor': {
        const r = Math.max(1e-4, Number(p.resistance ?? 1000));
        lines.push(`R_${comp.ref} ${n('p1')} ${n('p2')} ${formatSpiceNum(r)}`);
        break;
      }
      case 'capacitor':
      case 'electrolytic_cap': {
        const c = Math.max(1e-15, Number(p.capacitance ?? 100e-6));
        const p1 = comp.typeId === 'electrolytic_cap' ? n('pos') : n('p1');
        const p2 = comp.typeId === 'electrolytic_cap' ? n('neg') : n('p2');
        const ic = Number(p.initialVoltage ?? 0);
        lines.push(`C_${comp.ref} ${p1} ${p2} ${formatSpiceNum(c)}${ic !== 0 ? ` IC=${ic}` : ''}`);
        break;
      }
      case 'inductor': {
        const l = Math.max(1e-12, Number(p.inductance ?? 10e-3));
        lines.push(`L_${comp.ref} ${n('p1')} ${n('p2')} ${formatSpiceNum(l)}`);
        break;
      }
      case 'potentiometer': {
        const rTotal = Math.max(10, Number(p.resistance ?? 10000));
        const pct = Math.min(99, Math.max(1, Number(p.wiperPercent ?? 50))) / 100;
        const r1 = rTotal * pct;
        const r2 = rTotal * (1 - pct);
        lines.push(`R_${comp.ref}_A ${n('p1')} ${n('wiper')} ${formatSpiceNum(r1)}`);
        lines.push(`R_${comp.ref}_B ${n('wiper')} ${n('p2')} ${formatSpiceNum(r2)}`);
        break;
      }
      case 'diode': {
        const model = String(p.model ?? '1N4148');
        modelsUsed.add(`.model ${model} D(Is=2.52n Rs=0.568 N=1.752 Bv=100)`);
        lines.push(`D_${comp.ref} ${n('anode')} ${n('cathode')} ${model}`);
        break;
      }
      case 'zener': {
        const vz = Number(p.zenerVoltage ?? 5.1);
        const mName = `DZ_${comp.ref}`;
        modelsUsed.add(`.model ${mName} D(Is=1n N=1.5 Bv=${vz} Ibv=5m)`);
        lines.push(`D_${comp.ref} ${n('anode')} ${n('cathode')} ${mName}`);
        break;
      }
      case 'led': {
        const color = String(p.color ?? 'red').toUpperCase();
        const vf = Number(p.forwardVoltage ?? 2.0);
        const mName = `LED_${color}`;
        modelsUsed.add(`.model ${mName} D(Is=1e-18 N=${(vf / 0.65).toFixed(2)} Rs=4)`);
        lines.push(`D_${comp.ref} ${n('anode')} ${n('cathode')} ${mName}`);
        break;
      }
      case 'npn': {
        const beta = Number(p.beta ?? 150);
        const mName = `Q_${String(p.model ?? '2N2222')}`;
        modelsUsed.add(`.model ${mName} NPN(Is=1e-14 Bf=${beta} Vaf=100)`);
        lines.push(`Q_${comp.ref} ${n('collector')} ${n('base')} ${n('emitter')} ${mName}`);
        break;
      }
      case 'pnp': {
        const beta = Number(p.beta ?? 120);
        const mName = `Q_${String(p.model ?? '2N3906')}`;
        modelsUsed.add(`.model ${mName} PNP(Is=1e-14 Bf=${beta} Vaf=100)`);
        lines.push(`Q_${comp.ref} ${n('collector')} ${n('base')} ${n('emitter')} ${mName}`);
        break;
      }
      case 'nmos': {
        const vth = Number(p.vth ?? 2.0);
        const kp = Number(p.kp ?? 0.15);
        const mName = `M_${String(p.model ?? '2N7000')}`;
        modelsUsed.add(`.model ${mName} NMOS(Vto=${vth} Kp=${kp})`);
        lines.push(`M_${comp.ref} ${n('drain')} ${n('gate')} ${n('source')} ${n('source')} ${mName}`);
        break;
      }
      case 'dc_source':
      case 'battery': {
        const v = Number(p.voltage ?? 5);
        lines.push(`V_${comp.ref} ${n('pos')} ${n('neg')} DC ${v}`);
        break;
      }
      case 'vcc_terminal': {
        const v = Number(p.voltage ?? 5);
        lines.push(`V_${comp.ref} ${n('vcc')} 0 DC ${v}`);
        break;
      }
      case 'ac_source': {
        const amp = Number(p.amplitude ?? 5);
        const freq = Number(p.frequency ?? 500);
        const dc = Number(p.dcOffset ?? 0);
        const phase = Number(p.phase ?? 0);
        const acMag = Number(p.acMagnitude ?? 1);
        lines.push(
          `V_${comp.ref} ${n('pos')} ${n('neg')} DC ${dc} AC ${acMag} SINE(${dc} ${amp} ${freq} 0 0 ${phase})`
        );
        break;
      }
      case 'pulse_source': {
        const v1 = Number(p.vInitial ?? 0);
        const v2 = Number(p.vPeak ?? 5);
        const td = Number(p.delay ?? 0);
        const tr = Number(p.riseTime ?? 1e-6);
        const tf = Number(p.fallTime ?? 1e-6);
        const pw = Number(p.pulseWidth ?? 0.005);
        const per = Number(p.period ?? 0.01);
        lines.push(`V_${comp.ref} ${n('pos')} ${n('neg')} PULSE(${v1} ${v2} ${td} ${tr} ${tf} ${pw} ${per})`);
        break;
      }
      case 'signal_generator': {
        const amp = Number(p.amplitude ?? 5);
        const freq = Number(p.frequency ?? 1000);
        const dc = Number(p.dcOffset ?? 0);
        lines.push(`V_${comp.ref} ${n('pos')} ${n('neg')} DC ${dc} AC 1 SINE(${dc} ${amp} ${freq})`);
        break;
      }
      case 'spst_switch':
      case 'pushbutton': {
        const r = Boolean(p.closed) ? 0.01 : 1e8;
        lines.push(`R_${comp.ref} ${n('p1')} ${n('p2')} ${r}`);
        break;
      }
      case 'spdt_switch': {
        const pos = String(p.position ?? 'A');
        lines.push(`R_${comp.ref}_A ${n('com')} ${n('no')} ${pos === 'A' ? 0.01 : 1e8}`);
        lines.push(`R_${comp.ref}_B ${n('com')} ${n('nc')} ${pos === 'B' ? 0.01 : 1e8}`);
        break;
      }
      case 'ne555': {
        externalSubcircuits.add('NE555');
        lines.push(
          `X_${comp.ref} ${n('gnd')} ${n('trig')} ${n('out')} ${n('reset')} ${n('ctrl')} ${n('thres')} ${n('disch')} ${n('vcc')} NE555`
        );
        break;
      }
      case 'opamp': {
        externalSubcircuits.add('LM741');
        lines.push(`X_${comp.ref} ${n('in_p')} ${n('in_n')} ${n('vcc')} ${n('vee')} ${n('out')} LM741`);
        break;
      }
      case 'and_gate': {
        externalSubcircuits.add('AND2');
        lines.push(`X_${comp.ref} ${n('a')} ${n('b')} ${n('y')} AND2`);
        break;
      }
      case 'dc_motor': {
        const r = Math.max(0.5, Number(p.armatureResistance ?? 12));
        lines.push(`R_${comp.ref} ${n('pos')} ${n('neg')} ${r}`);
        break;
      }
      case 'buzzer': {
        const r = Math.max(8, Number(p.impedance ?? 400));
        lines.push(`R_${comp.ref} ${n('pos')} ${n('neg')} ${r}`);
        break;
      }
      case 'seven_segment': {
        for (const seg of ['a', 'b', 'c', 'd', 'e', 'f', 'g']) {
          lines.push(`D_${comp.ref}_${seg.toUpperCase()} ${n(seg)} ${n('com')} LED_RED`);
        }
        modelsUsed.add(`.model LED_RED D(Is=1e-18 N=3.08 Rs=4)`);
        break;
      }
      case 'voltmeter':
      case 'multimeter': {
        lines.push(`R_${comp.ref} ${n('pos')} ${n('neg')} 10Meg`);
        break;
      }
      case 'ammeter': {
        lines.push(`V_${comp.ref} ${n('pos')} ${n('neg')} DC 0`);
        break;
      }
      case 'oscilloscope': {
        lines.push(`R_${comp.ref}_CH1 ${n('ch1')} ${n('gnd')} 10Meg`);
        lines.push(`R_${comp.ref}_CH2 ${n('ch2')} ${n('gnd')} 10Meg`);
        break;
      }
    }
  }

  if (externalSubcircuits.size > 0) {
    const names = [...externalSubcircuits].sort();
    const warning = `External subcircuit definitions required but not bundled: ${names.join(', ')}. Add matching .SUBCKT definitions or .include files before running this netlist in an external SPICE simulator.`;
    warnings.push(warning);
    lines.push('* EXPORT WARNING: This netlist references external subcircuits not included below.');
    lines.push(`* Required definitions: ${names.join(', ')}`);
    lines.push('* Supply the corresponding .SUBCKT definitions or .include files before external simulation.');
    lines.push('');
  }

  if (modelsUsed.size > 0) {
    lines.push('');
    for (const m of modelsUsed) lines.push(m);
  }

  lines.push('');
  const cfg = project.simulationConfig;
  if (cfg.mode === 'op') {
    lines.push('.op');
  } else if (cfg.mode === 'tran') {
    lines.push(`.tran ${formatSpiceNum(cfg.tranStep)} ${formatSpiceNum(cfg.tranDuration)}`);
  } else {
    lines.push(`.ac dec ${cfg.acPointsPerDecade} ${cfg.acStartFreq} ${cfg.acStopFreq}`);
  }
  lines.push('.end');

  // Check if at least one component has valid closed circuit connections
  if (connectivity.diagnostics.length > 0) {
    for (const d of connectivity.diagnostics) {
      warnings.push(d);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    netlist: lines.join('\n'),
    connectivity,
    nodeMap,
  };
}
