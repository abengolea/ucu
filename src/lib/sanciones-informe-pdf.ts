import PDFDocument from 'pdfkit';
import { categoriaNombre } from '@/lib/sanciones-catalogs';
import { formatFechaIso, formatMontoArs } from '@/lib/sanciones-format';
import { computeSancionStats } from '@/lib/sanciones-stats';
import type { SancionSearchFilters, StoredInformeSanciones, StoredSancion } from '@/types/sanciones';

const COLORS = {
  blue: '#0066B3',
  magenta: '#E6007E',
  ink: '#30343B',
  muted: '#68727D',
  border: '#DCE3E8',
  surface: '#F5F8FA',
};

function section(doc: PDFKit.PDFDocument, title: string, body: string) {
  doc.moveDown(0.6);
  doc.fillColor(COLORS.blue).font('Helvetica-Bold').fontSize(12).text(title);
  doc.moveDown(0.25);
  doc.fillColor(COLORS.ink).font('Helvetica').fontSize(10).text(body, { align: 'justify' });
}

export async function buildSancionesInformePdf(input: {
  informe: StoredInformeSanciones;
  sanciones: StoredSancion[];
  filtros: SancionSearchFilters;
}): Promise<Buffer> {
  const stats = computeSancionStats(input.sanciones, input.filtros);
  const chunks: Buffer[] = [];
  const doc = new PDFDocument({ size: 'A4', margin: 48 });
  doc.on('data', (chunk) => chunks.push(chunk as Buffer));
  const done = new Promise<Buffer>((resolve) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
  });

  doc.fillColor(COLORS.blue).font('Helvetica-Bold').fontSize(16).text('UCU · Observatorio de sanciones');
  doc.fillColor(COLORS.magenta).font('Helvetica').fontSize(9).text(
    input.informe.alcance === 'publico' ? 'Informe para publicación (requiere aprobación humana)' : 'Informe interno de trabajo'
  );
  doc.moveDown(0.4);
  doc.fillColor(COLORS.ink).font('Helvetica-Bold').fontSize(18).text(input.informe.titulo);
  doc.font('Helvetica').fontSize(9).fillColor(COLORS.muted).text(`Generado: ${formatFechaIso(input.informe.createdAt)}`);

  section(doc, 'Resumen ejecutivo', input.informe.resumenEjecutivo);
  section(
    doc,
    'Estadísticas',
    [
      `Registros en el recorte: ${stats.sancionesIdentificadas}`,
      `Empresas: ${stats.empresasSancionadas}`,
      `Período: ${formatFechaIso(stats.rangoFechas.desde)} — ${formatFechaIso(stats.rangoFechas.hasta)}`,
      `Prácticas más frecuentes: ${stats.porPractica.slice(0, 5).map((item) => `${item.label} (${item.count})`).join('; ') || '—'}`,
    ].join('\n')
  );
  section(doc, 'Metodología', input.informe.metodologia);
  section(doc, 'Limitaciones', input.informe.limitaciones);
  section(
    doc,
    'Posibles líneas de investigación',
    input.informe.lineasInvestigacion.map((line) => `• ${line}`).join('\n') || 'Sin líneas cargadas.'
  );

  doc.addPage();
  doc.fillColor(COLORS.blue).font('Helvetica-Bold').fontSize(12).text('Antecedentes administrativos (muestra)');
  doc.moveDown(0.3);
  for (const item of input.sanciones.slice(0, 40)) {
    doc.fillColor(COLORS.ink).font('Helvetica-Bold').fontSize(9).text(
      `${item.razonSocial} · disp. ${item.numeroDisposicion ?? 's/n'} · ${formatFechaIso(item.fechaResolucion)}`
    );
    doc.font('Helvetica').fontSize(8).fillColor(COLORS.muted).text(
      [
        item.descripcionOriginal || 'Sin descripción original',
        item.normativaInfringida ? `Norma: ${item.normativaInfringida}` : null,
        `Multa: ${formatMontoArs(item.montoMulta, item.moneda ?? 'ARS')}`,
        `Firmeza: ${item.estadoFirmeza}`,
        item.categoriaPracticaIds.map(categoriaNombre).join(', '),
      ]
        .filter(Boolean)
        .join(' · ')
    );
    doc.moveDown(0.35);
  }

  doc.font('Helvetica').fontSize(8).fillColor(COLORS.muted).text(
    'Los montos son nominales. No comparar períodos inflacionarios distintos como si fueran equivalentes. UCU no afirma que cada fila sea una sanción firme ni un consumidor afectado distinto.'
  );
  doc.end();
  return done;
}
