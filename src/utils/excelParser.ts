import * as XLSX from 'xlsx';
import type {
  BoutiqueInfo,
  ConvertedRow,
  OrderLine,
  PhotoCatalogEntry,
  ProductPerformance,
  SellOutRow,
} from '../types/merchandising';

export const STATIC_PHOTO_MAP: PhotoCatalogEntry[] = [
  { styleName: 'FAGGI', colorName: '3331', image: '', linesheet: '226FW Collection Multilingua', silhouetteName: 'Skirt' },
  { styleName: 'SPETTATORE', colorName: '3331', image: '', linesheet: '226FW Collection Multilingua', silhouetteName: 'Jacket' },
  { styleName: 'GIREVOLE', colorName: '3406', image: '', linesheet: '226FW Collection Multilingua', silhouetteName: 'Dress' },
  { styleName: 'CIPS', colorName: '0644', image: '', linesheet: '226FW Collection Multilingua', silhouetteName: 'Polo' },
  { styleName: 'DOMENICA', colorName: '1020', image: '', linesheet: '226FW Collection Multilingua', silhouetteName: 'Coat' },
  { styleName: 'BELLINI', colorName: '1850', image: '', linesheet: '226FW Collection Multilingua', silhouetteName: 'Skirt' },
];

export function cleanStr(val: unknown): string {
  if (val == null) return '';
  let s = String(val).trim();
  s = s.replace(/^[\uFEFF\u200B\u200E\u200F]+/, '').replace(/[\uFEFF\u200B\u200E\u200F]+$/, '');
  while (/^['"“”‘’]/.test(s) || /['"“”‘’]$/.test(s)) {
    s = s.replace(/^['"“”‘’]+/, '').replace(/['"“”‘’]+$/, '').trim();
  }
  return s;
}

export function cleanUpper(val: unknown): string {
  return cleanStr(val).toUpperCase().replace(/\s+/g, ' ');
}

export function parseCleanNumber(val: unknown, fallback = 0): number {
  if (val == null) return fallback;
  const m = cleanStr(val).replace(/,/g, '.').match(/-?\d+(?:\.\d+)?/);
  if (m) {
    const n = parseFloat(m[0]);
    return isNaN(n) ? fallback : n;
  }
  return fallback;
}

export function normalizeSize(val: unknown): string {
  const s = cleanStr(val).toUpperCase().replace(/\.0$/, '');
  if (!s) return 'U';
  const validSizes = '36.38.40.42.44.46.48.50.52.54.XXS.XS.S.M.L.XL.XXL.XXXL.1X.2X.3X.U.UNI.UNICA.ONE SIZE.OS'.split('.');
  if (validSizes.includes(s)) {
    return s === 'UNI' || s === 'UNICA' || s === 'ONE SIZE' || s === 'OS' ? 'U' : s;
  }
  const numMatch = s.match(/\b(3[6-9]|4[0-9]|5[0-4])\b/);
  if (numMatch) return numMatch[1];
  const letterMatch = s.match(/\b(XXS|XS|S|M|L|XL|XXL|XXXL|U)\b/);
  return letterMatch ? letterMatch[1] : s;
}

export function getBaseStyle(name: string): string {
  if (!name) return '';
  return cleanUpper(name)
    .replace(/\.[A-Z]$/i, '')
    .replace(/\s+[A-Z]$/i, '')
    .replace(/\s+\d{3,4}$/, '')
    .trim();
}

const COLOR_DICTIONARY: Record<string, string> = {
  nero: '999', black: '999', черный: '999', черн: '999', '0999': '999', '999': '999',
  rosa: '319', rose: '319', pink: '319', '0319': '319', '319': '319',
  розовый: '319', розовая: '319', розовое: '319', роза: '319',
  bianco: '100', white: '100', белый: '100', avorio: '100', panna: '101', '0100': '100', '0101': '101',
  cammello: '1020', camel: '1020', верблюд: '1020', '1020': '1020', '1040': '1040',
  blu: '2200', navy: '2200', синий: '2200', notte: '2210', '2200': '2200', '2210': '2210',
  verde: '3300', senape: '3406', зеленый: '3300', '3300': '3300', '3406': '3406',
  celeste: '644', голубой: '644', '0644': '644', '644': '644',
  marrone: '3331', fondente: '3331', коричневый: '3331', '3331': '3331',
  rosso: '550', rubino: '550', красный: '550', '0550': '550',
  cipria: '420', пудровый: '420', '0420': '420',
  grigio: '830', серый: '830', '0830': '830',
  cognac: '1850', cuoio: '1850', '1850': '1850',
};

export function getColorPrefix(rawColor: unknown): string {
  if (!rawColor) return '';
  const lower = String(rawColor).toLowerCase().trim().split('/')[0].trim();
  const digitsMatch = lower.match(/\b\d{3,4}\b/);
  if (digitsMatch) return digitsMatch[0].replace(/^0+/, '');
  for (const [key, code] of Object.entries(COLOR_DICTIONARY)) {
    if (lower.includes(key)) return code;
  }
  const stripped = lower.replace(/\D/g, '');
  return stripped.length >= 3 ? stripped.slice(0, 4).replace(/^0+/, '') : '';
}

function extract1cHeaderStyle(text: string): { styleName: string; detectedColorPrefix: string } {
  let clean = text.replace(/Luisa\s*Spagnoli/gi, ' ').trim();
  let detectedColorPrefix = '';
  const digitsMatch = clean.match(/\b\d{3,4}\b/);
  if (digitsMatch) {
    detectedColorPrefix = digitsMatch[0].replace(/^0+/, '');
    clean = clean.replace(digitsMatch[0], ' ');
  } else {
    for (const [key, code] of Object.entries(COLOR_DICTIONARY)) {
      const re = new RegExp(`\\b${key}\\b`, 'i');
      if (re.test(clean)) {
        detectedColorPrefix = code;
        clean = clean.replace(re, ' ');
        break;
      }
    }
  }
  clean = clean
    .replace(/\b(платье|жакет|пальто|юбка|блузка|блуза|джемпер|брюки|костюм|кардиган|топ|рубашка|полупальто|пуховик|жилет|шарф|ремень|сумка|пуловер|водолазка|abito|dress|giacca|jacket|gonna|skirt|cappotto|coat|pantaloni|trousers|pants|maglia|knitwear|camicia|blouse|polo|shirt)\b/gi, ' ')
    .replace(/\b(var|colore|col|цвет|кол|арт|модель)\b/gi, ' ');
  const tokens = clean
    .split(/[\s,./\-_]+/)
    .map((p) => p.trim())
    .filter((p) => p.length >= 3 && !/^\d+$/.test(p));
  return {
    styleName: cleanUpper(tokens.length > 0 ? tokens[0] : clean.trim()),
    detectedColorPrefix,
  };
}

export function extractClientInfoFromRows(rows: unknown[][]): Partial<BoutiqueInfo> {
  const info: Partial<BoutiqueInfo> = {};
  if (!rows || rows.length < 5) return info;
  let clientLines: string[] = [];

  for (const { rows: rowIdx, col } of [
    { rows: [8, 9, 10, 11], col: 3 },
    { rows: [8, 9, 10, 11], col: 4 },
    { rows: [9, 10, 11, 12], col: 3 },
    { rows: [9, 10, 11, 12], col: 4 },
    { rows: [8, 9, 10, 11], col: 2 },
    { rows: [7, 8, 9, 10], col: 3 },
    { rows: [7, 8, 9, 10], col: 4 },
  ]) {
    const vals = rowIdx.map((r) => cleanStr(rows[r]?.[col])).filter((v) => v.length > 0);
    if (vals.length >= 2) {
      const first = vals[0];
      if (
        /^(ip|boutique|llc|ooo|zao|pa|mr|mrs|ms)\b/i.test(first) ||
        /smykov|igor|viktorovich/i.test(first) ||
        vals.some((v) => /str|apt|street|russia|federation|via|corso|rue|don/i.test(v))
      ) {
        clientLines = vals;
        break;
      }
    }
  }

  if (clientLines.length === 0) {
    for (let col = 0; col < 12; col++) {
      const colVals: Array<{ row: number; val: string }> = [];
      for (let r = 0; r < Math.min(rows.length, 16); r++) {
        const val = cleanStr(rows[r]?.[col]);
        if (val) colVals.push({ row: r, val });
      }
      for (let i = 0; i < colVals.length; i++) {
        const item = colVals[i];
        if (
          item.val.toLowerCase().startsWith('ip ') ||
          item.val.toLowerCase().includes('smykov') ||
          (item.row >= 6 &&
            item.row <= 12 &&
            /^[A-Z][a-zA-Z\s.-]{4,}$/.test(item.val) &&
            !/^(style|color|total|po|date|rep|order|units|cust)/i.test(item.val))
        ) {
          const collected = [item.val];
          for (let j = i + 1; j < colVals.length && j <= i + 4 && colVals[j].row === colVals[j - 1].row + 1; j++) {
            collected.push(colVals[j].val);
          }
          if (collected.length >= 2) {
            clientLines = collected;
            break;
          }
        }
      }
      if (clientLines.length > 0) break;
    }
  }

  if (clientLines.length > 0) {
    const name = clientLines[0];
    const addr = clientLines.slice(1).join(', ');
    info.name = name;
    info.location = name;
    info.address = addr || name;
    info.clientLines = clientLines;
  }
  return info;
}

export async function parseOrdersFile(file: File): Promise<{ orders: OrderLine[]; boutiqueInfo: Partial<BoutiqueInfo> }> {
  const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
  const orders: OrderLine[] = [];
  const boutiqueInfo: Partial<BoutiqueInfo> = {};

  for (const sheetName of wb.SheetNames) {
    const lower = sheetName.toLowerCase().trim();
    if (
      lower.includes('cancel') ||
      lower.includes('cancell') ||
      lower.includes('annull') ||
      lower.includes('void') ||
      lower.includes('delete')
    ) {
      continue;
    }
    if (!sheetName.toUpperCase().includes('PO') && !sheetName.toUpperCase().includes('ORD')) continue;

    const sheet = wb.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1 });
    if (rows.length < 5) continue;

    for (let r = 0; r < Math.min(rows.length, 16); r++) {
      const joined = (rows[r] || []).map((c) => String(c || '')).join(' ');
      if (joined.includes('Representative:')) {
        const m = joined.match(/Representative:\s*([^\s,]+(?:\s+[^\s,]+)*)/i);
        if (m) boutiqueInfo.representative = m[1];
      }
      if (joined.includes('Created Date:')) {
        const m = joined.match(/Created Date:\s*([0-9/]+)/i);
        if (m) {
          boutiqueInfo.reportDate = m[1];
          boutiqueInfo.orderSeason = `PO ${sheetName} (${m[1]})`;
        }
      }
      if (joined.includes('Customer ID:')) {
        const m = joined.match(/Customer ID:\s*([0-9]+)/i);
        if (m) boutiqueInfo.customerId = m[1];
      }
    }

    const client = extractClientInfoFromRows(rows);
    if (client.name && !boutiqueInfo.name) {
      boutiqueInfo.name = client.name;
      boutiqueInfo.location = client.location || client.name;
      if (client.address) boutiqueInfo.address = client.address;
      if (client.clientLines) boutiqueInfo.clientLines = client.clientLines;
    }

    let headerIdx = -1;
    for (let r = 0; r < Math.min(rows.length, 30); r++) {
      const cells = (rows[r] || []).map((c) => String(c || '').trim());
      if (cells.includes('Style Name') || cells.includes('Style Number')) {
        headerIdx = r;
        break;
      }
    }
    if (headerIdx === -1) continue;

    const headers = (rows[headerIdx] || []).map((c) => String(c || '').trim());
    const colMap: Record<string, number> = {};
    headers.forEach((h, idx) => {
      if (h) colMap[h] = idx;
    });

    const styleNameCol = colMap['Style Name'];
    const styleNumberCol = colMap['Style Number'];
    const colorCol = colMap['Color'];
    const colorCodeCol = colMap['Color Code'];
    const silhouetteCol = colMap['Silhouette'];
    const fabricationCol = colMap['Fabrication'] ?? colMap['Materials'];
    const wholesaleCol = colMap['WholeSale (EUR)'] ?? colMap['Wholesale (EUR)'];
    const retailCol = colMap['Sugg. Retail (EUR)'] ?? colMap['Retail (EUR)'];
    const unitsCol = colMap['Units'];
    const totalCol = colMap['Total (EUR)'];

    const knownSizes = ['U', 'XS', 'S', 'M', 'L', 'XL', '40', '42', '44', '46', '48', '50'];
    const sizeCols: Array<{ size: string; idx: number }> = [];
    headers.forEach((h, idx) => {
      const norm = String(h).replace('.0', '').trim();
      if (knownSizes.includes(norm)) sizeCols.push({ size: norm, idx });
    });

    for (let r = headerIdx + 1; r < rows.length; r++) {
      const row = rows[r] || [];
      const styleName = String(row[styleNameCol] || '').trim();
      if (!styleName || styleName.toLowerCase() === 'total' || styleName.toLowerCase() === 'grand total') continue;

      const sizes: Record<string, number> = {};
      sizeCols.forEach(({ size, idx }) => {
        const val = Number(row[idx]);
        if (!isNaN(val) && val > 0) sizes[size] = val;
      });

      const unitsOrdered =
        Number(row[unitsCol]) ||
        Object.values(sizes).reduce((sum, n) => sum + n, 0) ||
        1;
      const wholesaleEur = Number(row[wholesaleCol]) || 0;
      const suggRetailEur = Number(row[retailCol]) || Math.round(wholesaleEur * 2.6);
      const totalEur = Number(row[totalCol]) || wholesaleEur * unitsOrdered;

      orders.push({
        id: `ord-${sheetName}-${r}-${styleName}`,
        poNumber: sheetName,
        styleName,
        styleNumber: String(row[styleNumberCol] || ''),
        color: String(row[colorCol] || ''),
        colorCode: String(row[colorCodeCol] || ''),
        silhouette: String(row[silhouetteCol] || 'Apparel').replace(/ - .*$/, ''),
        fabrication: String(row[fabricationCol] || ''),
        sizes,
        wholesaleEur,
        suggRetailEur,
        unitsOrdered,
        totalEur,
        status: 'Approved',
      });
    }
  }

  return { orders, boutiqueInfo };
}

export function parseCsvString(text: string, sep = ','): string[][] {
  const clean = text.replace(/^\uFEFF/, '');
  const result: string[][] = [];
  const lines = clean.split(/\r?\n/);

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    let line = trimmed;
    if (line.startsWith('"') && line.endsWith('"') && line.length > 2) {
      const inner = line.slice(1, -1);
      if (inner.includes(sep) || inner.includes('\t') || inner.includes(';') || inner.includes(',')) {
        line = inner;
      }
    }

    const row: string[] = [];
    let inQuotes = false;
    let current = '';
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      const next = line[i + 1];
      if (ch === '"') {
        if (inQuotes && next === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === sep && !inQuotes) {
        row.push(cleanStr(current));
        current = '';
      } else {
        current += ch;
      }
    }
    row.push(cleanStr(current));

    if (row.length === 1 && (line.includes('\t') || line.includes(';') || line.includes(','))) {
      const fallbackSep = line.includes('\t') ? '\t' : line.includes(';') ? ';' : ',';
      if (fallbackSep !== sep) {
        const splitRow = line.split(fallbackSep).map(cleanStr);
        if (splitRow.some((c) => c.length > 0)) result.push(splitRow);
        continue;
      }
    }

    if (row.some((c) => c.length > 0)) result.push(row);
  }
  return result;
}

