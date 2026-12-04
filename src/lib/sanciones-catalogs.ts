import type { CategoriaKind, SancionCategoria, SancionFuente } from '@/types/sanciones';

export const SANCION_CATEGORIAS: SancionCategoria[] = [
  {
    id: 'contrataciones-no-solicitadas',
    kind: 'conducta',
    nombre: 'Contrataciones no solicitadas',
    descripcion: 'Altas, adhesiones o renovaciones sin consentimiento claro del consumidor.',
    excluibleEnAnalisis: false,
  },
  {
    id: 'debitos-indebidos',
    kind: 'conducta',
    nombre: 'Débitos indebidos',
    descripcion: 'Cargos o débitos automáticos no autorizados o no informados.',
    excluibleEnAnalisis: false,
  },
  {
    id: 'arrepentimiento',
    kind: 'conducta',
    nombre: 'Incumplimiento del derecho de arrepentimiento',
    descripcion: 'Obstáculos o negativa a ejercer el arrepentimiento previsto en la normativa.',
    excluibleEnAnalisis: false,
  },
  {
    id: 'obstaculos-baja',
    kind: 'conducta',
    nombre: 'Obstáculos para solicitar la baja',
    descripcion: 'Dificultades para rescindir, dar de baja o desvincularse del servicio.',
    excluibleEnAnalisis: false,
  },
  {
    id: 'deber-informacion',
    kind: 'conducta',
    nombre: 'Incumplimiento del deber de información',
    descripcion: 'Falta o deficiencia de información precontractual o durante la relación de consumo.',
    excluibleEnAnalisis: false,
  },
  {
    id: 'publicidad-enganosa',
    kind: 'conducta',
    nombre: 'Publicidad engañosa',
    descripcion: 'Ofertas, promociones o comunicaciones que inducen a error.',
    excluibleEnAnalisis: false,
  },
  {
    id: 'clausulas-abusivas',
    kind: 'conducta',
    nombre: 'Cláusulas abusivas',
    descripcion: 'Condiciones predispuestas que desequilibran la relación en perjuicio del consumidor.',
    excluibleEnAnalisis: false,
  },
  {
    id: 'incumplimiento-contractual',
    kind: 'conducta',
    nombre: 'Incumplimiento contractual',
    descripcion: 'Prestación distinta, tardía o inexistente respecto de lo pactado.',
    excluibleEnAnalisis: false,
  },
  {
    id: 'ofertas-promociones',
    kind: 'conducta',
    nombre: 'Incumplimiento de ofertas y promociones',
    descripcion: 'Oferta no honrada, stock insuficiente o condiciones distintas a las publicitadas.',
    excluibleEnAnalisis: false,
  },
  {
    id: 'fraudes-seguridad-informatica',
    kind: 'conducta',
    nombre: 'Fraudes y deficiencias de seguridad informática',
    descripcion: 'Vulnerabilidades, accesos indebidos o prácticas digitales inseguras sancionadas.',
    excluibleEnAnalisis: false,
  },
  {
    id: 'cobros-indebidos',
    kind: 'conducta',
    nombre: 'Cobros indebidos',
    descripcion: 'Cargos, comisiones o recargos no autorizados o no correspondidos.',
    excluibleEnAnalisis: false,
  },
  {
    id: 'acuerdos-conciliatorios',
    kind: 'conducta',
    nombre: 'Incumplimiento de acuerdos conciliatorios',
    descripcion: 'Incumplimiento de acuerdos homologados o conciliaciones ante autoridad de consumo.',
    excluibleEnAnalisis: false,
  },
  {
    id: 'trato-indigno',
    kind: 'conducta',
    nombre: 'Trato indigno',
    descripcion: 'Prácticas vejatorias, hostigamiento o trato contrario a la dignidad del consumidor.',
    excluibleEnAnalisis: false,
  },
  {
    id: 'incumplimiento-garantias',
    kind: 'conducta',
    nombre: 'Incumplimiento de garantías',
    descripcion: 'Negativa o demora en garantizar, reparar o reemplazar bienes o servicios.',
    excluibleEnAnalisis: false,
  },
  {
    id: 'programas-precios',
    kind: 'conducta',
    nombre: 'Incumplimiento de programas de precios',
    descripcion: 'Incumplimiento de Precios Cuidados u otros programas oficiales de precios.',
    excluibleEnAnalisis: true,
  },
  {
    id: 'otras-practicas',
    kind: 'conducta',
    nombre: 'Otras prácticas',
    descripcion: 'Conductas sancionadas que no encuadran con claridad en las categorías anteriores.',
    excluibleEnAnalisis: false,
  },
  {
    id: 'planes-ahorro',
    kind: 'rubro',
    nombre: 'Planes de ahorro',
    descripcion: 'Administradoras y planes de ahorro para fines determinados.',
    excluibleEnAnalisis: false,
  },
  {
    id: 'servicios-financieros',
    kind: 'rubro',
    nombre: 'Servicios financieros',
    descripcion: 'Bancos, tarjetas, seguros, créditos y servicios de cobro.',
    excluibleEnAnalisis: false,
  },
  {
    id: 'servicios-salud',
    kind: 'rubro',
    nombre: 'Servicios de salud',
    descripcion: 'Obras sociales, prepagas, clínicas y prestadores de salud.',
    excluibleEnAnalisis: false,
  },
  {
    id: 'telecomunicaciones',
    kind: 'rubro',
    nombre: 'Telecomunicaciones',
    descripcion: 'Telefonía, internet, TV paga y servicios de comunicaciones.',
    excluibleEnAnalisis: false,
  },
];

