import test from 'node:test';
import assert from 'node:assert/strict';
import { CIRCUIT_TEMPLATES } from '../data/templates';
import { resolveBreadboardConnectivity, resolveSchematicConnectivity } from '../engine/connectivity';
import { runSpiceSimulation } from './spiceEngine';

test('Crossing schematic wires without junction remain isolated', () => {
  const tpl = structuredClone(CIRCUIT_TEMPLATES[0]); // DC + Resistor
  // Add two crossing wires that do NOT share an endpoint or junction
  tpl.schematicWires.push(
    { id: 'cross_h', points: [{ x: 600, y: 200 }, { x: 700, y: 200 }] },
    { id: 'cross_v', points: [{ x: 650, y: 150 }, { x: 650, y: 250 }] }
  );
  // Put two unconnected resistors on the crossing wires
  tpl.components.push(
    {
      id: 'rx1',
      typeId: 'resistor',
      ref: 'RX1',
      properties: { resistance: 1000 },
      schematic: { x: 560, y: 200, rotation: 0, mirror: false }, // p2 at 600,200
      breadboard: { x: 0, y: 0, rotation: 0, pinHoles: {} },
    },
    {
      id: 'rx2',
      typeId: 'resistor',
      ref: 'RX2',
      properties: { resistance: 1000 },
      schematic: { x: 650, y: 110, rotation: 90, mirror: false }, // p2 at 650,150
      breadboard: { x: 0, y: 0, rotation: 0, pinHoles: {} },
    }
  );

  const conn = resolveSchematicConnectivity(tpl);
  assert.notEqual(
    conn.pinToNet['rx1:p2'],
    conn.pinToNet['rx2:p2'],
    'Crossing wires without a junction dot must NOT be electrically connected'
  );

  // Now add a junction at (650, 200) -> they MUST connect
  tpl.schematicJunctions.push({ id: 'j_cross', x: 650, y: 200 });
  const connJoined = resolveSchematicConnectivity(tpl);
  assert.equal(
    connJoined.pinToNet['rx1:p2'],
    connJoined.pinToNet['rx2:p2'],
    'Crossing wires with a junction dot MUST share the same net'
  );
});

test('Breadboard central IC channel isolates row E from row F', () => {
  const tpl = structuredClone(CIRCUIT_TEMPLATES[0]);
  const conn = resolveBreadboardConnectivity(tpl);
  assert.equal(conn.holeToNet['E12'] !== undefined, true);
  assert.equal(conn.holeToNet['A12'], conn.holeToNet['E12'], 'Rows A..E in col 12 must share connectivity');
  assert.notEqual(conn.holeToNet['E12'], conn.holeToNet['F12'], 'Central channel must isolate E12 from F12');
});

test('TEST 1: DC source + resistor + ground (Schematic & Breadboard)', () => {
  const tpl = structuredClone(CIRCUIT_TEMPLATES[0]);
  for (const mode of ['schematic', 'breadboard'] as const) {
    const res = runSpiceSimulation(tpl, mode);
    assert.equal(res.success, true, `Mode ${mode} failed: ${res.errors.join('; ')}`);
    const opR1 = res.componentOp['c_r1'];
    assert.ok(Math.abs(opR1.voltageDrop - 5.0) < 0.01, `Expected 5V across R1, got ${opR1.voltageDrop}`);
    assert.ok(Math.abs(opR1.current - 0.005) < 1e-4, `Expected 5mA through R1, got ${opR1.current}`);
  }
});

test('TEST 2: DC source + resistor + LED + ground (Schematic & Breadboard)', () => {
  const tpl = structuredClone(CIRCUIT_TEMPLATES[1]);
  for (const mode of ['schematic', 'breadboard'] as const) {
    const res = runSpiceSimulation(tpl, mode);
    assert.equal(res.success, true, `Mode ${mode} failed: ${res.errors.join('; ')}`);
    const opD1 = res.componentOp['c_d1'];
    assert.ok(opD1.voltageDrop > 1.7 && opD1.voltageDrop < 2.3, `LED Vf out of range: ${opD1.voltageDrop}`);
    assert.ok(opD1.current > 0.011 && opD1.current < 0.016, `LED If out of range: ${opD1.current}`);
    assert.equal(opD1.stateLabel, 'LIT');
  }
});

