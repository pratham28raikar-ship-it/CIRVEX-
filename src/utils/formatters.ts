export function formatEngineering(value: number, unit: string, decimals = 2): string {
  if (!Number.isFinite(value)) return `— ${unit}`;
  if (Math.abs(value) < 1e-11) return `0.00 ${unit}`;
  const abs = Math.abs(value);
  if (abs >= 1e9) return `${(value / 1e9).toFixed(decimals)} G${unit}`;
  if (abs >= 1e6) return `${(value / 1e6).toFixed(decimals)} M${unit}`;
  if (abs >= 1e3) return `${(value / 1e3).toFixed(decimals)} k${unit}`;
  if (abs >= 1) return `${value.toFixed(decimals)} ${unit}`;
  if (abs >= 1e-3) return `${(value * 1e3).toFixed(decimals)} m${unit}`;
  if (abs >= 1e-6) return `${(value * 1e6).toFixed(decimals)} µ${unit}`;
  if (abs >= 1e-9) return `${(value * 1e9).toFixed(decimals)} n${unit}`;
  return `${(value * 1e12).toFixed(decimals)} p${unit}`;
}

export function formatComponentValueSummary(typeId: string, properties: Record<string, unknown>): string {
  switch (typeId) {
    case 'resistor':
      return formatEngineering(Number(properties.resistance ?? 1000), 'Ω', 1).replace('.0 ', ' ');
    case 'capacitor':
    case 'electrolytic_cap':
      return formatEngineering(Number(properties.capacitance ?? 100e-6), 'F', 1).replace('.0 ', ' ');
    case 'inductor':
      return formatEngineering(Number(properties.inductance ?? 10e-3), 'H', 1).replace('.0 ', ' ');
    case 'potentiometer':
      return `${formatEngineering(Number(properties.resistance ?? 10000), 'Ω', 0)} (${properties.wiperPercent ?? 50}%)`;
    case 'dc_source':
    case 'battery':
    case 'vcc_terminal':
      return `${Number(properties.voltage ?? 5)} V`;
    case 'ac_source':
      return `${properties.amplitude ?? 5}V @ ${properties.frequency ?? 500}Hz`;
    case 'pulse_source':
      return `${properties.vInitial ?? 0}..${properties.vPeak ?? 5}V`;
    case 'signal_generator':
      return `${String(properties.waveform ?? 'sine').toUpperCase()} ${properties.frequency ?? 1000}Hz`;
    case 'led':
      return `${String(properties.color ?? 'red').toUpperCase()} (${properties.forwardVoltage ?? 2.0}V)`;
    case 'diode':
      return String(properties.model ?? '1N4148');
    case 'zener':
      return `${properties.zenerVoltage ?? 5.1} Vz`;
    case 'npn':
    case 'pnp':
    case 'nmos':
    case 'ne555':
    case 'opamp':
      return String(properties.model ?? typeId.toUpperCase());
    case 'spst_switch':
    case 'pushbutton':
      return Boolean(properties.closed) ? 'CLOSED' : 'OPEN';
    case 'spdt_switch':
      return `POS ${properties.position ?? 'A'}`;
    case 'dc_motor':
      return `${properties.armatureResistance ?? 12}Ω`;
    case 'buzzer':
      return `${properties.impedance ?? 400}Ω`;
    default:
      return '';
  }
}

export function getNextComponentRef(
  refPrefix: string,
  existingComponents: { ref: string }[]
): string {
  const used = new Set(existingComponents.map((c) => c.ref));
  let idx = 1;
  while (used.has(`${refPrefix}${idx}`)) {
    idx++;
  }
  return `${refPrefix}${idx}`;
}
