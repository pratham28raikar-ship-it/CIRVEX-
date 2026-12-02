import { getComponentDef, getTransformedPinPosition } from '../data/componentLibrary';
import { BREADBOARD_HOLE_MAP } from '../components/breadboard/BreadboardGeometry';
import {
  CircuitProject,
  ConnectivityResult,
  ElectricalNet,
  PinConnectionRef,
  Point2D,
} from '../types/circuit';

class DisjointSet {
  private parent: Map<string, string> = new Map();

  add(x: string) {
    if (!this.parent.has(x)) {
      this.parent.set(x, x);
    }
  }

  find(x: string): string {
    this.add(x);
    let root = x;
    while (this.parent.get(root) !== root) {
      root = this.parent.get(root)!;
    }
    let curr = x;
    while (curr !== root) {
      const next = this.parent.get(curr)!;
      this.parent.set(curr, root);
      curr = next;
    }
    return root;
  }

  union(a: string, b: string) {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) {
      this.parent.set(rb, ra);
    }
  }

  keys(): string[] {
    return Array.from(this.parent.keys());
  }
}

const EPS = 3; // 3px snap tolerance

function pointKey(p: Point2D): string {
  return `${Math.round(p.x / 5) * 5},${Math.round(p.y / 5) * 5}`;
}

function isPointOnSegment(p: Point2D, a: Point2D, b: Point2D): boolean {
  const minX = Math.min(a.x, b.x) - EPS;
  const maxX = Math.max(a.x, b.x) + EPS;
  const minY = Math.min(a.y, b.y) - EPS;
  const maxY = Math.max(a.y, b.y) + EPS;
  if (p.x < minX || p.x > maxX || p.y < minY || p.y > maxY) return false;

  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1) {
    return Math.hypot(p.x - a.x, p.y - a.y) <= EPS;
  }
  const cross = Math.abs((p.y - a.y) * dx - (p.x - a.x) * dy) / Math.sqrt(lenSq);
  return cross <= EPS;
}

/**
 * Resolves electrical nets from the Schematic Editor topology.
 * IMPORTANT: Visually crossing wires DO NOT connect unless they share a vertex/endpoint
 * or an explicit SchematicJunction exists at the intersection!
 */
