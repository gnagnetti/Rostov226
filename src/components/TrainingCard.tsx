import { Check, Code2, Copy, FileDown, Info, Sparkles, Upload } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  CollectionModelData,
  OrderLine,
  ProductPerformance,
  TrainingCardData,
  TrainingLanguage,
} from '../types/merchandising';
import {
  checkSizeCurve,
  extractStylingMentions,
  findCollectionModel,
  generateDefaultTrainingData,
  generateTrainingHtml,
  loadCollectionCatalog,
  mapCollectionModelToTrainingData,
  splitStylingParts,
  type SizeCurveSummary,
} from '../utils/collectionDescriptions';
import { resolveProxiedImageUrl } from '../utils/reportExport';
import { ProductImage } from './ProductImage';

interface TrainingCardProps {
  modelName: string;
  modelNumber: string;
  image: string;
  silhouette: string;
  colorName: string;
  fabrication: string;
  products?: ProductPerformance[];
  orders?: OrderLine[];
}

function SectionBlock({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mt-8">
      <div className="border-b border-stone-200 pb-2 mb-4">
        <h2 className="text-xs font-bold tracking-[0.18em] text-stone-600 uppercase">{title}</h2>
      </div>
      {children}
    </div>
  );
}

function SizeAvailabilityBadges({ check, compact }: { check: SizeCurveSummary; compact?: boolean }) {
  if (!check.found || check.sizes.length === 0) {
    return <p className="text-xs text-stone-500">Не заказано · нет в ассортименте бутика</p>;
  }
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {check.sizes.map((s) => (
          <div
            key={s.size}
            className={`rounded-lg border text-center tabular-nums ${
              compact ? 'px-2.5 py-1.5 min-w-[82px]' : 'px-4 py-2.5 min-w-[110px]'
            } ${s.left === 0 ? 'border-rose-200 bg-rose-50/60' : 'border-emerald-200 bg-emerald-50/60'}`}
          >
            <div
              className={`font-mono font-bold ${compact ? 'text-xs' : 'text-sm'} ${
                s.left === 0 ? 'text-rose-900' : 'text-emerald-900'
              }`}
            >
              Размер {s.size}
            </div>
            <div className={`${compact ? 'text-[11px]' : 'text-sm'} text-stone-700`}>
              Продано: <b>{s.sold} шт.</b>
            </div>
            <div className={`${compact ? 'text-[11px]' : 'text-sm'} text-stone-700`}>
              Заказано: <b>{s.ordered} шт.</b>
            </div>
            <div className={`${compact ? 'text-[10px]' : 'text-xs'} text-stone-400`}>
              {s.left === 0 ? 'Распродано' : `Осталось: ${s.left}`}
            </div>
          </div>
        ))}
      </div>
      <div className={`mt-1.5 text-[10px] tabular-nums ${check.verified ? 'text-emerald-700' : 'text-rose-700'}`}>
        {check.verified
          ? `Проверено: продано ${check.sold} шт., заказано ${check.ordered} шт., остаток ${check.left} шт.`
          : `Расхождение: продано ${check.sold} шт. при заказе ${check.ordered} шт. — проверьте данные о продажах`}
      </div>
    </div>
  );
}

