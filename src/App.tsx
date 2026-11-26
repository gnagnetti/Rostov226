import { FileSpreadsheet, Loader2, Terminal, Upload } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { CategoriesView } from './components/CategoriesView';
import { ConverterModal } from './components/ConverterModal';
import { FilterBar } from './components/FilterBar';
import { Header } from './components/Header';
import { KpiStrip } from './components/KpiStrip';
import { LinesheetsView } from './components/LinesheetsView';
import { LookbookCard } from './components/LookbookCard';
import { ProductDetailModal } from './components/ProductDetailModal';
import { ReportExportModal } from './components/ReportExportModal';
import { SizesView } from './components/SizesView';
import { TableView } from './components/TableView';
import { UploadModal } from './components/UploadModal';
import { INITIAL_BOUTIQUE_INFO, INITIAL_ORDERS } from './data/initialData';
import type { BoutiqueInfo, FilterState, OrderLine, ProductPerformance, ViewMode } from './types/merchandising';
import {
  loadAttachedCsvSellOut,
  mergeOrderAndSellOut,
  parseOrdersFile,
  parsePhotoCatalogFile,
} from './utils/excelParser';

const WORKSPACE_STORAGE_KEY = 'smykova-uploaded-workspace';
const RESET_FLAG_KEY = 'smykova-reset-empty';

const DEFAULT_FILTERS: FilterState = {
  search: '',
  silhouette: 'all',
  linesheet: 'all',
  performanceTier: 'all',
  sortBy: 'soldDesc',
  poFilter: 'all',
};

interface SavedWorkspace {
  products: ProductPerformance[];
  orders: OrderLine[];
  boutiqueInfo: BoutiqueInfo;
  dataSourceLabel: string;
}

