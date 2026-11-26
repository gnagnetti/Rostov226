import type { ProductPerformance } from '../types/merchandising';
import { ProductImage } from './ProductImage';

interface CategoriesViewProps {
  products: ProductPerformance[];
  onSelectSilhouette: (silhouette: string) => void;
}

export function CategoriesView({ products, onSelectSilhouette }: CategoriesViewProps) {
  const catMap = new Map<
    string,
    { name: string; ordered: number; sold: number; wholesale: number; revenue: number; skus: ProductPerformance[] }
  >();

  products.forEach((p) => {
    const key = p.silhouette || 'Other';
    const acc = catMap.get(key) || { name: key, ordered: 0, sold: 0, wholesale: 0, revenue: 0, skus: [] };
    acc.ordered += p.unitsOrdered;
    acc.sold += p.unitsSold;
    acc.wholesale += p.totalWholesaleEur;
    acc.revenue += p.realizedRevenueEur;
    acc.skus.push(p);
    catMap.set(key, acc);
  });

  const categories = Array.from(catMap.values())
    .map((c) => ({
      ...c,
      sellOutPct: c.ordered > 0 ? (c.sold / c.ordered) * 100 : 0,
      topStyle: c.skus.reduce((best, curr) => (curr.unitsSold > best.unitsSold ? curr : best), c.skus[0]),
    }))
    .sort((a, b) => b.sold - a.sold);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-serif-luxury text-xl font-semibold text-stone-900">
            Performance per Categoria &amp; Silhouette
          </h2>
          <p className="text-xs text-stone-500">
            Сравнение продаж, объёмов закупки и фактической выручки по категориям одежды
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {categories.map((cat) => {
          const isHigh = cat.sellOutPct >= 70;
          const isLow = cat.sellOutPct < 40;
          return (
            <div
              key={cat.name}
              className="rounded-lg border border-stone-200 bg-white p-5 shadow-2xs transition hover:border-stone-400"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-serif-luxury text-lg font-semibold text-stone-900">{cat.name}</h3>
                  <span className="text-xs text-stone-400 tabular-nums">
                    {cat.skus.length} моделей в ассортименте
                  </span>
                </div>
                <span className="font-serif-luxury text-sm font-semibold text-stone-800 tabular-nums text-right">
                  Продано: {cat.sold} шт. · Заказано: {cat.ordered} шт.
                </span>
              </div>

              <div className="mt-3 h-2 w-full bg-stone-100 rounded-full overflow-hidden">
                <div
                  className={`h-full ${isHigh ? 'bg-emerald-600' : isLow ? 'bg-amber-500' : 'bg-stone-700'}`}
                  style={{ width: `${Math.min(100, cat.sellOutPct)}%` }}
                />
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 border-t border-stone-100 pt-3 text-center text-xs tabular-nums">
                <div>
                  <span className="block text-stone-400 text-[11px]">Заказано</span>
                  <span className="font-semibold text-stone-900">{cat.ordered} шт.</span>
                </div>
                <div>
                  <span className="block text-stone-400 text-[11px]">Продано</span>
                  <span className="font-semibold text-stone-900">{cat.sold} шт.</span>
                </div>
                <div>
                  <span className="block text-stone-400 text-[11px]">Выручка</span>
                  <span className="font-semibold text-stone-900">€{cat.revenue.toLocaleString('it-IT')}</span>
                </div>
              </div>

              {cat.topStyle && (
                <div className="mt-3 rounded bg-stone-50 p-2 text-xs flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <ProductImage
                      src={cat.topStyle.image}
                      alt={cat.topStyle.styleName}
                      className="h-8 w-6 rounded object-cover shrink-0"
                      fallbackClassName="h-8 w-6 rounded shrink-0"
                    />
                    <div className="min-w-0">
                      <span className="text-[10px] text-stone-400 uppercase tracking-wide block">Top SKU</span>
                      <div className="font-medium text-stone-800 truncate">{cat.topStyle.styleName}</div>
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-emerald-800 shrink-0 tabular-nums">
                    {cat.topStyle.unitsSold} / {cat.topStyle.unitsOrdered} шт.
                  </span>
                </div>
              )}

              <button
                type="button"
                onClick={() => onSelectSilhouette(cat.name)}
                className="mt-3 w-full rounded border border-stone-200 py-1.5 text-center text-xs font-medium text-stone-700 hover:bg-stone-50 hover:text-stone-900 transition cursor-pointer"
              >
                Показать модели {cat.name} →
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