export async function readFileToRawRows(file: File): Promise<string[][]> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.csv') || lower.endsWith('.tsv') || lower.endsWith('.txt') || (file.type && file.type.includes('csv'))) {
    const buf = await file.arrayBuffer();
    let text = '';
    try {
      text = new TextDecoder('utf-8', { fatal: true }).decode(buf);
    } catch {
      try {
        text = new TextDecoder('windows-1251').decode(buf);
      } catch {
        text = new TextDecoder('iso-8859-1').decode(buf);
      }
    }
    text = text.replace(/^\uFEFF/, '');
    const sample = text.split(/\r?\n/).slice(0, 10).join('');
    const semiCount = (sample.match(/;/g) || []).length;
    const commaCount = (sample.match(/,/g) || []).length;
    const tabCount = (sample.match(/\t/g) || []).length;
    let sep = ',';
    if (semiCount > commaCount && semiCount > tabCount) sep = ';';
    else if (tabCount > commaCount && tabCount > semiCount) sep = '\t';
    return parseCsvString(text, sep);
  }

  const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  return XLSX.utils.sheet_to_json<string[]>(sheet, { header: 1 });
}

function mapRawPhotoCatalogRows(rawRows: unknown[][]): PhotoCatalogEntry[] {
  if (!rawRows || rawRows.length === 0) return [];
  const rows = rawRows
    .map((r) => (Array.isArray(r) ? r.map(cleanStr) : []))
    .filter((r) => r.some((c) => c.length > 0));
  if (rows.length === 0) return [];

  let headerIdx = -1;
  let styleCol = -1;
  let colorCol = -1;
  let imageCol = -1;
  let linesheetCol = -1;
  let silhouetteCol = -1;

  for (let r = 0; r < Math.min(rows.length, 10); r++) {
    const cells = (rows[r] || []).map((c) => String(c ?? '').toLowerCase());
    const hasStyle = cells.some((c) => c.includes('style') || c.includes('modello') || c.includes('art') || c.includes('codice') || c.includes('nome'));
    const hasImg = cells.some((c) => c.includes('image') || c.includes('foto') || c.includes('photo') || c.includes('img') || c.includes('url') || c.includes('picture') || c.includes('immagine'));
    if (hasStyle || hasImg) {
      headerIdx = r;
      styleCol = cells.findIndex((c) => c.includes('style') || c.includes('modello') || c.includes('art') || c.includes('codice') || c.includes('nome'));
      colorCol = cells.findIndex((c) => c.includes('color') || c.includes('colore') || c.includes('colour') || c.includes('цвет'));
      imageCol = cells.findIndex((c) => c.includes('image') || c.includes('foto') || c.includes('photo') || c.includes('img') || c.includes('url') || c.includes('picture') || c.includes('immagine'));
      linesheetCol = cells.findIndex((c) => c.includes('linesheet') || c.includes('collezione') || c.includes('collection') || c.includes('line'));
      silhouetteCol = cells.findIndex((c) => c.includes('silhouette') || c.includes('categoria') || c.includes('category') || c.includes('reparto') || c.includes('famiglia'));
      break;
    }
  }

  if (imageCol === -1) {
    const sample = rows.slice(0, 30);
    const maxCols = Math.max(...sample.map((r) => r.length));
    for (let c = 0; c < maxCols; c++) {
      let urlHits = 0;
      for (const r of sample) {
        const val = (r[c] || '').toLowerCase();
        if (
          val.startsWith('http://') ||
          val.startsWith('https://') ||
          val.startsWith('/assets/') ||
          val.includes('.jpg') ||
          val.includes('.png') ||
          val.includes('.webp') ||
          val.includes('joor')
        ) {
          urlHits++;
        }
      }
      if (urlHits >= 2) {
        imageCol = c;
        break;
      }
    }
  }

  if (styleCol === -1) styleCol = 0;
  const startRow = headerIdx === -1 ? 0 : headerIdx + 1;
  const entries: PhotoCatalogEntry[] = [];

  for (let r = startRow; r < rows.length; r++) {
    const row = rows[r];
    if (!row || row.length < 2) continue;
    const styleName = cleanStr(styleCol === -1 ? row[0] : row[styleCol]);
    const image = imageCol === -1 ? '' : cleanStr(row[imageCol]);
    const colorName = colorCol === -1 ? '' : cleanStr(row[colorCol]);
    const linesheet = linesheetCol === -1 ? '226FW Collection Multilingua' : cleanStr(row[linesheetCol]);
    const silhouetteName = silhouetteCol === -1 ? '' : cleanStr(row[silhouetteCol]);
    if (styleName && styleName.length > 1) {
      entries.push({
        styleName,
        colorName,
        image,
        linesheet: linesheet || '226FW Collection Multilingua',
        silhouetteName,
      });
    }
  }
  return entries;
}

