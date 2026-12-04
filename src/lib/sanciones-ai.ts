import { callGemini, callGeminiParts, getGeminiModel } from '@/lib/gemini';
import { SANCION_CATEGORIAS, categoriasByKind } from '@/lib/sanciones-catalogs';
import type { IncidenciaColectiva, SancionIa, StoredSancion } from '@/types/sanciones';

const CONDUCTAS = categoriasByKind('conducta');
const RUBROS = categoriasByKind('rubro');

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => String(item ?? '').trim()).filter(Boolean);
}

function asIncidencia(value: unknown): IncidenciaColectiva {
  const raw = String(value ?? '').toLowerCase();
  if (raw === 'alto' || raw === 'medio' || raw === 'bajo' || raw === 'indeterminado') return raw;
  return 'indeterminado';
}

function clampConfidence(value: unknown): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(1, num));
}

function allowedIds(kind: 'conducta' | 'rubro'): Set<string> {
  return new Set(
    SANCION_CATEGORIAS.filter((item) => item.kind === kind && !item.excluibleEnAnalisis).map((item) => item.id)
  );
}

export async function extractSancionFromPdf(buffer: Buffer): Promise<{
  values: Record<string, string>;
  raw: Record<string, string | number | null>;
}> {
  const system = `Sos asistente del Observatorio de Sanciones Administrativas de UCU (Argentina).
Extraé SOLO datos que figuren en el PDF de una resolución o disposición administrativa de defensa del consumidor.
No inventes CUIT, montos, fechas ni normas. Si un dato no está, devolvé string vacío.
Respondé SOLO JSON.`;

  const prompt = `Campos:
{
  "empresa": "",
  "cuit": "",
  "disposicion": "",
  "expediente": "",
  "fecha": "YYYY-MM-DD o vacío",
  "organismo": "",
  "jurisdiccion": "",
  "infraccion": "artículos o norma citada",
  "descripcion": "hechos según el acto administrativo",
  "monto": "número o vacío",
  "otrasSanciones": "",
  "firmeza": "",
  "recurso": ""
}`;

  const raw = await callGeminiParts(
    system,
    [
      { inlineData: { mimeType: 'application/pdf', data: buffer.toString('base64') } },
      { text: prompt },
    ],
    { json: true, temperature: 0.1 }
  );
  const parsed = JSON.parse(raw) as Record<string, unknown>;
  const values: Record<string, string> = {};
  for (const [key, value] of Object.entries(parsed)) {
    values[key] = value == null ? '' : String(value).trim();
  }
  return { values, raw: Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v || null])) };
}

