export type ComponentCategory =
  | 'passive'
  | 'semiconductor'
  | 'power'
  | 'switches'
  | 'ic'
  | 'output'
  | 'instruments';

export type PinElectricalType = 'passive' | 'power' | 'ground' | 'input' | 'output' | 'bidirectional';

export interface PinDefinition {
  id: string;
  name: string;
  number: string;
  /** Offset in pixels relative to component center in schematic (at rotation 0, unmirrored) */
  dx: number;
  dy: number;
  type: PinElectricalType;
}

export interface PropertySchemaField {
  key: string;
  label: string;
  type: 'number' | 'string' | 'select' | 'boolean';
  unit?: string;
  min?: number;
  max?: number;
  step?: number;
  options?: { label: string; value: string }[];
}

export interface ComponentDefinition {
  typeId: string;
  name: string;
  shortName: string;
  category: ComponentCategory;
  refPrefix: string;
  spicePrefix: string;
  description: string;
  datasheetNote: string;
  pins: PinDefinition[];
  defaultProperties: Record<string, string | number | boolean>;
  propertySchema: PropertySchemaField[];
  breadboardMountable: boolean;
  /** Default breadboard pin span or footprint type */
  breadboardFootprint:
    | 'axial-2'
    | 'radial-2'
    | 'pot-3'
    | 'to92-3'
    | 'dip8'
    | 'tactile-4'
    | 'switch-3'
    | 'bench-2'
    | 'single-1'
    | 'display-8'
    | 'instrument-2'
    | 'scope-4';
}

export interface SchematicPlacement {
  x: number;
  y: number;
  rotation: 0 | 90 | 180 | 270;
  mirror: boolean;
}

export interface BreadboardPlacement {
  /** Anchor coordinate on the breadboard canvas (px) for off-board or dragged items */
  x: number;
  y: number;
  rotation: 0 | 90 | 180 | 270;
  /** Mapping of pinId -> breadboard holeId (e.g. "E12", "TP_5", "BN_10") */
  pinHoles: Record<string, string>;
  /** True when mounted off-board (bench power supply, multimeter, scope) */
  offBoard?: boolean;
}

export interface PlacedComponent {
  id: string;
  typeId: string;
  ref: string;
  properties: Record<string, string | number | boolean>;
  schematic: SchematicPlacement;
  breadboard: BreadboardPlacement;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface SchematicWire {
  id: string;
  points: Point2D[];
  netLabel?: string;
  color?: string;
}

export interface SchematicJunction {
  id: string;
  x: number;
  y: number;
}

export interface SchematicNetLabel {
  id: string;
  name: string;
  x: number;
  y: number;
  isBus?: boolean;
}

export interface BreadboardWire {
  id: string;
  fromHole: string;
  toHole: string;
  color: string;
  bendOffset?: number;
}

export type AnalysisMode = 'op' | 'tran' | 'ac';

export interface SimulationConfig {
  mode: AnalysisMode;
  /** Transient duration in seconds */
  tranDuration: number;
  /** Transient time step in seconds */
  tranStep: number;
  /** AC start frequency (Hz) */
  acStartFreq: number;
  /** AC stop frequency (Hz) */
  acStopFreq: number;
  /** Points per decade for AC sweep */
  acPointsPerDecade: number;
  /** Ambient temperature in Celsius */
  temperature: number;
}

export type WorkspaceMode = 'schematic' | 'breadboard' | 'split';

export interface EditorPreferences {
  activeMode: WorkspaceMode;
  gridSnap: boolean;
  showGrid: boolean;
  showPinNames: boolean;
  showProbeValues: boolean;
  wireColor: string;
}

export interface PinConnectionRef {
  componentId: string;
  componentRef: string;
  pinId: string;
  pinName: string;
}

export interface ElectricalNet {
  id: string;
  name: string;
  isGround: boolean;
  pins: PinConnectionRef[];
  holes: string[];
}

export interface ConnectivityResult {
  nets: ElectricalNet[];
  pinToNet: Record<string, string>; // key: `${componentId}:${pinId}` -> netId
  holeToNet: Record<string, string>; // key: holeId -> netId
  diagnostics: string[];
  sourceMode: 'schematic' | 'breadboard';
}

export interface ComponentOperatingPoint {
  componentId: string;
  ref: string;
  typeId: string;
  voltageDrop: number;
  current: number;
  power: number;
  pinVoltages: Record<string, number>;
  stateLabel?: string;
}

export interface WaveformSeries {
  id: string;
  label: string;
  unit: 'V' | 'A' | 'dB' | 'deg';
  values: number[];
  phaseValues?: number[];
}

export interface SimulationResult {
  success: boolean;
  engine: 'ngspice' | 'cirvex-mna';
  mode: AnalysisMode;
  timestamp: string;
  errors: string[];
  warnings: string[];
  netlist: string;
  nodeVoltages: Record<string, number>;
  componentOp: Record<string, ComponentOperatingPoint>;
  /** X-axis: time (s) for 'tran', frequency (Hz) for 'ac' */
  xAxis: number[];
  xLabel: string;
  xUnit: string;
  waveforms: WaveformSeries[];
  solveDurationMs: number;
}

export interface CircuitProject {
  schemaVersion: string;
  id: string;
  name: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  components: PlacedComponent[];
  schematicWires: SchematicWire[];
  schematicJunctions: SchematicJunction[];
  schematicNetLabels: SchematicNetLabel[];
  breadboardWires: BreadboardWire[];
  simulationConfig: SimulationConfig;
  preferences: EditorPreferences;
  /** Tracks which topology was last actively wired so simulation uses the active circuit */
  activeTopology: 'schematic' | 'breadboard';
}

export interface UserSettings {
  defaultGridSnap: boolean;
  autosaveEnabled: boolean;
  defaultTranDuration: number;
  defaultWireColor: string;
}
