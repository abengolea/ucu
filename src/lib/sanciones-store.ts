import 'server-only';

import { FUENTE_DNDA, SANCION_CATEGORIAS } from '@/lib/sanciones-catalogs';
import { getAdminDb } from '@/lib/firebase-admin';
import { normalizeCuit, normalizeRazonSocial } from '@/lib/sanciones-normalize';
import type {
  StoredImportacion,
  StoredInformeSanciones,
  StoredInvestigacion,
  StoredProveedor,
  StoredSancion,
  SancionFuente,
} from '@/types/sanciones';

export const SANCIONES_COLLECTION = 'sanciones';
export const PROVEEDORES_COLLECTION = 'proveedores';
export const SANCIONES_FUENTES = 'sanciones_fuentes';
export const SANCIONES_IMPORTACIONES = 'sanciones_importaciones';
export const SANCIONES_INVESTIGACIONES = 'sanciones_investigaciones';
export const SANCIONES_INFORMES = 'sanciones_informes';
export const SANCIONES_META = 'sanciones';

function dbOrThrow() {
  const db = getAdminDb();
  if (!db) throw new Error('Firebase Admin no configurado.');
  return db;
}

export async function ensureSancionesSeed(): Promise<void> {
  const db = dbOrThrow();
  const fuenteRef = db.collection(SANCIONES_FUENTES).doc(FUENTE_DNDA.id);
  const fuente = await fuenteRef.get();
  if (!fuente.exists) {
    await fuenteRef.set(FUENTE_DNDA);
  }
  const metaRef = db.collection('migration_meta').doc(SANCIONES_META);
  const meta = await metaRef.get();
  if (!meta.exists) {
    await metaRef.set({
      nextId: 1,
      nextProveedorId: 1,
      categorias: SANCION_CATEGORIAS,
      seededAt: new Date().toISOString(),
    });
  }
}

async function nextCounter(field: 'nextId' | 'nextProveedorId'): Promise<number> {
  const db = dbOrThrow();
  const metaRef = db.collection('migration_meta').doc(SANCIONES_META);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(metaRef);
    const current = Number(snap.data()?.[field] ?? 1);
    const next = current + 1;
    tx.set(metaRef, { [field]: next, updatedAt: new Date().toISOString() }, { merge: true });
    return current;
  });
}

export async function reserveSancionId(): Promise<number> {
  return nextCounter('nextId');
}

export async function reserveSancionIdBlock(count: number): Promise<number> {
  if (count <= 0) return 0;
  const db = dbOrThrow();
  const metaRef = db.collection('migration_meta').doc(SANCIONES_META);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(metaRef);
    const current = Number(snap.data()?.nextId ?? 1);
    tx.set(
      metaRef,
      { nextId: current + count, updatedAt: new Date().toISOString() },
      { merge: true }
    );
    return current;
  });
}

export async function reserveProveedorId(): Promise<number> {
  return nextCounter('nextProveedorId');
}

export async function listFuentes(): Promise<SancionFuente[]> {
  const db = dbOrThrow();
  await ensureSancionesSeed();
  const snap = await db.collection(SANCIONES_FUENTES).get();
  return snap.docs.map((doc) => doc.data() as SancionFuente);
}

export async function getFuente(id: string): Promise<SancionFuente | null> {
  const db = dbOrThrow();
  await ensureSancionesSeed();
  const snap = await db.collection(SANCIONES_FUENTES).doc(id).get();
  return snap.exists ? (snap.data() as SancionFuente) : null;
}

export async function upsertFuente(fuente: SancionFuente): Promise<void> {
  await dbOrThrow().collection(SANCIONES_FUENTES).doc(fuente.id).set(fuente, { merge: true });
}

export async function findProveedorByFingerprint(input: {
  cuit?: string | null;
  razonSocialNorm: string;
}): Promise<StoredProveedor | null> {
  const db = dbOrThrow();
  const cuit = normalizeCuit(input.cuit);
  if (cuit) {
    const byCuit = await db.collection(PROVEEDORES_COLLECTION).where('cuit', '==', cuit).limit(1).get();
    if (!byCuit.empty) return byCuit.docs[0].data() as StoredProveedor;
  }
  if (!input.razonSocialNorm) return null;
  const byName = await db
    .collection(PROVEEDORES_COLLECTION)
    .where('razonSocialNorm', '==', input.razonSocialNorm)
    .limit(1)
    .get();
  return byName.empty ? null : (byName.docs[0].data() as StoredProveedor);
}

