import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SancionList } from '@/components/observatorio/SancionCard';
import { PageHeader } from '@/components/ui/PageHeader';
import { categoriaNombre } from '@/lib/sanciones-catalogs';
import { cruceObservatorios } from '@/lib/sanciones-cruce';
import { empresaDisplayName, formatFechaIso, formatMontoArs } from '@/lib/sanciones-format';
import { isProgramasPreciosSancion, toSearchHit } from '@/lib/sanciones-search';
import { getProveedor, listSancionesByEmpresa } from '@/lib/sanciones-store';
import { buildPageMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const proveedor = await getProveedor(Number(id)).catch(() => null);
  if (!proveedor) return { title: 'Empresa no encontrada' };
  return buildPageMetadata({
    title: `Sanciones de ${proveedor.razonSocial}`,
    description: `Historial administrativo de ${proveedor.razonSocial} en el Observatorio de sanciones de UCU.`,
    path: `/observatorio/sanciones/empresa/${id}`,
  });
}

export default async function SancionEmpresaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const proveedor = await getProveedor(Number(id));
  if (!proveedor) notFound();
  const sanciones = (await listSancionesByEmpresa(proveedor.id)).filter(
    (item) => !isProgramasPreciosSancion(item)
  );
  const cruce = await cruceObservatorios({ proveedor });
  const practicas = new Map<string, number>();
  let monto = 0;
  for (const item of sanciones) {
    monto += item.montoMulta ?? 0;
    for (const cat of item.categoriaPracticaIds) practicas.set(cat, (practicas.get(cat) ?? 0) + 1);
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-12 lg:px-6">
      <PageHeader
        eyebrow="Ficha de proveedor"
        title={empresaDisplayName(proveedor)}
        description="Identificador común del Observatorio. No se fusionan empresas distintas por una mera similitud de nombres: el vínculo automático solo usa CUIT o razón social normalizada exacta."
        backHref="/observatorio/sanciones"
        backLabel="Dashboard"
      />

      <dl className="grid gap-4 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] p-6 sm:grid-cols-2">
        <div>
          <dt className="font-display text-xs text-[var(--ink-faint)]">CUIT</dt>
          <dd className="mt-1">{proveedor.cuit || 'No informado'}</dd>
        </div>
        <div>
          <dt className="font-display text-xs text-[var(--ink-faint)]">Registros administrativos</dt>
          <dd className="mt-1">{sanciones.length}</dd>
        </div>
        <div>
          <dt className="font-display text-xs text-[var(--ink-faint)]">Suma nominal de multas</dt>
          <dd className="mt-1">{formatMontoArs(monto)}</dd>
        </div>
        <div>
          <dt className="font-display text-xs text-[var(--ink-faint)]">IDs vinculados</dt>
          <dd className="mt-1 font-serif text-sm">
            Reclamos: {proveedor.links.reclamosEmpresaIds.join(', ') || '—'} · Fallos:{' '}
            {proveedor.links.observatorioEmpresaIds.join(', ') || '—'}
          </dd>
        </div>
      </dl>

      {proveedor.aliases.length ? (
        <p className="mt-4 font-serif text-sm text-[var(--ink-muted)]">
          Variantes registradas: {proveedor.aliases.join(' · ')}
        </p>
      ) : null}

      <section className="mt-8">
        <h2 className="mb-3 font-display text-xl font-bold">Principales conductas</h2>
        <ul className="font-serif text-sm">
          {[...practicas.entries()]
            .sort((a, b) => b[1] - a[1])
            .map(([id, count]) => (
              <li key={id}>
                {categoriaNombre(id)}: {count}
              </li>
            ))}
        </ul>
      </section>

      <section className="mt-10">
        <h2 className="mb-4 font-display text-xl font-bold">Historial cronológico</h2>
        <SancionList sanciones={sanciones.map(toSearchHit)} />
      </section>

      <section className="mt-10 space-y-3">
        <h2 className="font-display text-xl font-bold">Otros observatorios</h2>
        <p className="font-serif text-sm text-[var(--ink-muted)]">
          {cruce.reclamos.total} reclamos de consumidores y {cruce.fallos.total} fallos indexados con este proveedor o
          práctica. No sumar esas cifras como personas distintas.
        </p>
        {proveedor.links.reclamosEmpresaIds[0] ? (
          <p>
            <Link href={`/empresas/${proveedor.links.reclamosEmpresaIds[0]}`} className="ucu-btn-ghost">
              Ver denuncias públicas de UCU →
            </Link>
          </p>
        ) : null}
        {cruce.fallos.hits.slice(0, 5).map((hit) => (
          <p key={hit.id} className="font-serif text-sm">
            <Link href={`/observatorio/fallo/${hit.id}`} className="text-ucu-blue hover:underline">
              Fallo {hit.id} ({formatFechaIso(hit.fecha)})
            </Link>
          </p>
        ))}
        {cruce.investigacionesUcu.map((item) => (
          <p key={item.slug} className="font-serif text-sm">
            <Link href={`/investigaciones/${item.slug}`} className="text-ucu-blue hover:underline">
              Investigación UCU: {item.title}
            </Link>
          </p>
        ))}
      </section>
    </main>
  );
}
