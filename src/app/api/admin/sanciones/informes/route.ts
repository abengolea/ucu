import { NextRequest, NextResponse } from 'next/server';
import { requireAdminPermission } from '@/lib/admin-session';
import { createInforme } from '@/lib/sanciones-informes';
import { getInforme, listInformes, saveInforme } from '@/lib/sanciones-store';
import type { InformeAlcance, StoredInformeSanciones } from '@/types/sanciones';

export const maxDuration = 60;

export async function GET(request: NextRequest) {
  if (!requireAdminPermission(request, 'sanciones:read')) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }
  return NextResponse.json({ informes: await listInformes() });
}

export async function POST(request: NextRequest) {
  const session = requireAdminPermission(request, 'sanciones:write');
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const body = (await request.json()) as {
    tipo?: StoredInformeSanciones['tipo'];
    alcance?: InformeAlcance;
    filtros?: StoredInformeSanciones['filtros'];
  };
  const informe = await createInforme({
    tipo: body.tipo ?? 'periodo',
    alcance: body.alcance ?? 'interno',
    filtros: body.filtros ?? {},
    createdBy: session.email,
  });
  return NextResponse.json({ informe });
}

export async function PATCH(request: NextRequest) {
  const session = requireAdminPermission(request, 'sanciones:write');
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const body = (await request.json()) as { id?: string; estado?: StoredInformeSanciones['estado'] };
  if (!body.id) return NextResponse.json({ error: 'Falta id' }, { status: 400 });
  const informe = await getInforme(body.id);
  if (!informe) return NextResponse.json({ error: 'No encontrado' }, { status: 404 });
  if (body.estado === 'publicado' && informe.alcance === 'publico' && informe.estado !== 'aprobado') {
    return NextResponse.json(
      { error: 'Un informe público solo se publica después de revisión y aprobación humana.' },
      { status: 400 }
    );
  }
  if (body.estado) informe.estado = body.estado;
  if (body.estado === 'aprobado') {
    informe.reviewedBy = session.email;
    informe.reviewedAt = new Date().toISOString();
  }
  if (body.estado === 'publicado') informe.publishedAt = new Date().toISOString();
  informe.updatedAt = new Date().toISOString();
  await saveInforme(informe);
  return NextResponse.json({ informe });
}