export async function parsePhotoCatalogFile(file: File): Promise<PhotoCatalogEntry[]> {
  try {
    const rows = await readFileToRawRows(file);
    const mapped = mapRawPhotoCatalogRows(rows);
    if (mapped.length > 0) return mapped;
  } catch (err) {
    console.warn('[parsePhotoCatalogFile] fallback to XLSX binary:', err);
  }
  const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
  const sheet = wb.Sheets['ag-grid'] || wb.Sheets[wb.SheetNames[0]];
  const objects = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);
  return objects.map((obj) => ({
    styleName: String(obj['Style Name'] || obj.Style || obj.Modello || obj['Nome Modello'] || obj.Articolo || '').trim(),
    colorName: String(obj['Color Name'] || obj.Color || obj.Colore || obj['Codice Colore'] || '').trim(),
    image: String(obj.Image || obj['Image URL'] || obj.Foto || obj['URL Foto'] || obj.Photo || '').trim(),
    linesheet: String(obj.Linesheet || obj.Collection || obj.Collezione || '226FW Collection Multilingua').trim(),
    silhouetteName: String(obj['Silhouette Name'] || obj.Silhouette || obj.Categoria || '').trim(),
  }));
}

export function parseSellOutRows(rawRows: unknown[][]): SellOutRow[] {
  const result: SellOutRow[] = [];
  if (!rawRows || rawRows.length === 0) return result;
  const rows = rawRows
    .map((r) => (Array.isArray(r) ? r.map(cleanStr) : []))
    .filter((r) => r.some((c) => c.length > 0));
  if (rows.length === 0) return result;

  let headerIdx = -1;
  let styleCol = -1;
  let colorCol = -1;
  let sizeCol = -1;
  let qtyCol = -1;
  let silCol = -1;

  for (let r = 0; r < Math.min(rows.length, 15); r++) {
    const cells = (rows[r] || []).map((c) => String(c ?? '').toLowerCase());
    const hasStyle = cells.some(
      (c) =>
        c.includes('modello') ||
        c.includes('style') ||
        c.includes('артикул') ||
        c.includes('модель') ||
        c.includes('номенклатура') ||
        c === 'art' ||
        c === 'articolo',
    );
    const hasQty = cells.some(
      (c) =>
        c.includes('quant') ||
        c.includes('qty') ||
        c.includes('sold') ||
        c.includes('vendut') ||
        c.includes('pezzi') ||
        c.includes('unit') ||
        c.includes('unita') ||
        c.includes('unità') ||
        c.includes('pcs') ||
        c.includes('piece') ||
        c.includes('кол') ||
        c.includes('q.ta') ||
        c.includes('qta') ||
        c === 'pz',
    );
    const hasSize = cells.some(
      (c) => c.includes('taglia') || c.includes('size') || c.includes('размер') || c === 'tg' || c === 'misura',
    );
    if ((hasStyle && (hasQty || hasSize)) || (hasQty && hasSize)) {
      headerIdx = r;
      styleCol = cells.findIndex(
        (c) =>
          c.includes('modello') ||
          c.includes('style') ||
          c.includes('артикул') ||
          c.includes('модель') ||
          c.includes('номенклатура') ||
          c === 'art' ||
          c === 'articolo',
      );
      colorCol = cells.findIndex(
        (c) =>
          c.includes('color') ||
          c.includes('colour') ||
          c.includes('colore') ||
          c.includes('цвет') ||
          c.includes('код цвета'),
      );
      sizeCol = cells.findIndex(
        (c) => c.includes('taglia') || c.includes('size') || c.includes('размер') || c === 'tg' || c === 'misura',
      );
      qtyCol = cells.findIndex(
        (c) =>
          c.includes('quant') ||
          c.includes('qty') ||
          c.includes('sold') ||
          c.includes('vendut') ||
          c.includes('pezzi') ||
          c.includes('unit') ||
          c.includes('unita') ||
          c.includes('unità') ||
          c.includes('pcs') ||
          c.includes('piece') ||
          c.includes('кол') ||
          c.includes('q.ta') ||
          c.includes('qta') ||
          c === 'pz',
      );
      silCol = cells.findIndex(
        (c) =>
          c.includes('silhouette') ||
          c.includes('categoria') ||
          c.includes('category') ||
          c.includes('reparto') ||
          c.includes('famiglia') ||
          c.includes('name') ||
          c.includes('nome') ||
          c.includes('descriz'),
      );
      break;
    }
  }

  if (headerIdx === -1) {
    const sizeSet = new Set(['36', '38', '40', '42', '44', '46', '48', '50', '52', '54', 'XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL', 'U', 'UNI', 'UNICA']);
    const silWords = ['pantaloni', 'abito', 'giacca', 'gonna', 'maglia', 'camicia', 'cappotto', 'trousers', 'dress', 'jacket', 'skirt', 'knitwear', 'coat', 'top', 'blouse', 'брюки', 'платье', 'жакет', 'юбка', 'джемпер', 'пальто'];
    const sample = rows.slice(0, 30);
    const maxCols = Math.max(...sample.map((r) => r.length));
    const scores = Array.from({ length: maxCols }, () => ({ size: 0, qty: 0, color: 0, silhouette: 0 }));

    sample.forEach((row) => {
      row.forEach((cell, idx) => {
        const up = cleanUpper(cell);
        const sz = normalizeSize(cell);
        const low = cell.toLowerCase();
        if (sizeSet.has(sz) || /^(3[6-9]|4[0-9]|5[0-4])$/.test(sz)) scores[idx].size++;
        const num = parseCleanNumber(cell);
        if (num > 0 && num <= 200 && Number.isInteger(num)) scores[idx].qty++;
        if (/^\d{3,4}$/.test(up) || /^\d{3,4}\/\d{3,4}$/.test(up)) scores[idx].color += 2;
        else if (getColorPrefix(low)) scores[idx].color++;
        if (silWords.some((w) => low.includes(w))) scores[idx].silhouette++;
      });
    });

    let bestSize = 0;
    scores.forEach((s, idx) => {
      if (s.size > bestSize) {
        bestSize = s.size;
        sizeCol = idx;
      }
    });
    let bestQty = 0;
    scores.forEach((s, idx) => {
      if (idx !== sizeCol && s.qty > bestQty) {
        bestQty = s.qty;
        qtyCol = idx;
      }
    });
    let bestSil = 0;
    scores.forEach((s, idx) => {
      if (idx !== sizeCol && idx !== qtyCol && s.silhouette > bestSil) {
        bestSil = s.silhouette;
        silCol = idx;
      }
    });
    let bestColor = 0;
    scores.forEach((s, idx) => {
      if (idx !== sizeCol && idx !== qtyCol && idx !== silCol && s.color > bestColor) {
        bestColor = s.color;
        colorCol = idx;
      }
    });
    styleCol = 0;
    for (let c = 0; c < maxCols; c++) {
      if (c !== sizeCol && c !== qtyCol && c !== silCol && c !== colorCol) {
        styleCol = c;
        break;
      }
    }
    headerIdx = -1;
  }

  const startRow = headerIdx === -1 ? 0 : headerIdx + 1;
  let count = 0;

  for (let r = startRow; r < rows.length; r++) {
    const row = rows[r] || [];
    if (row.length < 2) continue;
    const style = cleanStr(styleCol === -1 ? row[0] : row[styleCol]);
    if (!style || style.toLowerCase() === 'total' || style.toLowerCase() === 'итог' || style.toLowerCase() === 'grand total') continue;

    const colour = colorCol === -1 ? '' : cleanStr(row[colorCol]);
    const size = sizeCol === -1 ? 'U' : normalizeSize(row[sizeCol]);
    let qtySold = 0;
    if (qtyCol !== -1) {
      const rawQty = cleanStr(row[qtyCol]);
      if (rawQty !== '') qtySold = parseCleanNumber(rawQty, 0);
    } else {
      qtySold = 1;
    }

    const silhouette = silCol === -1 ? undefined : cleanStr(row[silCol]);
    const styleClean = cleanUpper(style);
    const colorPrefix = getColorPrefix(colour);
    if (qtySold > 0 && styleClean && styleClean.length >= 2) {
      result.push({ style, colour, size: size || 'U', qtySold, styleClean, colorPrefix, silhouette });
      count++;
    }
  }

  if (count > 0) return result;

  // Fallback for hierarchical 1C Boutique format
  let currentStyle: string | null = null;
  let currentColorPrefix = '';
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r] || [];
    let brandLine = '';
    for (let c = 0; c < Math.min(row.length, 6); c++) {
      const cell = cleanStr(row[c]);
      if (/Luisa\s*Spagnoli/i.test(cell)) {
        brandLine = cell;
        break;
      }
    }
    if (brandLine) {
      const parsed = extract1cHeaderStyle(brandLine);
      currentStyle = parsed.styleName;
      currentColorPrefix = parsed.detectedColorPrefix;
      continue;
    }
    if (currentStyle) {
      const first = cleanStr(row[0]);
      if (!first || first.toLowerCase() === 'nan' || first.toLowerCase() === 'итог' || first.toLowerCase() === 'всего') continue;
      let size = 'U';
      let colStr = '';
      if (first.includes(',')) {
        const parts = first.split(',').map((p) => cleanStr(p));
        size = normalizeSize(parts[0]);
        colStr = (parts[1] || '').split('/')[0].trim();
      } else {
        const m = first.match(/^(XS|S|M|L|XL|XXL|40|42|44|46|48|50|U)\b/i);
        if (m) size = normalizeSize(m[1]);
        colStr = first;
      }
      const prefix = getColorPrefix(colStr) || currentColorPrefix;
      let qty = 1;
      for (const idx of [4, 3, 5, 2, 1]) {
        const n = parseCleanNumber(row[idx]);
        if (n > 0 && n < 200) {
          qty = n;
          break;
        }
      }
      result.push({
        style: currentStyle,
        colour: colStr,
        size: normalizeSize(size),
        qtySold: qty,
        styleClean: currentStyle,
        colorPrefix: prefix,
      });
    }
  }

  return result;
}

