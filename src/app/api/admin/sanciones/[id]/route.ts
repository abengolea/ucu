import { NextRequest, NextResponse } from 'next/server';
import { requireAdminPermission } from '@/lib/admin-session';
import { classifySancionWithAi } from '@/lib/sanciones-ai';
import { cruceObservatorios } from '@/lib/sanciones-cruce';
import { similarSanciones } from '@/lib/sanciones-search';
import { getProveedor, getSancion, listSanciones, saveSancion } from '@/lib/sanciones-store';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!requireAdminPermission(request, 'sanciones:read')) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }
  const { id } = await params;
  const sancion = await getSancion(Number(id));
  if (!sancion) return NextResponse.json({ error: 'No encontrada' }, { status: 404 });
  const [proveedor, universe] = await Promise.all([getProveedor(sancion.empresaId), listSanciones()]);
  const cruce = proveedor ? await cruceObservatorios({ sancion, proveedor }) : null;
  return NextResponse.json({
    sancion,
    proveedor,
    similares: similarSanciones(sancion, universe).map((item) => ({
      id: item.id,
      empresa: item.razonSocial,
      fecha: item.fechaResolucion,
      descripcion: item.descripcionOriginal,
    })),
    cruce,
  });
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = requireAdminPermission(request, 'sanciones:write');
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const { id } = await params;
  const sancion = await getSancion(Number(id));
  if (!sancion) return NextResponse.json({ error: 'No encontrada' }, { status: 404 });
  const body = (await request.json()) as Record<string, unknown>;
  if (body.clasificar === true) {
    try {
      const ia = await classifySancionWithAi(sancion);
      sancion.ia = ia;
      sancion.iaStatus = 'done';
      sancion.categoriaPracticaIds = ia.categoriasConducta;
      sancion.categoriaRubroIds = ia.categoriasRubro;
      sancion.incidenciaColectiva = ia.incidenciaColectiva;
      delete sancion.iaError;
    } catch (error) {
      sancion.iaStatus = 'error';
      sancion.iaError = error instanceof Error ? error.message : 'Error de IA';
    }
  }
  if (typeof body.estadoFirmeza === 'string') {
    if (body.estadoFirmeza === 'firme' || body.estadoFirmeza === 'no_firme' || body.estadoFirmeza === 'desconocido') {
      sancion.estadoFirmeza = body.estadoFirmeza;
    }
  }
  if (typeof body.notas === 'string') {
    sancion.resultadoRevisionJudicial = body.notas.trim() || null;
  }
  sancion.updatedAt = new Date().toISOString();
  await saveSancion(sancion);
  return NextResponse.json({ sancion });
}
