import { randomUUID } from 'node:crypto';
import { categoriaNombre } from '@/lib/sanciones-catalogs';
import { searchSanciones } from '@/lib/sanciones-search';
import { computeSancionStats } from '@/lib/sanciones-stats';
import { saveInforme } from '@/lib/sanciones-store';
import type {
  InformeAlcance,
  SancionSearchFilters,
  StoredInformeSanciones,
  StoredSancion,
} from '@/types/sanciones';

export function buildInformeDraft(input: {
  tipo: StoredInformeSanciones['tipo'];
  alcance: InformeAlcance;
  filtros: SancionSearchFilters;
  createdBy: string;
  sanciones: StoredSancion[];
}): StoredInformeSanciones {
  const stats = computeSancionStats(input.sanciones, input.filtros);
  const now = new Date().toISOString();
  const tituloBase = {
    empresa: 'Informe por empresa',
    practica: 'Informe por práctica comercial',
    rubro: 'Informe por rubro económico',
    jurisdiccion: 'Informe por jurisdicción',
    periodo: 'Informe por período',
  }[input.tipo];

  const lineas: string[] = [];
  if (stats.practicasColectivas[0]) {
    lineas.push(
      `Revisar ${stats.practicasColectivas[0].label.toLowerCase()} como posible línea de investigación colectiva.`
    );
  }
  if (stats.empresasReiteradas[0]) {
    lineas.push(
      `Contrastar reiteraciones de ${stats.empresasReiteradas[0].label} con reclamos y fallos del Observatorio.`
    );
  }
  lineas.push('Verificar estado de firmeza de cada acto administrativo antes de usarlo en un escrito.');

  return {
    id: randomUUID(),
    titulo: `${tituloBase} · ${stats.sancionesIdentificadas} registros`,
    tipo: input.tipo,
    alcance: input.alcance,
    estado: 'borrador',
    filtros: input.filtros,
    resumenEjecutivo: [
      `El recorte incluye ${stats.sancionesIdentificadas} registros de ${stats.empresasSancionadas} empresas.`,
      stats.rangoFechas.desde
        ? `Período observado: ${stats.rangoFechas.desde} a ${stats.rangoFechas.hasta}.`
        : 'Hay registros sin fecha de resolución.',
      stats.excludedCategoriaIds.length
        ? `Se excluyeron del análisis: ${stats.excludedCategoriaIds.map(categoriaNombre).join(', ')}.`
        : 'No se excluyeron categorías.',
      'Los montos son nominales y no son comparables entre años sin ajuste por inflación.',
    ].join(' '),
    metodologia: [
      'Fuente: registros administrativos importados tal como fueron publicados por el organismo de origen.',
      'Cada fila se conserva en bruto. La clasificación temática y el potencial colectivo son herramientas internas de UCU, no forman parte del acto administrativo.',
      'El N° de disposición de la base nacional no identifica por sí solo una sanción: se deduplica por huella (fuente, disposición, empresa, fecha, monto y descripción).',
      'No se infiere firmeza, CUIT ni expediente cuando la fuente no los informa.',
    ].join(' '),
    limitaciones: [
      'La base nacional no informa si la multa está firme, si fue recurrida ni el resultado judicial.',
      'No toda fila equivale a un acto distinto; hay números de disposición repetidos entre períodos.',
      'Comparar montos de 2020, 2021 y 2022 en pesos corrientes distorsiona el ranking económico.',
      'Reclamos de consumidores, sanciones administrativas y fallos judiciales no se suman como afectados distintos.',
    ].join(' '),
    lineasInvestigacion: lineas,
    createdBy: input.createdBy,
    createdAt: now,
    updatedAt: now,
    publishedAt: null,
  };
}

export async function createInforme(input: {
  tipo: StoredInformeSanciones['tipo'];
  alcance: InformeAlcance;
  filtros: SancionSearchFilters;
  createdBy: string;
}): Promise<StoredInformeSanciones> {
  const { all } = await searchSanciones(input.filtros, { limit: 5000, offset: 0 });
  const draft = buildInformeDraft({ ...input, sanciones: all });
  await saveInforme(draft);
  return draft;
}

export function informeToCsv(sanciones: StoredSancion[]): string {
  const header = [
    'id',
    'fuente',
    'disposicion',
    'empresa_original',
    'razon_social',
    'nombre_comercial',
    'cuit',
    'fecha',
    'organismo',
    'jurisdiccion',
    'infraccion',
    'descripcion_original',
    'resumen_ia',
    'monto',
    'moneda',
    'otras_sanciones',
    'firmeza',
    'incidencia_colectiva',
    'practicas',
    'rubros',
  ];
  const lines = [header.join(';')];
  for (const item of sanciones) {
    const cells = [
      item.id,
      item.fuenteNombre,
      item.numeroDisposicion,
      item.empresaOriginal,
      item.razonSocial,
      item.nombreComercial,
      item.cuit,
      item.fechaResolucion,
      item.organismo,
      item.jurisdiccion,
      item.normativaInfringida,
      item.descripcionOriginal,
      item.ia?.resumenConducta ?? '',
      item.montoMulta,
      item.moneda,
      item.otrasSanciones,
      item.estadoFirmeza,
      item.incidenciaColectiva,
      item.categoriaPracticaIds.map(categoriaNombre).join(' | '),
      item.categoriaRubroIds.map(categoriaNombre).join(' | '),
    ].map((value) => `"${String(value ?? '').replace(/"/g, '""')}"`);
    lines.push(cells.join(';'));
  }
  return lines.join('\n');
}
