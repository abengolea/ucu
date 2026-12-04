import { NextRequest, NextResponse } from 'next/server';
import { filtersFromSearchParams } from '@/lib/sanciones-query';
import { searchSanciones } from '@/lib/sanciones-search';
import { getSancionDashboard } from '@/lib/sanciones-stats';
import { ensureSancionesSeed } from '@/lib/sanciones-store';

export async function GET(request: NextRequest) {
  try {
    await ensureSancionesSeed();
    const params = request.nextUrl.searchParams;
    const filters = filtersFromSearchParams(params);
    const page = Math.max(1, Number(params.get('page') ?? 1));
    const limit = Math.min(50, Math.max(5, Number(params.get('limit') ?? 10)));
    const result = await searchSanciones(filters, { limit, offset: (page - 1) * limit });
    const stats = params.get('stats') === '1' ? await getSancionDashboard(filters) : null;
    return NextResponse.json({
      total: result.total,
      page,
      data: result.hits,
      stats,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'No se pudieron cargar las sanciones' },
      { status: 500 }
    );
  }
}
