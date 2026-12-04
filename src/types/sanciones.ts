export type SancionFirmeza = 'firme' | 'no_firme' | 'desconocido';
export type SancionRecurso = 'si' | 'no' | 'desconocido';
export type IncidenciaColectiva = 'alto' | 'medio' | 'bajo' | 'indeterminado';
export type SancionIaStatus = 'pending' | 'done' | 'error' | 'skipped';
export type CategoriaKind = 'conducta' | 'rubro';
export type InformeAlcance = 'interno' | 'publico';
export type InformeEstado = 'borrador' | 'en_revision' | 'aprobado' | 'publicado';
export type InvestigacionEstado =
  | 'nueva'
  | 'en_revision'
  | 'investigacion'
  | 'descartada'
  | 'publicada';
export type ImportacionStatus = 'preview' | 'committed' | 'failed' | 'reprocessing';

export type SancionCategoria = {
  id: string;
  kind: CategoriaKind;
  nombre: string;
  descripcion: string;
  excluibleEnAnalisis: boolean;
};

export type SancionFuente = {
  id: string;
  nombre: string;
  organismo: string;
  jurisdiccion: string;
  url: string | null;
  tipo: 'excel' | 'csv' | 'json' | 'pdf' | 'api' | 'aip' | 'otro';
  notas: string;
  createdAt: string;
  updatedAt: string;
};

export type ProveedorLink = {
  reclamosEmpresaIds: number[];
  observatorioEmpresaIds: number[];
};

export type StoredProveedor = {
  id: number;
  razonSocial: string;
  razonSocialNorm: string;
  nombreComercial: string | null;
  cuit: string | null;
  aliases: string[];
  links: ProveedorLink;
  createdAt: string;
  updatedAt: string;
};

export type SancionIa = {
  resumenConducta: string;
  practicaConcreta: string;
  categoriasConducta: string[];
  categoriasRubro: string[];
  normasRelacionadas: string[];
  incidenciaColectiva: IncidenciaColectiva;
  incidenciaJustificacion: string;
  confianza: number;
  modelo: string;
  generatedAt: string;
};

export type SancionHeuristica = {
  categoriasConducta: string[];
  categoriasRubro: string[];
  incidenciaColectiva: IncidenciaColectiva;
  incidenciaJustificacion: string;
  generatedAt: string;
};

export type StoredSancion = {
  id: number;
  fingerprint: string;
  originalId: string | null;
  fuenteId: string;
  fuenteNombre: string;
  fuenteUrl: string | null;
  empresaOriginal: string;
  empresaId: number;
  razonSocial: string;
  nombreComercial: string | null;
  cuit: string | null;
  organismo: string | null;
  jurisdiccion: string | null;
  numeroExpediente: string | null;
  numeroDisposicion: string | null;
  fechaResolucion: string | null;
  fechaResolucionSort: string;
  normativaInfringida: string | null;
  articulosInfringidos: string[];
  descripcionOriginal: string | null;
  categoriaPracticaIds: string[];
  categoriaRubroIds: string[];
  montoMulta: number | null;
  moneda: string | null;
  otrasSanciones: string | null;
  estadoFirmeza: SancionFirmeza;
  existeRecurso: SancionRecurso;
  resultadoRevisionJudicial: string | null;
  incidenciaColectiva: IncidenciaColectiva;
  documentoUrl: string | null;
  documentoPath: string | null;
  raw: Record<string, string | number | null>;
  rawHash: string;
  importacionId: string;
  importedAt: string;
  updatedAt: string;
  heuristica?: SancionHeuristica;
  ia?: SancionIa;
  iaStatus: SancionIaStatus;
  iaError?: string;
  incompleteFields: string[];
  deletedAt: string | null;
};

export type SancionPublica = Omit<StoredSancion, 'raw' | 'iaError'> & {
  empresaNombre: string;
};

export type ImportacionError = {
  row: number;
  field?: string;
  message: string;
};

export type ImportacionStats = {
  total: number;
  created: number;
  updated: number;
  duplicates: number;
  incomplete: number;
  errors: number;
  skippedPreciosCuidados: number;
};

export type ColumnMapping = Record<string, string>;

export type StoredImportacion = {
  id: string;
  fuenteId: string;
  filename: string;
  mimeType: string;
  status: ImportacionStatus;
  mapping: ColumnMapping;
  stats: ImportacionStats;
  errors: ImportacionError[];
  createdBy: string;
  createdAt: string;
  committedAt: string | null;
  notes?: string;
};

