import { getPublishedInvestigaciones } from '@/lib/investigaciones';
import { foldText } from '@/lib/sanciones-normalize';
import { searchFallosIndex } from '@/lib/fallos-search-index';
import { searchReclamosIndex } from '@/lib/reclamos-search-index';
import type { CruceObservatorio, StoredProveedor, StoredSancion } from '@/types/sanciones';

function practiceKeywords(sancion: StoredSancion): string[] {
  const fromDesc = foldText(sancion.ia?.practicaConcreta || sancion.descripcionOriginal || '')
    .split(' ')
    .filter((word) => word.length > 4)
    .slice(0, 6);
  const fromCats = sancion.categoriaPracticaIds
    .filter((id) => id !== 'programas-precios' && id !== 'otras-practicas')
    .map((id) => id.replace(/-/g, ' '));
  return [...new Set([...fromCats, ...fromDesc])].slice(0, 8);
}

export async function cruceObservatorios(input: {
  sancion?: StoredSancion | null;
  proveedor: StoredProveedor;
}): Promise<CruceObservatorio> {
  const keywords = input.sancion ? practiceKeywords(input.sancion) : [];
  const empresaQuery = input.proveedor.nombreComercial || input.proveedor.razonSocial;

  let reclamosHits: CruceObservatorio['reclamos']['hits'] = [];
  let reclamosTotal = 0;
  try {
    const reclamos = await searchReclamosIndex({
      empresaQuery,
      empresaId: input.proveedor.links.reclamosEmpresaIds[0],
      keywords: keywords.slice(0, 4),
    });
    reclamosTotal = reclamos.stats.total;
    reclamosHits = reclamos.hits.slice(0, 8).map((hit) => ({
      id: hit.id,
      resumen: hit.resumen,
      fecha: hit.createdAt?.slice(0, 10) || '',
      causas: hit.causaTextos ?? [],
    }));
  } catch {
    reclamosHits = [];
  }

  let fallosHits: CruceObservatorio['fallos']['hits'] = [];
  let fallosTotal = 0;
  try {
    const fallos = await searchFallosIndex({
      empresaQuery,
      empresaId: input.proveedor.links.observatorioEmpresaIds[0],
      keywords: keywords.slice(0, 4),
      status: 'publish',
    });
    fallosTotal = fallos.stats.total;
    fallosHits = fallos.hits.slice(0, 8).map((hit) => ({
      id: hit.id,
      resumen: hit.resumen,
      fecha: hit.fecha,
      demandado: hit.demandadoNombres.join(', ') || hit.demandado || '',
    }));
  } catch {
    fallosHits = [];
  }

  let investigacionesUcu: Array<{ slug: string; title: string }> = [];
  try {
    const published = await getPublishedInvestigaciones(80);
    const tokens = foldText(`${input.proveedor.razonSocial} ${input.proveedor.nombreComercial ?? ''}`)
      .split(' ')
      .filter((token) => token.length > 3)
      .slice(0, 4);
    investigacionesUcu = published
      .filter((item) => {
        const hay = foldText(`${item.title} ${item.empresaNombre ?? ''}`);
        return tokens.some((token) => hay.includes(token));
      })
      .slice(0, 6)
      .map((item) => ({ slug: item.slug, title: item.title }));
  } catch {
    investigacionesUcu = [];
  }

  return {
    reclamos: { total: reclamosTotal, hits: reclamosHits },
    fallos: { total: fallosTotal, hits: fallosHits },
    investigacionesUcu,
  };
}
