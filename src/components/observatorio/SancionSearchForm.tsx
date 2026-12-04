'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { SearchableSelect, type SelectOption } from '@/components/admin/SearchableSelect';
import { SANCION_CATEGORIAS } from '@/lib/sanciones-catalogs';

export type SancionFilterForm = {
  empresa: string;
  empresaId: string;
  cuit: string;
  q: string;
  descripcion: string;
  practica: string;
  rubro: string;
  norma: string;
  organismo: string;
  jurisdiccion: string;
  desde: string;
  hasta: string;
  montoMin: string;
  montoMax: string;
  firmeza: string;
  incidencia: string;
};

const EMPTY_FORM: SancionFilterForm = {
  empresa: '',
  empresaId: '',
  cuit: '',
  q: '',
  descripcion: '',
  practica: '',
  rubro: '',
  norma: '',
  organismo: '',
  jurisdiccion: '',
  desde: '',
  hasta: '',
  montoMin: '',
  montoMax: '',
  firmeza: '',
  incidencia: '',
};

export function sancionFiltersToQuery(form: SancionFilterForm): string {
  const params = new URLSearchParams();
  if (form.empresa.trim()) params.set('empresa', form.empresa.trim());
  if (form.empresaId.trim()) params.set('empresaId', form.empresaId.trim());
  if (form.cuit.trim()) params.set('cuit', form.cuit.trim());
  if (form.q.trim()) params.set('q', form.q.trim());
  if (form.descripcion.trim()) params.set('descripcion', form.descripcion.trim());
  if (form.practica) params.set('practica', form.practica);
  if (form.rubro) params.set('rubro', form.rubro);
  if (form.norma.trim()) params.set('norma', form.norma.trim());
  if (form.organismo.trim()) params.set('organismo', form.organismo.trim());
  if (form.jurisdiccion.trim()) params.set('jurisdiccion', form.jurisdiccion.trim());
  if (form.desde) params.set('desde', form.desde);
  if (form.hasta) params.set('hasta', form.hasta);
  if (form.montoMin) params.set('montoMin', form.montoMin);
  if (form.montoMax) params.set('montoMax', form.montoMax);
  if (form.firmeza) params.set('firmeza', form.firmeza);
  if (form.incidencia) params.set('incidencia', form.incidencia);
  const serialized = params.toString();
  return serialized ? `?${serialized}` : '';
}

const inputClass =
  'w-full min-w-0 max-w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-[#1a5fb4] focus:ring-2 focus:ring-[#1a5fb4]/20';

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-sm font-medium text-slate-700">{label}</span>
      {children}
    </label>
  );
}

