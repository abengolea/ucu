import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PageHeader } from '@/components/ui/PageHeader';
import { categoriaNombre } from '@/lib/sanciones-catalogs';
import { cruceObservatorios } from '@/lib/sanciones-cruce';
import {
  empresaDisplayName,
  formatFechaIso,
  formatFirmeza,
  formatIncidencia,
  formatMontoArs,
} from '@/lib/sanciones-format';
import { isProgramasPreciosSancion, similarSanciones } from '@/lib/sanciones-search';
import { getProveedor, getSancion, listSanciones } from '@/lib/sanciones-store';
import { buildPageMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const sancion = await getSancion(Number(id)).catch(() => null);
  if (!sancion || isProgramasPreciosSancion(sancion)) return { title: 'Registro no encontrado' };
  return buildPageMetadata({
    title: `Sanción · ${sancion.razonSocial}`,
    description: (sancion.descripcionOriginal || 'Registro administrativo de defensa del consumidor').slice(0, 160),
    path: `/observatorio/sanciones/${id}`,
  });
}

function Field({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div>
      <dt className="font-display text-xs font-semibold text-[var(--ink-faint)]">{label}</dt>
      <dd className="mt-1 font-serif text-sm text-[var(--ink)]">{value?.trim() ? value : 'No informado en la fuente'}</dd>
    </div>
  );
}

export default async function SancionDetallePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sancion = await getSancion(Number(id));
  if (!sancion || isProgramasPreciosSancion(sancion)) notFound();
  const [proveedor, universe] = await Promise.all([getProveedor(sancion.empresaId), listSanciones()]);
  const similares = similarSanciones(sancion, universe, 6);
  const cruce = proveedor ? await cruceObservatorios({ sancion, proveedor }) : null;

  return (
    <main className="mx-auto max-w-3xl px-4 py-12 lg:px-6">
      <PageHeader
        eyebrow="Registro administrativo"
        title={empresaDisplayName(sancion)}
        description="Lo que sigue distingue el acto publicado por el organismo de las lecturas internas de UCU."
        backHref="/observatorio/sanciones/buscar"
        backLabel="Volver al buscador"
      />

      <section className="space-y-6 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] p-6">
        <h2 className="font-display text-xl font-bold">Fuente oficial</h2>
        <dl className="grid gap-4 sm:grid-cols-2">
          <Field label="Empresa (texto original)" value={sancion.empresaOriginal} />
          <Field label="CUIT" value={sancion.cuit} />
          <Field label="N° de disposición" value={sancion.numeroDisposicion} />
          <Field label="Expediente" value={sancion.numeroExpediente} />
          <Field label="Fecha" value={formatFechaIso(sancion.fechaResolucion)} />
          <Field label="Organismo" value={sancion.organismo} />
          <Field label="Jurisdicción" value={sancion.jurisdiccion} />
          <Field label="Norma / infracción" value={sancion.normativaInfringida} />
          <Field label="Monto" value={formatMontoArs(sancion.montoMulta, sancion.moneda ?? 'ARS')} />
          <Field label="Otras sanciones" value={sancion.otrasSanciones} />
          <Field label="Firmeza" value={formatFirmeza(sancion.estadoFirmeza)} />
          <Field label="Recurso" value={sancion.existeRecurso === 'desconocido' ? null : sancion.existeRecurso} />
        </dl>
        <div>
          <h3 className="font-display text-sm font-semibold">Descripción original</h3>
          <p className="mt-2 font-serif text-sm leading-relaxed text-[var(--ink)]">
            {sancion.descripcionOriginal || 'La fuente no publicó descripción.'}
          </p>
        </div>
        {sancion.fuenteUrl ? (
          <p className="font-serif text-sm">
            <a href={sancion.fuenteUrl} className="text-ucu-blue underline" target="_blank" rel="noreferrer">
              Ver dataset oficial
            </a>
          </p>
        ) : null}
        {sancion.incompleteFields.length ? (
          <p className="font-serif text-sm text-[var(--ink-muted)]">
            Campos incompletos en origen: {sancion.incompleteFields.join(', ')}.
          </p>
        ) : null}
      </section>

      <section className="mt-8 space-y-4 rounded-xl bg-[var(--surface-muted)] p-6">
        <h2 className="font-display text-xl font-bold">Lectura de UCU (no es el acto administrativo)</h2>
        <p className="font-serif text-sm leading-relaxed">
          {sancion.ia?.resumenConducta ||
            sancion.heuristica?.incidenciaJustificacion ||
            'Todavía no hay resumen generado por IA. La clasificación preliminar es heurística.'}
        </p>
        <p className="font-display text-sm">
          Práctica: {sancion.ia?.practicaConcreta || 'no determinada'} · Potencial colectivo:{' '}
          {formatIncidencia(sancion.incidenciaColectiva)}
        </p>
        <p className="font-serif text-sm text-[var(--ink-muted)]">
          {sancion.ia?.incidenciaJustificacion || sancion.heuristica?.incidenciaJustificacion}
        </p>
        <div className="flex flex-wrap gap-2">
          {sancion.categoriaPracticaIds.map((id) => (
            <span key={id} className="ucu-tag">
              {categoriaNombre(id)}
            </span>
          ))}
          {sancion.categoriaRubroIds.map((id) => (
            <span key={id} className="rounded-md bg-white px-2.5 py-0.5 font-display text-xs text-[var(--ink-muted)]">
              Rubro: {categoriaNombre(id)}
            </span>
          ))}
        </div>
      </section>

      <p className="mt-6 font-serif text-sm">
        <Link href={`/observatorio/sanciones/empresa/${sancion.empresaId}`} className="ucu-btn-ghost">
          Ver ficha de la empresa →
        </Link>
      </p>

      {similares.length ? (
        <section className="mt-10">
          <h2 className="mb-4 font-display text-xl font-bold">Conductas similares</h2>
          <ul className="space-y-2 font-serif text-sm">
            {similares.map((item) => (
              <li key={item.id}>
                <Link href={`/observatorio/sanciones/${item.id}`} className="text-ucu-blue hover:underline">
                  {item.razonSocial} · {formatFechaIso(item.fechaResolucion)}
                </Link>
                <span className="text-[var(--ink-muted)]"> — {(item.descripcionOriginal || '').slice(0, 140)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {cruce ? (
        <section className="mt-10 space-y-4">
          <h2 className="font-display text-xl font-bold">Cruce con los otros observatorios</h2>
          <p className="font-serif text-sm text-[var(--ink-muted)]">
            Reclamo = hecho denunciado. Sanción = infracción determinada administrativamente (firmeza a verificar).
            Fallo = decisión judicial. No se suman como afectados distintos.
          </p>
          <p className="font-serif text-sm">
            Reclamos asociados: {cruce.reclamos.total}. Fallos asociados: {cruce.fallos.total}.
          </p>
          {cruce.reclamos.hits.slice(0, 3).map((hit) => (
            <p key={hit.id} className="font-serif text-sm text-[var(--ink-muted)]">
              Reclamo #{hit.id}: {hit.resumen}
            </p>
          ))}
          {cruce.fallos.hits.slice(0, 3).map((hit) => (
            <p key={hit.id} className="font-serif text-sm">
              <Link href={`/observatorio/fallo/${hit.id}`} className="text-ucu-blue hover:underline">
                Fallo {hit.id}
              </Link>
              : {hit.resumen.slice(0, 180)}
            </p>
          ))}
        </section>
      ) : null}
    </main>
  );
}
