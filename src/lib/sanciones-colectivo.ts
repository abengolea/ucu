import { randomUUID } from 'node:crypto';
import { categoriaNombre } from '@/lib/sanciones-catalogs';
import { cruceObservatorios } from '@/lib/sanciones-cruce';
import { isProgramasPreciosSancion } from '@/lib/sanciones-search';
import { listInvestigaciones, listSanciones, saveInvestigacion, getProveedor } from '@/lib/sanciones-store';
import type { StoredInvestigacion, StoredSancion } from '@/types/sanciones';

function groupKey(sancion: StoredSancion): string {
  const practicas = sancion.categoriaPracticaIds.filter((id) => id !== 'otras-practicas').sort().join('+');
  return `${sancion.empresaId}::${practicas || 'sin-practica'}`;
}

export async function detectarOportunidadesInvestigacion(): Promise<StoredInvestigacion[]> {
  const [sanciones, existing] = await Promise.all([listSanciones(), listInvestigaciones()]);
  const existingKeys = new Set(
    existing.map((item) => `${item.empresaId ?? 'x'}::${item.practicaIds.slice().sort().join('+')}`)
  );
  const groups = new Map<string, StoredSancion[]>();
  for (const sancion of sanciones) {
    if (isProgramasPreciosSancion(sancion)) continue;
    const key = groupKey(sancion);
    const list = groups.get(key) ?? [];
    list.push(sancion);
    groups.set(key, list);
  }

  const created: StoredInvestigacion[] = [];
  for (const [, group] of groups) {
    if (group.length < 2 && group.every((item) => item.incidenciaColectiva !== 'alto')) continue;
    const seed = group[0];
    const practicas = [...new Set(group.flatMap((item) => item.categoriaPracticaIds))];
    const key = `${seed.empresaId}::${practicas.slice().sort().join('+')}`;
    if (existingKeys.has(key)) continue;

    const proveedor = await getProveedor(seed.empresaId);
    let reclamos = 0;
    let fallos = 0;
    if (proveedor) {
      try {
        const cruce = await cruceObservatorios({ sancion: seed, proveedor });
        reclamos = cruce.reclamos.total;
        fallos = cruce.fallos.total;
      } catch {
        reclamos = 0;
        fallos = 0;
      }
    }

    const potencial =
      group.some((item) => item.incidenciaColectiva === 'alto') || group.length >= 5 || reclamos >= 10
        ? 'alto'
        : group.length >= 2 || reclamos >= 3
          ? 'medio'
          : 'indeterminado';

    const now = new Date().toISOString();
    const doc: StoredInvestigacion = {
      id: randomUUID(),
      titulo: `${seed.razonSocial}: ${practicas.map(categoriaNombre).join(', ') || 'práctica a revisar'}`,
      empresaId: seed.empresaId,
      empresaNombre: seed.razonSocial,
      sancionIds: group.map((item) => item.id).slice(0, 40),
      practicaIds: practicas,
      potencial,
      estado: 'nueva',
      justificacion: [
        `${group.length} registro(s) administrativo(s) de la misma empresa y práctica.`,
        reclamos ? `Hay ${reclamos} reclamo(s) de consumidores asociados al proveedor o a la práctica.` : null,
        fallos ? `Hay ${fallos} fallo(s) de consumo potencialmente relacionados.` : null,
        'Clasificación preliminar para seleccionar investigaciones. No es una conclusión jurídica.',
      ]
        .filter(Boolean)
        .join(' '),
      coincidenciasReclamos: reclamos,
      coincidenciasFallos: fallos,
      createdAt: now,
      updatedAt: now,
      assignedTo: null,
    };
    await saveInvestigacion(doc);
    created.push(doc);
  }
  return created;
}
