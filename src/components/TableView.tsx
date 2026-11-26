import { Eye } from 'lucide-react';
import type { ProductPerformance } from '../types/merchandising';
import { ProductImage } from './ProductImage';

interface TableViewProps {
  products: ProductPerformance[];
  onSelect: (product: ProductPerformance) => void;
}

export function TableView({ products, onSelect }: TableViewProps) {
  return (
    <div className="overflow-hidden rounded-lg border border-stone-200 bg-white shadow-2xs">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs text-stone-700">
          <thead className="border-b border-stone-200 bg-stone-50 font-medium text-stone-600 uppercase tracking-wider text-[11px]">
            <tr>
              <th scope="col" className="py-3 px-4 w-16">Foto</th>
              <th scope="col" className="py-3 px-4">Модель и цвет</th>
              <th scope="col" className="py-3 px-3">Категория</th>
              <th scope="col" className="py-3 px-3 text-right">Заказано, шт.</th>
              <th scope="col" className="py-3 px-3 text-right">Продано, шт.</th>
              <th scope="col" className="py-3 px-3 text-right">Rimanenza</th>
              <th scope="col" className="py-3 px-4 text-right min-w-[150px]">
                <div>Продано, %</div>
                <div className="text-[9px] font-mono normal-case text-stone-400 font-normal">
                  (продано / заказано × 100)
                </div>
              </th>
              <th scope="col" className="py-3 px-3 text-right">Цены (опт / розница)</th>
              <th scope="col" className="py-3 px-3 text-right">Выручка</th>
              <th scope="col" className="py-3 px-3 text-center w-16">Действие</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100 font-sans-clean">
            {products.map((p) => {
              const isBestseller = p.sellOutPct >= 70;
              const isSlow = p.sellOutPct < 40;
              const isSoldOut = p.stockRemaining === 0 && p.unitsOrdered > 0;
              return (
                <tr
                  key={p.id}
                  onClick={() => onSelect(p)}
                  className="hover:bg-amber-50/40 transition-colors cursor-pointer"
                >
                  <td className="py-2.5 px-4">
                    <div className="h-14 w-11 overflow-hidden rounded bg-stone-100 border border-stone-200 shadow-2xs">
                      <ProductImage
                        src={p.image}
                        alt={p.styleName}
                        className="h-full w-full object-cover object-top"
                        fallbackClassName="h-full w-full"
                      />
                    </div>
                  </td>
                  <td className="py-2.5 px-4">
                    <div className="font-serif-luxury text-sm font-semibold text-stone-900">{p.styleName}</div>
                    <div className="text-[11px] text-stone-500">
                      {p.colorCode || p.color}
                      {p.fabrication && (
                        <span className="block text-[10px] text-stone-400 truncate max-w-xs">{p.fabrication}</span>
                      )}
                    </div>
                  </td>
                  <td className="py-2.5 px-3">
                    <span className="text-stone-800 font-medium">{p.silhouette}</span>
                    <span className="block text-[10px] text-stone-400">{p.linesheet}</span>
                  </td>
                  <td className="py-2.5 px-3 text-right font-medium text-stone-800 tabular-nums">
                    {p.unitsOrdered} <span className="text-[10px] text-stone-400 font-normal">шт.</span>
                  </td>
                  <td className="py-2.5 px-3 text-right tabular-nums">
                    <span className="font-semibold text-stone-900 text-sm">{p.unitsSold}</span>
                    <span className="text-[10px] text-stone-400"> шт.</span>
                  </td>
                  <td className="py-2.5 px-3 text-right tabular-nums">
                    {isSoldOut ? (
                      <span className="text-rose-700 font-medium">Нет в наличии (0)</span>
                    ) : (
                      <span className="text-stone-700">{p.stockRemaining} шт.</span>
                    )}
                  </td>
                  <td className="py-2.5 px-4 text-right tabular-nums">
                    <div className="flex items-center justify-end gap-2">
                      <div className="w-14 h-1.5 bg-stone-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full ${
                            isBestseller ? 'bg-emerald-600' : isSlow ? 'bg-amber-500' : 'bg-stone-600'
                          }`}
                          style={{ width: `${Math.min(100, p.sellOutPct)}%` }}
                        />
                      </div>
                      <span
                        className={`font-semibold text-xs ${
                          isBestseller ? 'text-emerald-800' : isSlow ? 'text-amber-800' : 'text-stone-800'
                        }`}
                      >
                        {p.unitsSold} / {p.unitsOrdered} шт.
                      </span>
                    </div>
                    <div className="mt-0.5 text-[10px] text-stone-400 text-right">Продано / заказано</div>
                  </td>
                  <td className="py-2.5 px-3 text-right tabular-nums">
                    <div className="font-medium text-stone-900">€{p.suggRetailEur}</div>
                    <div className="text-[10px] text-stone-400">Whs: €{p.wholesaleEur}</div>
                  </td>
                  <td className="py-2.5 px-3 text-right tabular-nums">
                    <div className="font-medium text-stone-900">
                      €{p.realizedRevenueEur.toLocaleString('it-IT')}
                    </div>
                    <div className="text-[10px] text-stone-400">
                      Tot Whs: €{p.totalWholesaleEur.toLocaleString('it-IT')}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelect(p);
                      }}
                      className="inline-flex items-center justify-center rounded p-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-900 transition cursor-pointer"
                      title="Открыть карточку"
                      aria-label={`Открыть ${p.styleName}`}
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
