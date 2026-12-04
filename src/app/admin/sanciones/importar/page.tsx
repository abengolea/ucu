'use client';

import { useMemo, useState } from 'react';
import { SANCION_FIELD_TARGETS } from '@/lib/sanciones-catalogs';

type Preview = {
  columns: string[];
  suggestedMapping: Record<string, string>;
  sample: Record<string, string>[];
  totalRows: number;
  skippedPreciosCuidados?: number;
  duplicateFingerprints: number;
  incomplete: number;
  warnings: { row: number; message: string }[];
};

export default function AdminImportarSancionesPage() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const mappingJson = useMemo(() => JSON.stringify(mapping), [mapping]);

  async function post(commit: boolean) {
    if (!file) return;
    setBusy(true);
    setStatus(null);
    const form = new FormData();
    form.set('file', file);
    form.set('mapping', mappingJson);
    form.set('fuenteId', 'dnda-nacional');
    if (commit) form.set('commit', '1');
    try {
      const res = await fetch('/api/admin/sanciones/importar', { method: 'POST', body: form, credentials: 'include' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error');
      if (commit) {
        setStatus(
          `Importación ${data.importacion.id}: ${data.importacion.stats.created} altas, ${data.importacion.stats.updated} actualizaciones, ${data.importacion.stats.skippedPreciosCuidados ?? 0} Precios Cuidados omitidos, ${data.importacion.stats.incomplete} incompletos, ${data.importacion.stats.errors} errores.`
        );
      } else {
        setPreview(data.preview);
        setMapping(data.preview.suggestedMapping || {});
      }
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-4xl">
      <h1 className="text-3xl font-bold text-slate-900">Importar sanciones</h1>
      <p className="mt-2 text-slate-500">
        Excel (XLS/XLSX), CSV, JSON o PDF de una resolución. La reimportación de la misma base actualiza por huella y no
        duplica. Precios Cuidados y programas oficiales de precios se omiten siempre.
      </p>

      <input
        type="file"
        accept=".xlsx,.xls,.csv,.json,.pdf"
        className="mt-6"
        onChange={(e) => {
          setFile(e.target.files?.[0] ?? null);
          setPreview(null);
        }}
      />

      <div className="mt-4 flex gap-3">
        <button
          type="button"
          disabled={!file || busy}
          onClick={() => post(false)}
          className="rounded-lg bg-[#1a5fb4] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
        >
          Vista previa
        </button>
        <button
          type="button"
          disabled={!preview || busy}
          onClick={() => post(true)}
          className="rounded-lg bg-[#2d8f47] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
        >
          Confirmar importación
        </button>
      </div>
      {status ? <p className="mt-4 text-sm text-slate-700">{status}</p> : null}

      {preview ? (
        <div className="mt-8 space-y-6">
          <p className="text-sm text-slate-600">
            {preview.totalRows} filas · {preview.skippedPreciosCuidados ?? 0} Precios Cuidados omitidas ·{' '}
            {preview.incomplete} incompletas · {preview.duplicateFingerprints} huellas repetidas en el archivo
          </p>
          <div className="space-y-3">
            {preview.columns.map((column) => (
              <label key={column} className="flex items-center gap-3 text-sm">
                <span className="w-48 truncate font-medium">{column}</span>
                <select
                  className="rounded border border-slate-300 px-2 py-1"
                  value={mapping[column] ?? ''}
                  onChange={(e) => setMapping((prev) => ({ ...prev, [column]: e.target.value }))}
                >
                  <option value="">(ignorar)</option>
                  {SANCION_FIELD_TARGETS.map((target) => (
                    <option key={target.id} value={target.id}>
                      {target.label}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <div className="overflow-auto rounded-lg border border-slate-200">
            <table className="min-w-full text-left text-xs">
              <thead>
                <tr>
                  {preview.columns.map((column) => (
                    <th key={column} className="px-2 py-2 font-semibold">
                      {column}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {preview.sample.map((row, index) => (
                  <tr key={index} className="border-t border-slate-100">
                    {preview.columns.map((column) => (
                      <td key={column} className="max-w-[220px] truncate px-2 py-1">
                        {row[column]}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {preview.warnings.length ? (
            <ul className="list-disc pl-5 text-sm text-amber-800">
              {preview.warnings.map((warning, index) => (
                <li key={index}>
                  Fila {warning.row}: {warning.message}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
