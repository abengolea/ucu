import Link from 'next/link';
import { categoriaNombre } from '@/lib/sanciones-catalogs';
import { formatFechaIso, formatFirmeza, formatIncidencia, formatMontoArs } from '@/lib/sanciones-format';
import type { SancionSearchHit } from '@/types/sanciones';

export function SancionCard({ sancion }: { sancion: SancionSearchHit }) {
  return (
    <article className="ucu-card-interactive p-5 md:p-6">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold tracking-tight text-[var(--ink)]">
            <Link href={`/observatorio/sanciones/${sancion.id}`} className="transition hover:text-ucu-blue">
              {sancion.empresaNombre}
            </Link>
          </h2>
          <p className="mt-1 font-serif text-sm text-[var(--ink-muted)]">
            Disposición {sancion.numeroDisposicion || 's/n'} · {sancion.organismo || 'Organismo no informado'}
          </p>
        </div>
        <p className="font-display text-sm text-[var(--ink-faint)]">{formatFechaIso(sancion.fechaResolucion)}</p>
      </div>

      {sancion.categoriasConducta.length ? (
        <div className="mb-3 flex flex-wrap gap-2">
          {sancion.categoriasConducta.slice(0, 4).map((id) => (
            <span key={id} className="ucu-tag">
              {categoriaNombre(id)}
            </span>
          ))}
        </div>
      ) : null}

      <p className="line-clamp-3 font-serif text-sm leading-relaxed text-[var(--ink-muted)]">
        {sancion.resumen || sancion.descripcionOriginal || 'Sin descripción en la fuente oficial.'}
      </p>
      {sancion.resumen ? (
        <p className="mt-2 font-display text-[0.7rem] text-[var(--ink-faint)]">
          El resumen es una lectura de UCU; el texto original de la fuente se conserva en la ficha.
        </p>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
        <p className="font-display text-xs text-[var(--ink-faint)]">
          Firmeza: {formatFirmeza(sancion.estadoFirmeza)} · Colectivo: {formatIncidencia(sancion.incidenciaColectiva)}
        </p>
        <div className="flex items-center gap-4 font-display text-sm">
          <span className="font-semibold text-ucu-blue">{formatMontoArs(sancion.montoMulta, sancion.moneda ?? 'ARS')}</span>
          <Link href={`/observatorio/sanciones/${sancion.id}`} className="font-semibold text-ucu-magenta hover:text-[#b80063]">
            Ver registro →
          </Link>
        </div>
      </div>
    </article>
  );
}

export function SancionList({ sanciones }: { sanciones: SancionSearchHit[] }) {
  if (!sanciones.length) {
    return (
      <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--surface-raised)] p-12 text-center">
        <p className="font-display text-lg font-semibold text-[var(--ink)]">No hay registros con esos filtros</p>
        <p className="mt-2 font-serif text-sm text-[var(--ink-muted)]">
          Probá con otra empresa, práctica o período.
        </p>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      {sanciones.map((sancion) => (
        <SancionCard key={sancion.id} sancion={sancion} />
      ))}
    </div>
  );
}
