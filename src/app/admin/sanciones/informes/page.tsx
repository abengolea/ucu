'use client';

import { useEffect, useState } from 'react';
import type { StoredInformeSanciones } from '@/types/sanciones';

export default function AdminInformesSancionesPage() {
  const [items, setItems] = useState<StoredInformeSanciones[]>([]);
  const [status, setStatus] = useState<string | null>(null);

  async function load() {
    const res = await fetch('/api/admin/sanciones/informes', { credentials: 'include' });
    const data = await res.json();
    setItems(data.informes || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function crear(alcance: 'interno' | 'publico') {
    setStatus('Generando borrador…');
    const res = await fetch('/api/admin/sanciones/informes', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tipo: 'periodo', alcance, filtros: {} }),
    });
    const data = await res.json();
    if (!res.ok) setStatus(data.error || 'Error');
    else setStatus(`Borrador ${data.informe.id}`);
    await load();
  }

  async function patch(id: string, estado: StoredInformeSanciones['estado']) {
    const res = await fetch('/api/admin/sanciones/informes', {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, estado }),
    });
    const data = await res.json();
    if (!res.ok) setStatus(data.error || 'Error');
    await load();
  }

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Informes de sanciones</h1>
          <p className="mt-1 text-slate-500">
            Los informes públicos requieren revisión y aprobación humana antes de publicarse.
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => crear('interno')} className="rounded-lg bg-[#1a5fb4] px-4 py-2 text-sm font-semibold text-white">
            Borrador interno
          </button>
          <button type="button" onClick={() => crear('publico')} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold">
            Borrador público
          </button>
        </div>
      </div>
      {status ? <p className="mb-4 text-sm">{status}</p> : null}
      <div className="space-y-4">
        {items.map((item) => (
          <article key={item.id} className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="font-bold">{item.titulo}</h2>
            <p className="mt-1 text-sm text-slate-600">
              {item.alcance} · {item.estado}
            </p>
            <p className="mt-2 text-sm">{item.resumenEjecutivo}</p>
            <div className="mt-3 flex flex-wrap gap-3 text-sm">
              <a className="text-[#1a5fb4]" href={`/api/admin/sanciones/informes/${item.id}/export?format=pdf`}>
                PDF
              </a>
              <a className="text-[#1a5fb4]" href={`/api/admin/sanciones/informes/${item.id}/export?format=xlsx`}>
                Excel
              </a>
              <a className="text-[#1a5fb4]" href={`/api/admin/sanciones/informes/${item.id}/export?format=csv`}>
                CSV
              </a>
              {item.alcance === 'publico' && item.estado === 'borrador' ? (
                <button type="button" onClick={() => patch(item.id, 'aprobado')} className="font-semibold text-[#2d8f47]">
                  Aprobar
                </button>
              ) : null}
              {item.alcance === 'publico' && item.estado === 'aprobado' ? (
                <button type="button" onClick={() => patch(item.id, 'publicado')} className="font-semibold text-[#2d8f47]">
                  Publicar
                </button>
              ) : null}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