export async function upsertProveedorFromEmpresa(input: {
  razonSocial: string;
  nombreComercial?: string | null;
  cuit?: string | null;
  alias?: string | null;
}): Promise<StoredProveedor> {
  const now = new Date().toISOString();
  const razonSocialNorm = normalizeRazonSocial(input.razonSocial);
  const existing = await findProveedorByFingerprint({
    cuit: input.cuit,
    razonSocialNorm,
  });
  if (existing) {
    const aliases = new Set(existing.aliases);
    if (input.alias) aliases.add(input.alias);
    if (input.razonSocial && foldKeep(input.razonSocial) !== foldKeep(existing.razonSocial)) {
      aliases.add(input.razonSocial);
    }
    const patch: Partial<StoredProveedor> = {
      aliases: [...aliases],
      updatedAt: now,
    };
    if (!existing.nombreComercial && input.nombreComercial) patch.nombreComercial = input.nombreComercial;
    if (!existing.cuit && input.cuit) patch.cuit = normalizeCuit(input.cuit);
    const merged = { ...existing, ...patch };
    await dbOrThrow().collection(PROVEEDORES_COLLECTION).doc(String(existing.id)).set(merged, { merge: true });
    return merged;
  }

  const id = await reserveProveedorId();
  const proveedor: StoredProveedor = {
    id,
    razonSocial: input.razonSocial,
    razonSocialNorm,
    nombreComercial: input.nombreComercial ?? null,
    cuit: normalizeCuit(input.cuit),
    aliases: input.alias && input.alias !== input.razonSocial ? [input.alias] : [],
    links: { reclamosEmpresaIds: [], observatorioEmpresaIds: [] },
    createdAt: now,
    updatedAt: now,
  };
  await dbOrThrow().collection(PROVEEDORES_COLLECTION).doc(String(id)).set(proveedor);
  return proveedor;
}

function foldKeep(value: string): string {
  return value.trim().toLowerCase();
}

export async function getProveedor(id: number): Promise<StoredProveedor | null> {
  const snap = await dbOrThrow().collection(PROVEEDORES_COLLECTION).doc(String(id)).get();
  return snap.exists ? (snap.data() as StoredProveedor) : null;
}

export async function listProveedores(): Promise<StoredProveedor[]> {
  const snap = await dbOrThrow().collection(PROVEEDORES_COLLECTION).get();
  return snap.docs
    .map((doc) => doc.data() as StoredProveedor)
    .sort((a, b) => a.razonSocial.localeCompare(b.razonSocial, 'es'));
}

export async function autoLinkProveedorByCuit(proveedor: StoredProveedor): Promise<StoredProveedor> {
  if (!proveedor.cuit) return proveedor;
  const db = dbOrThrow();
  const reclamosIds: number[] = [...proveedor.links.reclamosEmpresaIds];
  const observatorioIds: number[] = [...proveedor.links.observatorioEmpresaIds];

  try {
    const reclamos = await db.collection('reclamos_empresas').where('cuit', '==', proveedor.cuit).get();
    for (const doc of reclamos.docs) {
      const id = Number(doc.data().id);
      if (Number.isFinite(id) && !reclamosIds.includes(id)) reclamosIds.push(id);
    }
  } catch {
    /* índice o dato ausente: no forzar */
  }
  try {
    const observatorio = await db.collection('observatorio_empresas').where('cuit', '==', proveedor.cuit).get();
    for (const doc of observatorio.docs) {
      const id = Number(doc.data().id);
      if (Number.isFinite(id) && !observatorioIds.includes(id)) observatorioIds.push(id);
    }
  } catch {
    /* índice o dato ausente */
  }

  if (
    reclamosIds.length === proveedor.links.reclamosEmpresaIds.length &&
    observatorioIds.length === proveedor.links.observatorioEmpresaIds.length
  ) {
    return proveedor;
  }
  return (await linkProveedorCatalogs(proveedor.id, { reclamosEmpresaIds: reclamosIds, observatorioEmpresaIds: observatorioIds })) ?? proveedor;
}

export async function linkProveedorCatalogs(
  id: number,
  links: Partial<StoredProveedor['links']>
): Promise<StoredProveedor | null> {
  const current = await getProveedor(id);
  if (!current) return null;
  const merged: StoredProveedor = {
    ...current,
    links: {
      reclamosEmpresaIds: links.reclamosEmpresaIds ?? current.links.reclamosEmpresaIds,
      observatorioEmpresaIds: links.observatorioEmpresaIds ?? current.links.observatorioEmpresaIds,
    },
    updatedAt: new Date().toISOString(),
  };
  await dbOrThrow().collection(PROVEEDORES_COLLECTION).doc(String(id)).set(merged);
  return merged;
}