export async function classifySancionWithAi(sancion: StoredSancion): Promise<SancionIa> {
  const system = `Sos analista jurídico de UCU (Usuarios y Consumidores Unidos), asociación argentina de defensa del consumidor.
Clasificás sanciones administrativas publicadas por organismos de defensa del consumidor.
Reglas estrictas:
- Usá únicamente la descripción y los datos de la fuente oficial. No inventes hechos.
- No atribuyas a la empresa conductas que no surjan del texto.
- Diferenciá conductas (prácticas) de rubros económicos.
- El potencial colectivo es una herramienta de selección de investigaciones, NO una conclusión jurídica.
- Esta base no incluye Precios Cuidados ni programas oficiales de precios: no los clasifiques ni los menciones como hallazgo.
- Respondé SOLO JSON.`;

  const prompt = `Registro oficial (no modificar ni completar con conjeturas):
- Empresa (texto original): ${sancion.empresaOriginal}
- Razón social: ${sancion.razonSocial}
- Nombre comercial: ${sancion.nombreComercial ?? 'desconocido'}
- CUIT: ${sancion.cuit ?? 'desconocido'}
- Organismo: ${sancion.organismo ?? 'desconocido'}
- Disposición: ${sancion.numeroDisposicion ?? 'desconocido'}
- Fecha: ${sancion.fechaResolucion ?? 'desconocida'}
- Norma / infracción original: ${sancion.normativaInfringida ?? 'desconocida'}
- Descripción original: ${sancion.descripcionOriginal ?? 'sin descripción'}
- Monto: ${sancion.montoMulta ?? 'desconocido'} ${sancion.moneda ?? ''}
- Otras sanciones: ${sancion.otrasSanciones ?? 'desconocido'}

Categorías de CONDUCTA (usá estos id):
${CONDUCTAS.map((item) => `- ${item.id}: ${item.nombre}`).join('\n')}

Categorías de RUBRO (usá estos id; puede quedar vacío):
${RUBROS.map((item) => `- ${item.id}: ${item.nombre}`).join('\n')}

JSON:
{
  "resumenConducta": "resumen objetivo, máx 400 caracteres, sin adjetivar",
  "practicaConcreta": "práctica concreta en una frase",
  "categoriasConducta": ["id"],
  "categoriasRubro": ["id"],
  "normasRelacionadas": ["solo normas que se desprendan del texto o sean la LDC del artículo citado"],
  "incidenciaColectiva": "alto|medio|bajo|indeterminado",
  "incidenciaJustificacion": "por qué esa etiqueta, con cautela",
  "confianza": 0.0
}`;

  const raw = await callGemini(system, prompt, { json: true, temperature: 0.15 });
  const parsed = JSON.parse(raw) as Record<string, unknown>;
  const conductIds = allowedIds('conducta');
  const rubroIds = allowedIds('rubro');
  const categoriasConducta = asStringArray(parsed.categoriasConducta).filter((id) => conductIds.has(id));
  const categoriasRubro = asStringArray(parsed.categoriasRubro).filter((id) => rubroIds.has(id));

  return {
    resumenConducta: String(parsed.resumenConducta ?? '').trim().slice(0, 500),
    practicaConcreta: String(parsed.practicaConcreta ?? '').trim().slice(0, 240),
    categoriasConducta: categoriasConducta.length ? categoriasConducta : ['otras-practicas'],
    categoriasRubro,
    normasRelacionadas: asStringArray(parsed.normasRelacionadas).slice(0, 8),
    incidenciaColectiva: asIncidencia(parsed.incidenciaColectiva),
    incidenciaJustificacion: String(parsed.incidenciaJustificacion ?? '').trim().slice(0, 600),
    confianza: clampConfidence(parsed.confianza),
    modelo: getGeminiModel(),
    generatedAt: new Date().toISOString(),
  };
}

export async function parseSancionSearchInstruction(instruction: string): Promise<{
  interpretacion: string;
  filters: {
    empresa?: string;
    keywords?: string[];
    practicaId?: string;
    rubroId?: string;
    dateFrom?: string;
    dateTo?: string;
    incidencia?: IncidenciaColectiva;
    excludeCategoriaIds?: string[];
  };
}> {
  const system = `Interpretás búsquedas sobre sanciones administrativas de consumo en Argentina para UCU.
Respondé SOLO JSON:
{
  "interpretacion": "qué se buscará",
  "filters": {
    "empresa": "nombre o null",
    "keywords": ["temas"],
    "practicaId": "id de conducta o null",
    "rubroId": "id de rubro o null",
    "dateFrom": "YYYY-MM-DD o null",
    "dateTo": "YYYY-MM-DD o null",
    "incidencia": "alto|medio|bajo|indeterminado o null",
    "excludeCategoriaIds": []
  }
}
Precios Cuidados ya está excluido del observatorio: no lo ofrezcas como filtro.
practicaId y rubroId solo si coinciden con: ${SANCION_CATEGORIAS.filter((c) => !c.excluibleEnAnalisis).map((c) => c.id).join(', ')}.`;

  const raw = await callGemini(system, instruction, { json: true });
  const parsed = JSON.parse(raw) as Record<string, unknown>;
  const filtersRaw =
    parsed.filters && typeof parsed.filters === 'object' ? (parsed.filters as Record<string, unknown>) : {};
  const incidencia = asIncidencia(filtersRaw.incidencia);
  return {
    interpretacion: String(parsed.interpretacion ?? instruction).trim(),
    filters: {
      empresa: String(filtersRaw.empresa ?? '').trim() || undefined,
      keywords: asStringArray(filtersRaw.keywords),
      practicaId: String(filtersRaw.practicaId ?? '').trim() || undefined,
      rubroId: String(filtersRaw.rubroId ?? '').trim() || undefined,
      dateFrom: String(filtersRaw.dateFrom ?? '').slice(0, 10) || undefined,
      dateTo: String(filtersRaw.dateTo ?? '').slice(0, 10) || undefined,
      incidencia: filtersRaw.incidencia ? incidencia : undefined,
      excludeCategoriaIds: asStringArray(filtersRaw.excludeCategoriaIds),
    },
  };
}