test('TEST 3: Two resistors in series voltage divider (Schematic & Breadboard)', () => {
  const tpl = structuredClone(CIRCUIT_TEMPLATES[2]);
  for (const mode of ['schematic', 'breadboard'] as const) {
    const res = runSpiceSimulation(tpl, mode);
    assert.equal(res.success, true);
    const opR2 = res.componentOp['c_r2'];
    assert.ok(Math.abs(opR2.voltageDrop - 5.0) < 0.01, `Expected 5V across R2, got ${opR2.voltageDrop}`);
    assert.ok(Math.abs(opR2.current - 0.005) < 1e-4);
  }
});

test('TEST 4: Two resistors in parallel (Schematic & Breadboard)', () => {
  const tpl = structuredClone(CIRCUIT_TEMPLATES[3]);
  for (const mode of ['schematic', 'breadboard'] as const) {
    const res = runSpiceSimulation(tpl, mode);
    assert.equal(res.success, true);
    const opV1 = res.componentOp['c_v1'];
    const opR1 = res.componentOp['c_r1'];
    const opR2 = res.componentOp['c_r2'];
    assert.ok(Math.abs(opR1.current - 0.01) < 1e-4);
    assert.ok(Math.abs(opR2.current - 0.01) < 1e-4);
    assert.ok(Math.abs(opV1.current - 0.02) < 2e-4, `Expected 20mA total current, got ${opV1.current}`);
  }
});

test('TEST 5: RC charging transient curve (Schematic & Breadboard)', () => {
  const tpl = structuredClone(CIRCUIT_TEMPLATES[4]); // 5V, R=1k, C=10uF -> tau = 10ms
  for (const mode of ['schematic', 'breadboard'] as const) {
    const res = runSpiceSimulation(tpl, mode);
    assert.equal(res.success, true);
    assert.ok(res.xAxis.length > 20);
    // Find capacitor node voltage trace
    const vCapTrace = res.waveforms.find((w) => w.unit === 'V' && Math.abs(w.values[0]) < 1.0);
    assert.ok(vCapTrace, 'Expected capacitor voltage waveform starting near 0V');
    const lastV = vCapTrace.values[vCapTrace.values.length - 1];
    // At t = 5*tau = 50ms, Vc ≈ 5 * (1 - e^-5) ≈ 4.966V
    assert.ok(lastV > 4.85 && lastV <= 5.01, `Expected final Vc near 4.97V, got ${lastV}`);
    // At t ≈ 10ms (tau), Vc ≈ 5 * (1 - e^-1) ≈ 3.16V
    const idxTau = res.xAxis.findIndex((t) => t >= 0.01);
    const vTau = vCapTrace.values[idxTau];
    assert.ok(vTau > 2.9 && vTau < 3.4, `Expected Vc(tau) near 3.16V, got ${vTau}`);
  }
});

test('TEST 6: AC source + voltage divider (Transient + AC Sweep)', () => {
  const tpl = structuredClone(CIRCUIT_TEMPLATES[5]);
  const tranRes = runSpiceSimulation(tpl, 'schematic');
  assert.equal(tranRes.success, true);
  const outWave = tranRes.waveforms.find((w) => w.id.includes('OUTPUT'));
  assert.ok(outWave, 'Expected OUTPUT transient waveform');
  const peak = Math.max(...outWave.values);
  assert.ok(Math.abs(peak - 1.0) < 0.05, `Expected 1.0V peak on OUTPUT, got ${peak}`);

  tpl.simulationConfig.mode = 'ac';
  const acRes = runSpiceSimulation(tpl, 'schematic');
  assert.equal(acRes.success, true);
  const acOut = acRes.waveforms.find((w) => w.id.includes('OUTPUT'));
  assert.ok(acOut, 'Expected AC Bode magnitude waveform');
  // 50/50 divider -> -6.02 dB
  assert.ok(Math.abs(acOut.values[0] - -6.02) < 0.2, `Expected -6.02 dB, got ${acOut.values[0]}`);
});