export async function findSancionByFingerprint(fingerprint: string): Promise<StoredSancion | null> {
  const snap = await dbOrThrow()
    .collection(SANCIONES_COLLECTION)
    .where('fingerprint', '==', fingerprint)
    .limit(1)
    .get();
  return snap.empty ? null : (snap.docs[0].data() as StoredSancion);
}

export async function loadSancionesByFingerprint(): Promise<Map<string, StoredSancion>> {
  const items = await listSanciones();
  return new Map(items.map((item) => [item.fingerprint, item]));
}

export async function loadProveedoresIndex(): Promise<{
  byCuit: Map<string, StoredProveedor>;
  byNorm: Map<string, StoredProveedor>;
}> {
  const items = await listProveedores();
  const byCuit = new Map<string, StoredProveedor>();
  const byNorm = new Map<string, StoredProveedor>();
  for (const item of items) {
    if (item.cuit) byCuit.set(item.cuit, item);
    if (item.razonSocialNorm) byNorm.set(item.razonSocialNorm, item);
  }
  return { byCuit, byNorm };
}

export async function saveSancion(doc: StoredSancion): Promise<void> {
  await dbOrThrow().collection(SANCIONES_COLLECTION).doc(String(doc.id)).set(doc);
}

export async function getSancion(id: number): Promise<StoredSancion | null> {
  const snap = await dbOrThrow().collection(SANCIONES_COLLECTION).doc(String(id)).get();
  if (!snap.exists) return null;
  const data = snap.data() as StoredSancion;
  return data.deletedAt ? null : data;
}

export async function listSanciones(): Promise<StoredSancion[]> {
  const snap = await dbOrThrow().collection(SANCIONES_COLLECTION).get();
  return snap.docs
    .map((doc) => doc.data() as StoredSancion)
    .filter((item) => !item.deletedAt);
}

export async function listSancionesByEmpresa(empresaId: number): Promise<StoredSancion[]> {
  const snap = await dbOrThrow()
    .collection(SANCIONES_COLLECTION)
    .where('empresaId', '==', empresaId)
    .get();
  return snap.docs
    .map((doc) => doc.data() as StoredSancion)
    .filter((item) => !item.deletedAt)
    .sort((a, b) => (b.fechaResolucionSort || '').localeCompare(a.fechaResolucionSort || ''));
}

export async function saveImportacion(doc: StoredImportacion): Promise<void> {
  await dbOrThrow().collection(SANCIONES_IMPORTACIONES).doc(doc.id).set(doc);
}

export async function getImportacion(id: string): Promise<StoredImportacion | null> {
  const snap = await dbOrThrow().collection(SANCIONES_IMPORTACIONES).doc(id).get();
  return snap.exists ? (snap.data() as StoredImportacion) : null;
}

export async function listImportaciones(): Promise<StoredImportacion[]> {
  const snap = await dbOrThrow().collection(SANCIONES_IMPORTACIONES).get();
  return snap.docs
    .map((doc) => doc.data() as StoredImportacion)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function saveInvestigacion(doc: StoredInvestigacion): Promise<void> {
  await dbOrThrow().collection(SANCIONES_INVESTIGACIONES).doc(doc.id).set(doc);
}

export async function listInvestigaciones(): Promise<StoredInvestigacion[]> {
  const snap = await dbOrThrow().collection(SANCIONES_INVESTIGACIONES).get();
  return snap.docs
    .map((doc) => doc.data() as StoredInvestigacion)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getInvestigacion(id: string): Promise<StoredInvestigacion | null> {
  const snap = await dbOrThrow().collection(SANCIONES_INVESTIGACIONES).doc(id).get();
  return snap.exists ? (snap.data() as StoredInvestigacion) : null;
}

export async function saveInforme(doc: StoredInformeSanciones): Promise<void> {
  await dbOrThrow().collection(SANCIONES_INFORMES).doc(doc.id).set(doc);
}

export async function listInformes(): Promise<StoredInformeSanciones[]> {
  const snap = await dbOrThrow().collection(SANCIONES_INFORMES).get();
  return snap.docs
    .map((doc) => doc.data() as StoredInformeSanciones)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getInforme(id: string): Promise<StoredInformeSanciones | null> {
  const snap = await dbOrThrow().collection(SANCIONES_INFORMES).doc(id).get();
  return snap.exists ? (snap.data() as StoredInformeSanciones) : null;
}

export async function writeSancionesBatch(docs: StoredSancion[]): Promise<void> {
  const db = dbOrThrow();
  const chunk = 400;
  for (let i = 0; i < docs.length; i += chunk) {
    const batch = db.batch();
    for (const doc of docs.slice(i, i + chunk)) {
      batch.set(db.collection(SANCIONES_COLLECTION).doc(String(doc.id)), doc);
    }
    await batch.commit();
  }
}