export type StoredInvestigacion = {
  id: string;
  titulo: string;
  empresaId: number | null;
  empresaNombre: string | null;
  sancionIds: number[];
  practicaIds: string[];
  potencial: IncidenciaColectiva;
  estado: InvestigacionEstado;
  justificacion: string;
  coincidenciasReclamos: number;
  coincidenciasFallos: number;
  createdAt: string;
  updatedAt: string;
  assignedTo: string | null;
  notasInternas?: string;
};

export type StoredInformeSanciones = {
  id: string;
  titulo: string;
  tipo: 'empresa' | 'practica' | 'rubro' | 'jurisdiccion' | 'periodo';
  alcance: InformeAlcance;
  estado: InformeEstado;
  filtros: SancionSearchFilters;
  resumenEjecutivo: string;
  metodologia: string;
  limitaciones: string;
  lineasInvestigacion: string[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
  publishedAt?: string | null;
};

export type SancionSearchFilters = {
  empresa?: string;
  empresaId?: number;
  cuit?: string;
  keywords?: string[];
  descripcion?: string;
  rubroId?: string;
  practicaId?: string;
  norma?: string;
  organismo?: string;
  jurisdiccion?: string;
  dateFrom?: string;
  dateTo?: string;
  montoMin?: number;
  montoMax?: number;
  firmeza?: SancionFirmeza;
  incidencia?: IncidenciaColectiva;
  excludeCategoriaIds?: string[];
  fuenteId?: string;
  incompleteOnly?: boolean;
  semanticQuery?: string;
};

export type SancionSearchHit = {
  id: number;
  empresaNombre: string;
  empresaId: number;
  numeroDisposicion: string | null;
  fechaResolucion: string | null;
  descripcionOriginal: string | null;
  resumen: string | null;
  montoMulta: number | null;
  moneda: string | null;
  normativaInfringida: string | null;
  categoriasConducta: string[];
  categoriasRubro: string[];
  incidenciaColectiva: IncidenciaColectiva;
  organismo: string | null;
  jurisdiccion: string | null;
  estadoFirmeza: SancionFirmeza;
  fuenteNombre: string;
};

export type SancionRankingItem = {
  id: number | string;
  label: string;
  count: number;
  monto?: number;
};

export type SancionDashboardStats = {
  registros: number;
  sancionesIdentificadas: number;
  empresasSancionadas: number;
  rankingEmpresasPorCantidad: SancionRankingItem[];
  rankingEmpresasPorMonto: SancionRankingItem[];
  porAnio: SancionRankingItem[];
  porOrganismo: SancionRankingItem[];
  porJurisdiccion: SancionRankingItem[];
  porPractica: SancionRankingItem[];
  porRubro: SancionRankingItem[];
  normasFrecuentes: SancionRankingItem[];
  articulosFrecuentes: SancionRankingItem[];
  empresasReiteradas: SancionRankingItem[];
  practicasColectivas: SancionRankingItem[];
  excludedCategoriaIds: string[];
  rangoFechas: { desde: string | null; hasta: string | null };
  generatedAt: string;
};

export type CruceObservatorio = {
  reclamos: {
    total: number;
    hits: Array<{ id: number; resumen: string; fecha: string; causas: string[] }>;
  };
  fallos: {
    total: number;
    hits: Array<{ id: number; resumen: string; fecha: string; demandado: string }>;
  };
  investigacionesUcu: Array<{ slug: string; title: string }>;
};

export type ParsedImportRow = {
  rowNumber: number;
  values: Record<string, string>;
  raw: Record<string, string | number | null>;
};

export type NormalizedImportCandidate = {
  rowNumber: number;
  fingerprint: string;
  originalId: string | null;
  empresaOriginal: string;
  razonSocial: string;
  nombreComercial: string | null;
  cuit: string | null;
  organismo: string | null;
  jurisdiccion: string | null;
  numeroExpediente: string | null;
  numeroDisposicion: string | null;
  fechaResolucion: string | null;
  normativaInfringida: string | null;
  articulosInfringidos: string[];
  descripcionOriginal: string | null;
  montoMulta: number | null;
  moneda: string | null;
  otrasSanciones: string | null;
  estadoFirmeza: SancionFirmeza;
  existeRecurso: SancionRecurso;
  resultadoRevisionJudicial: string | null;
  documentoUrl: string | null;
  raw: Record<string, string | number | null>;
  rawHash: string;
  incompleteFields: string[];
  warnings: string[];
};

export type ImportPreview = {
  columns: string[];
  suggestedMapping: ColumnMapping;
  sample: Record<string, string>[];
  totalRows: number;
  candidates: NormalizedImportCandidate[];
  duplicateFingerprints: number;
  incomplete: number;
  skippedPreciosCuidados: number;
};
