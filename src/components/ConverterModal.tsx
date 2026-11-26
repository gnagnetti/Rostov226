import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  FileSpreadsheet,
  Layers,
  Sparkles,
  Terminal,
  X,
} from 'lucide-react';
import { useState } from 'react';
import type { BoutiqueInfo, ConvertedRow } from '../types/merchandising';
import { convert1cExcelFile, convertedRowsToCsv } from '../utils/excelParser';

interface ConverterModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyConvertedData?: (rows: ConvertedRow[], clientInfo?: Partial<BoutiqueInfo>) => void;
  onOpenUploadWithFile?: (file: File, clientInfo?: Partial<BoutiqueInfo>) => void;
}

const COLAB_PYTHON_SCRIPT = `import pandas as pd
from google.colab import files

print("1. Загрузите файл Excel:")
uploaded = files.upload()
file_name = list(uploaded.keys())[0]

df = pd.read_excel(file_name, header=None)
parsed_rows = []

for idx in range(10, len(df)):
    row = df.iloc[idx]
    style = str(row[0]).strip()
    if style == 'Итого' or style == 'nan' or not style:
        continue
    desc = str(row[1]).strip()
    units = row[3]
    if desc == 'nan' or ',' not in desc:
        continue
    parts = [p.strip() for p in desc.split(',')]
    name = parts[0] if len(parts) > 0 else ""
    size = parts[1] if len(parts) > 1 else ""
    color = parts[2] if len(parts) > 2 else ""
    parsed_rows.append({'Style': style, 'Name': name, 'Color': color, 'Size': size, 'Units': units})

df_final = pd.DataFrame(parsed_rows)
required_columns = ['Style', 'Name', 'Color', 'Size', 'Units']
df_final = df_final[required_columns]

output_filename = 'export_ordinato.csv'
df_final.to_csv(output_filename, index=False, encoding='utf-8-sig')
print(f"\\nФайл CSV успешно создан: {len(df_final)} строк")
print("\\nПредварительный просмотр:")
print(df_final.head(10))
print("\\nНачинается загрузка...")
files.download(output_filename)`;