test('TEST 7: NE555 astable oscillator toggles high and low in transient simulation', () => {
  const tpl = structuredClone(CIRCUIT_TEMPLATES[6]);
  for (const mode of ['schematic', 'breadboard'] as const) {
    const res = runSpiceSimulation(tpl, mode);
    assert.equal(res.success, true, `NE555 ${mode} failed: ${res.errors.join('; ')}`);
    // Check that an output voltage trace oscillates between low (<0.5V) and high (>3.2V)
    const voltageTraces = res.waveforms.filter((w) => w.unit === 'V');
    const oscillating = voltageTraces.some((w) => {
      const minV = Math.min(...w.values);
      const maxV = Math.max(...w.values);
      return minV < 0.5 && maxV > 3.2;
    });
    assert.equal(oscillating, true, `Expected NE555 output to oscillate in ${mode} mode`);
  }
});

test('Validation rejects missing ground reference without fabricating results', () => {
  const tpl = structuredClone(CIRCUIT_TEMPLATES[0]);
  tpl.components = tpl.components.filter((c) => c.typeId !== 'ground');
  const res = runSpiceSimulation(tpl, 'schematic');
  assert.equal(res.success, false);
  assert.ok(res.errors.some((e) => e.toLowerCase().includes('ground')));
});

test('Transient analysis warns when the requested timestep is coarsened by the sample limit', () => {
  const tpl = structuredClone(CIRCUIT_TEMPLATES[4]);
  tpl.simulationConfig.mode = 'tran';
  tpl.simulationConfig.tranDuration = 0.05;
  tpl.simulationConfig.tranStep = 1e-6;

  const res = runSpiceSimulation(tpl, 'schematic');
  assert.equal(res.success, true, res.errors.join('; '));
  assert.equal(res.xAxis.length, 601, 'The current solver limit should produce 600 intervals plus the initial sample');
  assert.ok(
    res.warnings.some((warning) => warning.toLowerCase().includes('timestep was coarsened')),
    'The result must disclose that the requested timestep was not preserved'
  );
});

test('AC RC low-pass response includes the expected phase lag', () => {
  const tpl = structuredClone(CIRCUIT_TEMPLATES[4]);
  tpl.components.find((c) => c.id === 'c_v1')!.typeId = 'ac_source';
  tpl.components.find((c) => c.id === 'c_v1')!.properties = {
    amplitude: 1,
    frequency: 100,
    dcOffset: 0,
    phase: 0,
    acMagnitude: 1,
  };
  tpl.simulationConfig.mode = 'ac';
  tpl.simulationConfig.acStartFreq = 100;
  tpl.simulationConfig.acStopFreq = 110;
  tpl.simulationConfig.acPointsPerDecade = 20;

  const res = runSpiceSimulation(tpl, 'schematic');
  assert.equal(res.success, true, res.errors.join('; '));
  const output = res.waveforms.find((w) => w.id.includes('VCAP'));
  assert.ok(output?.phaseValues?.length, 'Expected AC phase data for the capacitor output node');
  const expectedPhase = -(Math.atan(2 * Math.PI * 100 * 1000 * 10e-6) * 180) / Math.PI;
  assert.ok(
    Math.abs(output.phaseValues[0] - expectedPhase) < 2,
    `Expected approximately ${expectedPhase.toFixed(1)}° phase, got ${output.phaseValues[0]}°`
  );
});

