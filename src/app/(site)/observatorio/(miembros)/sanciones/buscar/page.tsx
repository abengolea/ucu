import type { Metadata } from 'next';
import Link from 'next/link';
import { SancionList } from '@/components/observatorio/SancionCard';
import {
  SancionSearchForm,
  sancionFiltersToQuery,
  type SancionFilterForm,
} from '@/components/observatorio/SancionSearchForm';
import { categoriaNombre } from '@/lib/sanciones-catalogs';
import { filtersFromSearchParams } from '@/lib/sanciones-query';
import { getSancionFilterOptions, searchSanciones } from '@/lib/sanciones-search';
import { buildPageMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildPageMetadata({
  title: 'Buscar sanciones administrativas',
  description:
    'Filtros combinados por empresa, CUIT, práctica, rubro, norma, organismo, período, monto y firmeza.',
  path: '/observatorio/sanciones/buscar',
});

function formFromParams(params: URLSearchParams): SancionFilterForm {
  return {
    empresa: params.get('empresa') ?? '',
    empresaId: params.get('empresaId') ?? '',
    cuit: params.get('cuit') ?? '',
    q: params.getAll('q').join(' ') || params.get('keywords') || '',
    descripcion: params.get('descripcion') ?? '',
    practica: params.get('practica') ?? '',
    rubro: params.get('rubro') ?? '',
    norma: params.get('norma') ?? '',
    organismo: params.get('organismo') ?? '',
    jurisdiccion: params.get('jurisdiccion') ?? '',
    desde: params.get('desde') ?? '',
    hasta: params.get('hasta') ?? '',
    montoMin: params.get('montoMin') ?? '',
    montoMax: params.get('montoMax') ?? '',
    firmeza: params.get('firmeza') ?? '',
    incidencia: params.get('incidencia') ?? '',
  };
}

function activeChips(
  form: SancionFilterForm,
  empresas: { id: string; label: string }[]
): { key: keyof SancionFilterForm | 'periodo' | 'monto'; label: string }[] {
  const chips: { key: keyof SancionFilterForm | 'periodo' | 'monto'; label: string }[] = [];
  if (form.empresaId) {
    chips.push({
      key: 'empresaId',
      label: empresas.find((item) => item.id === form.empresaId)?.label ?? `Empresa #${form.empresaId}`,
    });
  }
  if (form.empresa) chips.push({ key: 'empresa', label: `Empresa: ${form.empresa}` });
  if (form.cuit) chips.push({ key: 'cuit', label: `CUIT: ${form.cuit}` });
  if (form.q) chips.push({ key: 'q', label: `Palabras: ${form.q}` });
  if (form.descripcion) chips.push({ key: 'descripcion', label: `Descripción: ${form.descripcion}` });
  if (form.practica) chips.push({ key: 'practica', label: categoriaNombre(form.practica) });
  if (form.rubro) chips.push({ key: 'rubro', label: categoriaNombre(form.rubro) });
  if (form.norma) chips.push({ key: 'norma', label: `Norma: ${form.norma}` });
  if (form.organismo) chips.push({ key: 'organismo', label: form.organismo });
  if (form.jurisdiccion) chips.push({ key: 'jurisdiccion', label: form.jurisdiccion });
  if (form.desde || form.hasta) chips.push({ key: 'periodo', label: `${form.desde || '…'} — ${form.hasta || '…'}` });
  if (form.montoMin || form.montoMax) {
    chips.push({ key: 'monto', label: `Monto ${form.montoMin || '0'} a ${form.montoMax || '∞'}` });
  }
  if (form.firmeza) chips.push({ key: 'firmeza', label: `Firmeza: ${form.firmeza}` });
  if (form.incidencia) chips.push({ key: 'incidencia', label: `Colectivo: ${form.incidencia}` });
  return chips;
}

function formWithout(
  form: SancionFilterForm,
  key: keyof SancionFilterForm | 'periodo' | 'monto'
): SancionFilterForm {
  if (key === 'periodo') return { ...form, desde: '', hasta: '' };
  if (key === 'monto') return { ...form, montoMin: '', montoMax: '' };
  return { ...form, [key]: '' };
}

export default async function SancionesBuscarPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const raw = await searchParams;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(raw)) {
    if (Array.isArray(value)) value.forEach((item) => params.append(key, item));
    else if (value) params.set(key, value);
  }
  const form = formFromParams(params);
  const filters = filtersFromSearchParams(params);
  const page = Math.max(1, Number(params.get('page') ?? 1));

  let result: Awaited<ReturnType<typeof searchSanciones>> | null = null;
  let options = { organismos: [] as string[], jurisdicciones: [] as string[], empresas: [] as { id: string; label: string }[] };
  let error: string | null = null;
  try {
    [result, options] = await Promise.all([
      searchSanciones(filters, { limit: 20, offset: (page - 1) * 20 }),
      getSancionFilterOptions(),
    ]);
  } catch {
    error = 'No pudimos cargar el buscador. Si es la primera vez, hay que importar la base oficial.';
  }

  const chips = activeChips(form, options.empresas);

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 lg:px-6">
      <div className="mb-8">
        <Link href="/observatorio/sanciones" className="mb-4 inline-block text-sm text-[#1a5fb4] hover:underline">
          ← Dashboard de sanciones
        </Link>
        <p className="text-sm font-semibold uppercase tracking-wide text-[#2d8f47]">Capítulo III</p>
        <h1 className="text-4xl font-bold text-slate-900">Buscar sanciones</h1>
        <p className="mt-2 max-w-prose text-slate-600">
          Combiná empresa, CUIT, práctica, rubro, norma, organismo, jurisdicción, período, monto, firmeza y potencial
          colectivo. Precios Cuidados no entra.
        </p>
        {result ? (
          <p className="mt-2 text-slate-600">
            {result.total} registro{result.total === 1 ? '' : 's'} encontrados
          </p>
        ) : null}

        {chips.length ? (
          <ul className="mt-4 flex flex-wrap gap-2">
            {chips.map((chip) => (
              <li key={chip.key}>
                <Link
                  href={`/observatorio/sanciones/buscar${sancionFiltersToQuery(formWithout(form, chip.key))}`}
                  className="inline-flex items-center rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200"
                >
                  {chip.label} ×
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
        <SancionSearchForm
          initial={form}
          organismos={options.organismos}
          jurisdicciones={options.jurisdicciones}
          empresas={options.empresas.map((item) => ({ value: item.id, label: item.label }))}
        />
        <div className="min-w-0">
          {error ? (
            <div className="rounded-xl border border-ucu-yellow/30 bg-ucu-yellow/10 p-6 font-serif text-[var(--ink)]">
              {error}
            </div>
          ) : (
            <>
              <SancionList sanciones={result?.hits ?? []} />
              {result && result.total > 20 ? (
                <p className="mt-8 font-serif text-sm">
                  {page > 1 ? (
                    <Link
                      href={`/observatorio/sanciones/buscar?${withPage(params, page - 1)}`}
                      className="ucu-btn-ghost mr-4"
                    >
                      ← Anterior
                    </Link>
                  ) : null}
                  {page * 20 < result.total ? (
                    <Link href={`/observatorio/sanciones/buscar?${withPage(params, page + 1)}`} className="ucu-btn-ghost">
                      Siguiente →
                    </Link>
                  ) : null}
                </p>
              ) : null}
            </>
          )}
        </div>
      </div>
    </main>
  );
}

function withPage(params: URLSearchParams, page: number): string {
  const next = new URLSearchParams(params);
  next.set('page', String(page));
  return next.toString();
}
