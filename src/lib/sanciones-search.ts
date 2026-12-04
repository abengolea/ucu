import { categoriaNombre } from '@/lib/sanciones-catalogs';
import { foldText, isProgramasPreciosText } from '@/lib/sanciones-normalize';
import { listSanciones } from '@/lib/sanciones-store';
import type { SancionSearchFilters, SancionSearchHit, StoredSancion } from '@/types/sanciones';

export function isProgramasPreciosSancion(sancion: Pick<StoredSancion, 'categoriaPracticaIds' | 'descripcionOriginal' | 'normativaInfringida'>): boolean {
  if (sancion.categoriaPracticaIds.includes('programas-precios')) return true;
  return isProgramasPreciosText(sancion.descripcionOriginal, sancion.normativaInfringida);
}

function haystack(sancion: StoredSancion): string {
  return foldText(
    [
      sancion.empresaOriginal,
      sancion.razonSocial,
      sancion.nombreComercial,
      sancion.cuit,
      sancion.descripcionOriginal,
      sancion.normativaInfringida,
      sancion.ia?.resumenConducta,
      sancion.ia?.practicaConcreta,
      sancion.organismo,
      sancion.jurisdiccion,
      sancion.numeroDisposicion,
      ...sancion.categoriaPracticaIds.map(categoriaNombre),
      ...sancion.categoriaRubroIds.map(categoriaNombre),
    ]
      .filter(Boolean)
      .join(' ')
  );
}

export function sancionMatches(sancion: StoredSancion, filters: SancionSearchFilters): boolean {
  if (sancion.deletedAt) return false;
  if (isProgramasPreciosSancion(sancion)) return false;
  if (filters.empresaId && sancion.empresaId !== filters.empresaId) return false;
  if (filters.fuenteId && sancion.fuenteId !== filters.fuenteId) return false;
  if (filters.firmeza && sancion.estadoFirmeza !== filters.firmeza) return false;
  if (filters.incidencia && sancion.incidenciaColectiva !== filters.incidencia) return false;
  if (filters.incompleteOnly && sancion.incompleteFields.length === 0) return false;
  if (filters.cuit && foldText(sancion.cuit) !== foldText(filters.cuit)) return false;
  if (filters.organismo && !foldText(sancion.organismo).includes(foldText(filters.organismo))) return false;
  if (filters.jurisdiccion && !foldText(sancion.jurisdiccion).includes(foldText(filters.jurisdiccion))) {
    return false;
  }
  if (filters.practicaId && !sancion.categoriaPracticaIds.includes(filters.practicaId)) return false;
  if (filters.rubroId && !sancion.categoriaRubroIds.includes(filters.rubroId)) return false;
  if (filters.norma && !foldText([sancion.normativaInfringida, ...sancion.articulosInfringidos].join(' ')).includes(foldText(filters.norma))) {
    return false;
  }
  if (filters.dateFrom && (sancion.fechaResolucionSort || '0000') < filters.dateFrom) return false;
  if (filters.dateTo && (sancion.fechaResolucionSort || '9999') > filters.dateTo) return false;
  if (filters.montoMin != null && (sancion.montoMulta == null || sancion.montoMulta < filters.montoMin)) return false;
  if (filters.montoMax != null && (sancion.montoMulta == null || sancion.montoMulta > filters.montoMax)) return false;
  if (filters.excludeCategoriaIds?.length) {
    const excluded = new Set(filters.excludeCategoriaIds);
    const hasExcluded = [...sancion.categoriaPracticaIds, ...sancion.categoriaRubroIds].some((id) =>
      excluded.has(id)
    );
    if (hasExcluded) return false;
  }
  const text = haystack(sancion);
  if (filters.empresa && !foldText(`${sancion.razonSocial} ${sancion.nombreComercial} ${sancion.empresaOriginal}`).includes(foldText(filters.empresa))) {
    return false;
  }
  if (filters.descripcion && !foldText(sancion.descripcionOriginal).includes(foldText(filters.descripcion))) {
    return false;
  }
  const keywords = [...(filters.keywords ?? []), ...(filters.semanticQuery ? [filters.semanticQuery] : [])]
    .map(foldText)
    .filter(Boolean);
  if (keywords.length && !keywords.every((word) => text.includes(word))) return false;
  return true;
}

