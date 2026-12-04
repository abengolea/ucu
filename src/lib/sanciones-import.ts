import { randomUUID } from 'node:crypto';
import { FUENTE_DNDA, FUENTE_DNDA_ID } from '@/lib/sanciones-catalogs';
import { classifyHeuristic, isProgramasPreciosText, normalizeImportRow } from '@/lib/sanciones-normalize';
import { isPdfImport, parseTabularBuffer, previewFromParsed } from '@/lib/sanciones-parse';
import {
  ensureSancionesSeed,
  getFuente,
  getImportacion,
  loadSancionesByFingerprint,
  listSanciones,
  reserveSancionIdBlock,
  saveImportacion,
  upsertProveedorFromEmpresa,
  writeSancionesBatch,
} from '@/lib/sanciones-store';
import { extractSancionFromPdf } from '@/lib/sanciones-ai';
import type {
  ColumnMapping,
  ImportPreview,
  NormalizedImportCandidate,
  StoredImportacion,
  StoredSancion,
} from '@/types/sanciones';

export async function buildImportPreview(input: {
  buffer: Buffer;
  filename: string;
  mimeType?: string | null;
  mapping?: ColumnMapping;
  fuenteId?: string;
}): Promise<ImportPreview> {
  await ensureSancionesSeed();
  if (isPdfImport(input.filename, input.mimeType)) {
    const extracted = await extractSancionFromPdf(input.buffer);
    const columns = Object.keys(extracted.values);
    const mapping = input.mapping ?? {
      empresa: 'empresaOriginal',
      disposicion: 'numeroDisposicion',
      fecha: 'fechaResolucion',
      infraccion: 'normativaInfringida',
      descripcion: 'descripcionOriginal',
      monto: 'montoMulta',
    };
    const candidate = normalizeImportRow(
      { rowNumber: 1, values: extracted.values, raw: extracted.raw },
      mapping,
      defaultsForFuente(input.fuenteId)
    );
    const skippedPdf = isProgramasPreciosText(candidate.descripcionOriginal, candidate.normativaInfringida);
    return {
      columns,
      suggestedMapping: mapping,
      sample: skippedPdf ? [] : [extracted.values],
      totalRows: 1,
      candidates: skippedPdf ? [] : [candidate],
      duplicateFingerprints: 0,
      incomplete: skippedPdf ? 0 : candidate.incompleteFields.length ? 1 : 0,
      skippedPreciosCuidados: skippedPdf ? 1 : 0,
    };
  }

  const parsed = parseTabularBuffer(input.buffer, input.filename, input.mimeType);
  const preview = previewFromParsed(parsed.columns, parsed.rows);
  const mapping = input.mapping && Object.keys(input.mapping).length ? input.mapping : preview.suggestedMapping;
  const allCandidates = parsed.rows.map((row) =>
    normalizeImportRow(row, mapping, defaultsForFuente(input.fuenteId))
  );
  const candidates = allCandidates.filter(
    (item) => !isProgramasPreciosText(item.descripcionOriginal, item.normativaInfringida)
  );
  const fingerprints = new Map<string, number>();
  for (const candidate of candidates) {
    fingerprints.set(candidate.fingerprint, (fingerprints.get(candidate.fingerprint) ?? 0) + 1);
  }
  return {
    ...preview,
    sample: candidates.slice(0, 8).map((item) => parsed.rows.find((row) => row.rowNumber === item.rowNumber)?.values ?? item.raw as Record<string, string>),
    suggestedMapping: mapping,
    candidates,
    duplicateFingerprints: [...fingerprints.values()].filter((count) => count > 1).length,
    incomplete: candidates.filter((item) => item.incompleteFields.length > 0).length,
    skippedPreciosCuidados: allCandidates.length - candidates.length,
  };
}

function defaultsForFuente(fuenteId?: string) {
  const id = fuenteId || FUENTE_DNDA_ID;
  if (id === FUENTE_DNDA_ID) {
    return {
      fuenteId: id,
      organismo: FUENTE_DNDA.organismo,
      jurisdiccion: FUENTE_DNDA.jurisdiccion,
      moneda: 'ARS',
    };
  }
  return { fuenteId: id, organismo: null, jurisdiccion: null, moneda: 'ARS' };
}

function candidateToDocument(
  candidate: NormalizedImportCandidate,
  ctx: {
    id: number;
    empresaId: number;
    fuenteId: string;
    fuenteNombre: string;
    fuenteUrl: string | null;
    importacionId: string;
    existing?: StoredSancion | null;
  }
): StoredSancion {
  const now = new Date().toISOString();
  const heuristica = classifyHeuristic({
    descripcion: candidate.descripcionOriginal,
    normativa: candidate.normativaInfringida,
    articulos: candidate.articulosInfringidos,
    empresa: candidate.empresaOriginal,
  });
  const previous = ctx.existing;
  return {
    id: ctx.id,
    fingerprint: candidate.fingerprint,
    originalId: candidate.originalId,
    fuenteId: ctx.fuenteId,
    fuenteNombre: ctx.fuenteNombre,
    fuenteUrl: ctx.fuenteUrl,
    empresaOriginal: candidate.empresaOriginal,
    empresaId: ctx.empresaId,
    razonSocial: candidate.razonSocial,
    nombreComercial: candidate.nombreComercial,
    cuit: candidate.cuit,
    organismo: candidate.organismo,
    jurisdiccion: candidate.jurisdiccion,
    numeroExpediente: candidate.numeroExpediente,
    numeroDisposicion: candidate.numeroDisposicion,
    fechaResolucion: candidate.fechaResolucion,
    fechaResolucionSort: candidate.fechaResolucion ?? '',
    normativaInfringida: candidate.normativaInfringida,
    articulosInfringidos: candidate.articulosInfringidos,
    descripcionOriginal: candidate.descripcionOriginal,
    categoriaPracticaIds: heuristica.categoriasConducta,
    categoriaRubroIds: heuristica.categoriasRubro,
    montoMulta: candidate.montoMulta,
    moneda: candidate.moneda,
    otrasSanciones: candidate.otrasSanciones,
    estadoFirmeza: candidate.estadoFirmeza,
    existeRecurso: candidate.existeRecurso,
    resultadoRevisionJudicial: candidate.resultadoRevisionJudicial,
    incidenciaColectiva: previous?.ia?.incidenciaColectiva ?? heuristica.incidenciaColectiva,
    documentoUrl: candidate.documentoUrl,
    documentoPath: previous?.documentoPath ?? null,
    raw: candidate.raw,
    rawHash: candidate.rawHash,
    importacionId: ctx.importacionId,
    importedAt: previous?.importedAt ?? now,
    updatedAt: now,
    heuristica,
    ia: previous?.ia,
    iaStatus: previous?.ia ? 'done' : 'pending',
    iaError: previous?.iaError,
    incompleteFields: candidate.incompleteFields,
    deletedAt: null,
  };
}

