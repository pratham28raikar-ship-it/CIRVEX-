import { CircuitProject } from '../types/circuit';

const DEFAULT_PREFS = {
  activeMode: 'schematic' as const,
  gridSnap: true,
  showGrid: true,
  showPinNames: true,
  showProbeValues: true,
  wireColor: '#15803d',
};

export function createBlankProject(name = 'Untitled Circuit', description = 'New CIRVEX project'): CircuitProject {
  const now = new Date().toISOString();
  return {
    schemaVersion: '1.0.0',
    id: `proj_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name,
    description,
    createdAt: now,
    updatedAt: now,
    components: [],
    schematicWires: [],
    schematicJunctions: [],
    schematicNetLabels: [],
    breadboardWires: [],
    simulationConfig: {
      mode: 'tran',
      tranDuration: 0.01,
      tranStep: 0.0001,
      acStartFreq: 10,
      acStopFreq: 100000,
      acPointsPerDecade: 20,
      temperature: 27,
    },
    preferences: { ...DEFAULT_PREFS },
    activeTopology: 'schematic',
  };
}

export const CIRCUIT_TEMPLATES: CircuitProject[] = [
  // TEST 1: DC Source + Resistor + Ground
  {
    schemaVersion: '1.0.0',
    id: 'tpl_dc_resistor',
    name: '01. DC Source & Load Resistor',
    description: 'Fundamental Ohm’s law DC circuit: 5V source driving a 1kΩ resistor (I = 5.00mA).',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    components: [
      {
        id: 'c_v1',
        typeId: 'dc_source',
        ref: 'V1',
        properties: { voltage: 5, seriesResistance: 0 },
        schematic: { x: 240, y: 240, rotation: 0, mirror: false },
        breadboard: { x: 140, y: 40, rotation: 0, pinHoles: { pos: 'TP_2', neg: 'TN_2' }, offBoard: true },
      },
      {
        id: 'c_r1',
        typeId: 'resistor',
        ref: 'R1',
        properties: { resistance: 1000, tolerance: '5%', powerRating: 0.25 },
        schematic: { x: 400, y: 240, rotation: 90, mirror: false },
        breadboard: { x: 0, y: 0, rotation: 0, pinHoles: { p1: 'E12', p2: 'E18' } },
      },
      {
        id: 'c_gnd',
        typeId: 'ground',
        ref: 'GND1',
        properties: { netName: '0' },
        schematic: { x: 320, y: 340, rotation: 0, mirror: false },
        breadboard: { x: 80, y: 40, rotation: 0, pinHoles: { gnd: 'TN_1' }, offBoard: true },
      },
    ],
    schematicWires: [
      { id: 'w1', points: [{ x: 240, y: 200 }, { x: 400, y: 200 }], netLabel: 'VIN' },
      { id: 'w2', points: [{ x: 240, y: 280 }, { x: 240, y: 320 }, { x: 400, y: 320 }, { x: 400, y: 280 }] },
    ],
    schematicJunctions: [{ id: 'j1', x: 320, y: 320 }],
    schematicNetLabels: [{ id: 'nl1', name: 'VIN', x: 320, y: 200 }],
    breadboardWires: [
      { id: 'bw1', fromHole: 'TP_6', toHole: 'A12', color: '#dc2626' },
      { id: 'bw2', fromHole: 'A18', toHole: 'TN_12', color: '#1e293b' },
    ],
    simulationConfig: {
      mode: 'op',
      tranDuration: 0.01,
      tranStep: 0.0001,
      acStartFreq: 10,
      acStopFreq: 100000,
      acPointsPerDecade: 20,
      temperature: 27,
    },
    preferences: { ...DEFAULT_PREFS },
    activeTopology: 'schematic',
  },

  // TEST 2: DC Source + Resistor + LED + Ground
  {
    schemaVersion: '1.0.0',
    id: 'tpl_dc_led',
    name: '02. LED Current-Limiting Circuit',
    description: '5V DC source with 220Ω series current-limiting resistor driving a Red LED (Vf ≈ 2.0V, If ≈ 13.6mA).',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    components: [
      {
        id: 'c_v1',
        typeId: 'dc_source',
        ref: 'V1',
        properties: { voltage: 5, seriesResistance: 0 },
        schematic: { x: 220, y: 240, rotation: 0, mirror: false },
        breadboard: { x: 140, y: 40, rotation: 0, pinHoles: { pos: 'TP_2', neg: 'TN_2' }, offBoard: true },
      },
      {
        id: 'c_r1',
        typeId: 'resistor',
        ref: 'R1',
        properties: { resistance: 220, tolerance: '5%', powerRating: 0.25 },
        schematic: { x: 320, y: 180, rotation: 0, mirror: false },
        breadboard: { x: 0, y: 0, rotation: 0, pinHoles: { p1: 'E12', p2: 'E18' } },
      },
      {
        id: 'c_d1',
        typeId: 'led',
        ref: 'D1',
        properties: { color: 'red', forwardVoltage: 2.0, ratedCurrent: 0.02 },
        schematic: { x: 420, y: 240, rotation: 90, mirror: false },
        breadboard: { x: 0, y: 0, rotation: 0, pinHoles: { anode: 'D18', cathode: 'D21' } },
      },
      {
        id: 'c_gnd',
        typeId: 'ground',
        ref: 'GND1',
        properties: { netName: '0' },
        schematic: { x: 320, y: 340, rotation: 0, mirror: false },
        breadboard: { x: 80, y: 40, rotation: 0, pinHoles: { gnd: 'TN_1' }, offBoard: true },
      },
    ],
    schematicWires: [
      { id: 'w1', points: [{ x: 220, y: 200 }, { x: 220, y: 180 }, { x: 280, y: 180 }] },
      { id: 'w2', points: [{ x: 360, y: 180 }, { x: 420, y: 180 }, { x: 420, y: 200 }], netLabel: 'ANODE' },
      { id: 'w3', points: [{ x: 220, y: 280 }, { x: 220, y: 320 }, { x: 420, y: 320 }, { x: 420, y: 280 }] },
    ],
    schematicJunctions: [{ id: 'j1', x: 320, y: 320 }],
    schematicNetLabels: [{ id: 'nl1', name: 'ANODE', x: 400, y: 180 }],
    breadboardWires: [
      { id: 'bw1', fromHole: 'TP_6', toHole: 'A12', color: '#dc2626' },
      { id: 'bw2', fromHole: 'A21', toHole: 'TN_15', color: '#1e293b' },
    ],
    simulationConfig: {
      mode: 'op',
      tranDuration: 0.01,
      tranStep: 0.0001,
      acStartFreq: 10,
      acStopFreq: 100000,
      acPointsPerDecade: 20,
      temperature: 27,
    },
    preferences: { ...DEFAULT_PREFS },
    activeTopology: 'schematic',
  },

  // TEST 3: Two Resistors in Series (Voltage Divider)
  {
    schemaVersion: '1.0.0',
    id: 'tpl_series_divider',
    name: '03. Resistive Voltage Divider',
    description: '10V source across R1 (1kΩ) and R2 (1kΩ) in series yielding Vout = 5.00V.',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    components: [
      {
        id: 'c_v1',
        typeId: 'dc_source',
        ref: 'V1',
        properties: { voltage: 10, seriesResistance: 0 },
        schematic: { x: 220, y: 240, rotation: 0, mirror: false },
        breadboard: { x: 140, y: 40, rotation: 0, pinHoles: { pos: 'TP_2', neg: 'TN_2' }, offBoard: true },
      },
      {
        id: 'c_r1',
        typeId: 'resistor',
        ref: 'R1',
        properties: { resistance: 1000, tolerance: '1%', powerRating: 0.25 },
        schematic: { x: 340, y: 180, rotation: 0, mirror: false },
        breadboard: { x: 0, y: 0, rotation: 0, pinHoles: { p1: 'E10', p2: 'E16' } },
      },
      {
        id: 'c_r2',
        typeId: 'resistor',
        ref: 'R2',
        properties: { resistance: 1000, tolerance: '1%', powerRating: 0.25 },
        schematic: { x: 420, y: 240, rotation: 90, mirror: false },
        breadboard: { x: 0, y: 0, rotation: 0, pinHoles: { p1: 'D16', p2: 'D22' } },
      },
      {
        id: 'c_gnd',
        typeId: 'ground',
        ref: 'GND1',
        properties: { netName: '0' },
        schematic: { x: 320, y: 340, rotation: 0, mirror: false },
        breadboard: { x: 80, y: 40, rotation: 0, pinHoles: { gnd: 'TN_1' }, offBoard: true },
      },
    ],
    schematicWires: [
      { id: 'w1', points: [{ x: 220, y: 200 }, { x: 220, y: 180 }, { x: 300, y: 180 }], netLabel: 'VIN' },
      { id: 'w2', points: [{ x: 380, y: 180 }, { x: 420, y: 180 }, { x: 420, y: 200 }], netLabel: 'VOUT' },
      { id: 'w3', points: [{ x: 220, y: 280 }, { x: 220, y: 320 }, { x: 420, y: 320 }, { x: 420, y: 280 }] },
    ],
    schematicJunctions: [{ id: 'j1', x: 320, y: 320 }],
    schematicNetLabels: [{ id: 'nl1', name: 'VOUT', x: 420, y: 180 }],
    breadboardWires: [
      { id: 'bw1', fromHole: 'TP_5', toHole: 'A10', color: '#dc2626' },
      { id: 'bw2', fromHole: 'A22', toHole: 'TN_16', color: '#1e293b' },
    ],
    simulationConfig: {
      mode: 'op',
      tranDuration: 0.01,
      tranStep: 0.0001,
      acStartFreq: 10,
      acStopFreq: 100000,
      acPointsPerDecade: 20,
      temperature: 27,
    },
    preferences: { ...DEFAULT_PREFS },
    activeTopology: 'schematic',
  },

  // TEST 4: Two Resistors in Parallel
  {
    schemaVersion: '1.0.0',
    id: 'tpl_parallel_resistors',
    name: '04. Parallel Resistor Network',
    description: '10V DC source driving 1kΩ and 1kΩ in parallel (Req = 500Ω, Itotal = 20.00mA).',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    components: [
      {
        id: 'c_v1',
        typeId: 'dc_source',
        ref: 'V1',
        properties: { voltage: 10, seriesResistance: 0 },
        schematic: { x: 220, y: 240, rotation: 0, mirror: false },
        breadboard: { x: 140, y: 40, rotation: 0, pinHoles: { pos: 'TP_2', neg: 'TN_2' }, offBoard: true },
      },
      {
        id: 'c_r1',
        typeId: 'resistor',
        ref: 'R1',
        properties: { resistance: 1000, tolerance: '5%', powerRating: 0.25 },
        schematic: { x: 340, y: 240, rotation: 90, mirror: false },
        breadboard: { x: 0, y: 0, rotation: 0, pinHoles: { p1: 'E12', p2: 'E18' } },
      },
      {
        id: 'c_r2',
        typeId: 'resistor',
        ref: 'R2',
        properties: { resistance: 1000, tolerance: '5%', powerRating: 0.25 },
        schematic: { x: 440, y: 240, rotation: 90, mirror: false },
        breadboard: { x: 0, y: 0, rotation: 0, pinHoles: { p1: 'C12', p2: 'C18' } },
      },
      {
        id: 'c_gnd',
        typeId: 'ground',
        ref: 'GND1',
        properties: { netName: '0' },
        schematic: { x: 280, y: 340, rotation: 0, mirror: false },
        breadboard: { x: 80, y: 40, rotation: 0, pinHoles: { gnd: 'TN_1' }, offBoard: true },
      },
    ],
    schematicWires: [
      { id: 'w1', points: [{ x: 220, y: 200 }, { x: 440, y: 200 }], netLabel: 'VBUS' },
      { id: 'w2', points: [{ x: 220, y: 280 }, { x: 220, y: 320 }, { x: 440, y: 320 }, { x: 440, y: 280 }] },
      { id: 'w3', points: [{ x: 340, y: 280 }, { x: 340, y: 320 }] },
    ],
    schematicJunctions: [
      { id: 'j1', x: 340, y: 200 },
      { id: 'j2', x: 340, y: 320 },
      { id: 'j3', x: 280, y: 320 },
    ],
    schematicNetLabels: [],
    breadboardWires: [
      { id: 'bw1', fromHole: 'TP_6', toHole: 'A12', color: '#dc2626' },
      { id: 'bw2', fromHole: 'A18', toHole: 'TN_12', color: '#1e293b' },
    ],
    simulationConfig: {
      mode: 'op',
      tranDuration: 0.01,
      tranStep: 0.0001,
      acStartFreq: 10,
      acStopFreq: 100000,
      acPointsPerDecade: 20,
      temperature: 27,
    },
    preferences: { ...DEFAULT_PREFS },
    activeTopology: 'schematic',
  },

  // TEST 5: RC Charging Circuit (Transient)
  {
    schemaVersion: '1.0.0',
    id: 'tpl_rc_charging',
    name: '05. RC Charging Transient Circuit',
    description: '5V step charging C1 (10µF) through R1 (1kΩ). Time constant τ = R·C = 10ms.',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    components: [
      {
        id: 'c_v1',
        typeId: 'dc_source',
        ref: 'V1',
        properties: { voltage: 5, seriesResistance: 0 },
        schematic: { x: 220, y: 240, rotation: 0, mirror: false },
        breadboard: { x: 140, y: 40, rotation: 0, pinHoles: { pos: 'TP_2', neg: 'TN_2' }, offBoard: true },
      },
      {
        id: 'c_r1',
        typeId: 'resistor',
        ref: 'R1',
        properties: { resistance: 1000, tolerance: '5%', powerRating: 0.25 },
        schematic: { x: 340, y: 180, rotation: 0, mirror: false },
        breadboard: { x: 0, y: 0, rotation: 0, pinHoles: { p1: 'E12', p2: 'E18' } },
      },
      {
        id: 'c_c1',
        typeId: 'capacitor',
        ref: 'C1',
        properties: { capacitance: 10e-6, voltageRating: 50, initialVoltage: 0 },
        schematic: { x: 440, y: 240, rotation: 90, mirror: false },
        breadboard: { x: 0, y: 0, rotation: 0, pinHoles: { p1: 'D18', p2: 'D21' } },
      },
      {
        id: 'c_gnd',
        typeId: 'ground',
        ref: 'GND1',
        properties: { netName: '0' },
        schematic: { x: 320, y: 340, rotation: 0, mirror: false },
        breadboard: { x: 80, y: 40, rotation: 0, pinHoles: { gnd: 'TN_1' }, offBoard: true },
      },
    ],
    schematicWires: [
      { id: 'w1', points: [{ x: 220, y: 200 }, { x: 220, y: 180 }, { x: 300, y: 180 }], netLabel: 'VIN' },
      { id: 'w2', points: [{ x: 380, y: 180 }, { x: 440, y: 180 }, { x: 440, y: 200 }], netLabel: 'VCAP' },
      { id: 'w3', points: [{ x: 220, y: 280 }, { x: 220, y: 320 }, { x: 440, y: 320 }, { x: 440, y: 280 }] },
    ],
    schematicJunctions: [{ id: 'j1', x: 320, y: 320 }],
    schematicNetLabels: [{ id: 'nl1', name: 'VCAP', x: 440, y: 180 }],
    breadboardWires: [
      { id: 'bw1', fromHole: 'TP_6', toHole: 'A12', color: '#dc2626' },
      { id: 'bw2', fromHole: 'A21', toHole: 'TN_15', color: '#1e293b' },
    ],
    simulationConfig: {
      mode: 'tran',
      tranDuration: 0.05,
      tranStep: 0.0002,
      acStartFreq: 1,
      acStopFreq: 10000,
      acPointsPerDecade: 20,
      temperature: 27,
    },
    preferences: { ...DEFAULT_PREFS },
    activeTopology: 'schematic',
  },

  // TEST 6: AC Source + Voltage Divider (LTspice Reference 3 Style!)
  {
    schemaVersion: '1.0.0',
    id: 'tpl_ac_divider',
    name: '06. AC Sine Voltage Divider (500Hz)',
    description: '2V peak 500Hz sinusoidal source through R1 (50Ω) and R2 (50Ω) producing a 1V peak output sine wave.',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    components: [
      {
        id: 'c_v1',
        typeId: 'ac_source',
        ref: 'V1',
        properties: { amplitude: 2, frequency: 500, dcOffset: 0, phase: 0, acMagnitude: 1 },
        schematic: { x: 240, y: 240, rotation: 0, mirror: false },
        breadboard: { x: 140, y: 40, rotation: 0, pinHoles: { pos: 'TP_2', neg: 'TN_2' }, offBoard: true },
      },
      {
        id: 'c_r1',
        typeId: 'resistor',
        ref: 'R1',
        properties: { resistance: 50, tolerance: '1%', powerRating: 0.25 },
        schematic: { x: 340, y: 180, rotation: 0, mirror: false },
        breadboard: { x: 0, y: 0, rotation: 0, pinHoles: { p1: 'E10', p2: 'E16' } },
      },
      {
        id: 'c_r2',
        typeId: 'resistor',
        ref: 'R2',
        properties: { resistance: 50, tolerance: '1%', powerRating: 0.25 },
        schematic: { x: 440, y: 240, rotation: 90, mirror: false },
        breadboard: { x: 0, y: 0, rotation: 0, pinHoles: { p1: 'D16', p2: 'D22' } },
      },
      {
        id: 'c_gnd',
        typeId: 'ground',
        ref: 'GND1',
        properties: { netName: '0' },
        schematic: { x: 240, y: 340, rotation: 0, mirror: false },
        breadboard: { x: 80, y: 40, rotation: 0, pinHoles: { gnd: 'TN_1' }, offBoard: true },
      },
    ],
    schematicWires: [
      { id: 'w1', points: [{ x: 240, y: 200 }, { x: 240, y: 180 }, { x: 300, y: 180 }], netLabel: 'VIN' },
      { id: 'w2', points: [{ x: 380, y: 180 }, { x: 440, y: 180 }, { x: 440, y: 200 }], netLabel: 'OUTPUT' },
      { id: 'w3', points: [{ x: 240, y: 280 }, { x: 240, y: 320 }, { x: 440, y: 320 }, { x: 440, y: 280 }] },
    ],
    schematicJunctions: [{ id: 'j1', x: 240, y: 320 }],
    schematicNetLabels: [
      { id: 'nl1', name: 'VIN', x: 240, y: 180 },
      { id: 'nl2', name: 'OUTPUT', x: 440, y: 180 },
    ],
    breadboardWires: [
      { id: 'bw1', fromHole: 'TP_5', toHole: 'A10', color: '#dc2626' },
      { id: 'bw2', fromHole: 'A22', toHole: 'TN_16', color: '#1e293b' },
    ],
    simulationConfig: {
      mode: 'tran',
      tranDuration: 0.01,
      tranStep: 0.00005,
      acStartFreq: 10,
      acStopFreq: 100000,
      acPointsPerDecade: 20,
      temperature: 27,
    },
    preferences: { ...DEFAULT_PREFS },
    activeTopology: 'schematic',
  },

  // TEST 7: NE555 Astable Oscillator Circuit
  {
    schemaVersion: '1.0.0',
    id: 'tpl_ne555_astable',
    name: '07. NE555 Astable Oscillator',
    description: 'Classic 555 timer astable multivibrator (R1=1kΩ, R2=10kΩ, C1=1µF, f ≈ 68Hz) driving an output LED.',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    components: [
      {
        id: 'c_v1',
        typeId: 'dc_source',
        ref: 'V1',
        properties: { voltage: 5, seriesResistance: 0 },
        schematic: { x: 140, y: 260, rotation: 0, mirror: false },
        breadboard: { x: 140, y: 40, rotation: 0, pinHoles: { pos: 'TP_2', neg: 'TN_2' }, offBoard: true },
      },
      {
        id: 'c_u1',
        typeId: 'ne555',
        ref: 'U1',
        properties: { model: 'NE555P' },
        schematic: { x: 380, y: 260, rotation: 0, mirror: false },
        breadboard: {
          x: 0,
          y: 0,
          rotation: 0,
          pinHoles: {
            gnd: 'F25',
            trig: 'F26',
            out: 'F27',
            reset: 'F28',
            ctrl: 'E28',
            thres: 'E27',
            disch: 'E26',
            vcc: 'E25',
          },
        },
      },
      {
        id: 'c_r1',
        typeId: 'resistor',
        ref: 'R1',
        properties: { resistance: 1000, tolerance: '5%', powerRating: 0.25 },
        schematic: { x: 500, y: 180, rotation: 90, mirror: false },
        breadboard: { x: 0, y: 0, rotation: 0, pinHoles: { p1: 'B20', p2: 'B26' } },
      },
      {
        id: 'c_r2',
        typeId: 'resistor',
        ref: 'R2',
        properties: { resistance: 10000, tolerance: '5%', powerRating: 0.25 },
        schematic: { x: 240, y: 200, rotation: 90, mirror: false },
        breadboard: { x: 0, y: 0, rotation: 0, pinHoles: { p1: 'C26', p2: 'C32' } },
      },
      {
        id: 'c_c1',
        typeId: 'capacitor',
        ref: 'C1',
        properties: { capacitance: 1e-6, voltageRating: 50, initialVoltage: 0 },
        schematic: { x: 240, y: 320, rotation: 90, mirror: false },
        breadboard: { x: 0, y: 0, rotation: 0, pinHoles: { p1: 'H32', p2: 'H36' } },
      },
      {
        id: 'c_r3',
        typeId: 'resistor',
        ref: 'R3',
        properties: { resistance: 330, tolerance: '5%', powerRating: 0.25 },
        schematic: { x: 520, y: 240, rotation: 0, mirror: false },
        breadboard: { x: 0, y: 0, rotation: 0, pinHoles: { p1: 'I27', p2: 'I34' } },
      },
      {
        id: 'c_d1',
        typeId: 'led',
        ref: 'D1',
        properties: { color: 'green', forwardVoltage: 2.2, ratedCurrent: 0.02 },
        schematic: { x: 600, y: 300, rotation: 90, mirror: false },
        breadboard: { x: 0, y: 0, rotation: 0, pinHoles: { anode: 'J34', cathode: 'J38' } },
      },
      {
        id: 'c_gnd',
        typeId: 'ground',
        ref: 'GND1',
        properties: { netName: '0' },
        schematic: { x: 380, y: 400, rotation: 0, mirror: false },
        breadboard: { x: 80, y: 40, rotation: 0, pinHoles: { gnd: 'TN_1' }, offBoard: true },
      },
    ],
    schematicWires: [
      // VCC bus at y=120
      { id: 'w1', points: [{ x: 140, y: 220 }, { x: 140, y: 120 }, { x: 500, y: 120 }, { x: 500, y: 140 }], netLabel: 'VCC' },
      { id: 'w2', points: [{ x: 360, y: 200 }, { x: 360, y: 120 }] },
      { id: 'w3', points: [{ x: 400, y: 200 }, { x: 400, y: 120 }] },
      // Discharge node (R1.p2 -> U1.disch -> R2.p1)
      { id: 'w4', points: [{ x: 500, y: 220 }, { x: 500, y: 280 }, { x: 440, y: 280 }] },
      { id: 'w5', points: [{ x: 240, y: 160 }, { x: 240, y: 140 }, { x: 500, y: 140 }] },
      // Wait: fix R2.p1 wire! R1.p2 is at (500,220), R2.p1 is at (240,160), U1.disch is at (440,280).
      // Let's keep w5 from R2.p1 (240,160) to (460,160) -> (460,280) -> (440,280) without touching VCC!
      // Timing node (R2.p2=240,240 -> C1.p1=240,280 -> TRIG=320,240 -> THRES=320,260)
      { id: 'w6', points: [{ x: 240, y: 240 }, { x: 240, y: 280 }] },
      { id: 'w7', points: [{ x: 240, y: 240 }, { x: 320, y: 240 }] },
      { id: 'w8', points: [{ x: 240, y: 260 }, { x: 320, y: 260 }] },
      // Output node (U1.out=440,240 -> R3.p1=480,240 -> R3.p2=560,240 -> D1.anode=600,260)
      { id: 'w9', points: [{ x: 440, y: 240 }, { x: 480, y: 240 }], netLabel: 'OUT' },
      { id: 'w10', points: [{ x: 560, y: 240 }, { x: 600, y: 240 }, { x: 600, y: 260 }] },
      // GND bus at y=380
      { id: 'w11', points: [{ x: 140, y: 300 }, { x: 140, y: 380 }, { x: 600, y: 380 }, { x: 600, y: 340 }] },
      { id: 'w12', points: [{ x: 240, y: 360 }, { x: 240, y: 380 }] },
      { id: 'w13', points: [{ x: 380, y: 320 }, { x: 380, y: 380 }] },
    ],
    schematicJunctions: [
      { id: 'j1', x: 360, y: 120 },
      { id: 'j2', x: 400, y: 120 },
      { id: 'j3', x: 240, y: 260 },
      { id: 'j4', x: 240, y: 380 },
      { id: 'j5', x: 380, y: 380 },
      { id: 'j6', x: 500, y: 280 },
    ],
    schematicNetLabels: [
      { id: 'nl1', name: 'VCC', x: 200, y: 120 },
      { id: 'nl2', name: 'OUT', x: 460, y: 240 },
    ],
    breadboardWires: [
      { id: 'bw1', fromHole: 'TP_15', toHole: 'A25', color: '#dc2626' },
      { id: 'bw2', fromHole: 'TP_16', toHole: 'A20', color: '#dc2626' },
      { id: 'bw3', fromHole: 'G28', toHole: 'TP_18', color: '#dc2626' },
      { id: 'bw4', fromHole: 'G25', toHole: 'TN_18', color: '#1e293b' },
      { id: 'bw5', fromHole: 'B27', toHole: 'G26', color: '#2563eb' },
      { id: 'bw6', fromHole: 'A32', toHole: 'F32', color: '#16a34a' },
      { id: 'bw7', fromHole: 'D27', toHole: 'D32', color: '#16a34a' },
      { id: 'bw8', fromHole: 'J36', toHole: 'TN_22', color: '#1e293b' },
      { id: 'bw9', fromHole: 'G38', toHole: 'TN_24', color: '#1e293b' },
    ],
    simulationConfig: {
      mode: 'tran',
      tranDuration: 0.05,
      tranStep: 0.0002,
      acStartFreq: 10,
      acStopFreq: 100000,
      acPointsPerDecade: 20,
      temperature: 27,
    },
    preferences: { ...DEFAULT_PREFS },
    activeTopology: 'schematic',
  },
];

// Fix wire w5 in NE555 template so R1.p2 connects cleanly to R2.p1 without touching w1 (VCC bus)
const ne555Tpl = CIRCUIT_TEMPLATES.find((t) => t.id === 'tpl_ne555_astable');
if (ne555Tpl) {
  const w5 = ne555Tpl.schematicWires.find((w) => w.id === 'w5');
  if (w5) {
    w5.points = [
      { x: 240, y: 160 },
      { x: 460, y: 160 },
      { x: 460, y: 280 },
    ];
  }
  ne555Tpl.schematicJunctions.push({ id: 'j7', x: 460, y: 280 });
  // Also make sure w4 connects to (440, 280) and j6/j7 are on that line
  ne555Tpl.schematicJunctions = ne555Tpl.schematicJunctions.filter((j) => j.id !== 'j6');
}
