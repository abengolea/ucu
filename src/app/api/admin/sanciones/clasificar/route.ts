import { NextRequest, NextResponse } from 'next/server';
import { requireAdminPermission } from '@/lib/admin-session';
import { classifySancionWithAi } from '@/lib/sanciones-ai';
import { listSanciones, saveSancion } from '@/lib/sanciones-store';

export const maxDuration = 120;

export async function POST(request: NextRequest) {
  if (!requireAdminPermission(request, 'sanciones:write')) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }
  const body = (await request.json().catch(() => ({}))) as { limit?: number; onlyPending?: boolean };
  const limit = Math.min(Math.max(Number(body.limit ?? 20), 1), 50);
  const items = (await listSanciones())
    .filter((item) => (body.onlyPending === false ? true : item.iaStatus !== 'done'))
    .slice(0, limit);

  let done = 0;
  let failed = 0;
  for (const sancion of items) {
    try {
      const ia = await classifySancionWithAi(sancion);
      sancion.ia = ia;
      sancion.iaStatus = 'done';
      sancion.categoriaPracticaIds = ia.categoriasConducta;
      sancion.categoriaRubroIds = ia.categoriasRubro;
      sancion.incidenciaColectiva = ia.incidenciaColectiva;
      delete sancion.iaError;
      sancion.updatedAt = new Date().toISOString();
      await saveSancion(sancion);
      done += 1;
    } catch (error) {
      sancion.iaStatus = 'error';
      sancion.iaError = error instanceof Error ? error.message : 'Error de IA';
      await saveSancion(sancion);
      failed += 1;
    }
  }

  return NextResponse.json({ processed: items.length, done, failed });
}