export const CATEGORIA_BY_ID = new Map(SANCION_CATEGORIAS.map((item) => [item.id, item]));

export function categoriasByKind(kind: CategoriaKind, opts?: { includeExcluded?: boolean }): SancionCategoria[] {
  return SANCION_CATEGORIAS.filter(
    (item) => item.kind === kind && (opts?.includeExcluded || !item.excluibleEnAnalisis)
  );
}

export function categoriaNombre(id: string): string {
  return CATEGORIA_BY_ID.get(id)?.nombre ?? id;
}

export const DEFAULT_EXCLUDE_ANALISIS = SANCION_CATEGORIAS.filter((item) => item.excluibleEnAnalisis).map(
  (item) => item.id
);

export const FUENTE_DNDA_ID = 'dnda-nacional';

export const FUENTE_DNDA: SancionFuente = {
  id: FUENTE_DNDA_ID,
  nombre: 'Sanciones aplicadas por Defensa del Consumidor (nación)',
  organismo: 'Dirección Nacional de Defensa del Consumidor y Arbitraje del Consumo',
  jurisdiccion: 'Nacional',
  url: 'https://datos.gob.ar/dataset/sanciones-aplicadas-en-defensa-de-las-y-los-consumidores',
  tipo: 'excel',
  notas:
    'Base oficial de multas publicadas por el Estado nacional. El N° de disposición se reutiliza entre períodos: no identifica por sí solo una sanción. No informa CUIT, expediente, ni estado de firmeza. Última actualización conocida del recurso: 26/12/2022. Cobertura observada en el archivo local: 14/08/2020 a 24/11/2022.',
  createdAt: '2026-12-03T00:00:00.000Z',
  updatedAt: '2026-12-03T00:00:00.000Z',
};

export const FUENTES_PREVISTAS: Array<Pick<SancionFuente, 'id' | 'nombre' | 'organismo' | 'jurisdiccion' | 'tipo'>> = [
  FUENTE_DNDA,
  {
    id: 'ventanilla-federal',
    nombre: 'Ventanilla Federal Única',
    organismo: 'Ventanilla Federal Única de Defensa del Consumidor',
    jurisdiccion: 'Nacional',
    tipo: 'api',
  },
  {
    id: 'dc-caba',
    nombre: 'Defensa del Consumidor de CABA',
    organismo: 'Dirección General de Defensa y Protección al Consumidor (CABA)',
    jurisdiccion: 'CABA',
    tipo: 'excel',
  },
  {
    id: 'dc-provinciales',
    nombre: 'Organismos provinciales de defensa del consumidor',
    organismo: 'Autoridades provinciales de aplicación',
    jurisdiccion: 'Provincial',
    tipo: 'excel',
  },
  {
    id: 'omic',
    nombre: 'OMIC municipales',
    organismo: 'Oficinas municipales de información al consumidor',
    jurisdiccion: 'Municipal',
    tipo: 'excel',
  },
  {
    id: 'bcra',
    nombre: 'Banco Central de la República Argentina',
    organismo: 'BCRA',
    jurisdiccion: 'Nacional',
    tipo: 'excel',
  },
  {
    id: 'enacom',
    nombre: 'ENACOM',
    organismo: 'Ente Nacional de Comunicaciones',
    jurisdiccion: 'Nacional',
    tipo: 'excel',
  },
  {
    id: 'igj',
    nombre: 'Inspección General de Justicia',
    organismo: 'IGJ',
    jurisdiccion: 'Nacional',
    tipo: 'excel',
  },
  {
    id: 'ssn',
    nombre: 'Superintendencia de Seguros de la Nación',
    organismo: 'SSN',
    jurisdiccion: 'Nacional',
    tipo: 'excel',
  },
  {
    id: 'sssalud',
    nombre: 'Superintendencia de Servicios de Salud',
    organismo: 'SSS',
    jurisdiccion: 'Nacional',
    tipo: 'excel',
  },
  {
    id: 'entes-servicios',
    nombre: 'Entes reguladores de servicios públicos',
    organismo: 'Entes reguladores',
    jurisdiccion: 'Nacional / provincial',
    tipo: 'excel',
  },
];

