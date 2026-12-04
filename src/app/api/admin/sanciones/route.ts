import { NextRequest, NextResponse } from 'next/server';
import { requireAdminPermission } from '@/lib/admin-session';
import { filtersFromSearchParams } from '@/lib/sanciones-query';
import { searchSanciones } from '@/lib/sanciones-search';
import { ensureSancionesSeed, listFuentes, listImportaciones } from '@/lib/sanciones-store';

export async function GET(request: NextRequest) {
  if (!requireAdminPermission(request, 'sanciones:read')) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }
  try {
    await ensureSancionesSeed();
    const params = request.nextUrl.searchParams;
    const result = await searchSanciones(filtersFromSearchParams(params), {
      limit: Number(params.get('limit') ?? 100),
      offset: Number(params.get('offset') ?? 0),
    });
    const [fuentes, importaciones] = await Promise.all([listFuentes(), listImportaciones()]);
    return NextResponse.json({
      total: result.total,
      sanciones: result.hits,
      fuentes,
      importaciones: importaciones.slice(0, 20),
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'No se pudieron cargar las sanciones' },
      { status: 500 }
    );
  }
}
