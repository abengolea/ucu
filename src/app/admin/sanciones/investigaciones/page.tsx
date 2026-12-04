'use client';

import { useEffect, useState } from 'react';
import type { StoredInvestigacion } from '@/types/sanciones';

export default function AdminInvestigacionesSancionesPage() {
  const [items, setItems] = useState<StoredInvestigacion[]>([]);
  const [status, setStatus] = useState<string | null>(null);

  async function load() {
    const res = await fetch('/api/admin/sanciones/investigaciones', { credentials: 'include' });
    const data = await res.json();
    setItems(data.investigaciones || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function detectar() {
    setStatus('Detectando coincidencias…');
    const res = await fetch('/api/admin/sanciones/investigaciones', { method: 'POST', credentials: 'include' });
    const data = await res.json();
    setStatus(`${data.created ?? 0} oportunidades nuevas`);
    await load();
  }

  async function patch(id: string, estado: string) {
    await fetch('/api/admin/sanciones/investigaciones', {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, estado }),
    });
    await load();
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Bandeja de investigación</h1>
          <p className="mt-1 text-slate-500">
            Selección interna. No es una conclusión jurídica ni una acción colectiva presentada.
          </p>
        </div>
        <button type="button" onClick={detectar} className="rounded-lg bg-[#1a5fb4] px-4 py-2 text-sm font-semibold text-white">
          Detectar oportunidades
        </button>
      </div>
      {status ? <p className="mb-4 text-sm text-slate-600">{status}</p> : null}
      <div className="space-y-4">
        {items.map((item) => (
          <article key={item.id} className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold">{item.titulo}</h2>
                <p className="mt-1 text-sm text-slate-600">{item.justificacion}</p>
                <p className="mt-2 text-xs text-slate-500">
                  Potencial {item.potencial} · {item.sancionIds.length} sanciones · {item.coincidenciasReclamos}{' '}
                  reclamos · {item.coincidenciasFallos} fallos
                </p>
              </div>
              <select
                value={item.estado}
                onChange={(e) => patch(item.id, e.target.value)}
                className="rounded border border-slate-300 px-2 py-1 text-sm"
              >
                <option value="nueva">Nueva</option>
                <option value="en_revision">En revisión</option>
                <option value="investigacion">Investigación</option>
                <option value="descartada">Descartada</option>
                <option value="publicada">Publicada</option>
              </select>
            </div>
          </article>
        ))}
        {!items.length ? <p className="text-slate-500">Todavía no hay oportunidades en la bandeja.</p> : null}
      </div>
    </div>
  );
}