export const SANCION_FIELD_TARGETS = [
  { id: 'originalId', label: 'Identificador original' },
  { id: 'empresaOriginal', label: 'Empresa (texto original)' },
  { id: 'razonSocial', label: 'Razón social' },
  { id: 'nombreComercial', label: 'Nombre comercial' },
  { id: 'cuit', label: 'CUIT' },
  { id: 'organismo', label: 'Organismo sancionador' },
  { id: 'jurisdiccion', label: 'Jurisdicción' },
  { id: 'numeroExpediente', label: 'N° de expediente' },
  { id: 'numeroDisposicion', label: 'N° de disposición o resolución' },
  { id: 'fechaResolucion', label: 'Fecha de la resolución' },
  { id: 'normativaInfringida', label: 'Normativa / infracción' },
  { id: 'descripcionOriginal', label: 'Descripción de la infracción' },
  { id: 'montoMulta', label: 'Monto de la multa' },
  { id: 'moneda', label: 'Moneda' },
  { id: 'otrasSanciones', label: 'Otras sanciones' },
  { id: 'estadoFirmeza', label: 'Estado de firmeza' },
  { id: 'existeRecurso', label: 'Recurso administrativo o judicial' },
  { id: 'resultadoRevisionJudicial', label: 'Resultado de la revisión judicial' },
  { id: 'documentoUrl', label: 'URL de la fuente o documento' },
] as const;

export type SancionFieldTarget = (typeof SANCION_FIELD_TARGETS)[number]['id'];

export const DNDA_COLUMN_ALIASES: Record<string, SancionFieldTarget> = {
  'n° de disposición': 'numeroDisposicion',
  'nº de disposición': 'numeroDisposicion',
  'n de disposicion': 'numeroDisposicion',
  'nro de disposicion': 'numeroDisposicion',
  disposicion: 'numeroDisposicion',
  disposición: 'numeroDisposicion',
  empresa: 'empresaOriginal',
  infracción: 'normativaInfringida',
  infraccion: 'normativaInfringida',
  descripción: 'descripcionOriginal',
  descripcion: 'descripcionOriginal',
  monto: 'montoMulta',
  fecha: 'fechaResolucion',
  cuit: 'cuit',
  organismo: 'organismo',
  jurisdicción: 'jurisdiccion',
  jurisdiccion: 'jurisdiccion',
  expediente: 'numeroExpediente',
};

export const LDC_ARTICULO_HINTS: Record<string, string> = {
  '4': 'deber-informacion',
  '5': 'incumplimiento-contractual',
  '7': 'ofertas-promociones',
  '8': 'publicidad-enganosa',
  '8 bis': 'trato-indigno',
  '8bis': 'trato-indigno',
  '10 ter': 'arrepentimiento',
  '10ter': 'arrepentimiento',
  '12': 'incumplimiento-garantias',
  '19': 'incumplimiento-contractual',
  '34': 'obstaculos-baja',
  '35': 'contrataciones-no-solicitadas',
  '37': 'clausulas-abusivas',
  '38': 'clausulas-abusivas',
  '46': 'acuerdos-conciliatorios',
};