test('RC transient timestep refinement moves the final voltage toward the analytical solution', () => {
  const runAtStep = (tranStep: number) => {
    const tpl = structuredClone(CIRCUIT_TEMPLATES[4]);
    tpl.simulationConfig.mode = 'tran';
    tpl.simulationConfig.tranDuration = 0.05;
    tpl.simulationConfig.tranStep = tranStep;
    const res = runSpiceSimulation(tpl, 'schematic');
    assert.equal(res.success, true, res.errors.join('; '));
    const vCap = res.waveforms.find((w) => w.id.includes('VCAP'));
    assert.ok(vCap, 'Expected capacitor voltage waveform');
    return vCap.values[vCap.values.length - 1];
  };

  const coarseFinal = runAtStep(5e-4);
  const fineFinal = runAtStep(1e-4);
  const analyticalFinal = 5 * (1 - Math.exp(-0.05 / (1000 * 10e-6)));

  assert.ok(
    Math.abs(fineFinal - analyticalFinal) < Math.abs(coarseFinal - analyticalFinal),
    `Expected timestep refinement to reduce final-voltage error; coarse=${coarseFinal}, fine=${fineFinal}, analytical=${analyticalFinal}`
  );
});

test('Inductor transient analysis reports a finite current waveform', () => {
  const tpl = structuredClone(CIRCUIT_TEMPLATES[4]);
  const seriesElement = tpl.components.find((c) => c.id === 'c_r1')!;
  seriesElement.typeId = 'inductor';
  seriesElement.ref = 'L1';
  seriesElement.properties = { inductance: 10e-3, seriesResistance: 10 };
  tpl.simulationConfig.mode = 'tran';
  tpl.simulationConfig.tranDuration = 0.01;
  tpl.simulationConfig.tranStep = 1e-5;

  const res = runSpiceSimulation(tpl, 'schematic');
  assert.equal(res.success, true, res.errors.join('; '));
  const inductorCurrent = res.waveforms.find((w) => w.id === 'I(L1)');
  assert.ok(inductorCurrent, 'Expected an inductor current waveform');
  assert.equal(inductorCurrent.values.length, res.xAxis.length);
  assert.ok(inductorCurrent.values.every(Number.isFinite), 'Inductor current samples must be finite');
  assert.ok(
    Math.max(...inductorCurrent.values) > 0,
    'A DC step should produce a positive inductor current in this series circuit'
  );
  const finalInductorCurrent = inductorCurrent.values[inductorCurrent.values.length - 1];
  assert.ok(
    Math.abs(res.componentOp[seriesElement.id].current - finalInductorCurrent) < 1e-9,
    'The reported final inductor operating-point current should match the final transient sample'
  );
  const capacitorCurrent = res.waveforms.find((w) => w.id === 'I(C1)');
  assert.ok(capacitorCurrent, 'Expected a capacitor current waveform');
  const finalCapacitorCurrent = capacitorCurrent.values[capacitorCurrent.values.length - 1];
  assert.ok(
    Math.abs(res.componentOp['c_c1'].current - finalCapacitorCurrent) < 1e-9,
    'The reported final capacitor operating-point current should match the final transient sample'
  );
});

