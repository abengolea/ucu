import { NextRequest, NextResponse } from 'next/server';
import { parseSancionSearchInstruction } from '@/lib/sanciones-ai';
import { filtersFromSearchParams } from '@/lib/sanciones-query';
import { searchSanciones } from '@/lib/sanciones-search';

export const maxDuration = 30;

export async function GET(request: NextRequest) {
  const filters = filtersFromSearchParams(request.nextUrl.searchParams);
  const page = Math.max(1, Number(request.nextUrl.searchParams.get('page') ?? 1));
  const result = await searchSanciones(filters, { limit: 20, offset: (page - 1) * 20 });
  return NextResponse.json(result);
}

export async function POST(request: NextRequest) {
  const body = (await request.json()) as { instruction?: string };
  const instruction = body.instruction?.trim();
  if (!instruction) return NextResponse.json({ error: 'Falta la consigna de búsqueda' }, { status: 400 });
  const parsed = await parseSancionSearchInstruction(instruction);
  const filters = parsed.filters;
  const result = await searchSanciones(filters, { limit: 30, offset: 0 });
  return NextResponse.json({ ...result, interpretacion: parsed.interpretacion, filters });
}
