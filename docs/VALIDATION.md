# CIRVEX Validation Notes

This document separates automated regression coverage, analytical comparisons, external simulator comparisons and preliminary runtime measurements. Passing tests establish only the stated assertions; they do not establish general SPICE equivalence or accuracy for every component and topology.

## Automated regression coverage

The current automated suite contains 24 regression test cases covering:

| Area | Coverage and interpretation |
|---|---|
| Schematic connectivity | Crossing wires remain separate unless an explicit junction is present |
| Breadboard connectivity | The central IC channel isolates rows E and F |
| DC resistive circuits | Single-resistor, series-divider and parallel-resistor voltages and currents |
| LED circuit | Forward voltage, current range and LED state for a series LED example |
| RC transient | Selected charging-waveform samples compared with analytical RC behaviour |
| AC response | Resistive divider and RC low-pass magnitude/phase; multi-decade sweep compared with analytical response |
| NE555 transient | Astable output reaches expected low and high logic levels in the tested configuration |
| Ground validation | A circuit without a ground reference is rejected |
| Transient sample limit | A warning is returned when the requested timestep is coarsened to respect the sample budget |
| RC timestep refinement | Finer timestep reduces selected voltage/current error; the 50 ms current is checked against the analytical 33.69 µA value |
| Inductor transient | Current waveform is finite and positive; reported final component current is consistent with the final waveform sample |
| NPN and PNP operating points | Simplified transistor-model behaviour is checked against approximate hand load-line estimates; this is not independent device-model validation |
| Series RLC transient | Underdamped response peak time and overshoot are compared with an analytical second-order reference, including timestep refinement |
| AC failure handling | Singular frequency-point solves produce an explicit analysis failure rather than silently omitted data |

## External comparisons performed

The following external comparisons were captured using LTspice. The comparison scope is deliberately limited to the stated examples.

| Case | External reference | CIRVEX observation | Status and limitation |
|---|---|---|---|
| RC low-pass AC response | LTspice AC sweep with 1 V AC source and 1 kΩ / 10 µF network | CIRVEX internal AC sweep is also checked against the analytical low-pass response | External sweep evidence captured; this is a selected linear network, not broad AC validation |
| Diode DC operating point | LTspice 1N4148 series circuit, 5 V source and 1 kΩ resistor | CIRVEX reported approximately 4.338 V at the resistor/diode node, about 0.662 V diode drop and about 4.34 mA | Close selected operating-point comparison; CIRVEX uses a simplified diode model, so this does not validate all diode conditions |
| Series RLC transient | LTspice transient simulation of the 5 V step, 100 Ω, 10 mH and 10 µF network | At approximately 3 ms, CIRVEX capacitor voltage was about 4.760 V and LTspice about 4.807 V | Selected-point comparison only; cursor times were not identical, so it must not be presented as a full waveform-error study |
| NPN bias point | LTspice 2N2222 setup | The observed results differed from CIRVEX's simplified transistor-model results | Not accepted as a validated match: model parameters/device models were not demonstrated to be identical. Do not claim external BJT validation |

## Preliminary runtime benchmark

A simple DC series-resistor network was used to observe the solver time displayed by the CIRVEX application as the number of resistors increased. Each circuit used a 5 V DC source, equal 1 kΩ resistors in series and ground. Five displayed timings were collected for each size. The median is reported below.

| Series resistors | Non-ground nodes in tested topology | Five displayed solver times (ms) | Median (ms) |
|---:|---:|---|---:|
| 1 | 1 | 0.3, 0.3, 0.3, 0.3, 0.3 | 0.3 |
| 2 | 2 | 0.3, 0.3, 0.3, 0.3, 0.3 | 0.3 |
| 4 | 4 | 0.4, 0.4, 0.4, 0.4, 0.4 | 0.4 |
| 8 | 8 | 1.1, 0.6, 1.4, 0.6, 0.6 | 0.6 |
| 16 | 16 | 1.0, 1.7, 1.3, 0.8, 0.9 | 1.0 |

These are application-displayed single-run timings repeated five times per circuit size, not independently instrumented solver-only timings. The display resolution is 0.1 ms. Hardware, browser load, server load and network conditions were not controlled. The measurements are therefore preliminary observations for these five small resistive circuits; they do not establish asymptotic complexity, maximum supported circuit size or general scalability. A future controlled benchmark should instrument solver execution directly, report platform specifications, warm-up policy and repeated-run distributions.

## Solver implementation and limitations

- The engine uses a custom Modified Nodal Analysis (MNA) implementation with dense Gaussian elimination and partial pivoting.
- Nonlinear operating points use Newton–Raphson iteration. A solution is rejected when the iteration budget is exhausted without meeting the convergence criterion.
- Transient capacitor and inductor companion models use Backward Euler integration.
- Transient runs are currently limited to 600 intervals. If the requested step would exceed that budget, the effective step is increased and a warning is returned.
- AC frequency points are treated as required solves: if the complex MNA system is singular at a point, the analysis returns an explicit failure with the frequency instead of silently omitting that point.
- The inductor waveform regression test checks finite, positive samples and consistency of the final reported current; it is not, by itself, an independent analytical accuracy benchmark for all RL/RLC circuits.
- BJT operating-point values are based on simplified transistor models. External quantitative BJT validation remains unresolved.
- The multimeter's transient display reports the final sample rather than waveform-wide true RMS.

## Remaining validation before strong publication claims

1. Resolve the NPN/PNP external comparison using demonstrably equivalent device models or measured reference data; otherwise retain it explicitly as unresolved.
2. If a quantitative external RLC error is desired, compare matched cursor times or export both waveforms and calculate a defined error metric. The current selected-point evidence is not a full waveform validation.
3. For stronger performance claims, repeat the benchmark with direct solver-only timing instrumentation and controlled hardware/server conditions.
4. Record the exact numerical RC current values from the passing automated test output when preparing the final manuscript; do not infer unreported intermediate values.

## Reporting rule

Do not describe CIRVEX as fully SPICE-compatible. Report the exact circuits, parameters, tolerances, solver settings and known limitations alongside each result. Distinguish automated regression tests, analytical comparisons and external LTspice comparisons.