test('NPN common-emitter bias point reports a forward-active operating point', () => {
  const tpl = structuredClone(CIRCUIT_TEMPLATES[0]);
  tpl.components = [
    tpl.components.find((c) => c.id === 'c_v1')!,
    { id: 'rb', typeId: 'resistor', ref: 'RB', properties: { resistance: 220000 }, schematic: { x: 320, y: 240, rotation: 0, mirror: false }, breadboard: { x: 0, y: 0, rotation: 0, pinHoles: {} } },
    { id: 'rc', typeId: 'resistor', ref: 'RC', properties: { resistance: 1000 }, schematic: { x: 560, y: 200, rotation: 90, mirror: false }, breadboard: { x: 0, y: 0, rotation: 0, pinHoles: {} } },
    { id: 'q1', typeId: 'npn', ref: 'Q1', properties: { model: '2N2222', beta: 150 }, schematic: { x: 440, y: 240, rotation: 0, mirror: false }, breadboard: { x: 0, y: 0, rotation: 0, pinHoles: {} } },
    tpl.components.find((c) => c.id === 'c_gnd')!,
  ];
  tpl.schematicWires = [
    { id: 'vcc_base', points: [{ x: 240, y: 200 }, { x: 240, y: 240 }, { x: 280, y: 240 }] },
    { id: 'base_q', points: [{ x: 360, y: 240 }, { x: 400, y: 240 }] },
    { id: 'vcc_collector', points: [{ x: 240, y: 200 }, { x: 560, y: 160 }] },
    { id: 'collector_q', points: [{ x: 560, y: 240 }, { x: 520, y: 240 }, { x: 520, y: 200 }, { x: 460, y: 200 }] },
    { id: 'emitter_gnd', points: [{ x: 460, y: 280 }, { x: 460, y: 320 }, { x: 320, y: 320 }] },
    { id: 'source_gnd', points: [{ x: 240, y: 280 }, { x: 240, y: 320 }, { x: 320, y: 320 }] },
  ];
  tpl.schematicJunctions = [{ id: 'j_vcc', x: 240, y: 200 }, { id: 'j_gnd', x: 320, y: 320 }];
  tpl.schematicNetLabels = [];
  tpl.simulationConfig.mode = 'op';
  const res = runSpiceSimulation(tpl, 'schematic');
  assert.equal(res.success, true, res.errors.join('; '));
  const q1 = res.componentOp.q1;
  assert.ok(q1, 'Expected Q1 operating-point data');
  assert.ok(q1.pinVoltages.base - q1.pinVoltages.emitter > 0.5, 'Expected forward-biased base-emitter junction');
  assert.ok(q1.pinVoltages.collector - q1.pinVoltages.emitter > 0.2, 'Expected collector above emitter');
  // First-order load-line reference: (5 V - VBE) / 220 kΩ × β, with VBE near 0.55 V for this simplified Shockley model.
  // This predicts approximately 3 mA collector current and about 2 V at the collector.
  assert.ok(q1.current > 0.0024 && q1.current < 0.0035, 'Expected collector current near the 3 mA load-line estimate, got ' + q1.current);
  assert.ok(q1.pinVoltages.collector > 1.5 && q1.pinVoltages.collector < 2.8, 'Expected collector voltage near 2 V, got ' + q1.pinVoltages.collector);
  assert.equal(q1.stateLabel, 'FORWARD ACTIVE');
});

test('Series RLC step response shows the expected underdamped capacitor overshoot', () => {
  const tpl = structuredClone(CIRCUIT_TEMPLATES[4]);
  const inductor = tpl.components.find((c) => c.id === 'c_r1')!;
  inductor.typeId = 'inductor';
  inductor.ref = 'L1';
  inductor.properties = { inductance: 10e-3, seriesResistance: 0.01 };
  const capacitor = tpl.components.find((c) => c.id === 'c_c1')!;
  capacitor.schematic.x = 620;
  tpl.components.push({ id: 'c_series_r', typeId: 'resistor', ref: 'R2', properties: { resistance: 10 }, schematic: { x: 520, y: 180, rotation: 0, mirror: false }, breadboard: { x: 0, y: 0, rotation: 0, pinHoles: {} } });
  tpl.schematicWires = [
    { id: 'w1', points: [{ x: 220, y: 200 }, { x: 220, y: 180 }, { x: 300, y: 180 }] },
    { id: 'w2', points: [{ x: 380, y: 180 }, { x: 480, y: 180 }] },
    { id: 'w3', points: [{ x: 560, y: 180 }, { x: 620, y: 180 }, { x: 620, y: 200 }], netLabel: 'VCAP' },
    { id: 'w4', points: [{ x: 220, y: 280 }, { x: 220, y: 320 }, { x: 620, y: 320 }, { x: 620, y: 280 }] },
  ];
  tpl.schematicJunctions = [{ id: 'j1', x: 320, y: 320 }];
  tpl.schematicNetLabels = [{ id: 'nl1', name: 'VCAP', x: 620, y: 180 }];
  tpl.simulationConfig.mode = 'tran';
  tpl.simulationConfig.tranDuration = 0.01;
  tpl.simulationConfig.tranStep = 2e-5;
  const res = runSpiceSimulation(tpl, 'schematic');
  assert.equal(res.success, true, res.errors.join('; '));
  const vCap = res.waveforms.find((w) => w.id.includes('VCAP'));
  assert.ok(vCap, 'Expected capacitor voltage waveform');
  const peakIndex = vCap.values.reduce((best, value, index, values) => value > values[best] ? index : best, 0);
  const peakVoltage = vCap.values[peakIndex];
  const peakTime = res.xAxis[peakIndex];
  const alpha = 10 / (2 * 10e-3);
  const omega0 = 1 / Math.sqrt(10e-3 * 10e-6);
  const omegaD = Math.sqrt(omega0 * omega0 - alpha * alpha);
  const expectedPeakTime = Math.PI / omegaD;
  const expectedPeakVoltage = 5 * (1 + Math.exp(-alpha * expectedPeakTime));
  assert.ok(Math.abs(peakTime - expectedPeakTime) < 3e-4, 'Unexpected first RLC peak time: ' + peakTime);
  assert.ok(Math.abs(peakVoltage - expectedPeakVoltage) < 0.8, 'Expected RLC peak near ' + expectedPeakVoltage + 'V, got ' + peakVoltage);
});

