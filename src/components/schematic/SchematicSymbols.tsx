import React from 'react';
import { ComponentDefinition, ComponentOperatingPoint } from '../../types/circuit';

const BODY_STROKE = '#991b1b'; // Proteus / LTspice classic maroon-crimson
const BODY_FILL = '#fef3c7'; // Warm cream technical fill for IC blocks
const PIN_STROKE = '#7f1d1d';
const LABEL_COLOR = '#0f172a';
const VALUE_COLOR = '#1e3a8a';

interface SymbolProps {
  typeId: string;
  properties?: Record<string, string | number | boolean>;
  refLabel?: string;
  valueLabel?: string;
  showPinNames?: boolean;
  selected?: boolean;
  op?: ComponentOperatingPoint;
  def?: ComponentDefinition;
}

export const SchematicSymbolArtwork: React.FC<SymbolProps> = ({
  typeId,
  properties = {},
  showPinNames = true,
  op,
}) => {
  const isLedLit = typeId === 'led' && op && op.current > 0.0005;
  const ledColors: Record<string, string> = {
    red: '#ef4444',
    green: '#22c55e',
    yellow: '#eab308',
    blue: '#3b82f6',
    white: '#f8fafc',
  };
  const ledFill = ledColors[String(properties.color ?? 'red')] ?? '#ef4444';

  switch (typeId) {
    case 'resistor':
      return (
        <g>
          <line x1="-40" y1="0" x2="-24" y2="0" stroke={PIN_STROKE} strokeWidth="2" />
          <polyline
            points="-24,0 -20,-7 -12,7 -4,-7 4,7 12,-7 20,7 24,0"
            fill="none"
            stroke={BODY_STROKE}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <line x1="24" y1="0" x2="40" y2="0" stroke={PIN_STROKE} strokeWidth="2" />
        </g>
      );

    case 'potentiometer':
      return (
        <g>
          <line x1="-40" y1="0" x2="-24" y2="0" stroke={PIN_STROKE} strokeWidth="2" />
          <polyline
            points="-24,0 -20,-7 -12,7 -4,-7 4,7 12,-7 20,7 24,0"
            fill="none"
            stroke={BODY_STROKE}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <line x1="24" y1="0" x2="40" y2="0" stroke={PIN_STROKE} strokeWidth="2" />
          <line x1="0" y1="-40" x2="0" y2="-13" stroke={PIN_STROKE} strokeWidth="2" />
          <polygon points="0,-7 -4,-15 4,-15" fill={BODY_STROKE} />
        </g>
      );

    case 'capacitor':
      return (
        <g>
          <line x1="-40" y1="0" x2="-5" y2="0" stroke={PIN_STROKE} strokeWidth="2" />
          <line x1="-5" y1="-15" x2="-5" y2="15" stroke={BODY_STROKE} strokeWidth="2.6" />
          <line x1="5" y1="-15" x2="5" y2="15" stroke={BODY_STROKE} strokeWidth="2.6" />
          <line x1="5" y1="0" x2="40" y2="0" stroke={PIN_STROKE} strokeWidth="2" />
        </g>
      );

    case 'electrolytic_cap':
      return (
        <g>
          <line x1="-40" y1="0" x2="-5" y2="0" stroke={PIN_STROKE} strokeWidth="2" />
          <line x1="-5" y1="-15" x2="-5" y2="15" stroke={BODY_STROKE} strokeWidth="2.6" />
          <path d="M 7,-15 Q 2,0 7,15" fill="none" stroke={BODY_STROKE} strokeWidth="2.6" />
          <line x1="5" y1="0" x2="40" y2="0" stroke={PIN_STROKE} strokeWidth="2" />
          <text x="-15" y="-10" fontSize="11" fontWeight="bold" fill={BODY_STROKE} className="font-mono-tabular">
            +
          </text>
        </g>
      );

    case 'inductor':
      return (
        <g>
          <line x1="-40" y1="0" x2="-24" y2="0" stroke={PIN_STROKE} strokeWidth="2" />
          <path
            d="M -24,0 A 6,8 0 0,1 -12,0 A 6,8 0 0,1 0,0 A 6,8 0 0,1 12,0 A 6,8 0 0,1 24,0"
            fill="none"
            stroke={BODY_STROKE}
            strokeWidth="2.2"
          />
          <line x1="24" y1="0" x2="40" y2="0" stroke={PIN_STROKE} strokeWidth="2" />
        </g>
      );

    case 'diode':
      return (
        <g>
          <line x1="-40" y1="0" x2="-10" y2="0" stroke={PIN_STROKE} strokeWidth="2" />
          <polygon points="-10,-12 -10,12 10,0" fill="none" stroke={BODY_STROKE} strokeWidth="2.2" />
          <line x1="10" y1="-12" x2="10" y2="12" stroke={BODY_STROKE} strokeWidth="2.6" />
          <line x1="10" y1="0" x2="40" y2="0" stroke={PIN_STROKE} strokeWidth="2" />
        </g>
      );

    case 'zener':
      return (
        <g>
          <line x1="-40" y1="0" x2="-10" y2="0" stroke={PIN_STROKE} strokeWidth="2" />
          <polygon points="-10,-12 -10,12 10,0" fill="none" stroke={BODY_STROKE} strokeWidth="2.2" />
          <polyline points="5,-13 10,-11 10,11 15,13" fill="none" stroke={BODY_STROKE} strokeWidth="2.4" />
          <line x1="10" y1="0" x2="40" y2="0" stroke={PIN_STROKE} strokeWidth="2" />
        </g>
      );

    case 'led':
      return (
        <g>
          {isLedLit && (
            <circle cx="0" cy="0" r="22" fill={ledFill} fillOpacity="0.24" stroke={ledFill} strokeWidth="1" />
          )}
          <line x1="-40" y1="0" x2="-10" y2="0" stroke={PIN_STROKE} strokeWidth="2" />
          <polygon
            points="-10,-11 -10,11 10,0"
            fill={isLedLit ? ledFill : 'none'}
            fillOpacity={isLedLit ? 0.65 : 0}
            stroke={BODY_STROKE}
            strokeWidth="2.2"
          />
          <line x1="10" y1="-11" x2="10" y2="11" stroke={BODY_STROKE} strokeWidth="2.6" />
          <line x1="10" y1="0" x2="40" y2="0" stroke={PIN_STROKE} strokeWidth="2" />
          {/* Emission arrows */}
          <line x1="-2" y1="-14" x2="7" y2="-23" stroke={BODY_STROKE} strokeWidth="1.5" />
          <polygon points="8,-24 3,-22 6,-19" fill={BODY_STROKE} />
          <line x1="5" y1="-11" x2="14" y2="-20" stroke={BODY_STROKE} strokeWidth="1.5" />
          <polygon points="15,-21 10,-19 13,-16" fill={BODY_STROKE} />
        </g>
      );

    case 'npn':
      return (
        <g>
          <circle cx="4" cy="0" r="22" fill="none" stroke={BODY_STROKE} strokeWidth="1.4" strokeDasharray="3 2" />
          <line x1="-40" y1="0" x2="-6" y2="0" stroke={PIN_STROKE} strokeWidth="2" />
          <line x1="-6" y1="-14" x2="-6" y2="14" stroke={BODY_STROKE} strokeWidth="3" />
          <line x1="-6" y1="-6" x2="20" y2="-24" stroke={BODY_STROKE} strokeWidth="2" />
          <line x1="20" y1="-24" x2="20" y2="-40" stroke={PIN_STROKE} strokeWidth="2" />
          <line x1="-6" y1="6" x2="20" y2="24" stroke={BODY_STROKE} strokeWidth="2" />
          <line x1="20" y1="24" x2="20" y2="40" stroke={PIN_STROKE} strokeWidth="2" />
          <polygon points="18,22 9,21 14,14" fill={BODY_STROKE} />
        </g>
      );

    case 'pnp':
      return (
        <g>
          <circle cx="4" cy="0" r="22" fill="none" stroke={BODY_STROKE} strokeWidth="1.4" strokeDasharray="3 2" />
          <line x1="-40" y1="0" x2="-6" y2="0" stroke={PIN_STROKE} strokeWidth="2" />
          <line x1="-6" y1="-14" x2="-6" y2="14" stroke={BODY_STROKE} strokeWidth="3" />
          <line x1="-6" y1="-6" x2="20" y2="-24" stroke={BODY_STROKE} strokeWidth="2" />
          <line x1="20" y1="-24" x2="20" y2="-40" stroke={PIN_STROKE} strokeWidth="2" />
          <line x1="-6" y1="6" x2="20" y2="24" stroke={BODY_STROKE} strokeWidth="2" />
          <line x1="20" y1="24" x2="20" y2="40" stroke={PIN_STROKE} strokeWidth="2" />
          <polygon points="-2,-9 7,-10 3,-16" fill={BODY_STROKE} />
        </g>
      );

    case 'nmos':
      return (
        <g>
          <line x1="-40" y1="0" x2="-12" y2="0" stroke={PIN_STROKE} strokeWidth="2" />
          <line x1="-12" y1="-14" x2="-12" y2="14" stroke={BODY_STROKE} strokeWidth="2.2" />
          <line x1="-6" y1="-15" x2="-6" y2="-7" stroke={BODY_STROKE} strokeWidth="2.5" />
          <line x1="-6" y1="-4" x2="-6" y2="4" stroke={BODY_STROKE} strokeWidth="2.5" />
          <line x1="-6" y1="7" x2="-6" y2="15" stroke={BODY_STROKE} strokeWidth="2.5" />
          <polyline points="-6,-11 20,-11 20,-40" fill="none" stroke={BODY_STROKE} strokeWidth="2" />
          <polyline points="-6,0 10,0 10,11 20,11" fill="none" stroke={BODY_STROKE} strokeWidth="1.8" />
          <polyline points="-6,11 20,11 20,40" fill="none" stroke={BODY_STROKE} strokeWidth="2" />
          <polygon points="-5,0 2,-4 2,4" fill={BODY_STROKE} />
        </g>
      );

    case 'dc_source':
    case 'battery':
      return (
        <g>
          <line x1="0" y1="-40" x2="0" y2="-20" stroke={PIN_STROKE} strokeWidth="2" />
          <circle cx="0" cy="0" r="20" fill="#ffffff" stroke={BODY_STROKE} strokeWidth="2.2" />
          <text x="0" y="-5" textAnchor="middle" fontSize="13" fontWeight="bold" fill={BODY_STROKE}>
            +
          </text>
          <text x="0" y="13" textAnchor="middle" fontSize="14" fontWeight="bold" fill={BODY_STROKE}>
            −
          </text>
          <line x1="0" y1="20" x2="0" y2="40" stroke={PIN_STROKE} strokeWidth="2" />
        </g>
      );

    case 'ac_source':
    case 'signal_generator':
      return (
        <g>
          <line x1="0" y1="-40" x2="0" y2="-20" stroke={PIN_STROKE} strokeWidth="2" />
          <circle cx="0" cy="0" r="20" fill="#ffffff" stroke={BODY_STROKE} strokeWidth="2.2" />
          <path
            d="M -11,0 Q -5.5,-11 0,0 T 11,0"
            fill="none"
            stroke={BODY_STROKE}
            strokeWidth="2.2"
          />
          <text x="8" y="-10" fontSize="10" fontWeight="bold" fill={BODY_STROKE}>
            +
          </text>
          <line x1="0" y1="20" x2="0" y2="40" stroke={PIN_STROKE} strokeWidth="2" />
        </g>
      );

    case 'pulse_source':
      return (
        <g>
          <line x1="0" y1="-40" x2="0" y2="-20" stroke={PIN_STROKE} strokeWidth="2" />
          <circle cx="0" cy="0" r="20" fill="#ffffff" stroke={BODY_STROKE} strokeWidth="2.2" />
          <polyline
            points="-12,6 -6,6 -6,-6 4,-6 4,6 12,6"
            fill="none"
            stroke={BODY_STROKE}
            strokeWidth="2"
          />
          <line x1="0" y1="20" x2="0" y2="40" stroke={PIN_STROKE} strokeWidth="2" />
        </g>
      );

    case 'ground':
      return (
        <g>
          <line x1="0" y1="-20" x2="0" y2="0" stroke={PIN_STROKE} strokeWidth="2" />
          <line x1="-16" y1="0" x2="16" y2="0" stroke={BODY_STROKE} strokeWidth="2.4" />
          <line x1="-10" y1="6" x2="10" y2="6" stroke={BODY_STROKE} strokeWidth="2.2" />
          <line x1="-4" y1="12" x2="4" y2="12" stroke={BODY_STROKE} strokeWidth="2" />
        </g>
      );

    case 'vcc_terminal':
      return (
        <g>
          <line x1="0" y1="20" x2="0" y2="0" stroke={PIN_STROKE} strokeWidth="2" />
          <polygon points="0,-14 -10,0 10,0" fill="none" stroke={BODY_STROKE} strokeWidth="2.2" />
        </g>
      );

    case 'spst_switch':
    case 'pushbutton': {
      const closed = Boolean(properties.closed);
      return (
        <g>
          <line x1="-40" y1="0" x2="-16" y2="0" stroke={PIN_STROKE} strokeWidth="2" />
          <circle cx="-16" cy="0" r="3" fill="#ffffff" stroke={BODY_STROKE} strokeWidth="2" />
          <circle cx="16" cy="0" r="3" fill="#ffffff" stroke={BODY_STROKE} strokeWidth="2" />
          <line
            x1="-14"
            y1="0"
            x2={closed ? 14 : 12}
            y2={closed ? 0 : -14}
            stroke={BODY_STROKE}
            strokeWidth="2.4"
          />
          {typeId === 'pushbutton' && (
            <polyline points="-4,-15 4,-15 0,-15 0,-8" fill="none" stroke={BODY_STROKE} strokeWidth="1.6" />
          )}
          <line x1="16" y1="0" x2="40" y2="0" stroke={PIN_STROKE} strokeWidth="2" />
        </g>
      );
    }

    case 'spdt_switch': {
      const posA = String(properties.position ?? 'A') === 'A';
      return (
        <g>
          <line x1="-40" y1="0" x2="-16" y2="0" stroke={PIN_STROKE} strokeWidth="2" />
          <circle cx="-16" cy="0" r="3" fill="#ffffff" stroke={BODY_STROKE} strokeWidth="2" />
          <circle cx="16" cy="-20" r="3" fill="#ffffff" stroke={BODY_STROKE} strokeWidth="2" />
          <circle cx="16" cy="20" r="3" fill="#ffffff" stroke={BODY_STROKE} strokeWidth="2" />
          <line x1="16" y1="-20" x2="40" y2="-20" stroke={PIN_STROKE} strokeWidth="2" />
          <line x1="16" y1="20" x2="40" y2="20" stroke={PIN_STROKE} strokeWidth="2" />
          <line
            x1="-14"
            y1="0"
            x2="14"
            y2={posA ? -19 : 19}
            stroke={BODY_STROKE}
            strokeWidth="2.4"
          />
        </g>
      );
    }

    case 'ne555':
      return (
        <g>
          <rect x="-42" y="-45" width="84" height="90" fill={BODY_FILL} stroke={BODY_STROKE} strokeWidth="2.2" />
          {/* Pins */}
          <line x1="-20" y1="-60" x2="-20" y2="-45" stroke={PIN_STROKE} strokeWidth="2" />
          <line x1="20" y1="-60" x2="20" y2="-45" stroke={PIN_STROKE} strokeWidth="2" />
          <line x1="0" y1="45" x2="0" y2="60" stroke={PIN_STROKE} strokeWidth="2" />
          <line x1="-60" y1="-20" x2="-42" y2="-20" stroke={PIN_STROKE} strokeWidth="2" />
          <line x1="-60" y1="0" x2="-42" y2="0" stroke={PIN_STROKE} strokeWidth="2" />
          <line x1="-60" y1="40" x2="-42" y2="40" stroke={PIN_STROKE} strokeWidth="2" />
          <line x1="42" y1="-20" x2="60" y2="-20" stroke={PIN_STROKE} strokeWidth="2" />
          <line x1="42" y1="20" x2="60" y2="20" stroke={PIN_STROKE} strokeWidth="2" />
          <text x="0" y="-2" textAnchor="middle" fontSize="13" fontWeight="700" fill={BODY_STROKE} className="font-mono-tabular">
            NE555
          </text>
          {showPinNames && (
            <g fontSize="8.5" fill={LABEL_COLOR} className="font-mono-tabular">
              <text x="-20" y="-34" textAnchor="middle">VCC</text>
              <text x="20" y="-34" textAnchor="middle">RST</text>
              <text x="0" y="38" textAnchor="middle">GND</text>
              <text x="-38" y="-17">TRG</text>
              <text x="-38" y="3">THR</text>
              <text x="-38" y="42">CTL</text>
              <text x="38" y="-17" textAnchor="end">OUT</text>
              <text x="38" y="23" textAnchor="end">DIS</text>
            </g>
          )}
        </g>
      );

    case 'opamp':
      return (
        <g>
          <polygon points="-40,-34 -40,34 40,0" fill={BODY_FILL} stroke={BODY_STROKE} strokeWidth="2.2" />
          <line x1="-60" y1="-20" x2="-40" y2="-20" stroke={PIN_STROKE} strokeWidth="2" />
          <line x1="-60" y1="20" x2="-40" y2="20" stroke={PIN_STROKE} strokeWidth="2" />
          <line x1="40" y1="0" x2="60" y2="0" stroke={PIN_STROKE} strokeWidth="2" />
          <line x1="0" y1="-40" x2="0" y2="-17" stroke={PIN_STROKE} strokeWidth="2" />
          <line x1="0" y1="17" x2="0" y2="40" stroke={PIN_STROKE} strokeWidth="2" />
          <text x="-32" y="-16" fontSize="12" fontWeight="bold" fill={BODY_STROKE}>+</text>
          <text x="-32" y="24" fontSize="14" fontWeight="bold" fill={BODY_STROKE}>−</text>
        </g>
      );

    case 'and_gate':
      return (
        <g>
          <path d="M -35,-30 L 0,-30 A 30,30 0 0,1 0,30 L -35,30 Z" fill={BODY_FILL} stroke={BODY_STROKE} strokeWidth="2.2" />
          <line x1="-60" y1="-20" x2="-35" y2="-20" stroke={PIN_STROKE} strokeWidth="2" />
          <line x1="-60" y1="20" x2="-35" y2="20" stroke={PIN_STROKE} strokeWidth="2" />
          <line x1="30" y1="0" x2="60" y2="0" stroke={PIN_STROKE} strokeWidth="2" />
          <text x="-14" y="4" fontSize="11" fontWeight="bold" fill={BODY_STROKE} className="font-mono-tabular">&amp;</text>
        </g>
      );

    case 'dc_motor':
      return (
        <g>
          <line x1="-40" y1="0" x2="-20" y2="0" stroke={PIN_STROKE} strokeWidth="2" />
          <circle cx="0" cy="0" r="20" fill={BODY_FILL} stroke={BODY_STROKE} strokeWidth="2.2" />
          <text x="0" y="5" textAnchor="middle" fontSize="14" fontWeight="bold" fill={BODY_STROKE} className="font-mono-tabular">
            M
          </text>
          <line x1="20" y1="0" x2="40" y2="0" stroke={PIN_STROKE} strokeWidth="2" />
        </g>
      );

    case 'buzzer':
      return (
        <g>
          <line x1="-40" y1="0" x2="-16" y2="0" stroke={PIN_STROKE} strokeWidth="2" />
          <polygon points="-16,-14 10,-14 18,-22 18,22 10,14 -16,14" fill={BODY_FILL} stroke={BODY_STROKE} strokeWidth="2.2" />
          <line x1="18" y1="0" x2="40" y2="0" stroke={PIN_STROKE} strokeWidth="2" />
        </g>
      );

    case 'seven_segment':
      return (
        <g>
          <rect x="-40" y="-70" width="80" height="140" fill="#1e293b" stroke={BODY_STROKE} strokeWidth="2.2" rx="3" />
          {[-60, -40, -20, 0, 20, 40, 60].map((py, idx) => (
            <line key={idx} x1="-60" y1={py} x2="-40" y2={py} stroke={PIN_STROKE} strokeWidth="2" />
          ))}
          <line x1="40" y1="0" x2="60" y2="0" stroke={PIN_STROKE} strokeWidth="2" />
          <text x="0" y="5" textAnchor="middle" fontSize="12" fill="#f87171" className="font-mono-tabular">
            8.
          </text>
        </g>
      );

    case 'voltmeter':
    case 'ammeter':
    case 'multimeter': {
      const code = typeId === 'voltmeter' ? 'V' : typeId === 'ammeter' ? 'A' : 'DMM';
      const reading =
        op && typeId === 'ammeter'
          ? `${(op.current * 1000).toFixed(2)}mA`
          : op
            ? `${op.voltageDrop.toFixed(2)}V`
            : code;
      return (
        <g>
          <line x1="-40" y1="0" x2="-22" y2="0" stroke={PIN_STROKE} strokeWidth="2" />
          <circle cx="0" cy="0" r="22" fill="#dcfce7" stroke="#166534" strokeWidth="2.2" />
          <rect x="-17" y="-9" width="34" height="18" rx="2" fill="#14532d" />
          <text x="0" y="3" textAnchor="middle" fontSize="8.5" fontWeight="bold" fill="#86efac" className="font-mono-tabular">
            {reading}
          </text>
          <line x1="22" y1="0" x2="40" y2="0" stroke={PIN_STROKE} strokeWidth="2" />
        </g>
      );
    }

    case 'oscilloscope':
      return (
        <g>
          <rect x="-24" y="-30" width="48" height="60" rx="3" fill="#0f172a" stroke="#166534" strokeWidth="2" />
          <polyline points="-18,8 -10,-12 0,10 10,-12 18,4" fill="none" stroke="#facc15" strokeWidth="1.8" />
          <line x1="-40" y1="-20" x2="-24" y2="-20" stroke={PIN_STROKE} strokeWidth="2" />
          <line x1="-40" y1="20" x2="-24" y2="20" stroke={PIN_STROKE} strokeWidth="2" />
          <line x1="24" y1="0" x2="40" y2="0" stroke={PIN_STROKE} strokeWidth="2" />
        </g>
      );

    default:
      return (
        <g>
          <rect x="-30" y="-20" width="60" height="40" fill={BODY_FILL} stroke={BODY_STROKE} strokeWidth="2" />
          <text x="0" y="4" textAnchor="middle" fontSize="10" fill={VALUE_COLOR}>
            {typeId.toUpperCase()}
          </text>
        </g>
      );
  }
};
