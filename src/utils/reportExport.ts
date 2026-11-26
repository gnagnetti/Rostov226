import type { BoutiqueInfo, ProductPerformance } from '../types/merchandising';

export function resolveProxiedImageUrl(src: string): string {
  if (!src) return '/assets/training/caprese_b_hero.png';
  try {
    const parsed = new URL(src, window.location.href);
    if (parsed.origin === window.location.origin) return parsed.toString();
    return `/api/image-proxy?url=${encodeURIComponent(parsed.toString())}`;
  } catch {
    return '/assets/training/caprese_b_hero.png';
  }
}

async function loadImageForCanvas(
  src: string,
  styleName: string,
): Promise<{ data: string; image: HTMLImageElement }> {
  const tryLoad = (url: string): Promise<HTMLImageElement> =>
    new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`Failed to load ${url}`));
      img.src = url;
    });

  let loadedImg: HTMLImageElement;
  try {
    loadedImg = await tryLoad(resolveProxiedImageUrl(src));
  } catch {
    try {
      loadedImg = await tryLoad('/assets/training/caprese_b_hero.png');
    } catch {
      const fallbackCanvas = document.createElement('canvas');
      fallbackCanvas.width = 240;
      fallbackCanvas.height = 320;
      const fctx = fallbackCanvas.getContext('2d')!;
      fctx.fillStyle = '#f5f5f4';
      fctx.fillRect(0, 0, 240, 320);
      fctx.fillStyle = '#78716c';
      fctx.font = 'bold 18px Georgia';
      fctx.textAlign = 'center';
      fctx.fillText(styleName.slice(0, 14), 120, 165);
      const dataUrl = fallbackCanvas.toDataURL('image/png');
      const fallbackImg = await tryLoad(dataUrl);
      return { data: dataUrl, image: fallbackImg };
    }
  }

  const canvas = document.createElement('canvas');
  const scale = Math.min(1, 400 / Math.max(loadedImg.naturalWidth || 240, loadedImg.naturalHeight || 320));
  canvas.width = Math.max(1, Math.round((loadedImg.naturalWidth || 240) * scale));
  canvas.height = Math.max(1, Math.round((loadedImg.naturalHeight || 320) * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  ctx.drawImage(loadedImg, 0, 0, canvas.width, canvas.height);
  return { data: canvas.toDataURL('image/png'), image: loadedImg };
}

const SIZE_ORDER = ['36', '38', '40', '42', '44', '46', '48', '50', '52', '54', 'XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL', 'U'];

export function formatRemainingSizes(product: Pick<ProductPerformance, 'sizesOrdered' | 'sizesSold' | 'stockRemaining'>): string {
  const orderedEntries = Object.entries(product.sizesOrdered || {});
  if (orderedEntries.length === 0) {
    return product.stockRemaining > 0 ? `${product.stockRemaining} шт.` : 'Нет в наличии';
  }

  const remaining = orderedEntries
    .map(([size, ord]) => {
      const sold = product.sizesSold?.[size] || 0;
      return [size, Math.max(0, Number(ord || 0) - Number(sold || 0))] as const;
    })
    .filter(([, rem]) => rem > 0)
    .sort(([a], [b]) => {
      const idxA = SIZE_ORDER.indexOf(a.toUpperCase());
      const idxB = SIZE_ORDER.indexOf(b.toUpperCase());
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return a.localeCompare(b, undefined, { numeric: true });
    });

  if (remaining.length === 0) {
    return 'Нет в наличии';
  }

  return remaining.map(([size, rem]) => `${size} (${rem})`).join(', ');
}

export async function exportReport(
  products: ProductPerformance[],
  boutiqueInfo: BoutiqueInfo,
  format: 'xlsx' | 'csv' | 'pdf',
  onProgress: (pct: number) => void,
): Promise<{ blob: Blob; filename: string }> {
  const baseName = `Luisa_Spagnoli_report_${new Date().toISOString().slice(0, 10)}`;

  if (format === 'csv') {
    onProgress(50);
    const headers = [
      'Модель',
      'Артикул',
      'Цвет',
      'Категория',
      'Заказано',
      'Продано',
      'Остаток',
      'Размеры в остатке',
      'Продано, %',
      'Опт, EUR',
      'Розница, EUR',
      'Выручка, EUR',
    ];
    const esc = (v: unknown) => {
      const s = String(v ?? '');
      return s.includes(',') || s.includes('"') || s.includes('\n') ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const rows = products.map((p) =>
      [
        esc(p.styleName),
        esc(p.styleNumber ? `#${p.styleNumber}` : ''),
        esc(p.colorCode || p.color),
        esc(p.silhouette),
        p.unitsOrdered,
        p.unitsSold,
        p.stockRemaining,
        esc(formatRemainingSizes(p)),
        `${p.sellOutPct.toFixed(1)}%`,
        p.wholesaleEur,
        p.suggRetailEur,
        p.realizedRevenueEur,
      ].join(','),
    );
    const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    onProgress(100);
    return {
      blob: new Blob([csvContent], { type: 'text/csv;charset=utf-8;' }),
      filename: `${baseName}.csv`,
    };
  }

  const images: Array<{ data: string; image: HTMLImageElement }> = [];
  for (let i = 0; i < products.length; i += 8) {
    const batch = await Promise.all(
      products.slice(i, i + 8).map((p) => loadImageForCanvas(p.image, p.styleName)),
    );
    images.push(...batch);
    onProgress(Math.round((images.length / Math.max(1, products.length)) * 90));
  }

  if (format === 'xlsx') {
    const { Workbook } = await import('exceljs');
    const wb = new Workbook();
    wb.creator = 'Luisa Spagnoli';
    const ws = wb.addWorksheet('Отчёт', { views: [{ state: 'frozen', ySplit: 4 }] });

    ws.columns = [
      { width: 18 },
      { width: 30 },
      { width: 24 },
      { width: 20 },
      { width: 14 },
      { width: 14 },
      { width: 14 },
      { width: 28 },
      { width: 16 },
      { width: 16 },
      { width: 16 },
      { width: 17 },
    ];

    ws.addRow(['LUISA SPAGNOLI — Отчёт о продажах']);
    ws.mergeCells('A1:L1');
    ws.getRow(1).font = { bold: true, size: 18 };
    ws.addRow([boutiqueInfo.name || boutiqueInfo.location, boutiqueInfo.customerId, new Date().toLocaleDateString('it-IT')]);
    ws.addRow([
      'Моделей',
      products.length,
      'Заказано',
      products.reduce((s, p) => s + p.unitsOrdered, 0),
      'Продано',
      products.reduce((s, p) => s + p.unitsSold, 0),
    ]);
    ws.addRow([
      'Фото',
      'Модель / артикул',
      'Цвет',
      'Категория',
      'Заказано',
      'Продано',
      'Остаток',
      'Размеры в остатке',
      'Продано, %',
      'Опт, EUR',
      'Розница, EUR',
      'Выручка, EUR',
    ]);
    ws.getRow(4).font = { bold: true };
    ws.autoFilter = 'A4:L4';

    products.forEach((p, idx) => {
      const row = ws.addRow([
        '',
        `${p.styleName}\n#${p.styleNumber}`,
        p.colorCode || p.color,
        p.silhouette,
        p.unitsOrdered,
        p.unitsSold,
        p.stockRemaining,
        formatRemainingSizes(p),
        p.sellOutPct / 100,
        p.wholesaleEur,
        p.suggRetailEur,
        p.realizedRevenueEur,
      ]);
      row.height = 96;
      row.alignment = { vertical: 'middle', wrapText: true };
      row.getCell(9).numFmt = '0.0%';
      [10, 11, 12].forEach((c) => {
        row.getCell(c).numFmt = '€#,##0.00';
      });
      const img = images[idx];
      if (img) {
        const imgId = wb.addImage({ base64: img.data, extension: 'png' });
        ws.addImage(imgId, {
          tl: { col: 0.2, row: row.number - 0.9 },
          ext: { width: 80, height: 112 },
          editAs: 'oneCell',
        });
      }
    });

    ws.pageSetup = {
      orientation: 'landscape',
      paperSize: 9,
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      printTitlesRow: '1:4',
    };

    const buffer = await wb.xlsx.writeBuffer();
    onProgress(100);
    return {
      blob: new Blob([new Uint8Array(buffer)], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }),
      filename: `${baseName}.xlsx`,
    };
  }

  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const canvas = document.createElement('canvas');
  canvas.width = 1684;
  canvas.height = 1190;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  const drawWrapped = (text: string, x: number, y: number, maxW: number, maxLines = 2) => {
    const words = String(text).split(/\s+/);
    let line = '';
    let row = 0;
    for (const w of words) {
      if (ctx.measureText(`${line} ${w}`).width > maxW && line) {
        ctx.fillText(line, x, y + row * 25, maxW);
        row++;
        line = '';
        if (row >= maxLines) return;
      }
      line += `${line ? ' ' : ''}${w}`;
    }
    ctx.fillText(line, x, y + row * 25, maxW);
  };

  for (let start = 0; start < products.length; start += 8) {
    ctx.fillStyle = '#fcfbf9';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#1c1917';
    ctx.font = 'bold 38px Georgia';
    drawWrapped('LUISA SPAGNOLI', 50, 60, 1100);

    ctx.font = '22px Arial';
    drawWrapped(`${boutiqueInfo.name || boutiqueInfo.location} · ${new Date().toLocaleDateString('it-IT')}`, 50, 98, 1550, 1);
    drawWrapped(
      `Моделей: ${products.length}   ·   Заказано: ${products.reduce((s, p) => s + p.unitsOrdered, 0)}   ·   Продано: ${products.reduce((s, p) => s + p.unitsSold, 0)}`,
      50,
      135,
      1550,
      1,
    );

    ctx.fillStyle = '#f5f5f4';
    ctx.fillRect(50, 160, 1584, 52);

    ctx.fillStyle = '#1c1917';
    ctx.font = 'bold 19px Arial';
    const colsX = [65, 190, 480, 730, 945, 1055, 1165, 1275, 1420];
    ['Фото', 'Модель / артикул', 'Цвет', 'Категория', 'Заказано', 'Продано', 'Остаток', 'Продано, %', 'Цены / выручка €'].forEach(
      (label, idx) => drawWrapped(label, colsX[idx] ?? 65, 192, idx === 8 ? 200 : 210, 1),
    );

    products.slice(start, start + 8).forEach((p, idx) => {
      const y = 215 + idx * 110;
      ctx.strokeStyle = '#e7e5e4';
      ctx.beginPath();
      ctx.moveTo(50, y + 108);
      ctx.lineTo(1634, y + 108);
      ctx.stroke();

      const img = images[start + idx];
      if (img) {
        const scale = Math.min(90 / (img.image.naturalWidth || 90), 100 / (img.image.naturalHeight || 100));
        ctx.drawImage(img.image, 65, y + 4, (img.image.naturalWidth || 90) * scale, (img.image.naturalHeight || 100) * scale);
      }

      ctx.fillStyle = '#1c1917';
      ctx.font = '22px Arial';
      drawWrapped(p.styleName, 190, y + 35, 275);
      drawWrapped(`#${p.styleNumber}`, 190, y + 86, 275, 1);
      drawWrapped(p.colorCode || p.color, 480, y + 35, 230, 3);
      drawWrapped(p.silhouette, 730, y + 35, 190, 2);

      [p.unitsOrdered, p.unitsSold, p.stockRemaining, `${p.sellOutPct.toFixed(1)}%`].forEach((val, ci) =>
        drawWrapped(String(val), colsX[ci + 4] ?? 945, y + 50, 100, 1),
      );

      ctx.font = '20px Arial';
      drawWrapped(`Опт: ${p.wholesaleEur}`, 1420, y + 28, 200, 1);
      drawWrapped(`Розница: ${p.suggRetailEur}`, 1420, y + 57, 200, 1);
      drawWrapped(`Выручка: ${p.realizedRevenueEur}`, 1420, y + 86, 200, 1);
    });

    ctx.font = '18px Arial';
    drawWrapped(`${start / 8 + 1} / ${Math.ceil(products.length / 8)}`, 1510, 1150, 110, 1);

    if (start > 0) doc.addPage();
    doc.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 297, 210);
  }

  onProgress(100);
  return { blob: doc.output('blob'), filename: `${baseName}.pdf` };
}

export function saveReport(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
