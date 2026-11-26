import { Download, Package, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { OrderLine, ProductPerformance } from '../types/merchandising';
import { findCollectionModel, loadCollectionCatalog } from '../utils/collectionDescriptions';
import { resolveProxiedImageUrl } from '../utils/reportExport';
import { ProductImage } from './ProductImage';
import { TrainingCard } from './TrainingCard';

interface ProductDetailModalProps {
  product: ProductPerformance | null;
  products?: ProductPerformance[];
  orders?: OrderLine[];
  onClose: () => void;
}

export function ProductDetailModal({
  product,
  products = [],
  orders = [],
  onClose,
}: ProductDetailModalProps) {
  const [description, setDescription] = useState('');
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');
  const modalBodyRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!product) return;
    setExportError('');
    loadCollectionCatalog()
      .then((catalog) => {
        const match = findCollectionModel(catalog, product.styleName);
        setDescription(match?.description || '');
      })
      .catch(() => setDescription(''));
  }, [product?.styleName]);

  if (!product) return null;

  const markup =
    product.wholesaleEur > 0 ? (product.suggRetailEur / product.wholesaleEur).toFixed(2) : '2.60';
  const isBestseller = product.sellOutPct >= 70;
  const isSoldOut = product.stockRemaining === 0;

  const consistencyIssues = [
    product.unitsOrdered < 0 || product.unitsSold < 0 ? 'Обнаружены отрицательные значения.' : '',
    product.unitsSold > product.unitsOrdered ? 'Продажи превышают объем поставки.' : '',
    product.unitsOrdered - product.unitsSold === product.stockRemaining
      ? ''
      : 'Остаток не равен разнице между поставкой и продажами.',
  ].filter(Boolean);

  const handleDownloadPdf = async () => {
    if (!modalBodyRef.current || exporting) return;
    setExporting(true);
    setExportError('');

    const el = modalBodyRef.current;
    const prevMaxH = el.style.maxHeight;
    const prevOverflow = el.style.overflow;
    el.style.maxHeight = 'none';
    el.style.overflow = 'visible';

    const actionEls = Array.from(el.querySelectorAll<HTMLElement>('.modal-action-buttons'));
    const prevDisplays = actionEls.map((a) => a.style.display);
    actionEls.forEach((a) => {
      a.style.display = 'none';
    });

    const closeBtn = el.querySelector<HTMLElement>('[aria-label="Закрыть окно"]');
    const prevCloseDisplay = closeBtn?.style.display ?? '';
    if (closeBtn) closeBtn.style.display = 'none';

    try {
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')]);
      const canvas = await html2canvas(el, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
        onclone: (_doc, cloned) => {
          cloned.querySelectorAll('img').forEach((img) => {
            img.src = resolveProxiedImageUrl(img.currentSrc || img.src);
          });
        },
      });

      const imgData = canvas.toDataURL('image/jpeg', 0.9);
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const drawW = pageW - 16;
      const drawH = (canvas.height * drawW) / canvas.width;
      const maxH = pageH - 16;

      if (drawH <= maxH) {
        pdf.addImage(imgData, 'JPEG', 8, 8, drawW, drawH);
      } else {
        let yOffset = 0;
        let remaining = drawH;
        pdf.addImage(imgData, 'JPEG', 8, 8, drawW, drawH);
        remaining -= maxH;
        while (remaining > 0) {
          yOffset -= maxH;
          pdf.addPage();
          pdf.addImage(imgData, 'JPEG', 8, 8 + yOffset, drawW, drawH);
          remaining -= maxH;
        }
      }

      pdf.save(`${product.styleName.replace(/[^\p{L}\p{N}-]+/gu, '_')}_карточка.pdf`);
    } catch (e) {
      console.error('PDF export failed:', e);
      setExportError('Не удалось сформировать PDF карточки. Попробуйте ещё раз.');
    } finally {
      actionEls.forEach((a, i) => {
        a.style.display = prevDisplays[i];
      });
      if (closeBtn) closeBtn.style.display = prevCloseDisplay;
      el.style.maxHeight = prevMaxH;
      el.style.overflow = prevOverflow;
      setExporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/70 p-3 sm:p-6 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        ref={modalBodyRef}
        className="relative max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-2xl bg-white shadow-2xl p-6 sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрыть окно"
          title="Закрыть окно"
          className="absolute right-5 top-5 z-20 rounded-full bg-stone-100 p-2.5 text-stone-500 hover:bg-stone-200 hover:text-stone-900 transition shadow-2xs cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
          <div className="relative aspect-[3/4] overflow-hidden rounded-xl bg-stone-100 md:aspect-auto md:h-full min-h-[420px]">
            <ProductImage
              src={product.image}
              alt={product.styleName}
              className="h-full w-full object-cover object-top"
              fallbackClassName="h-full w-full min-h-[420px]"
            />
            <div className="absolute bottom-4 left-4 right-4 rounded-lg bg-stone-900/85 p-3.5 text-white backdrop-blur-xs">
              <div className="flex items-center justify-between text-xs">
                <span className="uppercase tracking-widest text-stone-300">Линейка</span>
                <span className="font-medium text-amber-200">{product.linesheet}</span>
              </div>
              <div className="mt-1 text-xs text-stone-300 truncate">
                {product.fabrication || 'Высокая мода Luisa Spagnoli · Сделано в Италии'}
              </div>
            </div>
          </div>

          <div className="flex flex-col">
            <div>
              <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-amber-900 font-medium">
                <span>{product.silhouette}</span>
                {product.styleNumber && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">Модель №{product.styleNumber}</span>
                  </>
                )}
              </div>
              <h2 className="mt-1 font-serif-luxury text-3xl sm:text-4xl font-bold tracking-wide text-stone-900">
                {product.styleName}
              </h2>
              <div className="mt-1 text-sm text-stone-600 font-sans-clean">
                {product.colorCode || product.color}
                {product.colorPrefix && (
                  <span className="ml-2 font-mono text-xs text-stone-400">
                    (Код цвета: {product.colorPrefix})
                  </span>
                )}
              </div>
            </div>

            <div className="mt-5 rounded-xl border border-stone-200 bg-stone-50/80 p-4 tabular-nums">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-xs uppercase tracking-wider text-stone-500 font-medium">
                    Показатели продаж
                  </span>
                  <div className="text-[10px] text-stone-400 font-mono">
                    Формула: (Продано ÷ Заказано) × 100
                  </div>
                </div>
                <span
                  className={`font-serif-luxury text-2xl font-bold ${
                    isSoldOut ? 'text-rose-800' : isBestseller ? 'text-emerald-800' : 'text-stone-800'
                  }`}
                >
                  {isSoldOut ? 'Распродано' : `${product.sellOutPct.toFixed(1)}%`}
                </span>
              </div>

              <div className="mt-2.5 h-2 w-full bg-stone-200 rounded-full overflow-hidden">
                <div
                  className={`h-full ${isBestseller ? 'bg-emerald-600' : 'bg-stone-800'}`}
                  style={{ width: `${Math.min(100, product.sellOutPct)}%` }}
                />
              </div>

              <div className="mt-3 rounded-lg bg-white border border-stone-200 p-2.5 text-xs font-mono text-stone-700 flex flex-wrap items-center justify-between gap-1">
                <span className="text-stone-500 font-sans-clean text-[11px]">Итого по модели:</span>
                <span className="font-semibold text-emerald-900">
                  Продано: {product.unitsSold} шт. · Заказано: {product.unitsOrdered} шт.
                </span>
              </div>

              <div className="mt-3 flex items-center justify-between text-xs text-stone-600">
                <span>
                  Продано: <strong className="text-stone-900">{product.unitsSold}</strong> шт.
                </span>
                <span>
                  Заказано: <strong className="text-stone-900">{product.unitsOrdered}</strong> шт.
                </span>
                <span>
                  Остаток: <strong className="text-stone-900">{product.stockRemaining}</strong> шт.
                </span>
              </div>
            </div>

            <div
              className={`mt-2 rounded-lg px-3 py-2 text-xs ${
                consistencyIssues.length
                  ? 'border border-rose-200 bg-rose-50 text-rose-800'
                  : 'border border-emerald-200 bg-emerald-50 text-emerald-800'
              }`}
            >
              {consistencyIssues.length
                ? `Проверка данных: ${consistencyIssues.join(' ')}`
                : 'Проверка данных: поставка, продажи и остаток согласованы.'}
            </div>

            {description && (
              <div className="mt-4 rounded-lg border border-stone-200 bg-white p-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500">Описание модели</h3>
                <p className="mt-2 text-sm leading-relaxed text-stone-700 whitespace-pre-line">{description}</p>
              </div>
            )}

            <div className="mt-5">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                Распределение по размерам
              </h4>
              <div className="mt-2.5 grid grid-cols-4 gap-2 text-center text-xs tabular-nums">
                {Object.entries(product.sizesOrdered).map(([sz, ord]) => {
                  const sold = product.sizesSold[sz] || 0;
                  const rem = ord - sold;
                  const empty = rem <= 0;
                  return (
                    <div
                      key={sz}
                      className={`rounded-lg border p-2 ${
                        empty
                          ? 'border-rose-200 bg-rose-50/70 text-rose-900'
                          : sold > 0
                            ? 'border-emerald-200 bg-emerald-50/50 text-emerald-950'
                            : 'border-stone-200 bg-white text-stone-700'
                      }`}
                    >
                      <span className="block font-mono font-bold text-xs">Размер {sz}</span>
                      <span className="block mt-1 text-[11px]">
                        Продано: <strong>{sold}</strong>/{ord}
                      </span>
                      <span className="block text-[10px] text-stone-400">
                        {empty ? 'Нет в наличии' : `Осталось: ${rem}`}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="mt-5 border-t border-stone-100 pt-4">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                Финансовые показатели (EUR)
              </h4>
              <div className="mt-2.5 grid grid-cols-3 gap-2.5 text-xs tabular-nums">
                <div className="rounded-lg border border-stone-200 p-2.5 bg-stone-50/50">
                  <span className="block text-stone-400 text-[10px] uppercase">Оптовая цена</span>
                  <span className="font-semibold text-stone-900 text-sm">€{product.wholesaleEur}</span>
                  <span className="block text-[10px] text-stone-400">Прайс-лист JOOR</span>
                </div>
                <div className="rounded-lg border border-stone-200 p-2.5 bg-stone-50/50">
                  <span className="block text-stone-400 text-[10px] uppercase">Розничная цена</span>
                  <span className="font-semibold text-stone-900 text-sm">€{product.suggRetailEur}</span>
                  <span className="block text-[10px] text-emerald-800 font-medium">Наценка {markup}×</span>
                </div>
                <div className="rounded-lg border border-stone-200 p-2.5 bg-stone-50/50">
                  <span className="block text-stone-400 text-[10px] uppercase">Фактическая выручка</span>
                  <span className="font-semibold text-stone-900 text-sm">
                    €{product.realizedRevenueEur.toLocaleString('it-IT')}
                  </span>
                  <span className="block text-[10px] text-stone-400">
                    из €{product.totalRetailEur.toLocaleString('it-IT')} max
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-4 border-t border-stone-100 pt-3 flex items-center justify-between text-xs text-stone-500">
              <div className="flex items-center gap-1.5">
                <Package className="h-4 w-4 text-stone-400" />
                <span>Заказ: {product.poNumbers.join(', ')}</span>
              </div>
              <div>
                {isSoldOut ? (
                  <span className="text-rose-700 font-medium">Рекомендуется дозаказ</span>
                ) : isBestseller ? (
                  <span className="text-emerald-800 font-medium">Лидер продаж сезона</span>
                ) : (
                  <span className="text-stone-500">Регулярный сток бутика</span>
                )}
              </div>
            </div>
          </div>
        </div>

        <TrainingCard
          modelName={product.styleName}
          modelNumber={product.styleNumber}
          image={product.image}
          silhouette={product.silhouette}
          colorName={product.colorCode || product.color}
          fabrication={product.fabrication}
          products={products}
          orders={orders}
        />

        {exportError && (
          <p role="alert" data-html2canvas-ignore="true" className="mt-4 text-sm text-rose-800">
            {exportError}
          </p>
        )}

        <div className="modal-action-buttons mt-8 flex justify-end gap-2 border-t border-stone-200 pt-5">
          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={exporting}
            className="inline-flex items-center gap-2 rounded-lg border border-stone-300 bg-white px-4 py-2.5 text-sm font-medium text-stone-800 hover:bg-stone-50 transition disabled:opacity-60 cursor-pointer"
          >
            <Download className="h-4 w-4" />
            {exporting ? 'Формирование PDF…' : 'Скачать карточку'}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-2 rounded-lg bg-stone-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-stone-700 transition cursor-pointer"
          >
            <X className="h-4 w-4" />
            Закрыть окно
          </button>
        </div>
      </div>
    </div>
  );
}
