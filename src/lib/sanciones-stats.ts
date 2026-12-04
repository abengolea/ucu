import { categoriaNombre } from '@/lib/sanciones-catalogs';
import { isProgramasPreciosSancion, sancionMatches } from '@/lib/sanciones-search';
import { listSanciones } from '@/lib/sanciones-store';
import type { SancionDashboardStats, SancionRankingItem, SancionSearchFilters, StoredSancion } from '@/types/sanciones';

function bump(map: Map<string, SancionRankingItem>, id: string | number, label: string, monto = 0) {
  const key = String(id);
  const current = map.get(key) ?? { id, label, count: 0, monto: 0 };
  current.count += 1;
  current.monto = (current.monto ?? 0) + monto;
  map.set(key, current);
}

function top(map: Map<string, SancionRankingItem>, limit = 12): SancionRankingItem[] {
  return [...map.values()].sort((a, b) => b.count - a.count || (b.monto ?? 0) - (a.monto ?? 0)).slice(0, limit);
}

export function computeSancionStats(
  items: StoredSancion[],
  filters: SancionSearchFilters = {}
): SancionDashboardStats {
  const visibles = items.filter((item) => !item.deletedAt && !isProgramasPreciosSancion(item));
  const filtered = visibles.filter((item) => sancionMatches(item, filters));
  const empresas = new Map<string, SancionRankingItem>();
  const anios = new Map<string, SancionRankingItem>();
  const organismos = new Map<string, SancionRankingItem>();
  const jurisdicciones = new Map<string, SancionRankingItem>();
  const practicas = new Map<string, SancionRankingItem>();
  const rubros = new Map<string, SancionRankingItem>();
  const normas = new Map<string, SancionRankingItem>();
  const articulos = new Map<string, SancionRankingItem>();
  const reiteradas = new Map<string, SancionRankingItem>();
  const colectivas = new Map<string, SancionRankingItem>();
  const conductaPorEmpresa = new Map<string, Set<string>>();
  let desde: string | null = null;
  let hasta: string | null = null;

  for (const item of filtered) {
    const monto = item.montoMulta ?? 0;
    bump(empresas, item.empresaId, item.razonSocial, monto);
    if (item.fechaResolucion) {
      const year = item.fechaResolucion.slice(0, 4);
      bump(anios, year, year, monto);
      if (!desde || item.fechaResolucion < desde) desde = item.fechaResolucion;
      if (!hasta || item.fechaResolucion > hasta) hasta = item.fechaResolucion;
    }
    bump(organismos, item.organismo || 'desconocido', item.organismo || 'No informado', monto);
    bump(jurisdicciones, item.jurisdiccion || 'desconocido', item.jurisdiccion || 'No informada', monto);
    for (const id of item.categoriaPracticaIds) bump(practicas, id, categoriaNombre(id), monto);
    for (const id of item.categoriaRubroIds) bump(rubros, id, categoriaNombre(id), monto);
    if (item.normativaInfringida) bump(normas, item.normativaInfringida, item.normativaInfringida, monto);
    for (const art of item.articulosInfringidos) bump(articulos, art, `Art. ${art}`, monto);
    if (item.incidenciaColectiva === 'alto' || item.incidenciaColectiva === 'medio') {
      for (const id of item.categoriaPracticaIds) bump(colectivas, id, categoriaNombre(id), monto);
    }
    const key = String(item.empresaId);
    const set = conductaPorEmpresa.get(key) ?? new Set<string>();
    set.add(item.categoriaPracticaIds.sort().join('|') || item.descripcionOriginal || '');
    conductaPorEmpresa.set(key, set);
  }

  for (const item of filtered) {
    const repeats = filtered.filter(
      (other) =>
        other.empresaId === item.empresaId &&
        other.id !== item.id &&
        other.categoriaPracticaIds.some((id) => item.categoriaPracticaIds.includes(id))
    );
    if (repeats.length >= 1) {
      bump(reiteradas, item.empresaId, item.razonSocial);
    }
  }

  const rankingCantidad = top(empresas, 15);
  const rankingMonto = [...empresas.values()]
    .sort((a, b) => (b.monto ?? 0) - (a.monto ?? 0))
    .slice(0, 15);

  return {
    registros: visibles.length,
    sancionesIdentificadas: filtered.length,
    empresasSancionadas: empresas.size,
    rankingEmpresasPorCantidad: rankingCantidad,
    rankingEmpresasPorMonto: rankingMonto,
    porAnio: [...anios.values()].sort((a, b) => String(a.id).localeCompare(String(b.id))),
    porOrganismo: top(organismos),
    porJurisdiccion: top(jurisdicciones),
    porPractica: top(practicas),
    porRubro: top(rubros),
    normasFrecuentes: top(normas),
    articulosFrecuentes: top(articulos),
    empresasReiteradas: top(reiteradas, 15),
    practicasColectivas: top(colectivas),
    excludedCategoriaIds: filters.excludeCategoriaIds ?? [],
    rangoFechas: { desde, hasta },
    generatedAt: new Date().toISOString(),
  };
}

export async function getSancionDashboard(filters: SancionSearchFilters = {}): Promise<SancionDashboardStats> {
  const items = await listSanciones();
  return computeSancionStats(items, filters);
}
