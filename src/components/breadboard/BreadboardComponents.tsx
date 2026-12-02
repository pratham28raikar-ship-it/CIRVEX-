import React from 'react';
import { ComponentOperatingPoint, PlacedComponent } from '../../types/circuit';
import { BREADBOARD_HOLE_MAP, BB_PITCH } from './BreadboardGeometry';

const RESISTOR_BAND_COLORS = [
  '#1e293b', // 0 black
  '#78350f', // 1 brown
  '#dc2626', // 2 red
  '#ea580c', // 3 orange
  '#eab308', // 4 yellow
  '#16a34a', // 5 green
  '#2563eb', // 6 blue
  '#9333ea', // 7 violet
  '#64748b', // 8 grey
  '#f8fafc', // 9 white
];

export function getResistorBands(ohms: number): [string, string, string, string] {
  const val = Math.max(1, ohms);
  const exp = Math.floor(Math.log10(val)) - 1;
  const normalized = Math.round(val / Math.pow(10, exp));
  const d1 = Math.min(9, Math.max(0, Math.floor(normalized / 10)));
  const d2 = Math.min(9, Math.max(0, normalized % 10));
  const multIdx = Math.min(9, Math.max(0, exp));
  return [
    RESISTOR_BAND_COLORS[d1],
    RESISTOR_BAND_COLORS[d2],
    RESISTOR_BAND_COLORS[multIdx],
    '#ca8a04', // gold ±5%
  ];
}

interface Props {
  comp: PlacedComponent;
  selected: boolean;
  op?: ComponentOperatingPoint;
  onSelect: (id: string, e: React.MouseEvent) => void;
  onToggleSwitch?: (id: string) => void;
}

