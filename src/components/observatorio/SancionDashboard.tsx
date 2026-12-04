import Link from 'next/link';
import { formatFechaIso, formatMontoArs } from '@/lib/sanciones-format';
import type { SancionDashboardStats, SancionRankingItem } from '@/types/sanciones';

function RankTable({
  title,
  items,
  hrefFor,
  showMonto = false,
}: {
  title: string;
  items: SancionRankingItem[];
  hrefFor?: (item: SancionRankingItem) => string;
  showMonto?: boolean;
}) {
  return (
    <section className="min-w-0">
      <h2 className="font-display text-lg font-bold text-[var(--ink)]">{title}</h2>
      {items.length === 0 ? (
        <p className="mt-3 font-serif text-sm text-[var(--ink-muted)]">Sin datos suficientes en este recorte.</p>
      ) : (
        <ol className="mt-4 divide-y divide-[var(--border)] border-y border-[var(--border)]">
          {items.map((item, index) => {
            const label = hrefFor ? (
              <Link href={hrefFor(item)} className="font-semibold text-ucu-blue hover:underline">
                {item.label}
              </Link>
            ) : (
              <span className="font-medium text-[var(--ink)]">{item.label}</span>
            );
            return (
              <li key={String(item.id)} className="flex items-baseline justify-between gap-4 py-2.5">
                <span className="flex min-w-0 items-baseline gap-3">
                  <span className="w-5 shrink-0 font-display text-xs text-[var(--ink-faint)]">{index + 1}</span>
                  <span className="min-w-0 truncate">{label}</span>
                </span>
                <span className="shrink-0 font-display text-sm tabular-nums text-[var(--ink)]">
                  {showMonto ? formatMontoArs(item.monto ?? 0) : item.count}
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

function YearBars({ items }: { items: SancionRankingItem[] }) {
  const max = Math.max(...items.map((item) => item.count), 1);
  return (
    <section>
      <h2 className="font-display text-lg font-bold text-[var(--ink)]">Distribución por año</h2>
      <ul className="mt-4 space-y-3">
        {items.map((item) => (
          <li key={String(item.id)}>
            <div className="mb-1 flex justify-between font-display text-sm">
              <Link
                href={`/observatorio/sanciones/buscar?desde=${item.label}-01-01&hasta=${item.label}-12-31`}
                className="text-ucu-blue hover:underline"
              >
                {item.label}
              </Link>
              <span className="tabular-nums">{item.count}</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-[var(--surface-muted)]">
              <div
                className="h-full rounded-full bg-ucu-blue"
                style={{ width: `${Math.max(4, (item.count / max) * 100)}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function SancionDashboard({ stats }: { stats: SancionDashboardStats }) {
  return (
    <div className="space-y-12">
      <dl className="grid gap-x-8 gap-y-6 border-y border-[var(--border)] py-6 sm:grid-cols-3">
        <div>
          <dt className="font-display text-sm text-[var(--ink-muted)]">Registros en la base</dt>
          <dd className="mt-1 font-display text-3xl font-bold tabular-nums text-[var(--ink)]">{stats.registros}</dd>
        </div>
        <div>
          <dt className="font-display text-sm text-[var(--ink-muted)]">En este recorte</dt>
          <dd className="mt-1 font-display text-3xl font-bold tabular-nums text-[var(--ink)]">
            {stats.sancionesIdentificadas}
          </dd>
        </div>
        <div>
          <dt className="font-display text-sm text-[var(--ink-muted)]">Empresas distintas</dt>
          <dd className="mt-1 font-display text-3xl font-bold tabular-nums text-[var(--ink)]">
            {stats.empresasSancionadas}
          </dd>
        </div>
      </dl>

      <p className="max-w-prose font-serif text-sm leading-relaxed text-[var(--ink-muted)]">
        Período observado: {formatFechaIso(stats.rangoFechas.desde)} — {formatFechaIso(stats.rangoFechas.hasta)}.
        No se incluyen Precios Cuidados ni otros programas oficiales de precios. Los montos son nominales: no
        comparables entre años sin ajuste inflacionario.
      </p>

      <YearBars items={stats.porAnio} />

      <div className="grid gap-10 lg:grid-cols-2">
        <RankTable
          title="Empresas por cantidad de registros"
          items={stats.rankingEmpresasPorCantidad}
          hrefFor={(item) => `/observatorio/sanciones/empresa/${item.id}`}
        />
        <RankTable
          title="Empresas por monto nominal"
          items={stats.rankingEmpresasPorMonto}
          hrefFor={(item) => `/observatorio/sanciones/empresa/${item.id}`}
          showMonto
        />
        <RankTable
          title="Prácticas comerciales"
          items={stats.porPractica}
          hrefFor={(item) => `/observatorio/sanciones/buscar?practica=${encodeURIComponent(String(item.id))}`}
        />
        <RankTable
          title="Rubros económicos"
          items={stats.porRubro}
          hrefFor={(item) => `/observatorio/sanciones/buscar?rubro=${encodeURIComponent(String(item.id))}`}
        />
        <RankTable
          title="Organismos"
          items={stats.porOrganismo}
          hrefFor={(item) => `/observatorio/sanciones/buscar?organismo=${encodeURIComponent(item.label)}`}
        />
        <RankTable
          title="Jurisdicciones"
          items={stats.porJurisdiccion}
          hrefFor={(item) => `/observatorio/sanciones/buscar?jurisdiccion=${encodeURIComponent(item.label)}`}
        />
        <RankTable
          title="Normas citadas"
          items={stats.normasFrecuentes}
          hrefFor={(item) => `/observatorio/sanciones/buscar?norma=${encodeURIComponent(item.label)}`}
        />
        <RankTable
          title="Artículos más frecuentes"
          items={stats.articulosFrecuentes}
          hrefFor={(item) => `/observatorio/sanciones/buscar?norma=${encodeURIComponent(String(item.id))}`}
        />
        <RankTable
          title="Empresas con conductas reiteradas"
          items={stats.empresasReiteradas}
          hrefFor={(item) => `/observatorio/sanciones/empresa/${item.id}`}
        />
        <RankTable
          title="Prácticas de potencial colectivo"
          items={stats.practicasColectivas}
          hrefFor={(item) =>
            `/observatorio/sanciones/buscar?practica=${encodeURIComponent(String(item.id))}&incidencia=alto`
          }
        />
      </div>

      <p>
        <Link href="/observatorio/sanciones/buscar" className="ucu-btn-primary">
          Buscar registros
        </Link>
      </p>
    </div>
  );
}