test('PNP common-emitter bias point reports a forward-active operating point', () => {
  const tpl = structuredClone(CIRCUIT_TEMPLATES[0]);
  tpl.components = [
    tpl.components.find((c) => c.id === 'c_v1')!,
    { id: 'rbp', typeId: 'resistor', ref: 'RBP', properties: { resistance: 220000 }, schematic: { x: 320, y: 240, rotation: 0, mirror: false }, breadboard: { x: 0, y: 0, rotation: 0, pinHoles: {} } },
    { id: 'rcp', typeId: 'resistor', ref: 'RCP', properties: { resistance: 1000 }, schematic: { x: 560, y: 280, rotation: 90, mirror: false }, breadboard: { x: 0, y: 0, rotation: 0, pinHoles: {} } },
    { id: 'qp1', typeId: 'pnp', ref: 'QP1', properties: { model: '2N3906', beta: 120 }, schematic: { x: 440, y: 240, rotation: 0, mirror: false }, breadboard: { x: 0, y: 0, rotation: 0, pinHoles: {} } },
    tpl.components.find((c) => c.id === 'c_gnd')!,
  ];
  tpl.schematicWires = [
    { id: 'vcc_emitter', points: [{ x: 240, y: 200 }, { x: 240, y: 160 }, { x: 460, y: 160 }, { x: 460, y: 200 }] },
    { id: 'base_pnp', points: [{ x: 400, y: 240 }, { x: 360, y: 240 }] },
    { id: 'base_ground', points: [{ x: 280, y: 240 }, { x: 280, y: 280 }, { x: 240, y: 280 }] },
    { id: 'collector_rc', points: [{ x: 460, y: 280 }, { x: 520, y: 280 }, { x: 520, y: 240 }, { x: 560, y: 240 }] },
    { id: 'rc_ground', points: [{ x: 560, y: 320 }, { x: 560, y: 360 }, { x: 320, y: 360 }, { x: 320, y: 320 }] },
    { id: 'source_ground', points: [{ x: 240, y: 280 }, { x: 240, y: 320 }, { x: 320, y: 320 }] },
  ];
  tpl.schematicJunctions = [{ id: 'j_gnd', x: 320, y: 320 }];
  tpl.schematicNetLabels = [];
  tpl.simulationConfig.mode = 'op';
  const res = runSpiceSimulation(tpl, 'schematic');
  assert.equal(res.success, true, res.errors.join('; '));
  const qp1 = res.componentOp.qp1;
  assert.ok(qp1, 'Expected QP1 operating-point data');
  assert.ok(qp1.pinVoltages.emitter - qp1.pinVoltages.base > 0.5, 'Expected forward-biased emitter-base junction');
  assert.ok(qp1.pinVoltages.emitter - qp1.pinVoltages.collector > 0.2, 'Expected emitter above collector');
  // First-order load-line reference: (5 V - VEB) / 220 kΩ × β, giving roughly 2.4 mA for VEB near 0.55 V.
  // The 1 kΩ collector load then places the collector around 2.4 V above ground.
  assert.ok(qp1.current > 0.0018 && qp1.current < 0.0030, 'Expected collector current near the 2.4 mA load-line estimate, got ' + qp1.current);
  assert.ok(qp1.pinVoltages.collector > 1.5 && qp1.pinVoltages.collector < 3.3, 'Expected collector voltage near 2.4 V, got ' + qp1.pinVoltages.collector);
  assert.equal(qp1.stateLabel, 'FORWARD ACTIVE');
});


