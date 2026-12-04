import type { IncidenciaColectiva, SancionFirmeza, SancionSearchFilters } from '@/types/sanciones';

function one(params: URLSearchParams, key: string): string | undefined {
  const value = params.get(key)?.trim();
  return value || undefined;
}

function num(params: URLSearchParams, key: string): number | undefined {
  const value = Number(one(params, key));
  return Number.isFinite(value) ? value : undefined;
}

export function filtersFromSearchParams(params: URLSearchParams): SancionSearchFilters {
  const exclude = params.getAll('exclude').filter(Boolean);
  const keywords = params.getAll('q').concat(params.get('keywords')?.split(',') ?? []).filter(Boolean);
  const firmeza = one(params, 'firmeza') as SancionFirmeza | undefined;
  const incidencia = one(params, 'incidencia') as IncidenciaColectiva | undefined;
  return {
    empresa: one(params, 'empresa'),
    empresaId: num(params, 'empresaId'),
    cuit: one(params, 'cuit'),
    keywords: keywords.length ? keywords : undefined,
    descripcion: one(params, 'descripcion'),
    rubroId: one(params, 'rubro'),
    practicaId: one(params, 'practica'),
    norma: one(params, 'norma'),
    organismo: one(params, 'organismo'),
    jurisdiccion: one(params, 'jurisdiccion'),
    dateFrom: one(params, 'desde'),
    dateTo: one(params, 'hasta'),
    montoMin: num(params, 'montoMin'),
    montoMax: num(params, 'montoMax'),
    firmeza: firmeza === 'firme' || firmeza === 'no_firme' || firmeza === 'desconocido' ? firmeza : undefined,
    incidencia:
      incidencia === 'alto' || incidencia === 'medio' || incidencia === 'bajo' || incidencia === 'indeterminado'
        ? incidencia
        : undefined,
    excludeCategoriaIds: exclude.length ? exclude : undefined,
    fuenteId: one(params, 'fuente'),
    incompleteOnly: params.get('incompletos') === '1',
    semanticQuery: one(params, 'semantica'),
  };
}