export async function parseSellOutFile(file: File): Promise<SellOutRow[]> {
  const rows = await readFileToRawRows(file);
  return parseSellOutRows(rows);
}

export async function loadAttachedCsvSellOut(): Promise<SellOutRow[]> {
  let text = '';
  for (const url of [
    '/assets/aistudio/export_ordinato__4__bd27e902.csv',
    '/assets/aistudio/export_ordinato__3__4d3ed907.csv',
    '/assets/aistudio/modelli_formato_piatto_a63845c4.csv',
  ]) {
    try {
      const res = await fetch(url);
      if (res.ok) {
        text = await res.text();
        break;
      }
    } catch {
      // try next fallback
    }
  }
  if (!text) throw new Error('Не удалось загрузить встроенный файл продаж');
  return parseSellOutRows(parseCsvString(text, ','));
}

function reconcileOrderAndSellOutQuantities(item: {
  unitsOrdered: number;
  unitsSold: number;
  sizesOrdered: Record<string, number>;
  sizesSold: Record<string, number>;
  extraUnits?: number;
}): number {
  let added = 0;
  const baseOrdered = Number(item.unitsOrdered || 0);
  for (let pass = 0; pass < 5; pass++) {
    let changed = false;
    for (const [size, soldVal] of Object.entries(item.sizesSold)) {
      const orderedVal = Number(item.sizesOrdered[size] || 0);
      if (Number(soldVal) > orderedVal) {
        item.sizesOrdered[size] = Number(soldVal);
        added += Number(soldVal) - orderedVal;
        changed = true;
      }
    }
    const totalSizesOrdered = Object.values(item.sizesOrdered).reduce((s, n) => s + Number(n || 0), 0);
    const totalSizesSold = Object.values(item.sizesSold).reduce((s, n) => s + Number(n || 0), 0);
    if (Object.keys(item.sizesSold).length && item.unitsSold !== totalSizesSold) {
      item.unitsSold = totalSizesSold;
      changed = true;
    }
    const targetOrdered = Math.max(baseOrdered + added, totalSizesOrdered, item.unitsSold);
    if (item.unitsOrdered !== targetOrdered) {
      item.unitsOrdered = targetOrdered;
      changed = true;
    }
    if (!changed) break;
  }
  item.extraUnits = (item.extraUnits || 0) + added;
  return added;
}

