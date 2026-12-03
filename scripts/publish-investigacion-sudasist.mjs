#!/usr/bin/env node
/**
 * Publica el Observatorio Sudasist en /investigaciones/sudasist.
 *
 *   node scripts/publish-investigacion-sudasist.mjs
 *   node scripts/publish-investigacion-sudasist.mjs --dry-run
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import admin from 'firebase-admin';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
dotenv.config({ path: path.join(rootDir, '.env.local') });

const SLUG = 'sudasist';
const CUIT = '30-71580976-8';
const CUIT_DIGITS = '30715809768';
const EMPRESA_NOMBRE = 'SUDASIST S.A.';
const EMPRESA_SEARCH =
  'sudasist sudasist sa sudasist s.a. sudasist.com.ar proteccion legal asistencia';
const ZIP_PATH = 'C:\\Users\\Adrian\\Downloads\\Observatorio_UCU_Sudasist.zip';
const EXTRACT_DIR = path.join(rootDir, 'tmp', 'observatorio-sudasist');
const STAGE_DIR = path.join(rootDir, 'tmp', 'sudasist-ingest');

const TITLE = 'Te dan de baja si cerrás el reclamo: 331 reclamos contra Sudasist';
const EXCERPT =
  'En 212 de 331 fichas, la gente dice que nunca contrató este débito. En 63, Sudasist ató la baja a marcar el reclamo como resuelto: si no cerrás la queja, el cobro sigue.';

function hasFlag(name) {
  return process.argv.includes(`--${name}`);
}

function initFirebase() {
  if (admin.apps.length) return admin.app();
  const credentialsPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  if (credentialsPath && fs.existsSync(credentialsPath)) {
    return admin.initializeApp({
      credential: admin.credential.cert(JSON.parse(fs.readFileSync(credentialsPath, 'utf8'))),
    });
  }
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');
  if (!projectId || !clientEmail || !privateKey) {
    throw new Error('Faltan credenciales Firebase Admin en .env.local');
  }
  return admin.initializeApp({
    credential: admin.credential.cert({ projectId, clientEmail, privateKey }),
  });
}

function cuitDigits(value) {
  return String(value ?? '').replace(/\D/g, '');
}

function extractZip() {
  const sitio = path.join(EXTRACT_DIR, 'sitio', 'index.html');
  if (fs.existsSync(sitio)) return;
  if (!fs.existsSync(ZIP_PATH)) {
    throw new Error(`No está el zip: ${ZIP_PATH}`);
  }
  fs.rmSync(EXTRACT_DIR, { recursive: true, force: true });
  fs.mkdirSync(EXTRACT_DIR, { recursive: true });
  const result = spawnSync(
    'powershell',
    [
      '-NoProfile',
      '-Command',
      `Expand-Archive -LiteralPath '${ZIP_PATH}' -DestinationPath '${EXTRACT_DIR}' -Force`,
    ],
    { stdio: 'inherit' }
  );
  if (result.status !== 0 || !fs.existsSync(sitio)) {
    throw new Error('No se pudo descomprimir el zip de Sudasist');
  }
}

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const ent of fs.readdirSync(from, { withFileTypes: true })) {
    const src = path.join(from, ent.name);
    const dest = path.join(to, ent.name);
    if (ent.isDirectory()) copyDir(src, dest);
    else fs.copyFileSync(src, dest);
  }
}

function patchHtml(html) {
  let out = html.replace(
    '<h1>En al menos 63 fichas, la baja o el cobro se vinculan con aceptar la solución.</h1>',
    '<h1>Te dan de baja si cerrás el reclamo.</h1>'
  );
  out = out.replace(
    '<p class="lead">UCU relevó 331 fichas públicas sobre Sudasist. En 212 se desconoce el cargo o la contratación y en 246 se menciona la baja o el cese del cobro.</p>',
    '<p class="lead">UCU relevó 331 fichas públicas sobre Sudasist. En 212 se desconoce el cargo o la contratación y en 246 se menciona la baja. En 63, el perfil de la empresa ató el cese del cobro a marcar el caso como resuelto.</p>'
  );
  out = out.replace(
    'href="https://ucu.org.ar/" class="brand"',
    'href="/" target="_top" class="brand"'
  );
  out = out.replace(
    '<a href="#descargas">Descargas</a></nav>',
    '<a href="#descargas">Descargas</a><a href="#ayuda">¿Te pasó?</a></nav>'
  );
  out = out.replace(
    '<section class="contact">',
    '<section class="contact" id="ayuda">'
  );
  out = out.replace(
    '<p>Consultá a Usuarios y Consumidores Unidos.</p>',
    '<p>Guardá comprobantes, débitos y capturas. La denuncia en UCU es gratuita.</p>'
  );
  out = out.replace(
    '<a class="button yellow" href="https://ucu.org.ar/">Ir a UCU <span aria-hidden="true"></span></a>',
    '<a class="button yellow" href="/reclamos/nuevo" target="_top">Hacé tu denuncia en UCU <span aria-hidden="true"></span></a>'
  );
  return out;
}

function patchAppJs(js) {
  return js.replace(
    "a.href='downloads/'+encodeURIComponent(f.name);a.download=f.name;",
    "a.href='downloads/'+encodeURIComponent(f.name);a.target='_blank';a.rel='noopener noreferrer';"
  );
}

function stageFiles() {
  extractZip();
  const source = path.join(EXTRACT_DIR, 'sitio');
  if (!fs.existsSync(path.join(source, 'index.html'))) {
    throw new Error('El zip no tiene sitio/index.html');
  }

  fs.rmSync(STAGE_DIR, { recursive: true, force: true });
  copyDir(source, STAGE_DIR);

  const htmlPath = path.join(STAGE_DIR, 'index.html');
  fs.writeFileSync(htmlPath, patchHtml(fs.readFileSync(htmlPath, 'utf8')), 'utf8');

  const appPath = path.join(STAGE_DIR, 'app.js');
  fs.writeFileSync(appPath, patchAppJs(fs.readFileSync(appPath, 'utf8')), 'utf8');

  const downloadsJs = path.join(STAGE_DIR, 'data', 'downloads.js');
  if (fs.existsSync(downloadsJs)) {
    const slim = fs.readFileSync(downloadsJs, 'utf8').replace(/,"base64":"[^"]*"/g, '');
    fs.writeFileSync(downloadsJs, slim, 'utf8');
  }

  console.log('Carpeta de ingestión:', STAGE_DIR);
}

async function ensureEmpresa() {
  initFirebase();
  const db = admin.firestore();
  const snap = await db.collection('reclamos_empresas').get();
  let maxId = 0;
  const hits = [];

  for (const doc of snap.docs) {
    const data = doc.data();
    const id = Number(data.id ?? doc.id);
    if (Number.isFinite(id) && id > maxId) maxId = id;
    const blob = `${data.nombre || ''} ${data.nombreSearch || ''} ${data.cuit || ''}`.toLowerCase();
    const digits = cuitDigits(data.cuit);
    if (digits === CUIT_DIGITS || blob.includes('sudasist')) {
      hits.push({
        id,
        nombre: data.nombre,
        cuit: data.cuit || null,
        nombreSearch: data.nombreSearch || '',
      });
    }
  }

  hits.sort((a, b) => a.id - b.id);
  const byCuit = hits.find((h) => cuitDigits(h.cuit) === CUIT_DIGITS);
  const existing = byCuit || hits[0] || null;
  console.log('Empresas Sudasist en catálogo:', hits);

  if (existing) {
    const patch = {
      nombre: EMPRESA_NOMBRE,
      nombreSearch: EMPRESA_SEARCH,
      cuit: CUIT,
      activo: true,
      updatedAt: new Date().toISOString(),
    };
    if (!hasFlag('dry-run')) {
      await db.collection('reclamos_empresas').doc(String(existing.id)).set(patch, { merge: true });
    }
    console.log('Empresa vinculada:', { id: existing.id, ...patch });
    return { id: existing.id, nombre: EMPRESA_NOMBRE };
  }

  const created = {
    id: maxId + 1,
    nombre: EMPRESA_NOMBRE,
    nombreSearch: EMPRESA_SEARCH,
    cuit: CUIT,
    activo: true,
    updatedAt: new Date().toISOString(),
    syncSource: 'publish-investigacion-sudasist',
  };
  if (!hasFlag('dry-run')) {
    await db.collection('reclamos_empresas').doc(String(created.id)).set(created);
  }
  console.log('Empresa creada:', created);
  return { id: created.id, nombre: created.nombre };
}

function runIngest(empresa) {
  const args = [
    path.join(rootDir, 'scripts', 'ingest-investigacion.mjs'),
    `--dir=${STAGE_DIR}`,
    `--slug=${SLUG}`,
    `--title=${TITLE}`,
    `--excerpt=${EXCERPT}`,
    `--empresa=${empresa.nombre}`,
    `--empresa-id=${empresa.id}`,
    '--member=Adrián Bengolea',
    '--ai=Claude',
    '--cta=Abrir investigación',
    `--status=${hasFlag('draft') ? 'draft' : 'publish'}`,
  ];
  if (hasFlag('dry-run')) args.push('--dry-run');

  const result = spawnSync(process.execPath, args, {
    cwd: rootDir,
    stdio: 'inherit',
    env: process.env,
  });
  if (result.status !== 0) {
    throw new Error(`ingest-investigacion salió con código ${result.status}`);
  }
}

async function main() {
  stageFiles();
  const empresa = await ensureEmpresa();
  runIngest(empresa);
  console.log('Listo: /investigaciones/' + SLUG);
  console.log('Denuncias UCU: /empresas/' + empresa.id);
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