async function fetchStaticFile(url: string, filename: string, mimeType: string): Promise<File> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Не удалось загрузить ${filename} (${res.status})`);
  const blob = await res.blob();
  return new File([blob], filename, { type: mimeType });
}

export default function App() {
  const [boutiqueInfo, setBoutiqueInfo] = useState<BoutiqueInfo>(INITIAL_BOUTIQUE_INFO);
  const [orders, setOrders] = useState<OrderLine[]>([]);
  const [products, setProducts] = useState<ProductPerformance[]>([]);
  const [dataSourceLabel, setDataSourceLabel] = useState<string>('Загрузка данных…');
  const [loadingInitial, setLoadingInitial] = useState<boolean>(true);

  const [viewMode, setViewMode] = useState<ViewMode>('lookbook');
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [selectedProduct, setSelectedProduct] = useState<ProductPerformance | null>(null);

  const [showUploadModal, setShowUploadModal] = useState(false);
  const [showConverterModal, setShowConverterModal] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [preloadedSelloutFile, setPreloadedSelloutFile] = useState<File | null>(null);
  const [preloadedClientInfo, setPreloadedClientInfo] = useState<Partial<BoutiqueInfo> | null>(null);

  const persistWorkspace = useCallback((workspace: SavedWorkspace) => {
    try {
      sessionStorage.removeItem(RESET_FLAG_KEY);
      localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(workspace));
    } catch (err) {
      console.warn('Не удалось сохранить состояние в localStorage:', err);
    }
  }, []);

  const loadDefaultDataset = useCallback(async () => {
    setLoadingInitial(true);
    try {
      const [ordersFile, photosFile, selloutRows] = await Promise.all([
        fetchStaticFile(
          '/static/6_Orders_2026-10-28.xlsx',
          '6_Orders_2026-10-28.xlsx',
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        ),
        fetchStaticFile('/static/226FWCollectionMultilingua.csv', '226FWCollectionMultilingua.csv', 'text/csv'),
        loadAttachedCsvSellOut(),
      ]);

      const [{ orders: parsedOrders, boutiqueInfo: parsedInfo }, photoCatalog] = await Promise.all([
        parseOrdersFile(ordersFile),
        parsePhotoCatalogFile(photosFile),
      ]);

      const finalOrders = parsedOrders.length > 0 ? parsedOrders : INITIAL_ORDERS;
      const mergedProducts = mergeOrderAndSellOut(finalOrders, photoCatalog, selloutRows);
      const totalSold = mergedProducts.reduce((sum, p) => sum + p.unitsSold, 0);
      const nextInfo: BoutiqueInfo = { ...INITIAL_BOUTIQUE_INFO, ...parsedInfo };
      const label = `Бутик «Невский» · FW26 (моделей: ${mergedProducts.length} · продано: ${totalSold} шт.)`;

      setOrders(finalOrders);
      setProducts(mergedProducts);
      setBoutiqueInfo(nextInfo);
      setDataSourceLabel(label);

      persistWorkspace({
        products: mergedProducts,
        orders: finalOrders,
        boutiqueInfo: nextInfo,
        dataSourceLabel: label,
      });
    } catch (err) {
      console.error('Ошибка загрузки базового набора данных:', err);
      setOrders([]);
      setProducts([]);
      setDataSourceLabel('Данные не загружены');
    } finally {
      setLoadingInitial(false);
    }
  }, [persistWorkspace]);

  useEffect(() => {
    const wasExplicitlyReset = sessionStorage.getItem(RESET_FLAG_KEY) === 'true';
    if (wasExplicitlyReset) {
      setDataSourceLabel('Данные сброшены · загрузите файлы');
      setLoadingInitial(false);
      return;
    }

    try {
      const raw = localStorage.getItem(WORKSPACE_STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as Partial<SavedWorkspace>;
        if (Array.isArray(saved.products) && saved.products.length > 0 && Array.isArray(saved.orders)) {
          setProducts(saved.products);
          setOrders(saved.orders);
          setBoutiqueInfo(saved.boutiqueInfo || INITIAL_BOUTIQUE_INFO);
          setDataSourceLabel(saved.dataSourceLabel || 'Сохранённая рабочая область');
          setLoadingInitial(false);
          return;
        }
      }
    } catch {
      // fall through to default dataset load
    }

    void loadDefaultDataset();
  }, [loadDefaultDataset]);

  const handleDataParsed = (
    nextProducts: ProductPerformance[],
    nextOrders: OrderLine[],
    infoPatch: Partial<BoutiqueInfo>,
    sourceLabel: string,
  ) => {
    const nextInfo: BoutiqueInfo = { ...boutiqueInfo, ...infoPatch };
    setProducts(nextProducts);
    setOrders(nextOrders);
    setBoutiqueInfo(nextInfo);
    setDataSourceLabel(sourceLabel);
    setPreloadedSelloutFile(null);
    setPreloadedClientInfo(null);
    setFilters(DEFAULT_FILTERS);

    persistWorkspace({
      products: nextProducts,
      orders: nextOrders,
      boutiqueInfo: nextInfo,
      dataSourceLabel: sourceLabel,
    });
  };

  const handleResetData = () => {
    localStorage.removeItem(WORKSPACE_STORAGE_KEY);
    sessionStorage.setItem(RESET_FLAG_KEY, 'true');
    setOrders([]);
    setProducts([]);
    setBoutiqueInfo(INITIAL_BOUTIQUE_INFO);
    setSelectedProduct(null);
    setFilters(DEFAULT_FILTERS);
    setDataSourceLabel('Данные сброшены · загрузите файлы');
  };

  const handleOpenUploadWithFile = (file: File, clientInfo?: Partial<BoutiqueInfo>) => {
    setPreloadedSelloutFile(file);
    setPreloadedClientInfo(clientInfo || null);
    setShowConverterModal(false);
    setShowUploadModal(true);
  };

  const allSilhouettes = useMemo(() => {
    return Array.from(new Set(products.map((p) => p.silhouette).filter(Boolean))).sort((a, b) =>
      a.localeCompare(b),
    );
  }, [products]);

  const allPOs = useMemo(() => {
    const set = new Set<string>();
    orders.forEach((o) => o.poNumber && set.add(o.poNumber));
    products.forEach((p) => p.poNumbers.forEach((po) => po && set.add(po)));
    return Array.from(set).sort();
  }, [orders, products]);

  const filteredProducts = useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    const list = products.filter((p) => {
      if (q) {
        const hay = `${p.styleName} ${p.styleNumber} ${p.color} ${p.colorCode} ${p.fabrication} ${p.silhouette}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (filters.silhouette !== 'all' && p.silhouette !== filters.silhouette) return false;
      if (filters.poFilter !== 'all' && !p.poNumbers.includes(filters.poFilter)) return false;

      if (filters.performanceTier === 'bestseller' && p.sellOutPct < 70) return false;
      if (filters.performanceTier === 'healthy' && (p.sellOutPct < 40 || p.sellOutPct >= 70)) return false;
      if (filters.performanceTier === 'slow' && p.sellOutPct >= 40) return false;
      if (filters.performanceTier === 'soldout' && !(p.stockRemaining === 0 && p.unitsOrdered > 0)) return false;

      return true;
    });

    return [...list].sort((a, b) => {
      switch (filters.sortBy) {
        case 'sellOutDesc':
          return b.sellOutPct - a.sellOutPct || b.unitsSold - a.unitsSold;
        case 'orderedDesc':
          return b.unitsOrdered - a.unitsOrdered || b.unitsSold - a.unitsSold;
        case 'stockDesc':
          return b.stockRemaining - a.stockRemaining || b.unitsOrdered - a.unitsOrdered;
        case 'revenueDesc':
          return b.realizedRevenueEur - a.realizedRevenueEur || b.unitsSold - a.unitsSold;
        case 'nameAsc':
          return a.styleName.localeCompare(b.styleName);
        case 'sellOutAsc':
          return a.sellOutPct - b.sellOutPct || a.unitsSold - b.unitsSold;
        case 'soldDesc':
        default:
          return b.unitsSold - a.unitsSold || b.sellOutPct - a.sellOutPct;
      }
    });
  }, [products, filters]);

  const filteredOrders = useMemo(() => {
    if (filters.poFilter === 'all') return orders;
    return orders.filter((o) => o.poNumber === filters.poFilter);
  }, [orders, filters.poFilter]);

  return (
    <div className="min-h-screen bg-[#fcfbf9] text-stone-900 font-sans-clean">
      <Header
        boutiqueInfo={boutiqueInfo}
        orders={orders}
        products={products}
        onOpenUpload={() => {
          setPreloadedSelloutFile(null);
          setShowUploadModal(true);
        }}
        onOpenConverter={() => setShowConverterModal(true)}
        onResetData={handleResetData}
        dataSourceLabel={dataSourceLabel}
      />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-8 space-y-6">
        {loadingInitial && products.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-stone-200 bg-white py-20 px-6 text-center shadow-2xs">
            <Loader2 className="h-7 w-7 animate-spin text-amber-800" />
            <h2 className="mt-4 font-serif-luxury text-xl font-semibold text-stone-900">
              Загрузка коллекции FW 2026 и отчёта о продажах
            </h2>
            <p className="mt-1 text-xs text-stone-500">
              Сверяем заказы JOOR, каталог фотографий 226FW и продажи бутика…
            </p>
          </div>
        ) : products.length === 0 ? (
          <section className="mx-auto max-w-2xl rounded-2xl border border-stone-200 bg-white p-8 text-center shadow-2xs">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 border border-amber-200 text-amber-900">
              <FileSpreadsheet className="h-6 w-6" />
            </div>
            <h2 className="mt-4 font-serif-luxury text-2xl font-semibold text-stone-900">Загрузите файлы</h2>
            <p className="mt-2 text-xs text-stone-500 leading-relaxed">
              Импортируйте файлы заказов JOOR (.xlsx), каталог фотографий 226FW (.csv) и отчёт о продажах 1C Boutique
              или воспользуйтесь встроенным конвертером Excel → CSV.
            </p>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setPreloadedSelloutFile(null);
                  setShowUploadModal(true);
                }}
                className="inline-flex items-center gap-2 rounded-lg bg-stone-900 px-4 py-2.5 text-xs font-semibold text-white shadow hover:bg-stone-800 transition cursor-pointer"
              >
                <Upload className="h-4 w-4" />
                <span>1. Загрузить заказы и продажи</span>
              </button>

              <button
                type="button"
                onClick={() => setShowConverterModal(true)}
                className="inline-flex items-center gap-2 rounded-lg border border-stone-300 bg-white px-4 py-2.5 text-xs font-semibold text-stone-800 hover:bg-stone-50 transition cursor-pointer"
              >
                <Terminal className="h-4 w-4 text-amber-800" />
                <span>2. Конвертер данных</span>
              </button>
            </div>

            <div className="mt-5 border-t border-stone-100 pt-5">
              <button
                type="button"
                onClick={() => void loadDefaultDataset()}
                className="inline-flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50/80 px-4 py-2 text-xs font-medium text-amber-950 hover:bg-amber-100 transition cursor-pointer"
              >
                <span>Загрузить проверенные данные бутика «Невский» (418 ед.)</span>
              </button>
            </div>
          </section>
        ) : (
          <>
            <KpiStrip products={filteredProducts} orders={filteredOrders} />

            <FilterBar
              filters={filters}
              onFilterChange={setFilters}
              viewMode={viewMode}
              onViewModeChange={setViewMode}
              allSilhouettes={allSilhouettes}
              allPOs={allPOs}
              resultCount={filteredProducts.length}
              totalCount={products.length}
              onOpenReport={() => setShowReportModal(true)}
            />

            {filteredProducts.length === 0 ? (
              <div className="rounded-xl border border-stone-200 bg-white p-12 text-center shadow-2xs">
                <p className="font-serif-luxury text-xl font-semibold text-stone-900">
                  По выбранным фильтрам модели не найдены
                </p>
                <p className="mt-1 text-xs text-stone-500">
                  Попробуйте изменить строку поиска, категорию или уровень продаж.
                </p>
                <button
                  type="button"
                  onClick={() => setFilters(DEFAULT_FILTERS)}
                  className="mt-4 inline-flex items-center rounded border border-stone-300 bg-white px-4 py-1.5 text-xs font-medium text-stone-800 hover:bg-stone-50 transition cursor-pointer"
                >
                  Сбросить фильтры
                </button>
              </div>
            ) : (
              <>
                {viewMode === 'lookbook' && (
                  <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {filteredProducts.map((product) => (
                      <LookbookCard key={product.id} product={product} onSelect={setSelectedProduct} />
                    ))}
                  </section>
                )}

                {viewMode === 'table' && <TableView products={filteredProducts} onSelect={setSelectedProduct} />}

                {viewMode === 'categories' && (
                  <CategoriesView
                    products={filteredProducts}
                    onSelectSilhouette={(silhouette) => {
                      setFilters((prev) => ({ ...prev, silhouette }));
                      setViewMode('lookbook');
                    }}
                  />
                )}

                {viewMode === 'sizes' && <SizesView products={filteredProducts} onSelect={setSelectedProduct} />}

                {viewMode === 'linesheets' && <LinesheetsView orders={filteredOrders} products={filteredProducts} />}
              </>
            )}
          </>
        )}
      </main>

      <ProductDetailModal
        product={selectedProduct}
        products={products}
        orders={orders}
        onClose={() => setSelectedProduct(null)}
      />

      <UploadModal
        isOpen={showUploadModal}
        onClose={() => setShowUploadModal(false)}
        currentOrders={orders}
        preloadedSelloutFile={preloadedSelloutFile}
        preloadedClientInfo={preloadedClientInfo}
        onDataParsed={handleDataParsed}
      />

      <ConverterModal
        isOpen={showConverterModal}
        onClose={() => setShowConverterModal(false)}
        onOpenUploadWithFile={handleOpenUploadWithFile}
      />

      <ReportExportModal
        open={showReportModal}
        onOpenChange={setShowReportModal}
        products={filteredProducts}
        boutiqueInfo={boutiqueInfo}
      />
    </div>
  );
}