export function toSearchHit(sancion: StoredSancion): SancionSearchHit {
  return {
    id: sancion.id,
    empresaNombre: sancion.nombreComercial
      ? `${sancion.razonSocial} (${sancion.nombreComercial})`
      : sancion.razonSocial,
    empresaId: sancion.empresaId,
    numeroDisposicion: sancion.numeroDisposicion,
    fechaResolucion: sancion.fechaResolucion,
    descripcionOriginal: sancion.descripcionOriginal,
    resumen: sancion.ia?.resumenConducta ?? null,
    montoMulta: sancion.montoMulta,
    moneda: sancion.moneda,
    normativaInfringida: sancion.normativaInfringida,
    categoriasConducta: sancion.categoriaPracticaIds,
    categoriasRubro: sancion.categoriaRubroIds,
    incidenciaColectiva: sancion.incidenciaColectiva,
    organismo: sancion.organismo,
    jurisdiccion: sancion.jurisdiccion,
    estadoFirmeza: sancion.estadoFirmeza,
    fuenteNombre: sancion.fuenteNombre,
  };
}

export type SancionFilterOptions = {
  organismos: string[];
  jurisdicciones: string[];
  empresas: { id: string; label: string }[];
};

export async function getSancionFilterOptions(): Promise<SancionFilterOptions> {
  const items = (await listSanciones()).filter((item) => !item.deletedAt && !isProgramasPreciosSancion(item));
  const organismos = [...new Set(items.map((item) => item.organismo).filter(Boolean) as string[])].sort((a, b) =>
    a.localeCompare(b, 'es')
  );
  const jurisdicciones = [...new Set(items.map((item) => item.jurisdiccion).filter(Boolean) as string[])].sort((a, b) =>
    a.localeCompare(b, 'es')
  );
  const empresasMap = new Map<number, string>();
  for (const item of items) {
    if (empresasMap.has(item.empresaId)) continue;
    empresasMap.set(
      item.empresaId,
      item.nombreComercial ? `${item.razonSocial} (${item.nombreComercial})` : item.razonSocial
    );
  }
  const empresas = [...empresasMap.entries()]
    .map(([id, label]) => ({ id: String(id), label }))
    .sort((a, b) => a.label.localeCompare(b.label, 'es'));
  return { organismos, jurisdicciones, empresas };
}

export async function searchSanciones(
  filters: SancionSearchFilters = {},
  options?: { limit?: number; offset?: number }
): Promise<{ hits: SancionSearchHit[]; total: number; all: StoredSancion[] }> {
  const items = (await listSanciones()).filter((item) => sancionMatches(item, filters));
  items.sort((a, b) => (b.fechaResolucionSort || '').localeCompare(a.fechaResolucionSort || '') || b.id - a.id);
  const offset = options?.offset ?? 0;
  const limit = options?.limit ?? 50;
  return {
    total: items.length,
    hits: items.slice(offset, offset + limit).map(toSearchHit),
    all: items,
  };
}

export function similarSanciones(seed: StoredSancion, universe: StoredSancion[], limit = 8): StoredSancion[] {
  const seedCats = new Set([...seed.categoriaPracticaIds, ...seed.categoriaRubroIds]);
  const seedText = new Set(haystack(seed).split(' ').filter((w) => w.length > 3));
  return universe
    .filter((item) => item.id !== seed.id && !item.deletedAt && !isProgramasPreciosSancion(item))
    .map((item) => {
      const cats = [...item.categoriaPracticaIds, ...item.categoriaRubroIds];
      const catScore = cats.filter((id) => seedCats.has(id)).length;
      const words = haystack(item).split(' ').filter((w) => w.length > 3);
      const overlap = words.filter((w) => seedText.has(w)).length;
      return { item, score: catScore * 4 + overlap };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.item);
}
