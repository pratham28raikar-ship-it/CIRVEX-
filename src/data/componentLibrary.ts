import { ComponentCategory, ComponentDefinition } from '../types/circuit';

export const CATEGORY_LABELS: Record<ComponentCategory | 'all', string> = {
  all: 'All Components',
  passive: 'Passive Components',
  semiconductor: 'Semiconductors',
  power: 'Power Sources',
  switches: 'Switches & Relays',
  ic: 'Integrated Circuits',
  output: 'Output Devices',
  instruments: 'Virtual Instruments',
};

export const COMPONENT_LIBRARY: ComponentDefinition[] = [
  // ================= PASSIVE =================
  {
    typeId: 'resistor',
    name: 'Resistor',
    shortName: 'RES',
    category: 'passive',
    refPrefix: 'R',
    spicePrefix: 'R',
    description: 'Standard linear axial carbon-film resistor obeying Ohm’s law (V = I·R).',
    datasheetNote: '0.25W ±5% Axial Carbon Film',
    pins: [
      { id: 'p1', name: '1', number: '1', dx: -40, dy: 0, type: 'passive' },
      { id: 'p2', name: '2', number: '2', dx: 40, dy: 0, type: 'passive' },
    ],
    defaultProperties: {
      resistance: 1000,
      tolerance: '5%',
      powerRating: 0.25,
      model: 'Ideal Linear',
    },
    propertySchema: [
      { key: 'resistance', label: 'Resistance', type: 'number', unit: 'Ω', min: 0.001, step: 10 },
      {
        key: 'tolerance',
        label: 'Tolerance',
        type: 'select',
        options: [
          { label: '±1%', value: '1%' },
          { label: '±5%', value: '5%' },
          { label: '±10%', value: '10%' },
        ],
      },
      { key: 'powerRating', label: 'Power Rating', type: 'number', unit: 'W', min: 0.05, step: 0.125 },
    ],
    breadboardMountable: true,
    breadboardFootprint: 'axial-2',
  },
  {
    typeId: 'capacitor',
    name: 'Ceramic Capacitor',
    shortName: 'CAP',
    category: 'passive',
    refPrefix: 'C',
    spicePrefix: 'C',
    description: 'Non-polarized ceramic capacitor storing energy in an electrostatic field (I = C·dV/dt).',
    datasheetNote: '50V C0G/NP0 Ceramic Disc',
    pins: [
      { id: 'p1', name: '1', number: '1', dx: -40, dy: 0, type: 'passive' },
      { id: 'p2', name: '2', number: '2', dx: 40, dy: 0, type: 'passive' },
    ],
    defaultProperties: {
      capacitance: 100e-6,
      voltageRating: 50,
      initialVoltage: 0,
    },
    propertySchema: [
      { key: 'capacitance', label: 'Capacitance', type: 'number', unit: 'F', min: 1e-12, step: 1e-6 },
      { key: 'voltageRating', label: 'Voltage Rating', type: 'number', unit: 'V', min: 1, step: 5 },
      { key: 'initialVoltage', label: 'Initial Voltage (IC)', type: 'number', unit: 'V', step: 0.1 },
    ],
    breadboardMountable: true,
    breadboardFootprint: 'radial-2',
  },
  {
    typeId: 'electrolytic_cap',
    name: 'Electrolytic Capacitor',
    shortName: 'ECAP',
    category: 'passive',
    refPrefix: 'C',
    spicePrefix: 'C',
    description: 'Polarized aluminum electrolytic bulk storage capacitor.',
    datasheetNote: '25V Radial Aluminum Electrolytic',
    pins: [
      { id: 'pos', name: '+', number: '1', dx: -40, dy: 0, type: 'passive' },
      { id: 'neg', name: '-', number: '2', dx: 40, dy: 0, type: 'passive' },
    ],
    defaultProperties: {
      capacitance: 470e-6,
      voltageRating: 25,
      initialVoltage: 0,
    },
    propertySchema: [
      { key: 'capacitance', label: 'Capacitance', type: 'number', unit: 'F', min: 1e-9, step: 10e-6 },
      { key: 'voltageRating', label: 'Voltage Rating', type: 'number', unit: 'V', min: 1, step: 5 },
      { key: 'initialVoltage', label: 'Initial Voltage (IC)', type: 'number', unit: 'V', step: 0.1 },
    ],
    breadboardMountable: true,
    breadboardFootprint: 'radial-2',
  },
  {
    typeId: 'inductor',
    name: 'Inductor',
    shortName: 'IND',
    category: 'passive',
    refPrefix: 'L',
    spicePrefix: 'L',
    description: 'Wire-wound magnetic coil opposing changes in current (V = L·dI/dt).',
    datasheetNote: 'Axial Molded RF Choke',
    pins: [
      { id: 'p1', name: '1', number: '1', dx: -40, dy: 0, type: 'passive' },
      { id: 'p2', name: '2', number: '2', dx: 40, dy: 0, type: 'passive' },
    ],
    defaultProperties: {
      inductance: 10e-3,
      seriesResistance: 0.5,
      initialCurrent: 0,
    },
    propertySchema: [
      { key: 'inductance', label: 'Inductance', type: 'number', unit: 'H', min: 1e-9, step: 1e-3 },
      { key: 'seriesResistance', label: 'DCR', type: 'number', unit: 'Ω', min: 0, step: 0.1 },
      { key: 'initialCurrent', label: 'Initial Current', type: 'number', unit: 'A', step: 0.01 },
    ],
    breadboardMountable: true,
    breadboardFootprint: 'axial-2',
  },
  {
    typeId: 'potentiometer',
    name: 'Potentiometer',
    shortName: 'POT',
    category: 'passive',
    refPrefix: 'RV',
    spicePrefix: 'R',
    description: 'Three-terminal variable resistive divider with adjustable wiper position.',
    datasheetNote: 'Linear Taper Rotary 10kΩ',
    pins: [
      { id: 'p1', name: '1', number: '1', dx: -40, dy: 0, type: 'passive' },
      { id: 'wiper', name: 'W', number: '2', dx: 0, dy: -40, type: 'passive' },
      { id: 'p2', name: '3', number: '3', dx: 40, dy: 0, type: 'passive' },
    ],
    defaultProperties: {
      resistance: 10000,
      wiperPercent: 50,
    },
    propertySchema: [
      { key: 'resistance', label: 'Total Resistance', type: 'number', unit: 'Ω', min: 10, step: 100 },
      { key: 'wiperPercent', label: 'Wiper Position', type: 'number', unit: '%', min: 1, max: 99, step: 5 },
    ],
    breadboardMountable: true,
    breadboardFootprint: 'pot-3',
  },

  // ================= SEMICONDUCTORS =================
  {
    typeId: 'diode',
    name: 'Rectifier Diode',
    shortName: '1N4148',
    category: 'semiconductor',
    refPrefix: 'D',
    spicePrefix: 'D',
    description: 'Standard silicon PN junction diode modeled by the Shockley equation.',
    datasheetNote: '1N4148 / 1N4007 Silicon Junction',
    pins: [
      { id: 'anode', name: 'A', number: '1', dx: -40, dy: 0, type: 'passive' },
      { id: 'cathode', name: 'K', number: '2', dx: 40, dy: 0, type: 'passive' },
    ],
    defaultProperties: {
      model: '1N4148',
      forwardVoltage: 0.7,
      saturationCurrent: 2.52e-9,
      emissionCoeff: 1.752,
    },
    propertySchema: [
      {
        key: 'model',
        label: 'Device Model',
        type: 'select',
        options: [
          { label: '1N4148 (Fast Switching)', value: '1N4148' },
          { label: '1N4007 (Rectifier)', value: '1N4007' },
          { label: '1N5819 (Schottky)', value: '1N5819' },
        ],
      },
      { key: 'forwardVoltage', label: 'Nominal Vf', type: 'number', unit: 'V', min: 0.1, max: 3, step: 0.05 },
    ],
    breadboardMountable: true,
    breadboardFootprint: 'axial-2',
  },
  {
    typeId: 'zener',
    name: 'Zener Diode',
    shortName: 'ZENER',
    category: 'semiconductor',
    refPrefix: 'DZ',
    spicePrefix: 'D',
    description: 'Voltage-regulating diode conducting in reverse breakdown at Vz.',
    datasheetNote: '1N4733A 5.1V 1W Zener',
    pins: [
      { id: 'anode', name: 'A', number: '1', dx: -40, dy: 0, type: 'passive' },
      { id: 'cathode', name: 'K', number: '2', dx: 40, dy: 0, type: 'passive' },
    ],
    defaultProperties: {
      model: '1N4733A',
      zenerVoltage: 5.1,
      forwardVoltage: 0.7,
    },
    propertySchema: [
      { key: 'model', label: 'Model', type: 'string' },
      { key: 'zenerVoltage', label: 'Zener Voltage (Vz)', type: 'number', unit: 'V', min: 1.8, max: 50, step: 0.1 },
    ],
    breadboardMountable: true,
    breadboardFootprint: 'axial-2',
  },
  {
    typeId: 'led',
    name: 'LED',
    shortName: 'LED',
    category: 'semiconductor',
    refPrefix: 'D',
    spicePrefix: 'D',
    description: 'Light-emitting semiconductor diode with color-calibrated forward drop.',
    datasheetNote: '5mm Standard T-1 3/4 LED (If max 20mA)',
    pins: [
      { id: 'anode', name: 'A', number: '1', dx: -40, dy: 0, type: 'passive' },
      { id: 'cathode', name: 'K', number: '2', dx: 40, dy: 0, type: 'passive' },
    ],
    defaultProperties: {
      color: 'red',
      forwardVoltage: 2.0,
      ratedCurrent: 0.02,
    },
    propertySchema: [
      {
        key: 'color',
        label: 'LED Color',
        type: 'select',
        options: [
          { label: 'Red (Vf ≈ 2.0V)', value: 'red' },
          { label: 'Green (Vf ≈ 2.2V)', value: 'green' },
          { label: 'Yellow (Vf ≈ 2.1V)', value: 'yellow' },
          { label: 'Blue (Vf ≈ 3.2V)', value: 'blue' },
          { label: 'White (Vf ≈ 3.3V)', value: 'white' },
        ],
      },
      { key: 'forwardVoltage', label: 'Forward Voltage (Vf)', type: 'number', unit: 'V', min: 1.2, max: 4.5, step: 0.1 },
      { key: 'ratedCurrent', label: 'Rated Current', type: 'number', unit: 'A', min: 0.001, max: 0.1, step: 0.005 },
    ],
    breadboardMountable: true,
    breadboardFootprint: 'radial-2',
  },
  {
    typeId: 'npn',
    name: 'NPN Transistor',
    shortName: '2N2222',
    category: 'semiconductor',
    refPrefix: 'Q',
    spicePrefix: 'Q',
    description: 'Bipolar NPN junction transistor (Ebers-Moll forward/reverse active & saturation).',
    datasheetNote: '2N2222A General Purpose NPN (β ≈ 150)',
    pins: [
      { id: 'base', name: 'B', number: '2', dx: -40, dy: 0, type: 'input' },
      { id: 'collector', name: 'C', number: '3', dx: 20, dy: -40, type: 'passive' },
      { id: 'emitter', name: 'E', number: '1', dx: 20, dy: 40, type: 'passive' },
    ],
    defaultProperties: {
      model: '2N2222',
      beta: 150,
      vbeOn: 0.7,
    },
    propertySchema: [
      {
        key: 'model',
        label: 'Device Model',
        type: 'select',
        options: [
          { label: '2N2222', value: '2N2222' },
          { label: '2N3904', value: '2N3904' },
          { label: 'BC547', value: 'BC547' },
        ],
      },
      { key: 'beta', label: 'Current Gain (β / hFE)', type: 'number', min: 10, max: 800, step: 10 },
    ],
    breadboardMountable: true,
    breadboardFootprint: 'to92-3',
  },
  {
    typeId: 'pnp',
    name: 'PNP Transistor',
    shortName: '2N3906',
    category: 'semiconductor',
    refPrefix: 'Q',
    spicePrefix: 'Q',
    description: 'Complementary bipolar PNP junction transistor.',
    datasheetNote: '2N3906 General Purpose PNP (β ≈ 120)',
    pins: [
      { id: 'base', name: 'B', number: '2', dx: -40, dy: 0, type: 'input' },
      { id: 'emitter', name: 'E', number: '1', dx: 20, dy: -40, type: 'passive' },
      { id: 'collector', name: 'C', number: '3', dx: 20, dy: 40, type: 'passive' },
    ],
    defaultProperties: {
      model: '2N3906',
      beta: 120,
      vbeOn: 0.7,
    },
    propertySchema: [
      { key: 'model', label: 'Device Model', type: 'string' },
      { key: 'beta', label: 'Current Gain (β / hFE)', type: 'number', min: 10, max: 800, step: 10 },
    ],
    breadboardMountable: true,
    breadboardFootprint: 'to92-3',
  },
  {
    typeId: 'nmos',
    name: 'N-Channel MOSFET',
    shortName: 'NMOS',
    category: 'semiconductor',
    refPrefix: 'M',
    spicePrefix: 'M',
    description: 'Enhancement-mode N-channel MOSFET (Shichman-Hodges level-1 model).',
    datasheetNote: '2N7000 / IRF540N Power/Signal MOSFET',
    pins: [
      { id: 'gate', name: 'G', number: '1', dx: -40, dy: 0, type: 'input' },
      { id: 'drain', name: 'D', number: '2', dx: 20, dy: -40, type: 'passive' },
      { id: 'source', name: 'S', number: '3', dx: 20, dy: 40, type: 'passive' },
    ],
    defaultProperties: {
      model: '2N7000',
      vth: 2.0,
      kp: 0.15,
    },
    propertySchema: [
      { key: 'model', label: 'Model', type: 'string' },
      { key: 'vth', label: 'Threshold Voltage (Vth)', type: 'number', unit: 'V', min: 0.4, max: 6, step: 0.1 },
      { key: 'kp', label: 'Transconductance (Kp)', type: 'number', unit: 'A/V²', min: 0.001, step: 0.05 },
    ],
    breadboardMountable: true,
    breadboardFootprint: 'to92-3',
  },

  // ================= POWER SOURCES =================
  {
    typeId: 'dc_source',
    name: 'DC Voltage Source',
    shortName: 'VDC',
    category: 'power',
    refPrefix: 'V',
    spicePrefix: 'V',
    description: 'Ideal independent regulated DC voltage supply.',
    datasheetNote: 'Ideal Independent DC Voltage Source',
    pins: [
      { id: 'pos', name: '+', number: '1', dx: 0, dy: -40, type: 'power' },
      { id: 'neg', name: '-', number: '2', dx: 0, dy: 40, type: 'ground' },
    ],
    defaultProperties: {
      voltage: 5,
      seriesResistance: 0,
    },
    propertySchema: [
      { key: 'voltage', label: 'DC Voltage', type: 'number', unit: 'V', step: 0.5 },
      { key: 'seriesResistance', label: 'Internal Resistance', type: 'number', unit: 'Ω', min: 0, step: 0.1 },
    ],
    breadboardMountable: false,
    breadboardFootprint: 'bench-2',
  },
  {
    typeId: 'battery',
    name: '9V Battery',
    shortName: 'BAT',
    category: 'power',
    refPrefix: 'BT',
    spicePrefix: 'V',
    description: 'Electrochemical battery cell pack with configurable voltage and internal ESR.',
    datasheetNote: '9V Alkaline / 1.5V AA Cell',
    pins: [
      { id: 'pos', name: '+', number: '1', dx: 0, dy: -40, type: 'power' },
      { id: 'neg', name: '-', number: '2', dx: 0, dy: 40, type: 'ground' },
    ],
    defaultProperties: {
      voltage: 9,
      internalResistance: 0.5,
    },
    propertySchema: [
      { key: 'voltage', label: 'Battery Voltage', type: 'number', unit: 'V', min: 0.5, max: 48, step: 0.5 },
      { key: 'internalResistance', label: 'Internal ESR', type: 'number', unit: 'Ω', min: 0, step: 0.1 },
    ],
    breadboardMountable: false,
    breadboardFootprint: 'bench-2',
  },
  {
    typeId: 'ac_source',
    name: 'AC Sine Source',
    shortName: 'VAC',
    category: 'power',
    refPrefix: 'V',
    spicePrefix: 'V',
    description: 'Sinusoidal AC voltage source supporting transient and AC frequency sweep.',
    datasheetNote: 'SPICE SINE(VO VA FREQ 0 0 PHASE)',
    pins: [
      { id: 'pos', name: '+', number: '1', dx: 0, dy: -40, type: 'power' },
      { id: 'neg', name: '-', number: '2', dx: 0, dy: 40, type: 'ground' },
    ],
    defaultProperties: {
      amplitude: 5,
      frequency: 500,
      dcOffset: 0,
      phase: 0,
      acMagnitude: 1,
    },
    propertySchema: [
      { key: 'amplitude', label: 'Peak Amplitude', type: 'number', unit: 'V', min: 0.001, step: 0.5 },
      { key: 'frequency', label: 'Frequency', type: 'number', unit: 'Hz', min: 0.1, step: 10 },
      { key: 'dcOffset', label: 'DC Offset', type: 'number', unit: 'V', step: 0.5 },
      { key: 'phase', label: 'Phase', type: 'number', unit: 'deg', step: 15 },
      { key: 'acMagnitude', label: 'AC Sweep Mag', type: 'number', unit: 'V', min: 0.01, step: 0.5 },
    ],
    breadboardMountable: false,
    breadboardFootprint: 'bench-2',
  },
  {
    typeId: 'pulse_source',
    name: 'Pulse Voltage Source',
    shortName: 'VPULSE',
    category: 'power',
    refPrefix: 'V',
    spicePrefix: 'V',
    description: 'Trapezoidal square/pulse wave generator for step response and digital clocking.',
    datasheetNote: 'SPICE PULSE(V1 V2 TD TR TF PW PER)',
    pins: [
      { id: 'pos', name: '+', number: '1', dx: 0, dy: -40, type: 'power' },
      { id: 'neg', name: '-', number: '2', dx: 0, dy: 40, type: 'ground' },
    ],
    defaultProperties: {
      vInitial: 0,
      vPeak: 5,
      delay: 0,
      riseTime: 1e-6,
      fallTime: 1e-6,
      pulseWidth: 0.005,
      period: 0.01,
    },
    propertySchema: [
      { key: 'vInitial', label: 'Initial Voltage (V1)', type: 'number', unit: 'V', step: 0.5 },
      { key: 'vPeak', label: 'Peak Voltage (V2)', type: 'number', unit: 'V', step: 0.5 },
      { key: 'period', label: 'Period', type: 'number', unit: 's', min: 1e-6, step: 0.001 },
      { key: 'pulseWidth', label: 'Pulse Width', type: 'number', unit: 's', min: 1e-7, step: 0.001 },
      { key: 'riseTime', label: 'Rise Time', type: 'number', unit: 's', min: 1e-9, step: 1e-6 },
      { key: 'fallTime', label: 'Fall Time', type: 'number', unit: 's', min: 1e-9, step: 1e-6 },
    ],
    breadboardMountable: false,
    breadboardFootprint: 'bench-2',
  },
  {
    typeId: 'signal_generator',
    name: 'Signal Generator',
    shortName: 'SIGGEN',
    category: 'power',
    refPrefix: 'VG',
    spicePrefix: 'V',
    description: 'Multi-waveform laboratory function generator (Sine, Square, Triangle).',
    datasheetNote: 'Bench Function Generator (50Ω Zout)',
    pins: [
      { id: 'pos', name: 'OUT', number: '1', dx: 0, dy: -40, type: 'power' },
      { id: 'neg', name: 'GND', number: '2', dx: 0, dy: 40, type: 'ground' },
    ],
    defaultProperties: {
      waveform: 'sine',
      amplitude: 5,
      frequency: 1000,
      dcOffset: 0,
    },
    propertySchema: [
      {
        key: 'waveform',
        label: 'Waveform',
        type: 'select',
        options: [
          { label: 'Sine Wave', value: 'sine' },
          { label: 'Square Wave', value: 'square' },
          { label: 'Triangle Wave', value: 'triangle' },
        ],
      },
      { key: 'amplitude', label: 'Amplitude', type: 'number', unit: 'V', min: 0.01, step: 0.5 },
      { key: 'frequency', label: 'Frequency', type: 'number', unit: 'Hz', min: 0.1, step: 50 },
      { key: 'dcOffset', label: 'DC Offset', type: 'number', unit: 'V', step: 0.5 },
    ],
    breadboardMountable: false,
    breadboardFootprint: 'bench-2',
  },
  {
    typeId: 'ground',
    name: 'Ground (0V)',
    shortName: 'GND',
    category: 'power',
    refPrefix: 'GND',
    spicePrefix: '',
    description: 'Global 0V reference node required by all SPICE simulations.',
    datasheetNote: 'SPICE Node 0 Reference',
    pins: [{ id: 'gnd', name: '0', number: '1', dx: 0, dy: -20, type: 'ground' }],
    defaultProperties: {
      netName: '0',
    },
    propertySchema: [{ key: 'netName', label: 'Node Name', type: 'string' }],
    breadboardMountable: false,
    breadboardFootprint: 'single-1',
  },
  {
    typeId: 'vcc_terminal',
    name: 'VCC Power Rail',
    shortName: 'VCC',
    category: 'power',
    refPrefix: 'VCC',
    spicePrefix: 'V',
    description: 'Global positive supply terminal tied to a regulated DC rail.',
    datasheetNote: 'Global Supply Terminal (+5V default)',
    pins: [{ id: 'vcc', name: 'VCC', number: '1', dx: 0, dy: 20, type: 'power' }],
    defaultProperties: {
      voltage: 5,
      netName: 'VCC',
    },
    propertySchema: [
      { key: 'voltage', label: 'Rail Voltage', type: 'number', unit: 'V', step: 0.5 },
      { key: 'netName', label: 'Rail Net Name', type: 'string' },
    ],
    breadboardMountable: false,
    breadboardFootprint: 'single-1',
  },

  // ================= SWITCHES =================
  {
    typeId: 'spst_switch',
    name: 'SPST Switch',
    shortName: 'SW',
    category: 'switches',
    refPrefix: 'SW',
    spicePrefix: 'R',
    description: 'Single-pole single-throw mechanical toggle switch.',
    datasheetNote: 'Ron = 10mΩ, Roff = 100MΩ',
    pins: [
      { id: 'p1', name: '1', number: '1', dx: -40, dy: 0, type: 'passive' },
      { id: 'p2', name: '2', number: '2', dx: 40, dy: 0, type: 'passive' },
    ],
    defaultProperties: {
      closed: true,
    },
    propertySchema: [{ key: 'closed', label: 'Switch Closed', type: 'boolean' }],
    breadboardMountable: true,
    breadboardFootprint: 'axial-2',
  },
  {
    typeId: 'pushbutton',
    name: 'Tactile Pushbutton',
    shortName: 'BTN',
    category: 'switches',
    refPrefix: 'PB',
    spicePrefix: 'R',
    description: 'Momentary normally-open tactile pushbutton switch.',
    datasheetNote: '6x6mm Tactile Switch (Toggleable in UI)',
    pins: [
      { id: 'p1', name: '1', number: '1', dx: -40, dy: 0, type: 'passive' },
      { id: 'p2', name: '2', number: '2', dx: 40, dy: 0, type: 'passive' },
    ],
    defaultProperties: {
      closed: false,
    },
    propertySchema: [{ key: 'closed', label: 'Pressed (Closed)', type: 'boolean' }],
    breadboardMountable: true,
    breadboardFootprint: 'tactile-4',
  },
  {
    typeId: 'spdt_switch',
    name: 'SPDT Slide Switch',
    shortName: 'SPDT',
    category: 'switches',
    refPrefix: 'SW',
    spicePrefix: 'R',
    description: 'Single-pole double-throw selector switch routing Common to NO or NC.',
    datasheetNote: '3-Pin PCB Slide Switch',
    pins: [
      { id: 'com', name: 'COM', number: '2', dx: -40, dy: 0, type: 'passive' },
      { id: 'no', name: 'A', number: '1', dx: 40, dy: -20, type: 'passive' },
      { id: 'nc', name: 'B', number: '3', dx: 40, dy: 20, type: 'passive' },
    ],
    defaultProperties: {
      position: 'A',
    },
    propertySchema: [
      {
        key: 'position',
        label: 'Active Throw',
        type: 'select',
        options: [
          { label: 'Position A (Top)', value: 'A' },
          { label: 'Position B (Bottom)', value: 'B' },
        ],
      },
    ],
    breadboardMountable: true,
    breadboardFootprint: 'switch-3',
  },

  // ================= INTEGRATED CIRCUITS =================
  {
    typeId: 'ne555',
    name: 'NE555 Precision Timer',
    shortName: 'NE555',
    category: 'ic',
    refPrefix: 'U',
    spicePrefix: 'X',
    description: 'Classic 8-pin astable/monostable precision timer IC with internal 5kΩ divider, comparators, flip-flop, and discharge transistor.',
    datasheetNote: 'TI NE555P DIP-8 (4.5V to 16V)',
    pins: [
      { id: 'gnd', name: 'GND', number: '1', dx: 0, dy: 60, type: 'ground' },
      { id: 'trig', name: 'TRIG', number: '2', dx: -60, dy: -20, type: 'input' },
      { id: 'out', name: 'OUT', number: '3', dx: 60, dy: -20, type: 'output' },
      { id: 'reset', name: 'RST', number: '4', dx: 20, dy: -60, type: 'input' },
      { id: 'ctrl', name: 'CTRL', number: '5', dx: -60, dy: 40, type: 'passive' },
      { id: 'thres', name: 'THRS', number: '6', dx: -60, dy: 0, type: 'input' },
      { id: 'disch', name: 'DISC', number: '7', dx: 60, dy: 20, type: 'passive' },
      { id: 'vcc', name: 'VCC', number: '8', dx: -20, dy: -60, type: 'power' },
    ],
    defaultProperties: {
      model: 'NE555P',
    },
    propertySchema: [{ key: 'model', label: 'IC Part Number', type: 'string' }],
    breadboardMountable: true,
    breadboardFootprint: 'dip8',
  },
  {
    typeId: 'opamp',
    name: 'LM741 Op-Amp',
    shortName: 'OPAMP',
    category: 'ic',
    refPrefix: 'U',
    spicePrefix: 'X',
    description: 'General-purpose operational amplifier with differential inputs and rail-limited output.',
    datasheetNote: 'LM741 / TL071 Op-Amp Macromodel (Aol = 100,000)',
    pins: [
      { id: 'in_p', name: '+', number: '3', dx: -60, dy: -20, type: 'input' },
      { id: 'in_n', name: '-', number: '2', dx: -60, dy: 20, type: 'input' },
      { id: 'out', name: 'OUT', number: '6', dx: 60, dy: 0, type: 'output' },
      { id: 'vcc', name: 'V+', number: '7', dx: 0, dy: -40, type: 'power' },
      { id: 'vee', name: 'V-', number: '4', dx: 0, dy: 40, type: 'power' },
    ],
    defaultProperties: {
      model: 'LM741',
      openLoopGain: 100000,
    },
    propertySchema: [
      { key: 'model', label: 'Op-Amp Model', type: 'string' },
      { key: 'openLoopGain', label: 'Open-Loop Gain (Aol)', type: 'number', min: 100, step: 10000 },
    ],
    breadboardMountable: true,
    breadboardFootprint: 'dip8',
  },
  {
    typeId: 'and_gate',
    name: '2-Input AND Gate',
    shortName: '74HC08',
    category: 'ic',
    refPrefix: 'U',
    spicePrefix: 'X',
    description: 'CMOS 2-input digital AND logic gate (Vih = 2.5V, Voh = 5V).',
    datasheetNote: '74HC08 Quad 2-Input AND Gate',
    pins: [
      { id: 'a', name: 'A', number: '1', dx: -60, dy: -20, type: 'input' },
      { id: 'b', name: 'B', number: '2', dx: -60, dy: 20, type: 'input' },
      { id: 'y', name: 'Y', number: '3', dx: 60, dy: 0, type: 'output' },
    ],
    defaultProperties: {
      voh: 5,
      threshold: 2.5,
    },
    propertySchema: [
      { key: 'voh', label: 'Logic High (Voh)', type: 'number', unit: 'V', min: 1.8, max: 15, step: 0.5 },
      { key: 'threshold', label: 'Threshold (Vth)', type: 'number', unit: 'V', min: 0.5, max: 7.5, step: 0.1 },
    ],
    breadboardMountable: true,
    breadboardFootprint: 'dip8',
  },

  // ================= OUTPUT COMPONENTS =================
  {
    typeId: 'dc_motor',
    name: 'DC Motor',
    shortName: 'MOTOR',
    category: 'output',
    refPrefix: 'M',
    spicePrefix: 'R',
    description: 'Brushed permanent-magnet DC motor modeled with armature resistance and back-EMF.',
    datasheetNote: '3V–12V Hobby Brushed DC Motor',
    pins: [
      { id: 'pos', name: '+', number: '1', dx: -40, dy: 0, type: 'passive' },
      { id: 'neg', name: '-', number: '2', dx: 40, dy: 0, type: 'passive' },
    ],
    defaultProperties: {
      armatureResistance: 12,
      ratedVoltage: 6,
    },
    propertySchema: [
      { key: 'armatureResistance', label: 'Armature Resistance', type: 'number', unit: 'Ω', min: 1, step: 1 },
      { key: 'ratedVoltage', label: 'Rated Voltage', type: 'number', unit: 'V', min: 1, step: 1 },
    ],
    breadboardMountable: false,
    breadboardFootprint: 'bench-2',
  },
  {
    typeId: 'buzzer',
    name: 'Piezo Buzzer',
    shortName: 'BUZZ',
    category: 'output',
    refPrefix: 'BZ',
    spicePrefix: 'R',
    description: 'Acoustic piezoelectric transducer with active tone indicator.',
    datasheetNote: '5V Active/Passive Piezo Transducer',
    pins: [
      { id: 'pos', name: '+', number: '1', dx: -40, dy: 0, type: 'passive' },
      { id: 'neg', name: '-', number: '2', dx: 40, dy: 0, type: 'passive' },
    ],
    defaultProperties: {
      impedance: 400,
      thresholdVoltage: 1.5,
    },
    propertySchema: [
      { key: 'impedance', label: 'Impedance', type: 'number', unit: 'Ω', min: 16, step: 50 },
      { key: 'thresholdVoltage', label: 'Activation Voltage', type: 'number', unit: 'V', min: 0.5, step: 0.5 },
    ],
    breadboardMountable: true,
    breadboardFootprint: 'radial-2',
  },
  {
    typeId: 'seven_segment',
    name: '7-Segment Display',
    shortName: '7SEG',
    category: 'output',
    refPrefix: 'DS',
    spicePrefix: 'D',
    description: 'Common-cathode 7-segment LED numeric display.',
    datasheetNote: 'Common Cathode 0.56" Red LED Display',
    pins: [
      { id: 'a', name: 'A', number: '7', dx: -60, dy: -60, type: 'passive' },
      { id: 'b', name: 'B', number: '6', dx: -60, dy: -40, type: 'passive' },
      { id: 'c', name: 'C', number: '4', dx: -60, dy: -20, type: 'passive' },
      { id: 'd', name: 'D', number: '2', dx: -60, dy: 0, type: 'passive' },
      { id: 'e', name: 'E', number: '1', dx: -60, dy: 20, type: 'passive' },
      { id: 'f', name: 'F', number: '9', dx: -60, dy: 40, type: 'passive' },
      { id: 'g', name: 'G', number: '10', dx: -60, dy: 60, type: 'passive' },
      { id: 'com', name: 'COM', number: '3', dx: 60, dy: 0, type: 'ground' },
    ],
    defaultProperties: {
      forwardVoltage: 2.0,
      seriesResistor: 220,
    },
    propertySchema: [
      { key: 'forwardVoltage', label: 'Segment Vf', type: 'number', unit: 'V', min: 1.5, max: 3.5, step: 0.1 },
    ],
    breadboardMountable: true,
    breadboardFootprint: 'display-8',
  },

  // ================= VIRTUAL INSTRUMENTS =================
  {
    typeId: 'voltmeter',
    name: 'DC Voltmeter Probe',
    shortName: 'VM',
    category: 'instruments',
    refPrefix: 'VM',
    spicePrefix: 'R',
    description: 'High-impedance (10MΩ) node-to-node differential voltmeter.',
    datasheetNote: '10MΩ Input Impedance',
    pins: [
      { id: 'pos', name: '+', number: '1', dx: -40, dy: 0, type: 'input' },
      { id: 'neg', name: '-', number: '2', dx: 40, dy: 0, type: 'input' },
    ],
    defaultProperties: {
      inputImpedance: 1e7,
    },
    propertySchema: [
      { key: 'inputImpedance', label: 'Input Impedance', type: 'number', unit: 'Ω', min: 1e5, step: 1e6 },
    ],
    breadboardMountable: false,
    breadboardFootprint: 'instrument-2',
  },
  {
    typeId: 'ammeter',
    name: 'DC Ammeter Probe',
    shortName: 'AM',
    category: 'instruments',
    refPrefix: 'AM',
    spicePrefix: 'V',
    description: 'Zero-voltage-drop series current measurement probe (1mΩ shunt).',
    datasheetNote: '0V Shunt Current Sensor',
    pins: [
      { id: 'pos', name: '+', number: '1', dx: -40, dy: 0, type: 'passive' },
      { id: 'neg', name: '-', number: '2', dx: 40, dy: 0, type: 'passive' },
    ],
    defaultProperties: {
      shuntResistance: 0.001,
    },
    propertySchema: [
      { key: 'shuntResistance', label: 'Shunt Resistance', type: 'number', unit: 'Ω', min: 0.0001, step: 0.001 },
    ],
    breadboardMountable: false,
    breadboardFootprint: 'instrument-2',
  },
  {
    typeId: 'multimeter',
    name: 'Digital Multimeter',
    shortName: 'DMM',
    category: 'instruments',
    refPrefix: 'DMM',
    spicePrefix: 'R',
    description: 'Benchtop digital multimeter supporting Voltage (V) and Current (A) measurement.',
    datasheetNote: 'True-RMS 4.5-Digit Bench DMM',
    pins: [
      { id: 'pos', name: 'V/Ω', number: '1', dx: -40, dy: 0, type: 'input' },
      { id: 'neg', name: 'COM', number: '2', dx: 40, dy: 0, type: 'input' },
    ],
    defaultProperties: {
      mode: 'voltage',
    },
    propertySchema: [
      {
        key: 'mode',
        label: 'Measurement Mode',
        type: 'select',
        options: [
          { label: 'Voltage (DC/RMS V)', value: 'voltage' },
          { label: 'Current (Series A)', value: 'current' },
        ],
      },
    ],
    breadboardMountable: false,
    breadboardFootprint: 'instrument-2',
  },
  {
    typeId: 'oscilloscope',
    name: 'Oscilloscope Probe',
    shortName: 'OSC',
    category: 'instruments',
    refPrefix: 'OSC',
    spicePrefix: 'R',
    description: 'Multi-channel oscilloscope probe feeding live transient voltage waveforms.',
    datasheetNote: '2-Channel + Reference Probe',
    pins: [
      { id: 'ch1', name: 'CH1', number: '1', dx: -40, dy: -20, type: 'input' },
      { id: 'ch2', name: 'CH2', number: '2', dx: -40, dy: 20, type: 'input' },
      { id: 'gnd', name: 'GND', number: '3', dx: 40, dy: 0, type: 'ground' },
    ],
    defaultProperties: {
      timebaseMs: 2,
    },
    propertySchema: [
      { key: 'timebaseMs', label: 'Timebase', type: 'number', unit: 'ms/div', min: 0.01, step: 0.5 },
    ],
    breadboardMountable: false,
    breadboardFootprint: 'scope-4',
  },
];

export const COMPONENT_MAP: Record<string, ComponentDefinition> = Object.fromEntries(
  COMPONENT_LIBRARY.map((c) => [c.typeId, c])
);

export function getComponentDef(typeId: string): ComponentDefinition | undefined {
  return COMPONENT_MAP[typeId];
}

export function getTransformedPinPosition(
  comp: { schematic: { x: number; y: number; rotation: 0 | 90 | 180 | 270; mirror: boolean } },
  dx: number,
  dy: number
): { x: number; y: number } {
  const mx = comp.schematic.mirror ? -dx : dx;
  const my = dy;
  let rx = mx;
  let ry = my;
  switch (comp.schematic.rotation) {
    case 90:
      rx = -my;
      ry = mx;
      break;
    case 180:
      rx = -mx;
      ry = -my;
      break;
    case 270:
      rx = my;
      ry = -mx;
      break;
    default:
      break;
  }
  return {
    x: comp.schematic.x + rx,
    y: comp.schematic.y + ry,
  };
}
