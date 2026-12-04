'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import type { SancionSearchHit, StoredImportacion } from '@/types/sanciones';

export default function AdminSancionesPage() {
  const [items, setItems] = useState<SancionSearchHit[]>([]);
  const [total, setTotal] = useState(0);
  const [imports, setImports] = useState<StoredImportacion[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/admin/sanciones?limit=200', { credentials: 'include' })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Error');
        setItems(data.sanciones || []);
        setTotal(data.total || 0);
        setImports(data.importaciones || []);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Error'))
      .finally(() => setLoading(false));
  }, []);

  const filtered = items.filter((item) =>
    `${item.empresaNombre} ${item.descripcionOriginal} ${item.numeroDisposicion}`.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Sanciones administrativas</h1>
          <p className="mt-1 text-slate-500">{total} registros · Capítulo III del Observatorio</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/sanciones/importar" className="rounded-lg bg-[#2d8f47] px-5 py-2.5 text-sm font-semibold text-white">
            Importar
          </Link>
          <Link href="/admin/sanciones/investigaciones" className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold">
            Bandeja de investigación
          </Link>
          <Link href="/admin/sanciones/informes" className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold">
            Informes
          </Link>
        </div>
      </div>

      {imports[0] ? (
        <p className="mb-4 text-sm text-slate-500">
          Última importación: {imports[0].filename} · creados {imports[0].stats.created} · actualizados{' '}
          {imports[0].stats.updated} · errores {imports[0].stats.errors}
        </p>
      ) : null}

      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Filtrar por empresa, disposición o descripción…"
        className="mb-4 w-full max-w-md rounded-lg border border-slate-300 px-3 py-2 text-sm"
      />
      {error ? <p className="mb-4 text-sm text-red-600">{error}</p> : null}
      {loading ? (
        <Loader2 className="h-8 w-8 animate-spin text-[#1a5fb4]" />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-3">Id</th>
                <th className="px-4 py-3">Empresa</th>
                <th className="px-4 py-3">Fecha</th>
                <th className="px-4 py-3">Monto</th>
                <th className="px-4 py-3">Firmeza</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => (
                <tr key={item.id} className="border-b border-slate-100">
                  <td className="px-4 py-3">{item.id}</td>
                  <td className="px-4 py-3">{item.empresaNombre}</td>
                  <td className="px-4 py-3">{item.fechaResolucion || '—'}</td>
                  <td className="px-4 py-3">{item.montoMulta ?? item.fuenteNombre}</td>
                  <td className="px-4 py-3">{item.estadoFirmeza}</td>
                  <td className="px-4 py-3">
                    <Link href={`/admin/sanciones/${item.id}`} className="font-semibold text-[#1a5fb4]">
                      Ver
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