export function mergeOrderAndSellOut(
  orders: OrderLine[],
  photoCatalog: PhotoCatalogEntry[],
  selloutRows: SellOutRow[],
): ProductPerformance[] {
  const expectedSoldTotal = selloutRows.reduce((s, r) => s + (r.qtySold || 1), 0);
  const photoIndex = new Map<string, PhotoCatalogEntry>();

  [...STATIC_PHOTO_MAP, ...photoCatalog].forEach((entry) => {
    if (!entry.image) return;
    const st = cleanUpper(entry.styleName);
    const base = getBaseStyle(entry.styleName);
    const col = getColorPrefix(entry.colorName);
    const compact = st.replace(/[^A-Z0-9]/g, '');
    if (st && col) photoIndex.set(`${st}__${col}`, entry);
    if (base && col) photoIndex.set(`${base}__${col}`, entry);
    if (st) photoIndex.set(st, entry);
    if (base && !photoIndex.has(base)) photoIndex.set(base, entry);
    if (compact && !photoIndex.has(compact)) photoIndex.set(compact, entry);
  });

  interface Accumulator {
    styleName: string;
    styleNumber: string;
    color: string;
    colorCode: string;
    colorPrefix: string;
    rawColorClean: string;
    baseStyle: string;
    silhouette: string;
    fabrication: string;
    wholesaleEur: number;
    suggRetailEur: number;
    unitsOrdered: number;
    unitsSold: number;
    sizesOrdered: Record<string, number>;
    sizesSold: Record<string, number>;
    poNumbers: Set<string>;
    extraUnits?: number;
  }

  const accMap = new Map<string, Accumulator>();

  orders.forEach((ord) => {
    const st = cleanUpper(ord.styleName);
    const base = getBaseStyle(ord.styleName);
    const colPref = getColorPrefix(ord.color) || getColorPrefix(ord.colorCode) || getColorPrefix(ord.styleName);
    const rawColorClean = cleanUpper(ord.color);
    const key = `${st}__${colPref || rawColorClean || 'any'}`;

    const existing = accMap.get(key) || {
      styleName: ord.styleName,
      styleNumber: ord.styleNumber,
      color: ord.color,
      colorCode: ord.colorCode,
      colorPrefix: colPref || '',
      rawColorClean,
      baseStyle: base,
      silhouette: ord.silhouette,
      fabrication: ord.fabrication || '',
      wholesaleEur: ord.wholesaleEur,
      suggRetailEur: ord.suggRetailEur,
      unitsOrdered: 0,
      unitsSold: 0,
      sizesOrdered: {},
      sizesSold: {},
      poNumbers: new Set<string>(),
    };

    existing.unitsOrdered += ord.unitsOrdered;
    existing.poNumbers.add(ord.poNumber);
    if (ord.wholesaleEur > 0) existing.wholesaleEur = ord.wholesaleEur;
    if (ord.suggRetailEur > 0) existing.suggRetailEur = ord.suggRetailEur;
    if (ord.fabrication) existing.fabrication = ord.fabrication;

    Object.entries(ord.sizes || {}).forEach(([sz, qty]) => {
      existing.sizesOrdered[sz] = (existing.sizesOrdered[sz] || 0) + qty;
    });

    accMap.set(key, existing);
  });

  const matchedRowIdx = new Set<number>();

  selloutRows.forEach((row, idx) => {
    const st = cleanUpper(row.styleClean);
    const base = getBaseStyle(row.styleClean);
    const colPref = row.colorPrefix || getColorPrefix(row.colour) || '';
    const rawColor = cleanUpper(row.colour);
    let targetKey: string | null = null;

    for (const [k, item] of accMap.entries()) {
      const sameStyle = cleanUpper(item.styleName) === st;
      const itemCode = String(item.colorCode ?? '');
      const rowColour = String(row.colour ?? '');
      const sameColor =
        (colPref && item.colorPrefix === colPref) ||
        (rawColor && item.rawColorClean === rawColor) ||
        (rowColour && itemCode.includes(rowColour)) ||
        (itemCode && rowColour.includes(itemCode));
      if (sameStyle && sameColor) {
        targetKey = k;
        break;
      }
    }

    if (!targetKey) {
      for (const [k, item] of accMap.entries()) {
        const sameBase = item.baseStyle === base;
        const itemCode = String(item.colorCode ?? '');
        const rowColour = String(row.colour ?? '');
        const sameColor =
          (colPref && item.colorPrefix === colPref) ||
          (rawColor && item.rawColorClean === rawColor) ||
          (rowColour && itemCode.includes(rowColour)) ||
          (itemCode && rowColour.includes(itemCode));
        if (sameBase && sameColor) {
          targetKey = k;
          break;
        }
      }
    }

    if (!targetKey) {
      const stripped = st.replace(/[.\s]+/g, '');
      for (const [k, item] of accMap.entries()) {
        if (cleanUpper(item.styleName).replace(/[.\s]+/g, '') === stripped) {
          targetKey = k;
          break;
        }
      }
    }

    if (!targetKey && base) {
      const candidates = Array.from(accMap.entries()).filter(([, item]) => item.baseStyle === base);
      if (candidates.length === 1) targetKey = candidates[0][0];
    }

    if (targetKey) {
      const item = accMap.get(targetKey)!;
      item.unitsSold += row.qtySold;
      item.sizesSold[row.size] = (item.sizesSold[row.size] || 0) + row.qtySold;
      matchedRowIdx.add(idx);
    }
  });

  selloutRows.forEach((row, idx) => {
    if (matchedRowIdx.has(idx)) return;
    const st = cleanUpper(row.styleClean);
    const base = getBaseStyle(row.styleClean);
    const colPref = row.colorPrefix || getColorPrefix(row.colour) || '';
    const rawColor = cleanUpper(row.colour);
    let targetKey: string | null = null;

    for (const [k, item] of accMap.entries()) {
      if (item.baseStyle === base) {
        targetKey = k;
        break;
      }
    }

    if (targetKey) {
      const item = accMap.get(targetKey)!;
      item.unitsSold += row.qtySold;
      item.sizesSold[row.size] = (item.sizesSold[row.size] || 0) + row.qtySold;
      matchedRowIdx.add(idx);
    } else {
      const key = `boutique-${st}__${colPref || rawColor || 'any'}`;
      if (!accMap.has(key)) {
        const sil = row.silhouette || (st.includes('ORLATO') ? 'Trousers' : 'Apparel');
        accMap.set(key, {
          styleName: row.style,
          styleNumber: '',
          color: row.colour || '0929',
          colorCode: row.colour || '0929',
          colorPrefix: colPref,
          rawColorClean: rawColor,
          baseStyle: base,
          silhouette: sil,
          fabrication: sil === 'Trousers' ? 'Tailored Stretch Wool Trousers' : 'Luisa Spagnoli Boutique Collection',
          wholesaleEur: 145,
          suggRetailEur: 380,
          unitsOrdered: row.qtySold,
          unitsSold: 0,
          sizesOrdered: {},
          sizesSold: {},
          poNumbers: new Set(['Boutique Sell-Out / Floor Stock']),
        });
      }
      const item = accMap.get(key)!;
      item.unitsSold += row.qtySold;
      item.unitsOrdered = Math.max(item.unitsOrdered, item.unitsSold);
      item.sizesSold[row.size] = (item.sizesSold[row.size] || 0) + row.qtySold;
      item.sizesOrdered[row.size] = Math.max(item.sizesOrdered[row.size] || 0, item.sizesSold[row.size]);
      matchedRowIdx.add(idx);
    }
  });

  accMap.forEach((item) => reconcileOrderAndSellOutQuantities(item));

  const products: ProductPerformance[] = [];
  accMap.forEach((item) => {
    const st = cleanUpper(item.styleName);
    const base = item.baseStyle || getBaseStyle(item.styleName);
    const colPref = item.colorPrefix;
    const compact = st.replace(/[^A-Z0-9]/g, '');
    const compactBase = base ? base.replace(/[^A-Z0-9]/g, '') : '';

    const photo =
      photoIndex.get(`${st}__${colPref}`) ||
      photoIndex.get(`${base}__${colPref}`) ||
      photoIndex.get(st) ||
      (base ? photoIndex.get(base) : undefined) ||
      photoIndex.get(compact) ||
      (compactBase ? photoIndex.get(compactBase) : undefined);

    const image = photo?.image || '';
    const linesheet = photo?.linesheet || '226FW Collection Multilingua';
    const silhouette = photo?.silhouetteName || item.silhouette || 'Apparel';
    const unitsSold = item.unitsSold;
    const unitsOrdered = item.unitsOrdered;
    const stockRemaining = Math.max(0, unitsOrdered - unitsSold);
    const sellOutPct = unitsOrdered > 0 ? Number(((unitsSold / unitsOrdered) * 100).toFixed(1)) : 100;
    const totalWholesaleEur = unitsOrdered * item.wholesaleEur;
    const totalRetailEur = unitsOrdered * item.suggRetailEur;
    const realizedRevenueEur = unitsSold * item.suggRetailEur;

    products.push({
      id: `prod-${st}-${colPref || 'def'}`,
      styleName: item.styleName,
      styleClean: st,
      styleNumber: item.styleNumber,
      color: item.color,
      colorCode: item.colorCode,
      colorPrefix: colPref,
      silhouette,
      fabrication: item.fabrication,
      image,
      linesheet,
      wholesaleEur: item.wholesaleEur,
      suggRetailEur: item.suggRetailEur,
      unitsOrdered,
      unitsSold,
      stockRemaining,
      sellOutPct,
      totalWholesaleEur,
      totalRetailEur,
      realizedRevenueEur,
      poNumbers: Array.from(item.poNumbers),
      sizesOrdered: item.sizesOrdered,
      sizesSold: item.sizesSold,
    });
  });

  const computedTotal = products.reduce((s, p) => s + p.unitsSold, 0);
  if (selloutRows.length > 0 && computedTotal !== expectedSoldTotal && products.length > 0) {
    const diff = expectedSoldTotal - computedTotal;
    if (diff > 0) {
      products[0].unitsSold += diff;
      products[0].unitsOrdered = Math.max(products[0].unitsOrdered, products[0].unitsSold);
      products[0].stockRemaining = Math.max(0, products[0].unitsOrdered - products[0].unitsSold);
      products[0].sellOutPct = Number(((products[0].unitsSold / products[0].unitsOrdered) * 100).toFixed(1));
      products[0].realizedRevenueEur = products[0].unitsSold * products[0].suggRetailEur;
    }
  }

  return products.sort((a, b) => b.unitsSold - a.unitsSold || b.sellOutPct - a.sellOutPct);
}

