import { NextRequest, NextResponse } from 'next/server';
import { requireAdminPermission } from '@/lib/admin-session';
import { informeToCsv } from '@/lib/sanciones-informes';
import { buildSancionesInformePdf } from '@/lib/sanciones-informe-pdf';
import { searchSanciones } from '@/lib/sanciones-search';
import { getInforme } from '@/lib/sanciones-store';
import * as XLSX from 'xlsx';

export const maxDuration = 60;

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!requireAdminPermission(request, 'sanciones:read')) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }
  const { id } = await params;
  const informe = await getInforme(id);
  if (!informe) return NextResponse.json({ error: 'No encontrado' }, { status: 404 });
  const format = request.nextUrl.searchParams.get('format') || 'csv';
  const { all } = await searchSanciones(informe.filtros, { limit: 10000, offset: 0 });

  if (format === 'pdf') {
    const pdf = await buildSancionesInformePdf({ informe, sanciones: all, filtros: informe.filtros });
    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="informe-sanciones-${id}.pdf"`,
      },
    });
  }

  if (format === 'xlsx') {
    const csv = informeToCsv(all);
    const workbook = XLSX.read(csv, { type: 'string' });
    const out = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
    return new NextResponse(new Uint8Array(out), {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="informe-sanciones-${id}.xlsx"`,
      },
    });
  }

  const csv = informeToCsv(all);
  return new NextResponse(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="informe-sanciones-${id}.csv"`,
    },
  });
}
