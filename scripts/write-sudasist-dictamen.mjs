#!/usr/bin/env node
/** Regenera el dictamen de Sudasist con la voz directa de UCU. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import PDFDocument from 'pdfkit';

const require = createRequire(import.meta.url);
const JSZip = require('jszip');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const downloadsDir = path.resolve(__dirname, '..', 'public', 'inv', 'sudasist', 'downloads');
const outPdf = path.join(downloadsDir, 'informe-juridico.pdf');
const outDocx = path.join(downloadsDir, 'informe-juridico.docx');

const BLUE = '#0066b3';
const MAGENTA = '#e6007e';
const INK = '#172d40';
const MUTED = '#485d6d';

const paras = [
  ['kicker', 'Usuarios y Consumidores Unidos  /  1 de diciembre de 2026'],
  ['h1', 'Sudasist: te debitan un servicio que no reconocés y te dan de baja si cerrás el reclamo'],
  [
    'lead',
    'UCU leyó las 331 fichas públicas de Sudasist. En 212, la gente dice que nunca contrató este débito. En 63, la propia empresa ató la baja a marcar el reclamo como resuelto. Si no cerrás la queja, el cobro sigue. Eso no es un malentendido de atención: es una práctica grave de consumo.',
  ],
  [
    'p',
    'Hay dos hechos, y los dos están en el expediente público. Primero: el débito aparece en el resumen y el consumidor no reconoce el alta. Segundo: cuando pide la baja, el perfil de Sudasist le dice que esa baja no queda firme si no acepta la solución en el portal.',
  ],
  [
    'quote',
    'la baja no ha sido efectiva y la misma se ha cancelado ya que no la aceptó.  — Ficha 1, perfil de Sudasist',
  ],
  [
    'quote',
    'El servicio le va a seguir llegando si no se finaliza el caso ya que ha rechazado la solución.  — Ficha 49, perfil de Sudasist',
  ],
  ['h2', 'Qué leímos'],
  [
    'p',
    'Recorrimos las 33 páginas del listado de Sudasist en tuQuejaSuma y las 331 fichas únicas al 1 de diciembre de 2026. No es una muestra. Cada ficha es una publicación. Las categorías se superponen. El resultado sigue la última etiqueta expresa del autor. El portal muestra a la empresa como no verificada.',
  ],
  [
    'p',
    'UCU afirma el patrón porque está escrito en los mensajes de la empresa y reiterado en decenas de hilos. Para un juicio individual hacen falta el resumen de la tarjeta y el audio del alta. Eso no borra lo que ya se ve: débitos no reconocidos y una baja condicionada a archivar la queja.',
  ],
  ['h2', 'Los números'],
  [
    'p',
    'De 331 fichas, 212 desconocen el cargo o la contratación. En 144 de esas 212 también piden la baja. En total, 246 mencionan la baja o el cese del cobro. En 2026, hasta el corte, 26 de 29 publicaciones hablan de un débito o una contratación que no reconocen.',
  ],
  [
    'p',
    'El portal marca 182 fichas como solucionadas. En seis de ellas no hay una aceptación expresa del autor. Cerrar el reclamo no es lo mismo que devolver la plata: el cierre puede referirse solo a la baja, aunque el pedido original también pidiera reintegro.',
  ],
  ['h2', 'El alta: quién autorizó el primer débito'],
  [
    'p',
    'Los artículos 4 de la Ley 24.240 y 1100 del Código Civil y Comercial obligan a explicar, en forma clara y gratuita, quién presta el servicio, qué incluye y en qué condiciones se cobra. En una adhesión telefónica hay que reconstruir qué precio, periodicidad, medio de cobro y duración se informaron antes de obtener el sí.',
  ],
  [
    'p',
    'Seis fichas vinculan una llamada con la tarjeta. Dos mencionan una oferta presentada como gratuita. En la ficha 200, el autor describe un asesoramiento ofrecido como gratis y el representante distingue entre consultas gratuitas y un canon mensual. La grabación íntegra tendría que mostrar cuándo se explicó esa diferencia. Mientras la empresa no la exhiba, el relato del consumidor pesa.',
  ],
  ['h2', 'La baja, a cambio de cerrar el reclamo'],
  [
    'p',
    'En al menos 63 fichas, el perfil de Sudasist vinculó la aceptación en el portal con la baja o con la continuidad del cobro. UCU revisó 28 conversaciones sobre el trámite de baja: la empresa dijo que esa baja no quedaba firme si no marcaban el caso como resuelto. En 36 fichas, el mismo perfil usó una advertencia repetida: el servicio se seguiría cobrando con aumento si no aceptaban. Una ficha está en los dos grupos. El pico está en 2022 y 2023; el mismo esquema reaparece en 2025 y 2026.',
  ],
  [
    'p',
    'Eso tiene un efecto concreto. El consumidor ya pidió la baja. La empresa trata el silencio frente a un mensaje del portal —o el rechazo de “la solución”— como voluntad de seguir pagando. Para impedir el próximo débito, la persona tiene que cerrar un conflicto que todavía está abierto. UCU considera esa exigencia una práctica abusiva de atención, no un trámite neutro.',
  ],
  ['h3', 'Trato digno y cláusula abusiva'],
  [
    'p',
    'Los artículos 8 bis de la Ley de Defensa del Consumidor y 1097 del Código Civil y Comercial alcanzan la atención posterior al alta. Forzar a reiterar un pedido de baja, exigir que se declare resuelto un conflicto todavía abierto y anunciar nuevos cargos si no se cierra el reclamo son prácticas de trato indignas. En 26 fichas hay, además, dificultades de contacto.',
  ],
  [
    'p',
    'Si la empresa invoca una cláusula que supedita la baja al cierre del reclamo, o que le permite seguir cobrando pese a la baja, esa estipulación no está convenida: artículos 37 LDC y 1119 CCyC. El artículo 1094 CCyC manda aplicar el régimen desde el principio de protección del consumidor.',
  ],
  ['h3', 'La prueba del alta no se reemplaza con un cierre'],
  [
    'p',
    'En la ficha 123 el autor pide el audio de la supuesta adhesión. La respuesta remite a otro canal y vuelve a pedir que acepte la solución. Un registro de que “se abrió una gestión de baja” no prueba el alta. El artículo 53 LDC impone a Sudasist aportar lo que tiene: audio o formulario, orden de débito, pedido de baja, comunicación al medio de pago y, si hubo devolución, la acreditación.',
  ],
  ['h2', 'Casi nadie recuperó la plata'],
  [
    'p',
    'De 58 menciones de reintegro, 54 hablan de devoluciones concretas. Solo cuatro autores dijeron que les devolvieron dinero. En tres, lo hizo el banco o la tarjeta, no Sudasist. En las otras 50, el pago quedó sin confirmar. En la ficha 48, la devolución cubrió un solo cargo. En la 147, el representante ofreció devolver el último mes. En las 25 y 190, negó la restitución.',
  ],
  ['h2', 'Tutela colectiva y gravedad'],
  [
    'p',
    'Hay una cuestión común que se puede probar: el procedimiento aplicado a quienes pidieron el cese, y las altas cursadas por un mismo canal. La clase debe separar a quienes desconocieron el alta de quienes admitieron contratar y después pidieron la baja. Los cargos anteriores y posteriores a esa solicitud se prueban distinto.',
  ],
  [
    'p',
    'Acreditados los débitos indebidos, el artículo 54 LDC permite fijar la reparación y el modo de liquidar las diferencias. Hay que identificar a los afectados, descontar reintegros previos y devolver por el mismo medio de cobro cuando se pueda.',
  ],
  [
    'p',
    'La reiteración del mismo requisito y la continuidad de cargos después de una baja alcanzan la gravedad del artículo 52 bis LDC. Esa conducta se valora con las instrucciones internas, el conocimiento que la empresa tuvo de los reclamos, su respuesta y el beneficio obtenido. La multa civil la decide un juez a pedido del damnificado. UCU entiende que el expediente público ya muestra reiteración, conocimiento y un esquema de cobro que no se corta si el consumidor no archiva la queja.',
  ],
  ['h2', 'Fuentes'],
  [
    'p',
    'Listado de Sudasist en tuQuejaSuma. Ley 24.240 de Defensa del Consumidor. Código Civil y Comercial. La base de esta investigación trae fecha, enlace y la secuencia de comentarios de cada ficha. El anexo selecciona 35 publicaciones y conserva en cursiva las palabras originales, con los datos personales omitidos. La numeración de UCU coincide en el informe, el anexo y la base.',
  ],
];

function writePdf() {
  fs.mkdirSync(path.dirname(outPdf), { recursive: true });
  const doc = new PDFDocument({
    size: 'A4',
    margin: 54,
    info: {
      Title: 'Sudasist: débitos no reconocidos y baja condicionada al cierre del reclamo',
      Author: 'Usuarios y Consumidores Unidos',
    },
  });
  const stream = fs.createWriteStream(outPdf);
  doc.pipe(stream);

  const width = doc.page.width - 108;
  let y = 54;

  function ensure(h) {
    if (y + h > doc.page.height - 54) {
      doc.addPage();
      y = 54;
    }
  }

  function block(font, size, color, text, opts = {}) {
    doc.font(font).fontSize(size);
    const h = doc.heightOfString(text, { width, ...opts });
    ensure(h + 8);
    doc.fillColor(color).text(text, 54, y, { width, ...opts });
    y += h + (opts.after ?? 12);
  }

  doc.rect(0, 0, doc.page.width, 8).fill(BLUE);
  y = 28;

  for (const [kind, text] of paras) {
    if (kind === 'kicker') {
      block('Helvetica-Bold', 8, BLUE, text.toUpperCase(), { after: 16, characterSpacing: 0.4 });
    } else if (kind === 'h1') {
      block('Helvetica-Bold', 18, INK, text, { after: 16, lineGap: 2 });
    } else if (kind === 'lead') {
      block('Helvetica', 11, INK, text, { after: 16, lineGap: 3, align: 'justify' });
    } else if (kind === 'h2') {
      y += 8;
      ensure(28);
      doc.moveTo(54, y).lineTo(54 + 36, y).lineWidth(2).stroke(MAGENTA);
      y += 10;
      block('Helvetica-Bold', 13, INK, text, { after: 10 });
    } else if (kind === 'h3') {
      block('Helvetica-Bold', 11, BLUE, text, { after: 8 });
    } else if (kind === 'quote') {
      doc.font('Helvetica-Oblique').fontSize(10);
      const h = doc.heightOfString(`“${text}”`, { width: width - 16, lineGap: 2 });
      ensure(h + 18);
      doc.rect(54, y, 3, h + 8).fill(MAGENTA);
      doc.fillColor(INK).text(`“${text}”`, 66, y + 4, { width: width - 16, lineGap: 2 });
      y += h + 18;
    } else {
      block('Helvetica', 10, MUTED, text, { after: 11, lineGap: 2.5, align: 'justify' });
    }
  }

  doc.end();
  return new Promise((resolve, reject) => {
    stream.on('finish', resolve);
    stream.on('error', reject);
  });
}

function xmlEscape(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

async function writeDocx() {
  const body = paras
    .map(([kind, text]) => {
      const t = xmlEscape(text);
      if (kind === 'h1') {
        return `<w:p><w:pPr><w:pStyle w:val="Title"/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val="36"/></w:rPr><w:t xml:space="preserve">${t}</w:t></w:r></w:p>`;
      }
      if (kind === 'h2') {
        return `<w:p><w:r><w:rPr><w:b/><w:sz w:val="26"/></w:rPr><w:t xml:space="preserve">${t}</w:t></w:r></w:p>`;
      }
      if (kind === 'h3') {
        return `<w:p><w:r><w:rPr><w:b/><w:sz w:val="22"/><w:color w:val="0066B3"/></w:rPr><w:t xml:space="preserve">${t}</w:t></w:r></w:p>`;
      }
      if (kind === 'quote') {
        return `<w:p><w:r><w:rPr><w:i/><w:color w:val="172D40"/></w:rPr><w:t xml:space="preserve">“${t}”</w:t></w:r></w:p>`;
      }
      if (kind === 'kicker') {
        return `<w:p><w:r><w:rPr><w:b/><w:sz w:val="16"/><w:color w:val="0066B3"/></w:rPr><w:t xml:space="preserve">${t}</w:t></w:r></w:p>`;
      }
      return `<w:p><w:r><w:t xml:space="preserve">${t}</w:t></w:r></w:p>`;
    })
    .join('');

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134"/></w:sectPr></w:body></w:document>`;

  const zip = new JSZip();
  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`
  );
  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`
  );
  zip.file('word/document.xml', documentXml);
  const buf = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
  fs.writeFileSync(outDocx, buf);
}

await writePdf();
await writeDocx();
console.log('PDF', outPdf, fs.statSync(outPdf).size);
console.log('DOCX', outDocx, fs.statSync(outDocx).size);
