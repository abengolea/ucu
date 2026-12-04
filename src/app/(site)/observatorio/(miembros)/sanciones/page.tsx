import type { Metadata } from 'next';
import Link from 'next/link';
import { SancionDashboard } from '@/components/observatorio/SancionDashboard';
import { JsonLd } from '@/components/seo/JsonLd';
import { BrandStripe } from '@/components/Logo';
import { getSancionDashboard } from '@/lib/sanciones-stats';
import { breadcrumbJsonLd, buildPageMetadata, webPageJsonLd } from '@/lib/seo';

export const dynamic = 'force-dynamic';

const PATH = '/observatorio/sanciones';

export const metadata: Metadata = buildPageMetadata({
  title: 'Observatorio de sanciones administrativas',
  description:
    'Multas y actos administrativos de defensa del consumidor en Argentina, con empresas, prácticas y montos nominales. Consulta gratuita con registro.',
  path: PATH,
  keywords: [
    'sanciones defensa del consumidor',
    'multas empresas',
    'observatorio UCU',
    'dirección nacional de defensa del consumidor',
  ],
});

export default async function SancionesDashboardPage() {
  const stats = await getSancionDashboard();

  return (
    <main className="mx-auto max-w-6xl px-4 py-12 lg:px-6">
      <JsonLd
        data={[
          webPageJsonLd({
            title: 'Observatorio de sanciones administrativas',
            description:
              'Actos administrativos de defensa del consumidor publicados por organismos oficiales, sistematizados por UCU.',
            path: PATH,
            type: 'CollectionPage',
          }),
          breadcrumbJsonLd([
            { name: 'Inicio', path: '/' },
            { name: 'Observatorio', path: '/observatorio' },
            { name: 'Sanciones administrativas', path: PATH },
          ]),
        ]}
      />
      <Link href="/observatorio" className="ucu-btn-ghost mb-5 inline-flex">
        ← Observatorio
      </Link>
      <section className="relative overflow-hidden rounded-xl bg-ucu-nav text-white">
        <BrandStripe />
        <div className="px-6 py-12 md:px-10 md:py-16">
          <p className="mb-3 font-display text-xs font-bold uppercase tracking-[0.2em] text-ucu-yellow">
            UCU · Capítulo III
          </p>
          <h1 className="mb-4 max-w-3xl font-display text-3xl font-extrabold leading-tight tracking-tight md:text-4xl">
            Sanciones administrativas en relaciones de consumo
          </h1>
          <p className="max-w-2xl font-serif text-base leading-relaxed text-white/80 md:text-lg">
            Actos publicados por organismos de defensa del consumidor. Cada fila es un registro oficial, no
            necesariamente una sanción firme ni un consumidor afectado distinto.
          </p>
          <Link href="/observatorio/sanciones/buscar" className="ucu-btn-outline mt-8 inline-flex">
            Filtrar y buscar registros
          </Link>
        </div>
      </section>

      <p className="mt-8 font-serif text-sm text-[var(--ink-muted)]">
        Fuente inicial: Dirección Nacional de Defensa del Consumidor (datos.gob.ar), cobertura 2020–2022.
        Quedan afuera las sanciones de Precios Cuidados y otros programas oficiales de precios.
      </p>

      <div className="mt-10">
        <SancionDashboard stats={stats} />
      </div>
    </main>
  );
}
