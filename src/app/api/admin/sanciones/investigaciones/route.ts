import { NextRequest, NextResponse } from 'next/server';
import { requireAdminPermission } from '@/lib/admin-session';
import { detectarOportunidadesInvestigacion } from '@/lib/sanciones-colectivo';
import { listInvestigaciones, saveInvestigacion, getInvestigacion } from '@/lib/sanciones-store';

export const maxDuration = 120;

export async function GET(request: NextRequest) {
  if (!requireAdminPermission(request, 'sanciones:read')) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }
  const items = await listInvestigaciones();
  return NextResponse.json({ investigaciones: items });
}

export async function POST(request: NextRequest) {
  if (!requireAdminPermission(request, 'sanciones:write')) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }
  const created = await detectarOportunidadesInvestigacion();
  return NextResponse.json({ created: created.length, investigaciones: created });
}

export async function PATCH(request: NextRequest) {
  const session = requireAdminPermission(request, 'sanciones:write');
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const body = (await request.json()) as { id?: string; estado?: string; assignedTo?: string; notasInternas?: string };
  if (!body.id) return NextResponse.json({ error: 'Falta id' }, { status: 400 });
  const current = await getInvestigacion(body.id);
  if (!current) return NextResponse.json({ error: 'No encontrada' }, { status: 404 });
  if (body.estado) current.estado = body.estado as typeof current.estado;
  if (body.assignedTo !== undefined) current.assignedTo = body.assignedTo;
  if (body.notasInternas !== undefined) current.notasInternas = body.notasInternas;
  current.updatedAt = new Date().toISOString();
  await saveInvestigacion(current);
  return NextResponse.json({ investigacion: current });
}