export function resolveSchematicConnectivity(project: CircuitProject): ConnectivityResult {
  const ds = new DisjointSet();
  const diagnostics: string[] = [];

  const pinNodes: { nodeId: string; ref: PinConnectionRef; pos: Point2D; isGround: boolean; netHint?: string }[] = [];

  // 1. Register every component pin and its transformed schematic coordinate
  for (const comp of project.components) {
    const def = getComponentDef(comp.typeId);
    if (!def) continue;

    for (const pin of def.pins) {
      const pos = getTransformedPinPosition(comp, pin.dx, pin.dy);
      const nodeId = `PIN:${comp.id}:${pin.id}`;
      ds.add(nodeId);

      const isGround = comp.typeId === 'ground';
      let netHint: string | undefined;
      if (comp.typeId === 'vcc_terminal') {
        netHint = String(comp.properties.netName || 'VCC');
      } else if (comp.typeId === 'ground') {
        netHint = '0';
      }

      pinNodes.push({
        nodeId,
        ref: {
          componentId: comp.id,
          componentRef: comp.ref,
          pinId: pin.id,
          pinName: pin.name,
        },
        pos,
        isGround,
        netHint,
      });
    }
  }

  // Direct pin-to-pin contact (if pins sit on exact same grid coordinate)
  for (let i = 0; i < pinNodes.length; i++) {
    for (let j = i + 1; j < pinNodes.length; j++) {
      if (
        Math.hypot(pinNodes[i].pos.x - pinNodes[j].pos.x, pinNodes[i].pos.y - pinNodes[j].pos.y) <= EPS
      ) {
        ds.union(pinNodes[i].nodeId, pinNodes[j].nodeId);
      }
    }
  }

  // Global ground ties & named power rail ties
  const globalGndIds = pinNodes.filter((p) => p.isGround).map((p) => p.nodeId);
  for (let i = 1; i < globalGndIds.length; i++) {
    ds.union(globalGndIds[0], globalGndIds[i]);
  }

  const namedPowerGroups: Record<string, string[]> = {};
  for (const p of pinNodes) {
    if (p.netHint && p.netHint !== '0') {
      if (!namedPowerGroups[p.netHint]) namedPowerGroups[p.netHint] = [];
      namedPowerGroups[p.netHint].push(p.nodeId);
    }
  }
  for (const group of Object.values(namedPowerGroups)) {
    for (let i = 1; i < group.length; i++) {
      ds.union(group[0], group[i]);
    }
  }

  // 2. Register wires: each wire is one continuous electrical conductor along its polyline vertices.
  // Wire endpoints connect to pins, junctions, or other wire endpoints at the exact endpoint coordinate.
  // Wire middle segments connect ONLY if a pin, a wire endpoint (T-junction created by terminating at a wire), or an explicit Junction sits on that segment!
  const endpointBuckets: Map<string, string[]> = new Map();
  const wireNodes: { nodeId: string; points: Point2D[]; netLabel?: string }[] = [];

  for (const wire of project.schematicWires) {
    if (wire.points.length < 2) continue;
    const wireNodeId = `WIRE:${wire.id}`;
    ds.add(wireNodeId);
    wireNodes.push({ nodeId: wireNodeId, points: wire.points, netLabel: wire.netLabel });

    const startKey = pointKey(wire.points[0]);
    const endKey = pointKey(wire.points[wire.points.length - 1]);
    if (!endpointBuckets.has(startKey)) endpointBuckets.set(startKey, []);
    if (!endpointBuckets.has(endKey)) endpointBuckets.set(endKey, []);
    endpointBuckets.get(startKey)!.push(wireNodeId);
    endpointBuckets.get(endKey)!.push(wireNodeId);
  }

  // Connect wires that share an endpoint coordinate (not mid-segment crossings!)
  for (const bucket of endpointBuckets.values()) {
    for (let i = 1; i < bucket.length; i++) {
      ds.union(bucket[0], bucket[i]);
    }
  }

  // Connect pins that touch any wire segment (endpoint or pin-on-wire)
  for (const p of pinNodes) {
    for (const w of wireNodes) {
      for (let s = 0; s < w.points.length - 1; s++) {
        if (isPointOnSegment(p.pos, w.points[s], w.points[s + 1])) {
          ds.union(p.nodeId, w.nodeId);
          break;
        }
      }
    }
  }

  // Connect wires that have an endpoint landing on another wire's segment (T-junction)
  for (const wA of wireNodes) {
    const ends = [wA.points[0], wA.points[wA.points.length - 1]];
    for (const endPt of ends) {
      for (const wB of wireNodes) {
        if (wA.nodeId === wB.nodeId) continue;
        for (let s = 0; s < wB.points.length - 1; s++) {
          if (isPointOnSegment(endPt, wB.points[s], wB.points[s + 1])) {
            ds.union(wA.nodeId, wB.nodeId);
            break;
          }
        }
      }
    }
  }

  // Connect explicit Junction dots to every wire segment passing through them
  for (const junc of project.schematicJunctions) {
    const jNodeId = `JUNC:${junc.id}`;
    ds.add(jNodeId);
    for (const w of wireNodes) {
      for (let s = 0; s < w.points.length - 1; s++) {
        if (isPointOnSegment(junc, w.points[s], w.points[s + 1])) {
          ds.union(jNodeId, w.nodeId);
          break;
        }
      }
    }
    for (const p of pinNodes) {
      if (Math.hypot(p.pos.x - junc.x, p.pos.y - junc.y) <= EPS) {
        ds.union(jNodeId, p.nodeId);
      }
    }
  }

  // 3. Connect Schematic NetLabels with identical names
  const labelGroups: Map<string, string[]> = new Map();
  for (const lbl of project.schematicNetLabels) {
    const lNodeId = `LBL:${lbl.id}`;
    ds.add(lNodeId);
    for (const w of wireNodes) {
      for (let s = 0; s < w.points.length - 1; s++) {
        if (isPointOnSegment(lbl, w.points[s], w.points[s + 1])) {
          ds.union(lNodeId, w.nodeId);
          break;
        }
      }
    }
    for (const p of pinNodes) {
      if (Math.hypot(p.pos.x - lbl.x, p.pos.y - lbl.y) <= EPS) {
        ds.union(lNodeId, p.nodeId);
      }
    }
    const cleanName = lbl.name.trim();
    if (cleanName) {
      if (!labelGroups.has(cleanName)) labelGroups.set(cleanName, []);
      labelGroups.get(cleanName)!.push(lNodeId);
    }
  }
  for (const group of labelGroups.values()) {
    for (let i = 1; i < group.length; i++) {
      ds.union(group[0], group[i]);
    }
  }

  // Also tie wires carrying matching netLabel strings
  const wireLabelGroups: Map<string, string[]> = new Map();
  for (const w of wireNodes) {
    if (w.netLabel?.trim()) {
      const name = w.netLabel.trim();
      if (!wireLabelGroups.has(name)) wireLabelGroups.set(name, []);
      wireLabelGroups.get(name)!.push(w.nodeId);
    }
  }
  for (const [name, group] of wireLabelGroups.entries()) {
    for (let i = 1; i < group.length; i++) {
      ds.union(group[0], group[i]);
    }
    const lblGrp = labelGroups.get(name);
    if (lblGrp && lblGrp.length > 0) {
      ds.union(group[0], lblGrp[0]);
    }
  }

  // 4. Materialize ElectricalNet[]
  const rootGroups: Map<string, { pins: PinConnectionRef[]; isGround: boolean; explicitNames: Set<string> }> =
    new Map();

  for (const p of pinNodes) {
    const root = ds.find(p.nodeId);
    if (!rootGroups.has(root)) {
      rootGroups.set(root, { pins: [], isGround: false, explicitNames: new Set() });
    }
    const g = rootGroups.get(root)!;
    g.pins.push(p.ref);
    if (p.isGround) g.isGround = true;
    if (p.netHint) g.explicitNames.add(p.netHint);
  }

  for (const lbl of project.schematicNetLabels) {
    const root = ds.find(`LBL:${lbl.id}`);
    const g = rootGroups.get(root);
    if (g && lbl.name.trim()) {
      g.explicitNames.add(lbl.name.trim());
      if (lbl.name.trim().toUpperCase() === 'GND' || lbl.name.trim() === '0') {
        g.isGround = true;
      }
    }
  }

  for (const w of wireNodes) {
    const root = ds.find(w.nodeId);
    const g = rootGroups.get(root);
    if (g && w.netLabel?.trim()) {
      g.explicitNames.add(w.netLabel.trim());
    }
  }

  const nets: ElectricalNet[] = [];
  const pinToNet: Record<string, string> = {};
  let autoNetIndex = 1;

  for (const [, group] of rootGroups.entries()) {
    if (group.pins.length === 0) continue;
    let netName = 'N001';
    if (group.isGround) {
      netName = '0';
    } else if (group.explicitNames.size > 0) {
      netName = Array.from(group.explicitNames)[0].replace(/[^a-zA-Z0-9_]/g, '_');
    } else {
      netName = `N${String(autoNetIndex++).padStart(3, '0')}`;
    }

    const netId = netName === '0' ? '0' : `NET_${netName}`;
    nets.push({
      id: netId,
      name: netName === '0' ? 'GND (0)' : netName,
      isGround: group.isGround,
      pins: group.pins,
      holes: [],
    });

    for (const pin of group.pins) {
      pinToNet[`${pin.componentId}:${pin.pinId}`] = netId;
    }
  }

  // Unconnected pin diagnostics
  for (const net of nets) {
    if (net.pins.length === 1 && !net.isGround) {
      const p = net.pins[0];
      const comp = project.components.find((c) => c.id === p.componentId);
      if (comp && comp.typeId !== 'vcc_terminal') {
        diagnostics.push(`Floating pin: ${p.componentRef}.${p.pinName} is unconnected in schematic.`);
      }
    }
  }

  return {
    nets,
    pinToNet,
    holeToNet: {},
    diagnostics,
    sourceMode: 'schematic',
  };
}