test('Series RLC timestep refinement moves the first peak toward the analytical response', () => {
  const runAtStep = (tranStep: number) => {
    const tpl = structuredClone(CIRCUIT_TEMPLATES[4]);
    const inductor = tpl.components.find((c) => c.id === 'c_r1')!;
    inductor.typeId = 'inductor';
    inductor.ref = 'L1';
    inductor.properties = { inductance: 10e-3, seriesResistance: 0.01 };
    const capacitor = tpl.components.find((c) => c.id === 'c_c1')!;
    capacitor.schematic.x = 620;
    tpl.components.push({ id: 'c_series_r', typeId: 'resistor', ref: 'R2', properties: { resistance: 10 }, schematic: { x: 520, y: 180, rotation: 0, mirror: false }, breadboard: { x: 0, y: 0, rotation: 0, pinHoles: {} } });
    tpl.schematicWires = [
      { id: 'w1', points: [{ x: 220, y: 200 }, { x: 220, y: 180 }, { x: 300, y: 180 }] },
      { id: 'w2', points: [{ x: 380, y: 180 }, { x: 480, y: 180 }] },
      { id: 'w3', points: [{ x: 560, y: 180 }, { x: 620, y: 180 }, { x: 620, y: 200 }], netLabel: 'VCAP' },
      { id: 'w4', points: [{ x: 220, y: 280 }, { x: 220, y: 320 }, { x: 620, y: 320 }, { x: 620, y: 280 }] },
    ];
    tpl.schematicJunctions = [{ id: 'j1', x: 320, y: 320 }];
    tpl.schematicNetLabels = [{ id: 'nl1', name: 'VCAP', x: 620, y: 180 }];
    tpl.simulationConfig.mode = 'tran';
    tpl.simulationConfig.tranDuration = 0.01;
    tpl.simulationConfig.tranStep = tranStep;
    const res = runSpiceSimulation(tpl, 'schematic');
    assert.equal(res.success, true, res.errors.join('; '));
    const vCap = res.waveforms.find((w) => w.id.includes('VCAP'));
    assert.ok(vCap, 'Expected capacitor voltage waveform');
    const peakIndex = vCap.values.reduce((best, value, index, values) => value > values[best] ? index : best, 0);
    return { peakTime: res.xAxis[peakIndex], peakVoltage: vCap.values[peakIndex] };
  };

  const alpha = 10 / (2 * 10e-3);
  const omega0 = 1 / Math.sqrt(10e-3 * 10e-6);
  const omegaD = Math.sqrt(omega0 * omega0 - alpha * alpha);
  const expectedPeakTime = Math.PI / omegaD;
  const expectedPeakVoltage = 5 * (1 + Math.exp(-alpha * expectedPeakTime));
  const coarse = runAtStep(1e-4);
  const fine = runAtStep(2e-5);
  const coarseError = Math.hypot(coarse.peakTime - expectedPeakTime, (coarse.peakVoltage - expectedPeakVoltage) * 1e-4);
  const fineError = Math.hypot(fine.peakTime - expectedPeakTime, (fine.peakVoltage - expectedPeakVoltage) * 1e-4);

  assert.ok(
    fineError < coarseError,
    `Expected finer timestep to reduce combined RLC peak error; coarse=${JSON.stringify(coarse)}, fine=${JSON.stringify(fine)}`
  );
});

