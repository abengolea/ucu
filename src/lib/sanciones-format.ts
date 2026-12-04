export function formatFechaIso(iso: string | null | undefined): string {
  if (!iso) return 'No informada';
  const [y, m, d] = iso.slice(0, 10).split('-');
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

export function formatMontoArs(value: number | null | undefined, moneda = 'ARS'): string {
  if (value == null) return 'No informado';
  const formatted = new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: moneda === 'ARS' ? 'ARS' : 'ARS',
    maximumFractionDigits: 0,
  }).format(value);
  return moneda && moneda !== 'ARS' ? `${formatted} (${moneda})` : formatted;
}

export function formatFirmeza(value: string | null | undefined): string {
  if (value === 'firme') return 'Firme';
  if (value === 'no_firme') return 'No firme';
  return 'No informado';
}

export function formatIncidencia(value: string | null | undefined): string {
  if (value === 'alto') return 'Alto';
  if (value === 'medio') return 'Medio';
  if (value === 'bajo') return 'Bajo';
  return 'Indeterminado';
}

export function empresaDisplayName(input: {
  razonSocial: string;
  nombreComercial?: string | null;
}): string {
  return input.nombreComercial ? `${input.razonSocial} (${input.nombreComercial})` : input.razonSocial;
}