export function ConverterModal({
  isOpen,
  onClose,
  onApplyConvertedData,
  onOpenUploadWithFile,
}: ConverterModalProps) {
  const [tab, setTab] = useState<'app' | 'script'>('app');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [converting, setConverting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [rows, setRows] = useState<ConvertedRow[]>([]);
  const [clientInfo, setClientInfo] = useState<Partial<BoutiqueInfo> | null>(null);
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const totalUnits = rows.reduce((s, r) => s + (Number(r.Units) || 0), 0);

  const handleConvert = async () => {
    if (!selectedFile) {
      setErrorMsg('Выберите файл Excel (.xlsx или .xls) для преобразования.');
      return;
    }
    setConverting(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const { rows: parsed, clientInfo: extractedClient } = await convert1cExcelFile(selectedFile);
      if (!parsed.length) {
        throw new Error('После 10-й строки не найдено подходящих строк с категорией и запятой в описании.');
      }
      setRows(parsed);
      if (extractedClient && (extractedClient.name || extractedClient.location)) {
        setClientInfo(extractedClient);
      }

      const csvText = convertedRowsToCsv(parsed);
      const blob = new Blob(['\uFEFF' + csvText], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'export_ordinato.csv';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      const unitsSum = parsed.reduce((s, r) => s + (Number(r.Units) || 0), 0);
      const clientSuffix = extractedClient?.name ? ` · Клиент: ${extractedClient.name}` : '';
      setSuccessMsg(
        `Файл CSV «export_ordinato.csv» создан и загружен. Извлечено строк: ${parsed.length} (продано изделий: ${unitsSum})${clientSuffix}.`,
      );
    } catch (err) {
      console.error(err);
      setErrorMsg(`Ошибка преобразования файла: ${(err as Error).message || 'Неверный формат файла'}`);
    } finally {
      setConverting(false);
    }
  };

  const handleApplyToApp = () => {
    const csvText = convertedRowsToCsv(rows);
    const file = new File(['\uFEFF' + csvText], 'export_ordinato.csv', { type: 'text/csv;charset=utf-8;' });
    if (onOpenUploadWithFile) {
      onOpenUploadWithFile(file, clientInfo || undefined);
    } else if (onApplyConvertedData) {
      onApplyConvertedData(rows, clientInfo || undefined);
      onClose();
    }
  };

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(COLAB_PYTHON_SCRIPT);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      console.error('Copy failed', e);
    }
  };

  const handleDownloadPy = () => {
    const blob = new Blob([COLAB_PYTHON_SCRIPT], { type: 'text/x-python;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'convert_sellout_colab.py';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="relative max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-xl bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрыть"
          className="absolute right-4 top-4 rounded-full bg-stone-100 p-2 text-stone-500 hover:bg-stone-200 transition cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-900 text-white shrink-0">
            <Terminal className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-serif-luxury text-2xl font-semibold text-stone-900">
              Преобразование данных (Excel → export_ordinato.csv)
            </h2>
            <p className="text-xs text-stone-500">
              Стандартный формат для 1C Boutique: данные с 10-й строки, столбцы{' '}
              <code className="font-mono bg-stone-100 text-amber-900 px-1 py-0.5 rounded">
                ['Style', 'Name', 'Color', 'Size', 'Units']
              </code>
            </p>
          </div>
        </div>

        <div className="mt-5 flex items-center gap-2 border-b border-stone-200 pb-2">
          <button
            type="button"
            onClick={() => setTab('app')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition cursor-pointer ${
              tab === 'app' ? 'bg-stone-900 text-white' : 'text-stone-600 hover:text-stone-900 bg-stone-100'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Встроенный конвертер
          </button>
          <button
            type="button"
            onClick={() => setTab('script')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition cursor-pointer ${
              tab === 'script' ? 'bg-stone-900 text-white' : 'text-stone-600 hover:text-stone-900 bg-stone-100'
            }`}
          >
            <Code2 className="h-3.5 w-3.5" />
            Скрипт Google Colab / Python
          </button>
        </div>

        {tab === 'app' ? (
          <div className="mt-4 space-y-4">
            {errorMsg && (
              <div className="flex items-center gap-2 rounded bg-rose-50 p-3 text-xs text-rose-800 border border-rose-200">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div className="flex items-center gap-2 rounded bg-emerald-50 p-3 text-xs text-emerald-800 border border-emerald-200">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-5">
              <span className="text-xs font-semibold uppercase tracking-wider text-amber-900 block">
                1. Загрузите файл Excel 1C Boutique (.xlsx / .xls)
              </span>
              <p className="text-[11px] text-stone-500 mt-1">
                Обработчик прочитает файл с 10-й строки, пропустит итоги («Итого»), извлечёт название, размер и полный
                цвет и создаст <strong>export_ordinato.csv</strong> в кодировке UTF-8-SIG.
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <input
                  type="file"
                  accept=".xlsx,.xls"
                  id="data-engineer-file-input"
                  className="hidden"
                  onChange={(e) => {
                    setSelectedFile(e.target.files?.[0] || null);
                    setErrorMsg(null);
                    setSuccessMsg(null);
                  }}
                />
                <label
                  htmlFor="data-engineer-file-input"
                  className="cursor-pointer inline-flex items-center gap-2 rounded-lg border border-stone-300 bg-white px-4 py-2.5 text-xs font-medium text-stone-800 hover:bg-stone-100 transition"
                >
                  <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
                  <span>{selectedFile ? selectedFile.name : 'Выбрать файл Excel (.xlsx / .xls)'}</span>
                </label>
                {selectedFile && (
                  <span className="text-xs text-emerald-700 flex items-center gap-1 font-medium">
                    <CheckCircle2 className="h-4 w-4" />
                    Готово к преобразованию
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <span className="text-xs text-stone-500">
                Результат: <strong className="text-stone-800">export_ordinato.csv</strong> (UTF-8-SIG)
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleConvert}
                  disabled={converting || !selectedFile}
                  className="inline-flex items-center gap-2 rounded bg-stone-900 px-5 py-2.5 text-xs font-semibold text-white shadow hover:bg-stone-800 transition disabled:opacity-40 cursor-pointer"
                >
                  <Download className="h-4 w-4" />
                  <span>{converting ? 'Преобразование...' : 'Преобразовать и скачать CSV'}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                {rows.length > 0 && (
                  <button
                    type="button"
                    onClick={handleApplyToApp}
                    className="inline-flex items-center gap-1.5 rounded bg-amber-900 px-5 py-2.5 shadow hover:bg-amber-800 transition text-xs font-semibold text-white cursor-pointer"
                    title="Открыть загрузку заказов и продаж с готовым CSV"
                  >
                    <Layers className="h-4 w-4" />
                    Загрузить данные о {totalUnits} продажах
                  </button>
                )}
              </div>
            </div>

            {rows.length > 0 && (
              <div className="mt-4 rounded-xl border border-stone-200 bg-white p-4">
                {clientInfo?.name && (
                  <div className="mb-3 rounded-lg bg-amber-50 border border-amber-200 p-2.5 text-xs">
                    <span className="font-semibold">Распознанный клиент: </span>
                    <strong>{clientInfo.name}</strong>
                    {clientInfo.address && <span> · {clientInfo.address}</span>}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div>
                    <h3 className="font-serif-luxury text-sm font-semibold">
                      Предварительный просмотр: извлечено строк — {rows.length}
                    </h3>
                    <p className="text-[11px] text-stone-500 tabular-nums">
                      Всего продано изделий: <strong>{totalUnits} шт.</strong>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const csvText = convertedRowsToCsv(rows);
                      const url = URL.createObjectURL(new Blob(['\uFEFF' + csvText], { type: 'text/csv;charset=utf-8;' }));
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = 'export_ordinato.csv';
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                    className="inline-flex items-center gap-1 rounded border border-stone-300 px-2.5 py-1.5 text-xs hover:bg-stone-50 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Скачать CSV повторно
                  </button>
                </div>

                <div className="max-h-60 overflow-y-auto rounded-lg border border-stone-200">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 bg-stone-100 uppercase text-[10px]">
                      <tr>
                        {['№', 'Артикул', 'Название', 'Цвет (полный)', 'Размер', 'Количество'].map((h) => (
                          <th key={h} className="py-2 px-3">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100 font-mono text-[11px] tabular-nums">
                      {rows.slice(0, 50).map((r, i) => (
                        <tr key={i}>
                          <td className="py-1 px-3 text-stone-400">{i + 1}</td>
                          <td className="py-1 px-3">{r.Style}</td>
                          <td className="py-1 px-3">{r.Name}</td>
                          <td className="py-1 px-3">{r.Color}</td>
                          <td className="py-1 px-3">{r.Size}</td>
                          <td className="py-1 px-3">{r.Units}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {rows.length > 50 && (
                  <p className="mt-2 text-center text-[11px] text-stone-500">
                    Показаны первые 50 из {rows.length} строк. В CSV включены все данные.
                  </p>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span>Скрипт Python для Google Colab или Jupyter Notebook:</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleCopyScript}
                  className="inline-flex items-center gap-1 rounded bg-stone-800 px-2.5 py-1 text-xs text-white cursor-pointer"
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Скопировано' : 'Копировать скрипт'}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadPy}
                  className="inline-flex items-center gap-1 rounded bg-amber-900 px-2.5 py-1 text-xs text-white cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  Скачать .py
                </button>
              </div>
            </div>

            <pre className="max-h-96 overflow-auto rounded-lg bg-stone-950 p-4 font-mono text-[11px] leading-relaxed text-stone-200">
              {COLAB_PYTHON_SCRIPT}
            </pre>

            <div className="rounded-lg bg-stone-50 p-3 text-xs border border-stone-200">
              <strong>Как использовать в Google Colab:</strong>
              <ol className="list-decimal list-inside mt-1 space-y-0.5 text-stone-600">
                <li>Откройте Google Colab (colab.research.google.com)</li>
                <li>Вставьте код в новую ячейку</li>
                <li>Запустите ячейку и выберите файл Excel</li>
                <li>
                  Файл <code>export_ordinato.csv</code> будет создан и автоматически загружен
                </li>
              </ol>
            </div>
          </div>
        )}

        <div className="mt-6 flex justify-end border-t border-stone-200 pt-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-stone-300 px-4 py-2 text-xs hover:bg-stone-50 cursor-pointer"
          >
            Закрыть
          </button>
        </div>
      </div>
    </div>
  );
}
