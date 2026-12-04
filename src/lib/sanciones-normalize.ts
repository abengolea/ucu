import { createHash } from 'node:crypto';
import { DNDA_COLUMN_ALIASES, LDC_ARTICULO_HINTS, type SancionFieldTarget } from '@/lib/sanciones-catalogs';
import type {
  ColumnMapping,
  NormalizedImportCandidate,
  ParsedImportRow,
  SancionFirmeza,
  SancionHeuristica,
  SancionRecurso,
} from '@/types/sanciones';

const LEGAL_SUFFIXES = /\b(s\.?a\.?u?|s\.?r\.?l\.?|s\.?a\.?s\.?|sociedad anonima|sociedad de responsabilidad limitada)\b/gi;

export function isProgramasPreciosText(...values: unknown[]): boolean {
  const blob = foldText(values.filter(Boolean).join(' '));
  return /precios\s+cuidados|precios\s+maximos|programa(?:s)?\s+(oficial(?:es)?\s+)?de\s+precios/.test(blob);
}

export function foldText(value: unknown): string {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function compactSpaces(value: unknown): string {
  return String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function sha1(value: string): string {
  return createHash('sha1').update(value).digest('hex');
}

export function parseEmpresaLabel(raw: string): { razonSocial: string; nombreComercial: string | null } {
  const text = compactSpaces(raw);
  const match = text.match(/^(.*?)(?:\s*\((.+)\))\s*$/);
  if (match?.[1] && match[2]) {
    return {
      razonSocial: compactSpaces(match[1]),
      nombreComercial: compactSpaces(match[2]),
    };
  }
  return { razonSocial: text, nombreComercial: null };
}

export function normalizeRazonSocial(value: string): string {
  return foldText(value)
    .replace(LEGAL_SUFFIXES, ' ')
    .replace(/[.,/#'"]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeCuit(value: unknown): string | null {
  const digits = String(value ?? '').replace(/\D/g, '');
  if (digits.length !== 11) return null;
  return `${digits.slice(0, 2)}-${digits.slice(2, 10)}-${digits.slice(10)}`;
}

export function parseFecha(value: unknown): { iso: string | null; warning?: string } {
  if (value == null || value === '') return { iso: null };
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return { iso: value.toISOString().slice(0, 10) };
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    const excelEpoch = new Date(Date.UTC(1899, 11, 30));
    const date = new Date(excelEpoch.getTime() + value * 86400000);
    if (Number.isNaN(date.getTime())) return { iso: null, warning: 'Fecha numérica ilegible' };
    return { iso: date.toISOString().slice(0, 10) };
  }

  const raw = compactSpaces(value);
  const isoMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    return { iso: `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}` };
  }

  const dmy = raw.replace(/\/+/g, '/').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]);
    const year = Number(dmy[3]);
    if (month < 1 || month > 12 || day < 1 || day > 31) {
      return { iso: null, warning: `Fecha inválida en origen: ${raw}` };
    }
    const date = new Date(Date.UTC(year, month - 1, day));
    if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
      return { iso: null, warning: `Fecha inválida en origen: ${raw}` };
    }
    return { iso: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}` };
  }

  const parsed = Date.parse(raw);
  if (!Number.isNaN(parsed)) {
    return { iso: new Date(parsed).toISOString().slice(0, 10) };
  }
  return { iso: null, warning: `No se pudo interpretar la fecha: ${raw}` };
}

export function parseMonto(value: unknown): { monto: number | null; otras?: string; warning?: string } {
  if (value == null || value === '') return { monto: null };
  if (typeof value === 'number' && Number.isFinite(value)) {
    return { monto: value };
  }
  const raw = compactSpaces(value);
  if (!raw) return { monto: null };
  if (/exim/i.test(raw) || /apercib/i.test(raw) || /apercibimiento/i.test(raw)) {
    return { monto: null, otras: raw };
  }
  const cleaned = raw
    .replace(/[$\s]/g, '')
    .replace(/\./g, '')
    .replace(',', '.');
  const num = Number(cleaned.replace(/[^\d.-]/g, ''));
  if (!Number.isFinite(num)) {
    return { monto: null, otras: raw, warning: `Monto no numérico: ${raw}` };
  }
  return { monto: num };
}

export function parseArticulos(value: unknown): string[] {
  const raw = compactSpaces(value);
  if (!raw) return [];
  const stripped = raw
    .replace(/\b(arts?\.?|artículos?|articulo)\b/gi, ' ')
    .replace(/\bley\s+[\d.]+/gi, ' ')
    .replace(/\by\b/gi, ',')
    .replace(/\//g, ',');
  return stripped
    .split(',')
    .map((part) => compactSpaces(part).toLowerCase().replace(/\s+/g, ' '))
    .filter(Boolean);
}

export function parseNormativa(value: unknown): { texto: string | null; ley?: string } {
  const texto = compactSpaces(value) || null;
  if (!texto) return { texto: null };
  const ley = texto.match(/ley\s+[\d.]+/i)?.[0];
  return { texto, ley };
}

function asFirmeza(value: unknown): SancionFirmeza {
  const folded = foldText(value);
  if (!folded) return 'desconocido';
  if (folded.includes('no firme') || folded.includes('recurrid') || folded.includes('apelad')) {
    return 'no_firme';
  }
  if (folded.includes('firme')) return 'firme';
  return 'desconocido';
}

function asRecurso(value: unknown): SancionRecurso {
  const folded = foldText(value);
  if (!folded) return 'desconocido';
  if (['si', 'sí', 'true', '1'].includes(folded)) return 'si';
  if (['no', 'false', '0'].includes(folded)) return 'no';
  return 'desconocido';
}

export function suggestColumnMapping(columns: string[]): ColumnMapping {
  const mapping: ColumnMapping = {};
  for (const column of columns) {
    const folded = foldText(column).replace(/[º°]/g, '');
    const aliased = DNDA_COLUMN_ALIASES[folded] ?? DNDA_COLUMN_ALIASES[folded.replace(/ de /g, ' ')];
    if (aliased) mapping[column] = aliased;
  }
  return mapping;
}

export function mappedValue(
  row: ParsedImportRow,
  mapping: ColumnMapping,
  target: SancionFieldTarget
): string {
  const column = Object.entries(mapping).find(([, value]) => value === target)?.[0];
  if (!column) return '';
  return compactSpaces(row.values[column] ?? '');
}

export function buildFingerprint(input: {
  fuenteId: string;
  numeroDisposicion: string | null;
  razonSocialNorm: string;
  fechaResolucion: string | null;
  montoMulta: number | null;
  normativa: string | null;
  descripcion: string | null;
}): string {
  const payload = [
    input.fuenteId,
    input.numeroDisposicion ?? '',
    input.razonSocialNorm,
    input.fechaResolucion ?? '',
    input.montoMulta == null ? '' : String(input.montoMulta),
    foldText(input.normativa),
    sha1(foldText(input.descripcion)),
  ].join('|');
  return sha1(payload);
}

export function normalizeImportRow(
  row: ParsedImportRow,
  mapping: ColumnMapping,
  defaults: {
    fuenteId: string;
    organismo?: string | null;
    jurisdiccion?: string | null;
    moneda?: string | null;
  }
): NormalizedImportCandidate {
  const warnings: string[] = [];
  const empresaOriginal = mappedValue(row, mapping, 'empresaOriginal') || mappedValue(row, mapping, 'razonSocial');
  const parsedEmpresa = parseEmpresaLabel(empresaOriginal);
  const razonSocial = compactSpaces(mappedValue(row, mapping, 'razonSocial')) || parsedEmpresa.razonSocial;
  const nombreComercial =
    compactSpaces(mappedValue(row, mapping, 'nombreComercial')) || parsedEmpresa.nombreComercial;
  const cuit = normalizeCuit(mappedValue(row, mapping, 'cuit'));
  const numeroDisposicion =
    compactSpaces(mappedValue(row, mapping, 'numeroDisposicion')) ||
    compactSpaces(mappedValue(row, mapping, 'originalId')) ||
    null;
  const numeroExpediente = compactSpaces(mappedValue(row, mapping, 'numeroExpediente')) || null;
  const normativa = parseNormativa(mappedValue(row, mapping, 'normativaInfringida'));
  const descripcionOriginal = compactSpaces(mappedValue(row, mapping, 'descripcionOriginal')) || null;
  const fecha = parseFecha(row.raw[mappingInverse(mapping, 'fechaResolucion')] ?? mappedValue(row, mapping, 'fechaResolucion'));
  if (fecha.warning) warnings.push(fecha.warning);
  const montoRaw = row.raw[mappingInverse(mapping, 'montoMulta')] ?? mappedValue(row, mapping, 'montoMulta');
  const monto = parseMonto(montoRaw);
  if (monto.warning) warnings.push(monto.warning);

  const incompleteFields: string[] = [];
  if (!razonSocial) incompleteFields.push('empresa');
  if (!fecha.iso) incompleteFields.push('fechaResolucion');
  if (monto.monto == null && !monto.otras) incompleteFields.push('montoMulta');
  if (!descripcionOriginal) incompleteFields.push('descripcionOriginal');

  const fingerprint = buildFingerprint({
    fuenteId: defaults.fuenteId,
    numeroDisposicion,
    razonSocialNorm: normalizeRazonSocial(razonSocial),
    fechaResolucion: fecha.iso,
    montoMulta: monto.monto,
    normativa: normativa.texto,
    descripcion: descripcionOriginal,
  });

  return {
    rowNumber: row.rowNumber,
    fingerprint,
    originalId: numeroDisposicion,
    empresaOriginal: empresaOriginal || razonSocial,
    razonSocial,
    nombreComercial,
    cuit,
    organismo: compactSpaces(mappedValue(row, mapping, 'organismo')) || defaults.organismo || null,
    jurisdiccion: compactSpaces(mappedValue(row, mapping, 'jurisdiccion')) || defaults.jurisdiccion || null,
    numeroExpediente,
    numeroDisposicion,
    fechaResolucion: fecha.iso,
    normativaInfringida: normativa.texto,
    articulosInfringidos: parseArticulos(normativa.texto),
    descripcionOriginal,
    montoMulta: monto.monto,
    moneda: compactSpaces(mappedValue(row, mapping, 'moneda')) || (monto.monto != null ? defaults.moneda || 'ARS' : null),
    otrasSanciones: compactSpaces(mappedValue(row, mapping, 'otrasSanciones')) || monto.otras || null,
    estadoFirmeza: asFirmeza(mappedValue(row, mapping, 'estadoFirmeza')),
    existeRecurso: asRecurso(mappedValue(row, mapping, 'existeRecurso')),
    resultadoRevisionJudicial: compactSpaces(mappedValue(row, mapping, 'resultadoRevisionJudicial')) || null,
    documentoUrl: compactSpaces(mappedValue(row, mapping, 'documentoUrl')) || null,
    raw: row.raw,
    rawHash: sha1(JSON.stringify(row.raw)),
    incompleteFields,
    warnings,
  };
}

function mappingInverse(mapping: ColumnMapping, target: SancionFieldTarget): string {
  return Object.entries(mapping).find(([, value]) => value === target)?.[0] ?? '';
}

export function classifyHeuristic(input: {
  descripcion: string | null;
  normativa: string | null;
  articulos: string[];
  empresa: string;
}): SancionHeuristica {
  const blob = foldText([input.descripcion, input.normativa, input.empresa].filter(Boolean).join(' '));
  const conductas = new Set<string>();
  const rubros = new Set<string>();

  if (/precios cuidados|programa de precios|precios maximos/.test(blob)) {
    conductas.add('programas-precios');
  }
  if (/debito|debit/.test(blob)) conductas.add('debitos-indebidos');
  if (/arrepentimiento/.test(blob)) conductas.add('arrepentimiento');
  if (/boton de baja|baja en la web|rescisi/.test(blob)) conductas.add('obstaculos-baja');
  if (/informar|informacion|señaletica|senaletica/.test(blob)) conductas.add('deber-informacion');
  if (/engaño|engano|inducir a error|publicidad/.test(blob)) conductas.add('publicidad-enganosa');
  if (/clausula|cláusula/.test(blob)) conductas.add('clausulas-abusivas');
  if (/acuerdo homologado|conciliatori/.test(blob)) conductas.add('acuerdos-conciliatorios');
  if (/garantia|garantía|servicio tecnico/.test(blob)) conductas.add('incumplimiento-garantias');
  if (/oferta|promocion|cybermonday|hot sale/.test(blob)) conductas.add('ofertas-promociones');
  if (/contratacion no solicitada|no solicitado/.test(blob)) conductas.add('contrataciones-no-solicitadas');
  if (/cobro indebido|comision|recargo/.test(blob)) conductas.add('cobros-indebidos');
  if (/trato indigno|hostig|vejator/.test(blob)) conductas.add('trato-indigno');

  for (const articulo of input.articulos) {
    const hint = LDC_ARTICULO_HINTS[articulo] || LDC_ARTICULO_HINTS[articulo.replace(/\s+/g, '')];
    if (hint) conductas.add(hint);
  }

  if (/banco|tarjeta|seguro|financ|rapipago|gire|mercadopago/.test(blob)) {
    rubros.add('servicios-financieros');
  }
  if (/telecom|telefon|movistar|personal|telecentro|directv|internet/.test(blob)) {
    rubros.add('telecomunicaciones');
  }
  if (/prepaga|obra social|clinica|salud|osde|swiss medical/.test(blob)) {
    rubros.add('servicios-salud');
  }
  if (/ahorro para fines|plan de ahorro|administradora de/.test(blob)) {
    rubros.add('planes-ahorro');
  }

  if (conductas.size === 0) conductas.add('otras-practicas');

  let incidencia: SancionHeuristica['incidenciaColectiva'] = 'indeterminado';
  let justificacion =
    'La fuente no permite afirmar por sí sola si la conducta afectó a una pluralidad de consumidores.';
  if (conductas.has('programas-precios')) {
    incidencia = 'medio';
    justificacion =
      'Los programas de precios son prácticas estandarizadas de oferta masiva, pero la sanción individual no prueba por sí el daño colectivo. Herramienta de selección, no conclusión jurídica.';
  } else if (
    conductas.has('debitos-indebidos') ||
    conductas.has('obstaculos-baja') ||
    conductas.has('arrepentimiento') ||
    conductas.has('clausulas-abusivas') ||
    conductas.has('contrataciones-no-solicitadas')
  ) {
    incidencia = 'alto';
    justificacion =
      'La descripción sugiere una práctica estandarizada o un mecanismo automatizado potencialmente replicable a una cartera de consumidores. Requiere revisión humana.';
  } else if (conductas.has('acuerdos-conciliatorios')) {
    incidencia = 'bajo';
    justificacion =
      'El incumplimiento de un acuerdo homologado puede ser individual. No se infiere incidencia colectiva sin más datos.';
  } else if (conductas.has('ofertas-promociones') || conductas.has('deber-informacion')) {
    incidencia = 'medio';
    justificacion =
      'Ofertas e información defectuosa pueden tener escala, pero el registro administrativo no identifica el universo afectado.';
  }

  return {
    categoriasConducta: [...conductas],
    categoriasRubro: [...rubros],
    incidenciaColectiva: incidencia,
    incidenciaJustificacion: justificacion,
    generatedAt: new Date().toISOString(),
  };
}