export const BreadboardComponentGraphic: React.FC<Props> = ({
  comp,
  selected,
  op,
  onSelect,
  onToggleSwitch,
}) => {
  const holes = comp.breadboard?.pinHoles || {};

  // Off-board bench power sources & ground clip sit cleanly above the breadboard
  if (comp.breadboard?.offBoard || ['dc_source', 'ac_source', 'battery', 'pulse_source', 'signal_generator', 'ground'].includes(comp.typeId)) {
    const ax = comp.breadboard?.x ?? 120;
    const ay = comp.breadboard?.y ?? 24;

    if (comp.typeId === 'ground') {
      const gndHole = holes.gnd ? BREADBOARD_HOLE_MAP[holes.gnd] : undefined;
      return (
        <g
          onClick={(e) => {
            e.stopPropagation();
            onSelect(comp.id, e);
          }}
          className="cursor-pointer"
        >
          {gndHole && (
            <path
              d={`M ${ax + 18} ${ay + 18} Q ${(ax + gndHole.x) / 2} ${ay - 8} ${gndHole.x} ${gndHole.y}`}
              fill="none"
              stroke="#0f172a"
              strokeWidth="2.5"
            />
          )}
          <rect
            x={ax}
            y={ay}
            width="38"
            height="22"
            rx="3"
            fill="#1e293b"
            stroke={selected ? '#2563eb' : '#475569'}
            strokeWidth={selected ? 2.5 : 1.2}
          />
          <text x={ax + 19} y={ay + 14} textAnchor="middle" fontSize="9.5" fontWeight="600" fill="#f8fafc" className="font-mono-tabular">
            GND
          </text>
        </g>
      );
    }

    const posHole = holes.pos ? BREADBOARD_HOLE_MAP[holes.pos] : undefined;
    const negHole = holes.neg ? BREADBOARD_HOLE_MAP[holes.neg] : undefined;
    const vLabel =
      comp.typeId === 'ac_source'
        ? `${comp.properties.amplitude ?? 5}V~`
        : comp.typeId === 'pulse_source'
          ? `${comp.properties.vPeak ?? 5}Vp`
          : `${comp.properties.voltage ?? (comp.typeId === 'battery' ? 9 : 5)}V`;

    return (
      <g
        onClick={(e) => {
          e.stopPropagation();
          onSelect(comp.id, e);
        }}
        className="cursor-pointer"
      >
        {posHole && (
          <path
            d={`M ${ax + 68} ${ay + 24} C ${ax + 68} ${ay + 42} ${posHole.x} ${posHole.y - 24} ${posHole.x} ${posHole.y}`}
            fill="none"
            stroke="#dc2626"
            strokeWidth="2.6"
          />
        )}
        {negHole && (
          <path
            d={`M ${ax + 48} ${ay + 24} C ${ax + 48} ${ay + 36} ${negHole.x} ${negHole.y - 20} ${negHole.x} ${negHole.y}`}
            fill="none"
            stroke="#1e293b"
            strokeWidth="2.6"
          />
        )}
        {/* Bench Supply / Battery Housing */}
        <rect
          x={ax}
          y={ay - 12}
          width="88"
          height="38"
          rx="4"
          fill="#f8fafc"
          stroke={selected ? '#2563eb' : '#94a3b8'}
          strokeWidth={selected ? 2.5 : 1.4}
        />
        <rect x={ax + 6} y={ay - 6} width="42" height="16" rx="2" fill="#0f172a" />
        <text x={ax + 27} y={ay + 5} textAnchor="middle" fontSize="9.5" fontWeight="600" fill="#38bdf8" className="font-mono-tabular">
          {vLabel}
        </text>
        <text x={ax + 68} y={ay + 4} textAnchor="middle" fontSize="8" fontWeight="600" fill="#475569" className="font-mono-tabular">
          {comp.ref}
        </text>
        <circle cx={ax + 48} cy={ay + 20} r="4.5" fill="#1e293b" stroke="#cbd5e1" strokeWidth="1" />
        <circle cx={ax + 68} cy={ay + 20} r="4.5" fill="#dc2626" stroke="#cbd5e1" strokeWidth="1" />
      </g>
    );
  }

  // On-board components mapped to breadboard holes
  const holeEntries = Object.entries(holes)
    .map(([pinId, hId]) => ({ pinId, hole: BREADBOARD_HOLE_MAP[hId] }))
    .filter((x) => Boolean(x.hole));

  if (holeEntries.length === 0) return null;

  // DIP-8 IC (NE555 / Op-Amp / Logic Gate) straddling E & F central ravine
  if (comp.typeId === 'ne555' || comp.typeId === 'opamp' || comp.typeId === 'and_gate') {
    const xs = holeEntries.map((e) => e.hole.x);
    const ys = holeEntries.map((e) => e.hole.y);
    const minX = Math.min(...xs) - 7;
    const maxX = Math.max(...xs) + 7;
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);

    return (
      <g
        onClick={(e) => {
          e.stopPropagation();
          onSelect(comp.id, e);
        }}
        className="cursor-pointer"
      >
        {/* IC metallic legs */}
        {holeEntries.map(({ pinId, hole }) => (
          <rect
            key={pinId}
            x={hole.x - 2}
            y={hole.y - 3}
            width="4"
            height="6"
            fill="#cbd5e1"
            stroke="#64748b"
            strokeWidth="0.6"
          />
        ))}
        {/* DIP-8 Epoxy Package */}
        <rect
          x={minX}
          y={minY + 3}
          width={Math.max(52, maxX - minX)}
          height={Math.max(24, maxY - minY - 6)}
          rx="2"
          fill="#1e293b"
          stroke={selected ? '#2563eb' : '#0f172a'}
          strokeWidth={selected ? 2.5 : 1}
        />
        {/* Pin 1 orientation notch */}
        <path
          d={`M ${minX} ${(minY + maxY) / 2 - 4} A 4 4 0 0 1 ${minX} ${(minY + maxY) / 2 + 4}`}
          fill="#475569"
        />
        <text
          x={(minX + maxX) / 2}
          y={(minY + maxY) / 2 + 3}
          textAnchor="middle"
          fontSize="9"
          fontWeight="600"
          fill="#e2e8f0"
          className="font-mono-tabular"
        >
          {comp.typeId === 'ne555' ? 'NE555' : comp.typeId === 'opamp' ? 'LM741' : '74HC08'}
        </text>
      </g>
    );
  }

  // Two-terminal on-board components (resistor, capacitor, diode, LED, switch, buzzer)
  const h1 = holeEntries[0].hole;
  const h2 = holeEntries[1]?.hole || h1;
  const cx = (h1.x + h2.x) / 2;
  const cy = (h1.y + h2.y) / 2;
  const angleDeg = (Math.atan2(h2.y - h1.y, h2.x - h1.x) * 180) / Math.PI;
  const dist = Math.hypot(h2.x - h1.x, h2.y - h1.y);

  if (comp.typeId === 'resistor') {
    const bands = getResistorBands(Number(comp.properties.resistance ?? 1000));
    const bodyLen = Math.min(34, Math.max(22, dist * 0.55));
    return (
      <g
        onClick={(e) => {
          e.stopPropagation();
          onSelect(comp.id, e);
        }}
        className="cursor-pointer"
      >
        <line x1={h1.x} y1={h1.y} x2={h2.x} y2={h2.y} stroke="#94a3b8" strokeWidth="2.5" />
        <circle cx={h1.x} cy={h1.y} r="3" fill="#64748b" />
        <circle cx={h2.x} cy={h2.y} r="3" fill="#64748b" />
        <g transform={`translate(${cx}, ${cy}) rotate(${angleDeg})`}>
          <rect
            x={-bodyLen / 2}
            y="-5.5"
            width={bodyLen}
            height="11"
            rx="4"
            fill="#e5c89b"
            stroke={selected ? '#2563eb' : '#a17f4d'}
            strokeWidth={selected ? 2.2 : 1}
          />
          {bands.map((col, idx) => (
            <rect
              key={idx}
              x={-bodyLen / 2 + 4 + idx * ((bodyLen - 10) / 3.4)}
              y="-5"
              width="2.6"
              height="10"
              fill={col}
            />
          ))}
        </g>
        <text x={cx} y={cy - 9} textAnchor="middle" fontSize="8" fontWeight="600" fill="#334155" className="font-mono-tabular">
          {comp.ref}
        </text>
      </g>
    );
  }

  if (comp.typeId === 'led') {
    const ledColors: Record<string, string> = {
      red: '#ef4444',
      green: '#22c55e',
      yellow: '#eab308',
      blue: '#3b82f6',
      white: '#f8fafc',
    };
    const col = ledColors[String(comp.properties.color ?? 'red')] ?? '#ef4444';
    const current = op?.current ?? 0;
    const isLit = current > 0.0005;
    const glowOpacity = Math.min(0.75, Math.max(0.15, current / 0.02));

    return (
      <g
        onClick={(e) => {
          e.stopPropagation();
          onSelect(comp.id, e);
        }}
        className="cursor-pointer"
      >
        <line x1={h1.x} y1={h1.y} x2={cx} y2={cy - 4} stroke="#94a3b8" strokeWidth="2.2" />
        <line x1={h2.x} y1={h2.y} x2={cx} y2={cy - 4} stroke="#94a3b8" strokeWidth="2.2" />
        <circle cx={h1.x} cy={h1.y} r="2.8" fill="#64748b" />
        <circle cx={h2.x} cy={h2.y} r="2.8" fill="#64748b" />
        {isLit && (
          <circle cx={cx} cy={cy - 6} r="18" fill={col} fillOpacity={glowOpacity * 0.55} />
        )}
        <circle
          cx={cx}
          cy={cy - 6}
          r="9"
          fill={col}
          fillOpacity={isLit ? 0.98 : 0.45}
          stroke={selected ? '#2563eb' : '#1e293b'}
          strokeWidth={selected ? 2.4 : 1.1}
        />
        {isLit && <circle cx={cx - 2.5} cy={cy - 8.5} r="2.5" fill="#ffffff" fillOpacity="0.8" />}
        <text x={cx} y={cy - 18} textAnchor="middle" fontSize="8" fontWeight="600" fill="#334155" className="font-mono-tabular">
          {comp.ref}
        </text>
      </g>
    );
  }

  if (comp.typeId === 'capacitor' || comp.typeId === 'electrolytic_cap') {
    const isElec = comp.typeId === 'electrolytic_cap';
    return (
      <g
        onClick={(e) => {
          e.stopPropagation();
          onSelect(comp.id, e);
        }}
        className="cursor-pointer"
      >
        <line x1={h1.x} y1={h1.y} x2={cx} y2={cy - 6} stroke="#94a3b8" strokeWidth="2.2" />
        <line x1={h2.x} y1={h2.y} x2={cx} y2={cy - 6} stroke="#94a3b8" strokeWidth="2.2" />
        <circle
          cx={cx}
          cy={cy - 8}
          r="9"
          fill={isElec ? '#1e293b' : '#d97706'}
          stroke={selected ? '#2563eb' : '#0f172a'}
          strokeWidth={selected ? 2.4 : 1}
        />
        {isElec && <path d={`M ${cx + 3} ${cy - 15} A 7 7 0 0 1 ${cx + 3} ${cy - 1}`} fill="#cbd5e1" />}
        <text x={cx} y={cy - 20} textAnchor="middle" fontSize="8" fontWeight="600" fill="#334155" className="font-mono-tabular">
          {comp.ref}
        </text>
      </g>
    );
  }

  if (comp.typeId === 'diode' || comp.typeId === 'zener') {
    return (
      <g
        onClick={(e) => {
          e.stopPropagation();
          onSelect(comp.id, e);
        }}
        className="cursor-pointer"
      >
        <line x1={h1.x} y1={h1.y} x2={h2.x} y2={h2.y} stroke="#94a3b8" strokeWidth="2.2" />
        <g transform={`translate(${cx}, ${cy}) rotate(${angleDeg})`}>
          <rect
            x="-11"
            y="-5"
            width="22"
            height="10"
            rx="2"
            fill={comp.typeId === 'zener' ? '#b91c1c' : '#1e293b'}
            stroke={selected ? '#2563eb' : '#475569'}
            strokeWidth={selected ? 2.2 : 1}
          />
          <rect x="6" y="-4.5" width="3" height="9" fill="#e2e8f0" />
        </g>
      </g>
    );
  }

  if (comp.typeId === 'pushbutton' || comp.typeId === 'spst_switch') {
    const closed = Boolean(comp.properties.closed);
    return (
      <g
        onClick={(e) => {
          e.stopPropagation();
          onSelect(comp.id, e);
          onToggleSwitch?.(comp.id);
        }}
        className="cursor-pointer"
      >
        <line x1={h1.x} y1={h1.y} x2={h2.x} y2={h2.y} stroke="#94a3b8" strokeWidth="2.2" />
        <rect
          x={cx - 11}
          y={cy - 11}
          width="22"
          height="22"
          rx="3"
          fill="#cbd5e1"
          stroke={selected ? '#2563eb' : '#475569'}
          strokeWidth={selected ? 2.2 : 1.2}
        />
        <circle cx={cx} cy={cy} r="6.5" fill={closed ? '#16a34a' : '#334155'} />
      </g>
    );
  }

  // Generic radial/axial component fallback on breadboard
  return (
    <g
      onClick={(e) => {
        e.stopPropagation();
        onSelect(comp.id, e);
      }}
      className="cursor-pointer"
    >
      <line x1={h1.x} y1={h1.y} x2={h2.x} y2={h2.y} stroke="#94a3b8" strokeWidth="2" />
      <rect
        x={cx - BB_PITCH * 0.7}
        y={cy - 8}
        width={BB_PITCH * 1.4}
        height="16"
        rx="3"
        fill="#334155"
        stroke={selected ? '#2563eb' : '#0f172a'}
        strokeWidth={selected ? 2.2 : 1}
      />
      <text x={cx} y={cy + 3} textAnchor="middle" fontSize="8" fill="#f8fafc" className="font-mono-tabular">
        {comp.ref}
      </text>
    </g>
  );
};