export async function commitImport(input: {
  buffer: Buffer;
  filename: string;
  mimeType?: string | null;
  mapping: ColumnMapping;
  fuenteId: string;
  createdBy: string;
  notes?: string;
  reprocessImportacionId?: string;
}): Promise<StoredImportacion> {
  await ensureSancionesSeed();
  const fuente = (await getFuente(input.fuenteId)) ?? FUENTE_DNDA;
  const preview = await buildImportPreview({
    buffer: input.buffer,
    filename: input.filename,
    mimeType: input.mimeType,
    mapping: input.mapping,
    fuenteId: input.fuenteId,
  });

  const importacionId = input.reprocessImportacionId || randomUUID();
  const now = new Date().toISOString();
  const stats = {
    total: preview.candidates.length + preview.skippedPreciosCuidados,
    created: 0,
    updated: 0,
    duplicates: 0,
    incomplete: 0,
    errors: 0,
    skippedPreciosCuidados: preview.skippedPreciosCuidados,
  };
  const errors: StoredImportacion['errors'] = [];
  const docs: StoredSancion[] = [];
  const seen = new Map<string, number>();
  const existingByFp = await loadSancionesByFingerprint();
  const proveedorMemo = new Map<string, number>();
  const newCount = preview.candidates.filter(
    (candidate) => candidate.razonSocial && !existingByFp.has(candidate.fingerprint)
  ).length;
  let nextId = await reserveSancionIdBlock(newCount);

  for (const candidate of preview.candidates) {
    try {
      if (!candidate.razonSocial) {
        stats.errors += 1;
        errors.push({ row: candidate.rowNumber, field: 'empresa', message: 'Sin empresa identificable' });
        continue;
      }
      if (candidate.incompleteFields.length) stats.incomplete += 1;
      const existing = existingByFp.get(candidate.fingerprint) ?? null;
      const inBatch = seen.get(candidate.fingerprint);
      if (existing || inBatch != null) {
        stats.updated += 1;
        stats.duplicates += 1;
      } else {
        stats.created += 1;
      }
      const proveedorKey = `${candidate.cuit ?? ''}|${candidate.razonSocial}`;
      let empresaId = proveedorMemo.get(proveedorKey);
      if (!empresaId) {
        const proveedor = await upsertProveedorFromEmpresa({
          razonSocial: candidate.razonSocial,
          nombreComercial: candidate.nombreComercial,
          cuit: candidate.cuit,
          alias: candidate.empresaOriginal,
        });
        empresaId = proveedor.id;
        proveedorMemo.set(proveedorKey, empresaId);
      }
      const id = existing?.id ?? inBatch ?? nextId++;
      seen.set(candidate.fingerprint, id);
      docs.push(
        candidateToDocument(candidate, {
          id,
          empresaId,
          fuenteId: fuente.id,
          fuenteNombre: fuente.nombre,
          fuenteUrl: fuente.url,
          importacionId,
          existing,
        })
      );
    } catch (error) {
      stats.errors += 1;
      errors.push({
        row: candidate.rowNumber,
        message: error instanceof Error ? error.message : 'Error al normalizar el registro',
      });
    }
  }

  await writeSancionesBatch(docs);

  const record: StoredImportacion = {
    id: importacionId,
    fuenteId: fuente.id,
    filename: input.filename,
    mimeType: input.mimeType || 'application/octet-stream',
    status: 'committed',
    mapping: input.mapping,
    stats,
    errors: errors.slice(0, 200),
    createdBy: input.createdBy,
    createdAt: (await getImportacion(importacionId))?.createdAt ?? now,
    committedAt: now,
    notes: input.notes,
  };
  await saveImportacion(record);
  return record;
}

export async function reprocessImportacion(
  importacionId: string,
  buffer: Buffer,
  createdBy: string
): Promise<StoredImportacion> {
  const previous = await getImportacion(importacionId);
  if (!previous) throw new Error('Importación no encontrada');
  return commitImport({
    buffer,
    filename: previous.filename,
    mimeType: previous.mimeType,
    mapping: previous.mapping,
    fuenteId: previous.fuenteId,
    createdBy,
    notes: `Reproceso de ${importacionId}`,
    reprocessImportacionId: importacionId,
  });
}

export async function countSanciones(): Promise<number> {
  return (await listSanciones()).length;
}