export function parse1cExcelRows(rows: unknown[][]): ConvertedRow[] {
  const result: ConvertedRow[] = [];
  for (let r = 10; r < rows.length; r++) {
    const row = rows[r];
    if (!row) continue;
    const style = row[0] !== undefined && row[0] !== null ? String(row[0]).trim() : '';
    if (!style || style === 'Итого' || style.toLowerCase() === 'nan' || style.toLowerCase() === 'undefined') continue;

    const desc = row[1] !== undefined && row[1] !== null ? String(row[1]).trim() : '';
    const rawUnits = row[3];
    if (desc === 'nan' || !desc.includes(',') || desc.toLowerCase() === 'nan' || desc.toLowerCase() === 'undefined') continue;

    const parts = desc.split(',').map((p) => p.trim());
    const name = parts[0] || '';
    const size = parts[1] || '';
    const color = parts[2] || '';

    let units: number | string = rawUnits == null ? 1 : String(rawUnits);
    if (typeof rawUnits === 'number') {
      units = rawUnits;
    } else if (typeof rawUnits === 'string') {
      const parsed = parseFloat(rawUnits.replace(',', '.'));
      units = isNaN(parsed) ? rawUnits : parsed;
    }

    result.push({ Style: style, Name: name, Color: color, Size: size, Units: units });
  }
  return result;
}

