import type { ProductPerformance } from '../types/merchandising';

interface SizesViewProps {
  products: ProductPerformance[];
  onSelect: (product: ProductPerformance) => void;
}

const TRACKED_SIZES = ['40', '42', '44', '46', '48', 'XS', 'S', 'M', 'L', 'XL', 'U'];

export function SizesView({ products, onSelect }: SizesViewProps) {
  const sizeTotals: Record<string, { ordered: number; sold: number }> = {};
  TRACKED_SIZES.forEach((sz) => {
    sizeTotals[sz] = { ordered: 0, sold: 0 };
  });

  products.forEach((p) => {
    Object.entries(p.sizesOrdered).forEach(([sz, qty]) => {
      if (!sizeTotals[sz]) sizeTotals[sz] = { ordered: 0, sold: 0 };
      sizeTotals[sz].ordered += qty;
    });
    Object.entries(p.sizesSold).forEach(([sz, qty]) => {
      if (!sizeTotals[sz]) sizeTotals[sz] = { ordered: 0, sold: 0 };
      sizeTotals[sz].sold += qty;
    });
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-serif-luxury text-xl font-semibold text-stone-900">
          Анализ размерной сетки (Size Curve &amp; Stock Health)
        </h2>
        <p className="text-xs text-stone-500">
          Мониторинг продаж по каждому размеру для выявления выбытия размеров и планирования дозаказа
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
        {TRACKED_SIZES.map((sz) => {
          const stat = sizeTotals[sz] || { ordered: 0, sold: 0 };
          if (stat.ordered === 0) return null;
          const pct = stat.ordered > 0 ? (stat.sold / stat.ordered) * 100 : 0;
          const rem = Math.max(0, stat.ordered - stat.sold);
          return (
            <div key={sz} className="rounded-lg border border-stone-200 bg-white p-3 shadow-2xs tabular-nums">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono font-bold text-stone-900">Размер {sz}</span>
                <span className="font-semibold text-stone-700">Продано: {stat.sold} шт.</span>
              </div>
              <div className="mt-2 flex items-baseline justify-between text-xs text-stone-500">
                <span>
                  Заказано: <strong className="text-stone-800">{stat.ordered} шт.</strong>
                </span>
                <span className="text-[11px] font-mono text-stone-400">Остаток: {rem} шт.</span>
              </div>
              <div className="mt-2 h-1.5 w-full bg-stone-100 rounded-full overflow-hidden">
                <div
                  className={`h-full ${pct >= 75 ? 'bg-emerald-600' : 'bg-stone-700'}`}
                  style={{ width: `${Math.min(100, pct)}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="overflow-hidden rounded-lg border border-stone-200 bg-white shadow-2xs">
        <div className="border-b border-stone-200 bg-stone-50 px-4 py-3">
          <h3 className="font-serif-luxury text-base font-semibold text-stone-900">
            Детализация продаж по моделям и размерам
          </h3>
          <span className="text-xs text-stone-500">
            Формат: <strong>Продано / Заказано</strong> (красный — размер полностью продан)
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-stone-200 bg-stone-100/60 text-[11px] text-stone-600 uppercase font-medium">
              <tr>
                <th scope="col" className="py-2.5 px-4">Модель и цвет</th>
                <th scope="col" className="py-2.5 px-3">Категория</th>
                {TRACKED_SIZES.map((sz) => (
                  <th key={sz} scope="col" className="py-2.5 px-2 text-center w-14 font-mono">
                    {sz}
                  </th>
                ))}
                <th scope="col" className="py-2.5 px-3 text-right">Всего продано</th>
                <th scope="col" className="py-2.5 px-3 text-right">Всего заказано</th>
                <th scope="col" className="py-2.5 px-4 text-right">Продано / заказано</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 font-sans-clean tabular-nums">
              {products.map((p) => (
                <tr
                  key={p.id}
                  onClick={() => onSelect(p)}
                  className="hover:bg-stone-50 cursor-pointer transition-colors"
                >
                  <td className="py-2.5 px-4">
                    <div className="font-serif-luxury text-sm font-semibold text-stone-900">{p.styleName}</div>
                    <div className="text-[11px] text-stone-400">{p.colorCode || p.color}</div>
                  </td>
                  <td className="py-2.5 px-3 text-stone-700">{p.silhouette}</td>
                  {TRACKED_SIZES.map((sz) => {
                    const ord = p.sizesOrdered[sz] || 0;
                    const sold = p.sizesSold[sz] || 0;
                    if (ord === 0) {
                      return (
                        <td key={sz} className="py-2.5 px-2 text-center text-stone-300 font-mono text-[11px]">
                          -
                        </td>
                      );
                    }
                    const depleted = ord - sold <= 0;
                    return (
                      <td key={sz} className="py-2.5 px-2 text-center font-mono">
                        <span
                          className={`inline-block px-1.5 py-0.5 rounded text-[11px] ${
                            depleted
                              ? 'bg-rose-100 text-rose-800 font-bold'
                              : sold > 0
                                ? 'bg-emerald-50 text-emerald-900 font-medium'
                                : 'bg-stone-100 text-stone-600'
                          }`}
                          title={`Размер ${sz}: ${sold} продано из ${ord} заказанных`}
                        >
                          {sold}/{ord}
                        </span>
                      </td>
                    );
                  })}
                  <td className="py-2.5 px-3 text-right font-semibold text-stone-900">{p.unitsSold} шт.</td>
                  <td className="py-2.5 px-3 text-right text-stone-600">{p.unitsOrdered} шт.</td>
                  <td className="py-2.5 px-4 text-right font-semibold text-emerald-800">
                    Продано: {p.unitsSold} шт.
                    <br />
                    Заказано: {p.unitsOrdered} шт.
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