export function SancionSearchForm({
  initial,
  organismos = [],
  jurisdicciones = [],
  empresas = [],
}: {
  initial?: Partial<SancionFilterForm>;
  organismos?: string[];
  jurisdicciones?: string[];
  empresas?: SelectOption[];
}) {
  const router = useRouter();
  const [form, setForm] = useState<SancionFilterForm>({ ...EMPTY_FORM, ...initial });
  const [instruction, setInstruction] = useState('');
  const [semanticNote, setSemanticNote] = useState<string | null>(null);
  const [loadingSemantic, setLoadingSemantic] = useState(false);

  const conductas = useMemo<SelectOption[]>(
    () =>
      SANCION_CATEGORIAS.filter((item) => item.kind === 'conducta' && !item.excluibleEnAnalisis).map((item) => ({
        value: item.id,
        label: item.nombre,
      })),
    []
  );
  const rubros = useMemo<SelectOption[]>(
    () =>
      SANCION_CATEGORIAS.filter((item) => item.kind === 'rubro').map((item) => ({
        value: item.id,
        label: item.nombre,
      })),
    []
  );
  const organismoOptions = useMemo(
    () => organismos.map((item) => ({ value: item, label: item })),
    [organismos]
  );
  const jurisdiccionOptions = useMemo(
    () => jurisdicciones.map((item) => ({ value: item, label: item })),
    [jurisdicciones]
  );

  function set<K extends keyof SancionFilterForm>(key: K, value: SancionFilterForm[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function apply(next = form) {
    router.push(`/observatorio/sanciones/buscar${sancionFiltersToQuery(next)}`);
  }

  async function runSemantic(event: React.FormEvent) {
    event.preventDefault();
    if (!instruction.trim()) return;
    setLoadingSemantic(true);
    setSemanticNote(null);
    try {
      const res = await fetch('/api/observatorio/sanciones/buscar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ instruction }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'No se pudo interpretar la búsqueda');
      const filters = data.filters ?? {};
      const next: SancionFilterForm = {
        ...EMPTY_FORM,
        empresa: filters.empresa ?? '',
        empresaId: filters.empresaId != null ? String(filters.empresaId) : '',
        practica: filters.practicaId ?? '',
        rubro: filters.rubroId ?? '',
        desde: filters.dateFrom ?? '',
        hasta: filters.dateTo ?? '',
        incidencia: filters.incidencia ?? '',
        q: (filters.keywords ?? []).join(' '),
      };
      setForm(next);
      setSemanticNote(data.interpretacion ?? null);
      apply(next);
    } catch (error) {
      setSemanticNote(error instanceof Error ? error.message : 'Error al buscar');
    } finally {
      setLoadingSemantic(false);
    }
  }

  return (
    <div className="w-full min-w-0 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="mb-6">
        <p className="text-sm font-semibold uppercase tracking-wide text-[#2d8f47]">Buscador</p>
        <h2 className="text-2xl font-bold text-slate-900">Filtrar sanciones</h2>
      </div>

      <form onSubmit={runSemantic} className="mb-6 border-b border-slate-200 pb-6">
        <label className="block" htmlFor="sancion-semantica">
          <span className="mb-1.5 block text-sm font-medium text-slate-700">En lenguaje natural</span>
        </label>
        <p className="mb-2 text-xs text-slate-500">Ejemplo: “débitos indebidos de telefónicas desde 2021”.</p>
        <textarea
          id="sancion-semantica"
          value={instruction}
          onChange={(e) => setInstruction(e.target.value)}
          rows={3}
          className={inputClass}
          placeholder="Describí lo que necesitás encontrar"
        />
        <button
          type="submit"
          className="mt-3 w-full rounded-full border border-slate-200 px-6 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
          disabled={loadingSemantic}
        >
          {loadingSemantic ? 'Interpretando…' : 'Interpretar y buscar'}
        </button>
        {semanticNote ? <p className="mt-2 text-sm text-slate-500">{semanticNote}</p> : null}
      </form>

      <form
        className="grid min-w-0 gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          apply();
        }}
      >
        {empresas.length ? (
          <SearchableSelect
            label="Empresa"
            value={form.empresaId}
            options={empresas}
            onChange={(value) => {
              setForm((prev) => ({ ...prev, empresaId: value, empresa: value ? '' : prev.empresa }));
            }}
            placeholder="Escribí razón social…"
            hint="Escribí para filtrar empresas de la base."
          />
        ) : (
          <Field label="Empresa">
            <input
              className={inputClass}
              value={form.empresa}
              onChange={(e) => set('empresa', e.target.value)}
              placeholder="Razón social o nombre comercial"
            />
          </Field>
        )}
        <Field label="CUIT">
          <input
            className={inputClass}
            value={form.cuit}
            onChange={(e) => set('cuit', e.target.value)}
            placeholder="XX-XXXXXXXX-X"
          />
        </Field>
        <Field label="Palabras clave">
          <input
            className={inputClass}
            value={form.q}
            onChange={(e) => set('q', e.target.value)}
            placeholder="En empresa, norma o descripción"
          />
        </Field>
        <Field label="Descripción de la infracción">
          <input
            className={inputClass}
            value={form.descripcion}
            onChange={(e) => set('descripcion', e.target.value)}
            placeholder="Texto de la fuente oficial"
          />
        </Field>
        <SearchableSelect
          label="Práctica comercial"
          value={form.practica}
          options={conductas}
          onChange={(value) => set('practica', value)}
          placeholder="Escribí para buscar prácticas…"
          hint="Débitos, publicidad, información, bajas…"
        />
        <SearchableSelect
          label="Rubro económico"
          value={form.rubro}
          options={rubros}
          onChange={(value) => set('rubro', value)}
          placeholder="Escribí para buscar rubros…"
          hint="Telecomunicaciones, planes de ahorro, salud…"
        />
        <Field label="Norma o artículo infringido">
          <input
            className={inputClass}
            value={form.norma}
            onChange={(e) => set('norma', e.target.value)}
            placeholder="Art. 4, Ley 24.240…"
          />
        </Field>
        {organismoOptions.length ? (
          <SearchableSelect
            label="Organismo sancionador"
            value={form.organismo}
            options={organismoOptions}
            onChange={(value) => set('organismo', value)}
            placeholder="Escribí para buscar organismos…"
            hint="Escribí para filtrar organismos."
          />
        ) : (
          <Field label="Organismo sancionador">
            <input className={inputClass} value={form.organismo} onChange={(e) => set('organismo', e.target.value)} />
          </Field>
        )}
        {jurisdiccionOptions.length ? (
          <SearchableSelect
            label="Jurisdicción"
            value={form.jurisdiccion}
            options={jurisdiccionOptions}
            onChange={(value) => set('jurisdiccion', value)}
            placeholder="Escribí para buscar jurisdicciones…"
            hint="Nacional, CABA, provincial…"
          />
        ) : (
          <Field label="Jurisdicción">
            <input
              className={inputClass}
              value={form.jurisdiccion}
              onChange={(e) => set('jurisdiccion', e.target.value)}
            />
          </Field>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Desde">
            <input type="date" className={inputClass} value={form.desde} onChange={(e) => set('desde', e.target.value)} />
          </Field>
          <Field label="Hasta">
            <input type="date" className={inputClass} value={form.hasta} onChange={(e) => set('hasta', e.target.value)} />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Monto mínimo">
            <input
              className={inputClass}
              inputMode="numeric"
              value={form.montoMin}
              onChange={(e) => set('montoMin', e.target.value)}
              placeholder="0"
            />
          </Field>
          <Field label="Monto máximo">
            <input
              className={inputClass}
              inputMode="numeric"
              value={form.montoMax}
              onChange={(e) => set('montoMax', e.target.value)}
              placeholder="—"
            />
          </Field>
        </div>
        <Field label="Estado de firmeza">
          <select className={inputClass} value={form.firmeza} onChange={(e) => set('firmeza', e.target.value)}>
            <option value="">Cualquiera</option>
            <option value="desconocido">No informada en la fuente</option>
            <option value="firme">Firme</option>
            <option value="no_firme">No firme</option>
          </select>
        </Field>
        <Field label="Potencial incidencia colectiva">
          <select className={inputClass} value={form.incidencia} onChange={(e) => set('incidencia', e.target.value)}>
            <option value="">Cualquiera</option>
            <option value="alto">Alto</option>
            <option value="medio">Medio</option>
            <option value="bajo">Bajo</option>
            <option value="indeterminado">Indeterminado</option>
          </select>
        </Field>
        <div className="mt-2 flex flex-wrap gap-3">
          <button
            type="submit"
            className="rounded-full bg-[#1a5fb4] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[#154a8c]"
          >
            Buscar
          </button>
          <button
            type="button"
            className="rounded-full border border-slate-200 px-6 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            onClick={() => {
              setForm(EMPTY_FORM);
              setInstruction('');
              setSemanticNote(null);
              router.push('/observatorio/sanciones/buscar');
            }}
          >
            Limpiar
          </button>
        </div>
      </form>
    </div>
  );
}