/**
 * Resolves electrical nets from the Solderless Breadboard topology:
 * - Holes in the same breadboard strip (A-E column, F-J column, Top +/-, Bot +/-) share connectivity.
 * - Jumper wires connect their fromHole and toHole.
 * - Component pins connect to their mapped breadboard holes.
 * - Ground component pins (or bench supply '-' tied to ground) establish Net 0.
 */
export function resolveBreadboardConnectivity(project: CircuitProject): ConnectivityResult {
  const ds = new DisjointSet();
  const diagnostics: string[] = [];

  // 1. Union all holes belonging to each physical breadboard strip
  const stripFirstHole: Record<string, string> = {};
  for (const hole of Object.values(BREADBOARD_HOLE_MAP)) {
    const hNode = `HOLE:${hole.id}`;
    ds.add(hNode);
    if (!stripFirstHole[hole.stripId]) {
      stripFirstHole[hole.stripId] = hNode;
    } else {
      ds.union(stripFirstHole[hole.stripId], hNode);
    }
  }

  // 2. Apply breadboard jumper wires
  for (const wire of project.breadboardWires) {
    if (BREADBOARD_HOLE_MAP[wire.fromHole] && BREADBOARD_HOLE_MAP[wire.toHole]) {
      ds.union(`HOLE:${wire.fromHole}`, `HOLE:${wire.toHole}`);
    } else {
      diagnostics.push(`Breadboard wire ${wire.id} references invalid hole (${wire.fromHole} -> ${wire.toHole}).`);
    }
  }

  // 3. Connect component pins to their mapped breadboard holes
  const pinNodes: { nodeId: string; ref: PinConnectionRef; isGround: boolean; holeId?: string }[] = [];

  for (const comp of project.components) {
    const def = getComponentDef(comp.typeId);
    if (!def) continue;

    for (const pin of def.pins) {
      const nodeId = `PIN:${comp.id}:${pin.id}`;
      ds.add(nodeId);

      const holeId = comp.breadboard?.pinHoles?.[pin.id];
      const isGround = comp.typeId === 'ground';

      if (holeId && BREADBOARD_HOLE_MAP[holeId]) {
        ds.union(nodeId, `HOLE:${holeId}`);
      } else if (comp.typeId !== 'ground' && comp.typeId !== 'vcc_terminal') {
        diagnostics.push(`${comp.ref}.${pin.name} is not plugged into a breadboard hole.`);
      }

      pinNodes.push({
        nodeId,
        ref: {
          componentId: comp.id,
          componentRef: comp.ref,
          pinId: pin.id,
          pinName: pin.name,
        },
        isGround,
        holeId,
      });
    }
  }

  // Global ground component ties
  const gndPins = pinNodes.filter((p) => p.isGround);
  for (let i = 1; i < gndPins.length; i++) {
    ds.union(gndPins[0].nodeId, gndPins[i].nodeId);
  }

  // Also treat explicit Ground pins plugged into holes, OR if a ground component is not on breadboard,
  // check if any breadboard wire/rail has a ground component attached.
  // If user didn't place a separate ground block on breadboard, allow '-' terminal of primary DC/Battery/AC source if mapped to TN/BN rail?
  // Wait: strict engineering rule requires a Ground reference (or GND symbol connected to a rail/hole) — let's make sure templates place the Ground clip onto the '-' rail!

  // 4. Materialize nets
  const rootGroups: Map<string, { pins: PinConnectionRef[]; holes: string[]; isGround: boolean }> = new Map();

  for (const p of pinNodes) {
    const root = ds.find(p.nodeId);
    if (!rootGroups.has(root)) {
      rootGroups.set(root, { pins: [], holes: [], isGround: false });
    }
    const g = rootGroups.get(root)!;
    g.pins.push(p.ref);
    if (p.isGround) g.isGround = true;
  }

  const holeToRoot: Record<string, string> = {};
  for (const hole of Object.values(BREADBOARD_HOLE_MAP)) {
    const root = ds.find(`HOLE:${hole.id}`);
    holeToRoot[hole.id] = root;
    const g = rootGroups.get(root);
    if (g) {
      g.holes.push(hole.id);
    }
  }

  const nets: ElectricalNet[] = [];
  const pinToNet: Record<string, string> = {};
  const holeToNet: Record<string, string> = {};
  let autoNetIndex = 1;

  for (const [root, group] of rootGroups.entries()) {
    if (group.pins.length === 0) continue;
    const netName = group.isGround ? '0' : `BB_${String(autoNetIndex++).padStart(3, '0')}`;
    const netId = group.isGround ? '0' : `NET_${netName}`;

    nets.push({
      id: netId,
      name: group.isGround ? 'GND (0)' : netName,
      isGround: group.isGround,
      pins: group.pins,
      holes: group.holes,
    });

    for (const pin of group.pins) {
      pinToNet[`${pin.componentId}:${pin.pinId}`] = netId;
    }
    for (const holeId of group.holes) {
      holeToNet[holeId] = netId;
    }
    void root;
  }

  return {
    nets,
    pinToNet,
    holeToNet,
    diagnostics,
    sourceMode: 'breadboard',
  };
}

export function resolveCircuitConnectivity(
  project: CircuitProject,
  overrideMode?: 'schematic' | 'breadboard'
): ConnectivityResult {
  const mode = overrideMode ?? project.activeTopology;
  return mode === 'breadboard'
    ? resolveBreadboardConnectivity(project)
    : resolveSchematicConnectivity(project);
}
