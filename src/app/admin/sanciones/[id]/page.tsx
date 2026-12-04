'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';

export default function AdminSancionDetallePage() {
  const params = useParams<{ id: string }>();
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    const res = await fetch(`/api/admin/sanciones/${params.id}`, { credentials: 'include' });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Error');
    setData(json);
  }

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : 'Error'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  async function clasificar() {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/sanciones/${params.id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clasificar: true }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Error');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setBusy(false);
    }
  }

  if (!data && !error) return <Loader2 className="h-8 w-8 animate-spin text-[#1a5fb4]" />;
  const sancion = data?.sancion as Record<string, unknown> | undefined;

  return (
    <div className="max-w-3xl">
      <Link href="/admin/sanciones" className="text-sm text-[#1a5fb4]">
        ← Listado
      </Link>
      <h1 className="mt-4 text-3xl font-bold">{String(sancion?.razonSocial ?? 'Sanción')}</h1>
      {error ? <p className="mt-3 text-sm text-red-600">{error}</p> : null}
      <pre className="mt-6 overflow-auto rounded-lg bg-slate-50 p-4 text-xs">{JSON.stringify(sancion, null, 2)}</pre>
      <button
        type="button"
        onClick={clasificar}
        disabled={busy}
        className="mt-4 rounded-lg bg-[#1a5fb4] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
      >
        {busy ? 'Clasificando…' : 'Clasificar con IA'}
      </button>
      <p className="mt-4 text-sm">
        <Link href={`/observatorio/sanciones/${params.id}`} className="text-[#1a5fb4]" target="_blank">
          Ver ficha pública
        </Link>
      </p>
    </div>
  );
}