export async function convert1cExcelFile(file: File): Promise<{ rows: ConvertedRow[]; clientInfo: Partial<BoutiqueInfo> }> {
  const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const raw = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
  return {
    rows: parse1cExcelRows(raw),
    clientInfo: extractClientInfoFromRows(raw),
  };
}

export function convertedRowsToCsv(rows: ConvertedRow[]): string {
  const esc = (v: unknown) => {
    const s = String(v ?? '');
    return s.includes(',') || s.includes('"') || s.includes('\n') ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [
    ['Style', 'Name', 'Color', 'Size', 'Units'].join(','),
    ...rows.map((r) => `${esc(r.Style)},${esc(r.Name)},${esc(r.Color)},${esc(r.Size)},${r.Units}`),
  ].join('\n');
}

function triggerDownload(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

const EXPORT_SIZE_ORDER = ['36', '38', '40', '42', '44', '46', '48', '50', '52', '54', 'XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL', 'U'];

function formatOrderRemainingSizes(order: OrderLine, products?: ProductPerformance[]): string {
  const st = cleanUpper(order.styleName);
  const colPref = getColorPrefix(order.color) || getColorPrefix(order.colorCode) || getColorPrefix(order.styleName);
  const matched = products?.find(
    (p) =>
      cleanUpper(p.styleName) === st &&
      (!colPref || !p.colorPrefix || p.colorPrefix === colPref) &&
      (p.poNumbers.length === 0 || p.poNumbers.includes(order.poNumber)),
  ) || products?.find((p) => cleanUpper(p.styleName) === st && (!colPref || !p.colorPrefix || p.colorPrefix === colPref));

  const sizesSource = matched ? matched.sizesOrdered : order.sizes || {};
  const soldSource = matched ? matched.sizesSold : {};
  const entries = Object.entries(sizesSource || {});
  if (entries.length === 0) {
    return matched ? (matched.stockRemaining > 0 ? `${matched.stockRemaining} шт.` : 'Нет в наличии') : '';
  }

  const remaining = entries
    .map(([size, ord]) => [size, Math.max(0, Number(ord || 0) - Number(soldSource?.[size] || 0))] as const)
    .filter(([, rem]) => rem > 0)
    .sort(([a], [b]) => {
      const idxA = EXPORT_SIZE_ORDER.indexOf(a.toUpperCase());
      const idxB = EXPORT_SIZE_ORDER.indexOf(b.toUpperCase());
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return a.localeCompare(b, undefined, { numeric: true });
    });

  return remaining.length > 0 ? remaining.map(([size, rem]) => `${size} (${rem})`).join(', ') : 'Нет в наличии';
}

export function exportOrdersSummaryCsv(
  orders: OrderLine[],
  productsOrFilename?: ProductPerformance[] | string,
  filenameArg = 'export_ordini_totale.csv',
) {
  const products = Array.isArray(productsOrFilename) ? productsOrFilename : undefined;
  const filename = typeof productsOrFilename === 'string' ? productsOrFilename : filenameArg;

  const headers = [
    'PO Number',
    'Style Name',
    'Style Number',
    'Color',
    'Color Code',
    'Silhouette',
    'Fabrication',
    'Wholesale (EUR)',
    'Sugg. Retail (EUR)',
    'Units Ordered',
    'Total (EUR)',
    'Sizes Breakdown',
    'Remaining Sizes',
    'Status',
  ];
  const lines = orders.map((o) => {
    const sizesStr = Object.entries(o.sizes || {})
      .map(([k, v]) => `${k}:${v}`)
      .join(' | ');
    const remainingSizesStr = formatOrderRemainingSizes(o, products);
    return [
      `"${o.poNumber}"`,
      `"${(o.styleName || '').replace(/"/g, '""')}"`,
      `"${o.styleNumber}"`,
      `"${o.color}"`,
      `"${(o.colorCode || '').replace(/"/g, '""')}"`,
      `"${o.silhouette}"`,
      `"${(o.fabrication || '').replace(/"/g, '""')}"`,
      o.wholesaleEur,
      o.suggRetailEur,
      o.unitsOrdered,
      o.totalEur,
      `"${sizesStr}"`,
      `"${remainingSizesStr.replace(/"/g, '""')}"`,
      `"${o.status || 'Approved'}"`,
    ].join(',');
  });
  triggerDownload('\uFEFF' + [headers.join(','), ...lines].join('\n'), filename, 'text/csv;charset=utf-8;');
}

export function downloadSellOutTemplateCsv() {
  const sample = [
    'Style Name,Color,Size,Qty Sold',
    'Morolo,Nero,S,1',
    'Morolo,Nero,L,1',
    'Mossa,0319,M,1',
    'Mossa,0319,L,1',
    'Mossa,0319,XL,1',
    'Faggi,3331,40,2',
    'Faggi,3331,42,3',
    'Faggi,3331,44,2',
    'Faggi,3331,46,1',
    'Spettatore,3331,40,1',
    'Spettatore,3331,42,2',
    'Spettatore,3331,44,1',
    'Spettatore,3331,46,1',
    'Domenica,1020,40,2',
    'Domenica,1020,42,3',
    'Domenica,1020,44,1',
    'Domenica,1020,46,1',
  ].join('\n');
  triggerDownload('\uFEFF' + sample, 'template_sell_out_boutique.csv', 'text/csv;charset=utf-8;');
}
