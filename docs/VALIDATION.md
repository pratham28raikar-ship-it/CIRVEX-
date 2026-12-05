# CIRVEX Validation Notes

This document records what the automated test suite currently checks. It is intentionally conservative: passing software tests demonstrate that the implemented code meets the stated assertions, not that every component model is equivalent to a commercial SPICE simulator.

## Automated checks currently in the test suite

| Area | Test coverage | What the test establishes |
|---|---|---|
| Schematic connectivity | Crossing wires, with and without an explicit junction | Crossing wires remain separate unless a junction is declared |
| Breadboard connectivity | Central IC channel | Rows E and F are electrically isolated |
| DC resistive circuits | Single resistor, series divider, parallel resistors | Calculated voltages and currents are within stated tolerances for these examples |
| LED circuit | DC source, current-limiting resistor and LED | Forward voltage, current range and LED state are checked |
| RC transient | Charging waveform | Selected waveform samples are checked against the expected RC charging behaviour |
| AC response | Resistive divider and RC low-pass | Gain for a 50/50 divider and phase lag at a selected RC frequency are checked; a 1 Hz–10 kHz multi-decade RC sweep checks magnitude and phase at every returned frequency against the analytical low-pass response |
| NE555 transient | Astable example | An output waveform is checked for both low and high levels |
| Ground validation | Missing ground reference | The simulator rejects a circuit without a ground reference |
| Transient sample limit | Requested timestep finer than the sample budget allows | The result reports when the requested timestep is coarsened |
| RC timestep refinement | Coarse and fine timestep runs | The finer run is required to reduce final-voltage error relative to the analytical RC result; the 50 ms capacitor current is also checked at 200 µs and 100 µs against the analytical 33.69 µA value, and the finer step must reduce the error |
| Inductor transient | Inductor current waveform | A finite, positive inductor-current waveform is required; final component current is checked against the last waveform sample |
| NPN bias point | Common-emitter 2N2222-style test circuit | Base-emitter forward bias, approximate 3 mA load-line current, collector voltage near 2 V and forward-active classification are checked |
| PNP bias point | Common-emitter 2N3906-style test circuit | Emitter-base forward bias, approximate 2.4 mA load-line current, collector voltage near 2.4 V and forward-active classification are checked |
| Series RLC transient | Underdamped 10 mH / 10 Ω / 10 µF step response | First capacitor-voltage peak time and overshoot are checked against the analytical second-order response; coarse and fine timestep peak errors are compared |

## Implementation details to interpret carefully

- The simulation engine uses a custom Modified Nodal Analysis (MNA) implementation with dense Gaussian elimination and partial pivoting.
- Nonlinear operating points use Newton–Raphson iteration. A solution is rejected when the iteration budget is exhausted without meeting the convergence criterion.
- Transient capacitor and inductor companion models use Backward Euler integration.
- Transient runs are currently limited to 600 intervals. If the requested step would exceed that budget, the effective step is increased and a warning is returned.
- AC frequency points are now treated as required solves: if the complex MNA system is singular at a point, the analysis returns an explicit failure with the frequency instead of silently omitting that point and producing misaligned traces.
- The inductor waveform test checks that current samples are present, finite and positive. It is not yet an analytical accuracy benchmark for an RL or RLC response.
- BJT operating-point values are currently derived from the simplified transistor model and require dedicated bias-point validation before quantitative accuracy claims are made.

## Validation still required before publication claims

1. Independent NPN and PNP bias-point comparisons against ngspice/LTspice or measured reference data; current tests use first-order hand load-line estimates.
2. A series RLC transient case compared with an analytical or independently generated reference response.
3. Broader timestep-convergence studies across additional inductor/RLC topologies and damping regimes.
4. Comparison against ngspice or LTspice for selected operating-point, transient and AC circuits.
5. Solver runtime measurements across increasing circuit sizes.
6. Record the RC current discrepancy as a Backward Euler timestep effect only after the new convergence test passes; include the measured 200 µs and 100 µs values in the paper. The exact numerical values should be taken from the passing test run, not estimated in advance.

## Reporting rule

Do not describe the simulator as fully SPICE-compatible or claim general numerical accuracy from the current test suite alone. Report the tested circuits, parameter values, tolerances, solver settings and known limitations alongside any results.