export function TrainingCard({
  modelName,
  modelNumber,
  image,
  silhouette,
  colorName,
  fabrication,
  products = [],
  orders = [],
}: TrainingCardProps) {
  const [lang, setLang] = useState<TrainingLanguage>('ru');
  const [copied, setCopied] = useState(false);
  const [showHtmlSource, setShowHtmlSource] = useState(false);
  const [customJsonData, setCustomJsonData] = useState<TrainingCardData | null>(null);
  const [showJsonLoader, setShowJsonLoader] = useState(false);
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [catalog, setCatalog] = useState<CollectionModelData[] | null>(null);

  useEffect(() => {
    loadCollectionCatalog().then(setCatalog).catch((e) => console.error('Catalog load error:', e));
  }, []);

  const matchedModel = useMemo(
    () => (catalog ? findCollectionModel(catalog, modelName) : null),
    [catalog, modelName],
  );

  const cardData = useMemo(() => {
    if (customJsonData && customJsonData.modelName) return customJsonData;
    if (matchedModel) return mapCollectionModelToTrainingData(matchedModel, image);
    return generateDefaultTrainingData(modelName, modelNumber, image, silhouette, colorName, fabrication);
  }, [modelName, modelNumber, image, silhouette, colorName, fabrication, customJsonData, matchedModel]);

  const mainSizeCheck = useMemo(() => checkSizeCurve(cardData.modelName, products), [cardData.modelName, products]);

  const stylingBlocks = useMemo(() => {
    const rawList = cardData.stylingRaw?.length
      ? cardData.stylingRaw
      : (cardData.stylingLooks[lang] || cardData.stylingLooks.ru || []).map((l) => l.itemsListText);

    return rawList
      .filter((t) => t && !/Данные отсутствуют/.test(t))
      .map((text) => ({
        parts: splitStylingParts(text),
        mentions: extractStylingMentions(text).map((m) => ({
          ...m,
          check: checkSizeCurve(m.name, products, m.code),
        })),
      }));
  }, [cardData, lang, products]);

  const htmlOutput = useMemo(
    () => generateTrainingHtml(cardData, lang, products, orders),
    [cardData, lang, products, orders],
  );

  const handleCopyHtml = async () => {
    try {
      await navigator.clipboard.writeText(htmlOutput);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch (e) {
      console.error('Failed to copy HTML:', e);
    }
  };

  const handleExportTrainingPdf = async () => {
    if (!cardRef.current || exportingPdf) return;
    setExportingPdf(true);
    try {
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')]);
      const canvas = await html2canvas(cardRef.current, {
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
      pdf.save(`${cardData.modelName.replace(/[^\p{L}\p{N}-]+/gu, '_')}_training.pdf`);
    } catch (e) {
      console.error('Training PDF export failed:', e);
    } finally {
      setExportingPdf(false);
    }
  };

  const labels = {
    ru: {
      sizes: 'НАЛИЧИЕ ПО РАЗМЕРАМ',
      desc: 'ОПИСАНИЕ',
      colors: 'ВАРИАНТЫ ЦВЕТА',
      styling: 'СТАЙЛИНГ И СОЧЕТАНИЯ',
      tips: 'СОВЕТЫ ПО ПРОДАЖАМ',
      objections: 'УПРАВЛЕНИЕ ВОЗРАЖЕНИЯМИ',
      objCol: 'Возражение клиента',
      respCol: 'Стратегический ответ',
    },
    it: {
      sizes: 'DISPONIBILITÀ PER TAGLIA',
      desc: 'DESCRIZIONE',
      colors: 'VARIANTI COLORE',
      styling: 'STYLING & VETRINE',
      tips: 'CONSIGLI DI VENDITA',
      objections: 'GESTIONE OBIEZIONI',
      objCol: 'Obiezione della Cliente',
      respCol: 'Risposta Strategica',
    },
    en: {
      sizes: 'SIZE AVAILABILITY',
      desc: 'DESCRIPTION',
      colors: 'COLOR VARIANTS',
      styling: 'STYLING & SHOWCASES',
      tips: 'SELLING TIPS',
      objections: 'OBJECTION HANDLING',
      objCol: 'Customer Objection',
      respCol: 'Strategic Response',
    },
    pl: {
      sizes: 'DOSTĘPNOŚĆ ROZMIARÓW',
      desc: 'OPIS',
      colors: 'WARIANTY KOLORYSTYCZNE',
      styling: 'STYLIZACJA I WITRYNY',
      tips: 'WSKAZÓWKI SPRZEDAŻOWE',
      objections: 'ZARZĄDZANIE OBIEKCJAMI',
      objCol: 'Obiekcja Klientki',
      respCol: 'Strategiczna odpowiedź',
    },
  }[lang];

  return (
    <div className="mt-8 border-t-2 border-stone-200 pt-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-stone-200">
        <div>
          <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-amber-900 font-semibold">
            <Sparkles className="h-4 w-4 text-amber-600" />
            <span>Virtual Training Expert · Luisa Spagnoli Haute Couture</span>
          </div>
          <h3 className="mt-1 font-serif-luxury text-2xl font-bold tracking-tight text-stone-900">
            Scheda Formativa del Modello
          </h3>
          <p className="text-xs text-stone-500">
            Обучающая карточка модели, синхронизированная с ассортиментом и остатками бутика
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 modal-action-buttons">
          <div className="flex items-center rounded-lg border border-stone-200 bg-stone-50 p-0.5 text-[11px] font-medium">
            {(['ru', 'it', 'en', 'pl'] as TrainingLanguage[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                className={`px-2 py-1 rounded uppercase cursor-pointer transition ${
                  lang === code ? 'bg-white text-stone-900 shadow-2xs font-semibold' : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                {code}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleCopyHtml}
            className="flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50 transition shadow-2xs cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                <span className="text-emerald-700 font-semibold">Скопировано!</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-stone-500" />
                <span>Копировать HTML</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleExportTrainingPdf}
            disabled={exportingPdf}
            className="flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50 transition shadow-2xs disabled:opacity-50 cursor-pointer"
          >
            <FileDown className="h-3.5 w-3.5 text-stone-500" />
            <span>{exportingPdf ? 'PDF…' : 'Скачать Scheda PDF'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowHtmlSource(!showHtmlSource)}
            className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition shadow-2xs cursor-pointer ${
              showHtmlSource
                ? 'border-amber-400 bg-amber-50 text-amber-900'
                : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-50'
            }`}
          >
            <Code2 className="h-3.5 w-3.5 text-stone-500" />
            <span>{showHtmlSource ? 'Карточка' : 'HTML-код'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setShowJsonLoader(!showJsonLoader);
              setJsonError(null);
            }}
            className="flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50 transition shadow-2xs cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5 text-stone-500" />
            <span>Загрузить JSON</span>
          </button>
        </div>
      </div>

      {showJsonLoader && (
        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/60 p-4">
          <div className="flex items-start gap-3">
            <Info className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
            <div className="flex-1">
              <h4 className="text-xs font-bold uppercase tracking-wider text-amber-950">
                Загрузка файла JSON для обучения
              </h4>
              <p className="mt-1 text-xs text-amber-800">
                Загрузите JSON с описанием, вариантами цвета, образами стайлинга и таблицей возражений для этой модели.
              </p>
              {jsonError && <p className="mt-2 text-xs text-rose-700 font-medium">{jsonError}</p>}
              <div className="mt-3 flex items-center gap-3">
                <label className="cursor-pointer inline-flex items-center gap-2 rounded-lg bg-amber-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-900 transition">
                  <Upload className="h-3.5 w-3.5" />
                  <span>Выбрать файл .json</span>
                  <input
                    type="file"
                    accept=".json"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = (ev) => {
                        try {
                          const parsed = JSON.parse(String(ev.target?.result || ''));
                          setCustomJsonData(parsed);
                          setShowJsonLoader(false);
                          setJsonError(null);
                        } catch {
                          setJsonError('Некорректный формат JSON файла.');
                        }
                      };
                      reader.readAsText(file);
                    }}
                  />
                </label>
                {customJsonData && (
                  <button
                    type="button"
                    onClick={() => setCustomJsonData(null)}
                    className="text-xs text-stone-500 underline hover:text-stone-800 cursor-pointer"
                  >
                    Сбросить на данные коллекции
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {showHtmlSource ? (
        <div className="mt-6 rounded-xl border border-stone-300 bg-stone-900 p-4 text-stone-100">
          <div className="flex items-center justify-between pb-3 border-b border-stone-800 text-xs">
            <span className="font-mono text-stone-400">HTML-код карточки ({lang.toUpperCase()})</span>
            <button
              type="button"
              onClick={handleCopyHtml}
              className="text-amber-300 hover:text-amber-200 underline font-medium cursor-pointer"
            >
              {copied ? 'Скопировано!' : 'Копировать в буфер'}
            </button>
          </div>
          <pre className="mt-3 max-h-96 overflow-x-auto overflow-y-auto text-[11px] font-mono leading-relaxed text-amber-100/90 whitespace-pre-wrap">
            {htmlOutput}
          </pre>
        </div>
      ) : (
        <div ref={cardRef} className="mt-6 rounded-xl border border-stone-200 bg-white p-6 sm:p-10 shadow-xs">
          <div className="border-b border-stone-200 pb-5">
            <div className="text-xs font-bold tracking-[0.25em] text-stone-900 uppercase">LUISA SPAGNOLI</div>
            <div className="mt-1 text-xs text-stone-500 font-sans-clean">{cardData.season[lang]}</div>
            <div className="mt-4 flex items-baseline justify-between gap-4">
              <h1 className="font-serif-luxury text-3xl sm:text-4xl font-normal text-stone-900 tracking-tight">
                {cardData.modelName}
              </h1>
              <span className="font-mono text-sm text-stone-400 tracking-wider">{cardData.modelId}</span>
            </div>
          </div>

          <div className="mt-8 rounded-lg border border-stone-200 bg-stone-50/50 p-6 flex justify-center">
            <div className="relative max-w-sm overflow-hidden rounded bg-white shadow-2xs">
              <ProductImage
                src={cardData.heroImage}
                alt={cardData.modelName}
                className="max-h-[380px] w-auto object-contain mx-auto"
                fallbackClassName="h-72 w-56"
              />
              <div className="border-t border-stone-100 px-3 py-2 text-center text-[11px] text-stone-600 tabular-nums">
                Продано: {mainSizeCheck.sold} шт. · Заказано: {mainSizeCheck.ordered} шт.
              </div>
            </div>
          </div>

          <SectionBlock title={labels.sizes}>
            <SizeAvailabilityBadges check={mainSizeCheck} />
          </SectionBlock>

          {cardData.description[lang] && (
            <SectionBlock title={labels.desc}>
              <p className="text-sm sm:text-base leading-relaxed text-stone-800 font-sans-clean text-justify whitespace-pre-line">
                {cardData.description[lang]}
              </p>
            </SectionBlock>
          )}

          {cardData.colors.length > 0 && (
            <SectionBlock title={labels.colors}>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {cardData.colors.map((c, idx) => {
                  const colorCheck = checkSizeCurve(cardData.modelName, products, c.code);
                  return (
                    <div key={`${c.code}-${idx}`} className="rounded-lg border border-stone-200 bg-white p-3 shadow-2xs">
                      <div className="aspect-[4/5] overflow-hidden rounded bg-stone-50 flex items-center justify-center">
                        <ProductImage
                          src={c.image ? encodeURI(c.image) : ''}
                          alt={c.name[lang]}
                          className="h-full w-full object-contain p-1"
                          fallbackClassName="h-full w-full"
                        />
                      </div>
                      <div className="mt-2 text-xs font-semibold text-stone-900 text-center">
                        {c.name[lang]} {c.code && `(${c.code})`}
                      </div>
                      <div className="mt-2">
                        <SizeAvailabilityBadges check={colorCheck} compact />
                        <p className="mt-2 text-center text-[10px] text-stone-500 tabular-nums">
                          Продано: {colorCheck.sold} шт. · Заказано: {colorCheck.ordered} шт.
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </SectionBlock>
          )}

          {stylingBlocks.length > 0 && (
            <SectionBlock title={labels.styling}>
              <div className="space-y-6">
                {stylingBlocks.map((block, idx) => (
                  <div key={idx} className="rounded-xl border border-stone-200 bg-stone-50/40 p-4 sm:p-5">
                    <div className="text-sm leading-relaxed text-stone-800">
                      {block.parts.map((part, pi) =>
                        part.type === 'img' ? (
                          <span
                            key={pi}
                            className="m-1 inline-flex flex-col align-middle rounded border border-stone-200 bg-white p-1"
                          >
                            <img
                              src={part.value}
                              alt=""
                              loading="lazy"
                              referrerPolicy="no-referrer"
                              onError={(e) => {
                                e.currentTarget.style.display = 'none';
                              }}
                              className="h-28 w-24 object-contain"
                            />
                          </span>
                        ) : (
                          <span key={pi}>{part.value}</span>
                        ),
                      )}
                    </div>
                    {block.mentions.length > 0 && (
                      <div className="mt-4 space-y-3 border-t border-stone-200 pt-3">
                        {block.mentions.map((m, mi) => (
                          <div key={`${m.name}-${m.code}-${mi}`}>
                            <div className="mb-2 font-mono text-sm font-bold text-stone-900">
                              {m.name} {m.code}
                            </div>
                            <SizeAvailabilityBadges check={m.check} />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </SectionBlock>
          )}

          {cardData.salesTips[lang]?.length > 0 && (
            <SectionBlock title={labels.tips}>
              <ol className="space-y-3 pl-2 text-sm text-stone-800 leading-relaxed font-sans-clean">
                {cardData.salesTips[lang].map((tip, idx) => (
                  <li key={idx} className="flex items-start gap-3">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-100 font-bold text-amber-900 text-xs mt-0.5 tabular-nums">
                      {idx + 1}
                    </span>
                    <span>{tip}</span>
                  </li>
                ))}
              </ol>
            </SectionBlock>
          )}

          {cardData.objections[lang]?.length > 0 && (
            <SectionBlock title={labels.objections}>
              <div className="overflow-hidden rounded-xl border border-stone-200 bg-white">
                <table className="w-full border-collapse text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-stone-200 bg-stone-100/70 text-stone-700">
                      <th className="p-3 sm:p-4 font-semibold w-2/5">{labels.objCol}</th>
                      <th className="p-3 sm:p-4 font-semibold w-3/5">{labels.respCol}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {cardData.objections[lang].map((obj, idx) => (
                      <tr key={idx}>
                        <td className="p-3 sm:p-4 font-semibold text-stone-900 align-top bg-stone-50/30">
                          {obj.objection}
                        </td>
                        <td className="p-3 sm:p-4 text-stone-700 leading-relaxed align-top">{obj.response}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </SectionBlock>
          )}

          <div className="mt-10 pt-4 border-t border-stone-100 flex items-center justify-between text-xs text-stone-400">
            <span>Luisa Spagnoli Fashion Training Portal</span>
            <span className="font-mono">{cardData.modelName} · Scheda Ufficiale</span>
          </div>
        </div>
      )}
    </div>
  );
}
