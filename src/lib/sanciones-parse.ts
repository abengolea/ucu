import * as XLSX from 'xlsx';
import { compactSpaces, suggestColumnMapping } from '@/lib/sanciones-normalize';
import type { ParsedImportRow } from '@/types/sanciones';

const EXCEL_TYPES = new Set([
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-excel.sheet.macroEnabled.12',
]);

export function detectImportKind(filename: string, mimeType?: string | null): 'excel' | 'csv' | 'json' | 'pdf' | 'unknown' {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.xlsx') || lower.endsWith('.xls') || (mimeType && EXCEL_TYPES.has(mimeType))) return 'excel';
  if (lower.endsWith('.csv') || mimeType === 'text/csv') return 'csv';
  if (lower.endsWith('.json') || mimeType === 'application/json') return 'json';
  if (lower.endsWith('.pdf') || mimeType === 'application/pdf') return 'pdf';
  return 'unknown';
}

function cellToRaw(value: unknown): string | number | null {
  if (value == null || value === '') return null;
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  const text = compactSpaces(value);
  return text || null;
}

function cellToString(value: unknown): string {
  if (value == null) return '';
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return compactSpaces(value);
}

export function parseTabularBuffer(buffer: Buffer, filename: string, mimeType?: string | null): {
  columns: string[];
  rows: ParsedImportRow[];
} {
  const kind = detectImportKind(filename, mimeType);
  if (kind === 'json') return parseJsonBuffer(buffer);
  if (kind === 'csv') return parseCsvBuffer(buffer);
  if (kind === 'excel') return parseExcelBuffer(buffer);
  throw new Error('Formato no soportado. Usá Excel (XLS/XLSX), CSV, JSON o PDF.');
}

export function parseExcelBuffer(buffer: Buffer): { columns: string[]; rows: ParsedImportRow[] } {
  const workbook = XLSX.read(buffer, { type: 'buffer', cellDates: true });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) throw new Error('El Excel no contiene hojas.');
  const sheet = workbook.Sheets[sheetName];
  const matrix = XLSX.utils.sheet_to_json<(string | number | Date | null)[]>(sheet, {
    header: 1,
    defval: null,
    raw: true,
  });
  return matrixToRows(matrix);
}

export function parseCsvBuffer(buffer: Buffer): { columns: string[]; rows: ParsedImportRow[] } {
  const workbook = XLSX.read(buffer, { type: 'buffer', raw: false });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) throw new Error('El CSV está vacío.');
  const sheet = workbook.Sheets[sheetName];
  const matrix = XLSX.utils.sheet_to_json<(string | number | null)[]>(sheet, {
    header: 1,
    defval: null,
    raw: false,
  });
  return matrixToRows(matrix);
}

export function parseJsonBuffer(buffer: Buffer): { columns: string[]; rows: ParsedImportRow[] } {
  const parsed = JSON.parse(buffer.toString('utf8')) as unknown;
  const records = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object' && Array.isArray((parsed as { data?: unknown }).data)
      ? (parsed as { data: unknown[] }).data
      : null;
  if (!records) throw new Error('El JSON debe ser un array de objetos o { "data": [...] }.');

  const columns: string[] = [];
  for (const record of records) {
    if (!record || typeof record !== 'object' || Array.isArray(record)) continue;
    for (const key of Object.keys(record as Record<string, unknown>)) {
      if (!columns.includes(key)) columns.push(key);
    }
  }
  const rows: ParsedImportRow[] = records.map((record, index) => {
    const values: Record<string, string> = {};
    const raw: Record<string, string | number | null> = {};
    if (record && typeof record === 'object' && !Array.isArray(record)) {
      for (const column of columns) {
        const value = (record as Record<string, unknown>)[column];
        values[column] = cellToString(value);
        raw[column] = cellToRaw(value);
      }
    }
    return { rowNumber: index + 2, values, raw };
  });
  return { columns, rows };
}

function matrixToRows(matrix: unknown[][]): { columns: string[]; rows: ParsedImportRow[] } {
  const headerRow = (matrix[0] ?? []).map((cell, index) => cellToString(cell) || `columna_${index + 1}`);
  const columns = headerRow.map((name, index) => name || `columna_${index + 1}`);
  const rows: ParsedImportRow[] = [];
  for (let i = 1; i < matrix.length; i += 1) {
    const line = matrix[i] ?? [];
    if (line.every((cell) => cell == null || cellToString(cell) === '')) continue;
    const values: Record<string, string> = {};
    const raw: Record<string, string | number | null> = {};
    columns.forEach((column, index) => {
      values[column] = cellToString(line[index]);
      raw[column] = cellToRaw(line[index]);
    });
    rows.push({ rowNumber: i + 1, values, raw });
  }
  return { columns, rows };
}

export function previewFromParsed(
  columns: string[],
  rows: ParsedImportRow[],
  sampleSize = 8
): { columns: string[]; suggestedMapping: ReturnType<typeof suggestColumnMapping>; sample: Record<string, string>[]; totalRows: number } {
  return {
    columns,
    suggestedMapping: suggestColumnMapping(columns),
    sample: rows.slice(0, sampleSize).map((row) => row.values),
    totalRows: rows.length,
  };
}

export function isPdfImport(filename: string, mimeType?: string | null): boolean {
  return detectImportKind(filename, mimeType) === 'pdf';
}