test('AC RC low-pass Bode magnitude and phase match analytical response across a frequency sweep', () => {
  const tpl = structuredClone(CIRCUIT_TEMPLATES[4]);
  const source = tpl.components.find((c) => c.id === 'c_v1')!;
  source.typeId = 'ac_source';
  source.properties = {
    amplitude: 1,
    frequency: 100,
    dcOffset: 0,
    phase: 0,
    acMagnitude: 1,
  };
  tpl.simulationConfig.mode = 'ac';
  tpl.simulationConfig.acStartFreq = 1;
  tpl.simulationConfig.acStopFreq = 10000;
  tpl.simulationConfig.acPointsPerDecade = 10;

  const result = runSpiceSimulation(tpl, 'schematic');
  assert.equal(result.success, true, result.errors.join('; '));
  const output = result.waveforms.find((w) => w.id.includes('VCAP'));
  assert.ok(output, 'Expected capacitor output Bode trace');
  assert.ok(output.phaseValues, 'Expected Bode phase trace');
  assert.equal(output.values.length, result.xAxis.length);
  assert.equal(output.phaseValues.length, result.xAxis.length);
  assert.ok(result.xAxis.length >= 30, 'Expected a multi-decade frequency sweep');

  const resistance = 1000;
  const capacitance = 10e-6;
  for (let i = 0; i < result.xAxis.length; i++) {
    const frequency = result.xAxis[i];
    const omegaRC = 2 * Math.PI * frequency * resistance * capacitance;
    const expectedMagnitudeDb = 20 * Math.log10(1 / Math.sqrt(1 + omegaRC * omegaRC));
    const expectedPhaseDeg = -(Math.atan(omegaRC) * 180) / Math.PI;
    assert.ok(
      Math.abs(output.values[i] - expectedMagnitudeDb) < 0.5,
      'Magnitude mismatch at ' + frequency + ' Hz: expected ' + expectedMagnitudeDb + ' dB, got ' + output.values[i] + ' dB'
    );
    assert.ok(
      Math.abs(output.phaseValues[i] - expectedPhaseDeg) < 2,
      'Phase mismatch at ' + frequency + ' Hz: expected ' + expectedPhaseDeg + '°, got ' + output.phaseValues[i] + '°'
    );
  }
});

test('RC charging current error at 50 ms decreases when the Backward Euler timestep is reduced', () => {
  const runAtStep = (tranStep: number) => {
    const tpl = structuredClone(CIRCUIT_TEMPLATES[4]);
    tpl.simulationConfig.mode = 'tran';
    tpl.simulationConfig.tranDuration = 0.05;
    tpl.simulationConfig.tranStep = tranStep;
    const result = runSpiceSimulation(tpl, 'schematic');
    assert.equal(result.success, true, result.errors.join('; '));
    const current = result.waveforms.find((w) => w.id === 'I(C1)');
    assert.ok(current, 'Expected capacitor charging-current waveform');
    assert.equal(result.xAxis[result.xAxis.length - 1], 0.05);
    return current.values[current.values.length - 1];
  };

  const coarseCurrent = runAtStep(200e-6);
  const fineCurrent = runAtStep(100e-6);
  const analyticalCurrent = (5 / 1000) * Math.exp(-0.05 / (1000 * 10e-6));
  const coarseError = Math.abs(coarseCurrent - analyticalCurrent);
  const fineError = Math.abs(fineCurrent - analyticalCurrent);

  assert.ok(
    Math.abs(coarseCurrent - 34.70e-6) < 0.2e-6,
    'Expected the original 200 µs case near 34.70 µA, got ' + (coarseCurrent * 1e6).toFixed(3) + ' µA'
  );
  assert.ok(
    Math.abs(analyticalCurrent - 33.69e-6) < 0.02e-6,
    'Expected analytical current near 33.69 µA, got ' + (analyticalCurrent * 1e6).toFixed(3) + ' µA'
  );
  assert.ok(
    fineError < coarseError,
    'Expected 100 µs timestep to reduce current error; coarse=' + (coarseCurrent * 1e6) + ' µA, fine=' + (fineCurrent * 1e6) + ' µA, analytical=' + (analyticalCurrent * 1e6) + ' µA'
  );
});
