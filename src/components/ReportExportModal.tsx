import { Download, FileSpreadsheet, FileText, Loader2, X } from 'lucide-react';
import { useState } from 'react';
import type { BoutiqueInfo, ProductPerformance } from '../types/merchandising';
import { exportReport, saveReport } from '../utils/reportExport';

interface ReportExportModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  products: ProductPerformance[];
  boutiqueInfo: BoutiqueInfo;
}

export function ReportExportModal({
  open,
  onOpenChange,
  products,
  boutiqueInfo,
}: ReportExportModalProps) {
  const [format, setFormat] = useState<'xlsx' | 'csv' | 'pdf'>('xlsx');
  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [readyFile, setReadyFile] = useState<{ blob: Blob; filename: string } | null>(null);

  if (!open) return null;

  const close = () => {
    if (exporting) return;
    setReadyFile(null);
    setErrorMsg('');
    onOpenChange(false);
  };

  const handleAction = async () => {
    if (readyFile) {
      saveReport(readyFile.blob, readyFile.filename);
      setReadyFile(null);
      onOpenChange(false);
      return;
    }

    setExporting(true);
    setErrorMsg('');
    setProgress(0);
    try {
      const result = await exportReport(products, boutiqueInfo, format, setProgress);
      setReadyFile(result);
      saveReport(result.blob, result.filename);
    } catch (err) {
      console.error('Report export failed', err);
      setErrorMsg(err instanceof Error ? err.message : 'Не удалось сформировать отчёт. Попробуйте ещё раз.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/60 p-4 backdrop-blur-xs"
      onClick={close}
    >
      <div
        className="relative w-full max-w-md rounded-xl bg-white p-6 shadow-2xl font-sans-clean"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={close}
          disabled={exporting}
          aria-label="Закрыть"
          className="absolute right-4 top-4 rounded-full bg-stone-100 p-2 text-stone-500 hover:bg-stone-200 transition cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        <div>
          <h2 className="font-serif-luxury text-2xl font-semibold text-stone-900">Скачать отчёт</h2>
          <p className="mt-1 text-xs text-stone-500 tabular-nums">
            Формат отчёта · {products.length} моделей
          </p>
        </div>

        <div role="radiogroup" aria-label="Формат отчёта" className="mt-5 grid grid-cols-3 gap-2.5">
          {(['xlsx', 'csv', 'pdf'] as const).map((fmt) => {
            const active = format === fmt;
            return (
              <button
                key={fmt}
                type="button"
                role="radio"
                aria-checked={active}
                disabled={exporting}
                onClick={() => {
                  setFormat(fmt);
                  setReadyFile(null);
                  setErrorMsg('');
                }}
                className={`flex h-20 flex-col items-center justify-center gap-2 rounded-lg border text-xs font-medium transition cursor-pointer ${
                  active
                    ? 'border-stone-900 bg-stone-900 text-white shadow-xs'
                    : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
                }`}
              >
                {fmt === 'pdf' ? <FileText className="h-5 w-5" /> : <FileSpreadsheet className="h-5 w-5" />}
                <span>{fmt === 'xlsx' ? 'Excel (.xlsx)' : fmt === 'csv' ? 'CSV (.csv)' : 'PDF (.pdf)'}</span>
              </button>
            );
          })}
        </div>

        {errorMsg && (
          <p role="alert" className="mt-4 text-xs text-rose-700">
            {errorMsg}
          </p>
        )}

        <button
          type="button"
          onClick={handleAction}
          disabled={exporting || products.length === 0}
          className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-stone-900 px-4 py-2.5 text-xs font-semibold text-white shadow hover:bg-stone-800 transition disabled:opacity-50 cursor-pointer"
        >
          {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
          <span>
            {exporting
              ? `Формирование отчёта… ${progress}%`
              : readyFile
                ? 'Скачать готовый файл'
                : 'Скачать'}
          </span>
        </button>
      </div>
    </div>
  );
}
