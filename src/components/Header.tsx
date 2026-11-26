import { FileSpreadsheet, RotateCcw, Terminal, Upload } from 'lucide-react';
import type { BoutiqueInfo, OrderLine, ProductPerformance } from '../types/merchandising';
import { exportOrdersSummaryCsv } from '../utils/excelParser';

interface HeaderProps {
  boutiqueInfo: BoutiqueInfo;
  orders: OrderLine[];
  products?: ProductPerformance[];
  onOpenUpload: () => void;
  onOpenConverter: () => void;
  onResetData: () => void;
  dataSourceLabel: string;
}

export function Header({
  boutiqueInfo,
  orders,
  products,
  onOpenUpload,
  onOpenConverter,
  onResetData,
  dataSourceLabel,
}: HeaderProps) {
  return (
    <header className="border-b border-stone-200 bg-[#fdfcfb] px-4 py-5 sm:px-8">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-serif-luxury text-2xl tracking-wider uppercase text-stone-900 sm:text-3xl font-medium whitespace-nowrap">
              Luisa Spagnoli
            </h1>
            <span className="text-stone-300 font-light text-xl" aria-hidden="true">|</span>
            <span className="text-xs uppercase tracking-widest text-amber-900/80 font-medium">
              Аналитика продаж и мерчандайзинга
            </span>
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-500 font-sans-clean">
            <span
              className="inline-flex items-center gap-1.5 font-semibold text-stone-900 bg-amber-50/80 border border-amber-200/80 px-2 py-0.5 rounded shadow-2xs"
              title={boutiqueInfo.clientLines ? boutiqueInfo.clientLines.join('\n') : boutiqueInfo.name || boutiqueInfo.location}
            >
              <span className="text-[10px] uppercase tracking-wider text-amber-900 font-bold">Клиент:</span>
              <span>{boutiqueInfo.name || boutiqueInfo.location}</span>
            </span>

            {boutiqueInfo.address && (
              <>
                <span aria-hidden="true" className="text-stone-300">·</span>
                <span className="text-stone-600" title={boutiqueInfo.clientLines?.join('\n')}>
                  {boutiqueInfo.address}
                </span>
              </>
            )}

            {boutiqueInfo.representative && (
              <>
                <span aria-hidden="true" className="text-stone-300">·</span>
                <span>Rep: {boutiqueInfo.representative}</span>
              </>
            )}

            {boutiqueInfo.customerId && (
              <>
                <span aria-hidden="true" className="text-stone-300">·</span>
                <span className="text-stone-600 font-mono tabular-nums">Cust ID: {boutiqueInfo.customerId}</span>
              </>
            )}

            <span aria-hidden="true" className="text-stone-300">·</span>
            <span className="inline-flex items-center gap-1 font-mono text-[11px] text-amber-950 bg-amber-50/80 border border-amber-200/80 px-2 py-0.5 rounded">
              Формула: (Продано ÷ Заказано) × 100
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="hidden sm:flex items-center gap-1.5 text-xs text-stone-500 pr-2 border-r border-stone-200 max-w-xs truncate">
            <span className="truncate" title={dataSourceLabel}>{dataSourceLabel}</span>
          </div>

          <button
            type="button"
            onClick={onOpenUpload}
            className="inline-flex items-center gap-1.5 rounded border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 shadow-xs transition hover:bg-stone-50 hover:border-stone-400 active:scale-95 whitespace-nowrap shrink-0 cursor-pointer"
            title="Загрузить файлы Excel или CSV (заказы, фотографии, продажи)"
          >
            <Upload className="h-3.5 w-3.5 text-stone-600" />
            <span>Загрузить Excel / CSV</span>
          </button>

          <button
            type="button"
            onClick={() => exportOrdersSummaryCsv(orders, products)}
            disabled={orders.length === 0}
            className="inline-flex items-center gap-1.5 rounded border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 shadow-xs transition hover:bg-stone-50 hover:text-stone-900 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
            title="Экспортировать сводный CSV заказов по нескольким PO"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-stone-500" />
            <span className="hidden sm:inline">Заказы CSV</span>
          </button>

          <button
            type="button"
            onClick={onOpenConverter}
            className="inline-flex items-center gap-1.5 rounded border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 shadow-xs transition hover:bg-stone-50 hover:text-stone-900 whitespace-nowrap shrink-0 cursor-pointer"
            title="Конвертер данных (сценарий Python)"
          >
            <Terminal className="h-3.5 w-3.5 text-amber-800" />
            <span>Конвертер данных</span>
          </button>

          <button
            type="button"
            onClick={onResetData}
            className="inline-flex items-center p-1.5 rounded border border-stone-200 text-stone-400 hover:text-stone-700 hover:border-stone-300 transition shrink-0 cursor-pointer"
            title="Сбросить данные бутика"
            aria-label="Сбросить данные бутика"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
}
