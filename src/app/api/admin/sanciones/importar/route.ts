import { NextRequest, NextResponse } from 'next/server';
import { requireAdminPermission } from '@/lib/admin-session';
import { FUENTE_DNDA_ID } from '@/lib/sanciones-catalogs';
import { buildImportPreview, commitImport } from '@/lib/sanciones-import';
import { listImportaciones } from '@/lib/sanciones-store';
import type { ColumnMapping } from '@/types/sanciones';

export const maxDuration = 120;

async function readUpload(request: NextRequest) {
  const form = await request.formData();
  const file = form.get('file');
  if (!(file instanceof File) || file.size === 0) {
    throw new Error('Adjuntá un archivo Excel, CSV, JSON o PDF.');
  }
  const buffer = Buffer.from(await file.arrayBuffer());
  const mappingRaw = form.get('mapping');
  let mapping: ColumnMapping = {};
  if (typeof mappingRaw === 'string' && mappingRaw.trim()) {
    mapping = JSON.parse(mappingRaw) as ColumnMapping;
  }
  return {
    buffer,
    filename: file.name,
    mimeType: file.type,
    mapping,
    fuenteId: String(form.get('fuenteId') || FUENTE_DNDA_ID),
    notes: String(form.get('notes') || ''),
    commit: String(form.get('commit') || '') === '1',
  };
}

export async function GET(request: NextRequest) {
  if (!requireAdminPermission(request, 'sanciones:read')) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }
  const importaciones = await listImportaciones();
  return NextResponse.json({ importaciones });
}

export async function POST(request: NextRequest) {
  const session = requireAdminPermission(request, 'sanciones:write');
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });

  try {
    const upload = await readUpload(request);
    if (!upload.commit) {
      const preview = await buildImportPreview(upload);
      return NextResponse.json({
        preview: {
          columns: preview.columns,
          suggestedMapping: preview.suggestedMapping,
          sample: preview.sample,
          totalRows: preview.totalRows,
          skippedPreciosCuidados: preview.skippedPreciosCuidados,
          duplicateFingerprints: preview.duplicateFingerprints,
          incomplete: preview.incomplete,
          warnings: preview.candidates.flatMap((item) =>
            item.warnings.map((message) => ({ row: item.rowNumber, message }))
          ).slice(0, 50),
          candidatesPreview: preview.candidates.slice(0, 25).map((item) => ({
            rowNumber: item.rowNumber,
            fingerprint: item.fingerprint,
            empresa: item.empresaOriginal,
            fecha: item.fechaResolucion,
            monto: item.montoMulta,
            incompleteFields: item.incompleteFields,
            warnings: item.warnings,
          })),
        },
      });
    }
    const result = await commitImport({
      ...upload,
      createdBy: session.email,
    });
    return NextResponse.json({ importacion: result });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'No se pudo importar' },
      { status: 400 }
    );
  }
}
