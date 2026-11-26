import { AlertCircle, Euro, Layers, Package, TrendingUp } from 'lucide-react';
import type { OrderLine, ProductPerformance } from '../types/merchandising';

interface KpiStripProps {
  products: ProductPerformance[];
  orders: OrderLine[];
}

export function KpiStrip({ products, orders }: KpiStripProps) {
  const totalOrdered = products.reduce((s, p) => s + p.unitsOrdered, 0);
  const totalSold = products.reduce((s, p) => s + p.unitsSold, 0);
  const totalStock = Math.max(0, totalOrdered - totalSold);
  const sellOutPct = totalOrdered > 0 ? (totalSold / totalOrdered) * 100 : 0;
  const totalWholesale = products.reduce((s, p) => s + p.totalWholesaleEur, 0);
  const realizedRevenue = products.reduce((s, p) => s + p.realizedRevenueEur, 0);
  const potentialRevenue = products.reduce((s, p) => s + p.totalRetailEur, 0);
  const bestsellersCount = products.filter((p) => p.sellOutPct >= 70).length;
  const slowMoversCount = products.filter((p) => p.sellOutPct < 40).length;
  const activePOsCount = new Set(orders.map((o) => o.poNumber)).size;

  return (
    <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      <div className="rounded-lg border border-stone-200 bg-white p-4 shadow-2xs">
        <div className="flex items-center justify-between text-xs text-stone-500 font-sans-clean">
          <span>Общий уровень продаж</span>
          <TrendingUp className="h-4 w-4 text-emerald-700 shrink-0" />
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="font-serif-luxury text-3xl font-semibold text-stone-900 tabular-nums">
            {sellOutPct.toFixed(1)}%
          </span>
          <span className="text-[11px] text-emerald-700 font-medium">Цель 70%</span>
        </div>
        <div className="mt-2 h-1.5 w-full bg-stone-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-emerald-600 transition-all duration-500"
            style={{ width: `${Math.min(100, sellOutPct)}%` }}
          />
        </div>
        <div className="mt-2 text-[10px] text-stone-400 font-mono tabular-nums">
          ({totalSold} / {totalOrdered}) × 100
        </div>
      </div>

      <div className="rounded-lg border border-stone-200 bg-white p-4 shadow-2xs">
        <div className="flex items-center justify-between text-xs text-stone-500 font-sans-clean">
          <span>Продано / заказано</span>
          <Package className="h-4 w-4 text-stone-600 shrink-0" />
        </div>
        <div className="mt-2 flex items-baseline gap-1.5">
          <span className="font-serif-luxury text-3xl font-semibold text-stone-900 tabular-nums">{totalSold}</span>
          <span className="text-xs text-stone-500 font-sans-clean tabular-nums">/ {totalOrdered} шт.</span>
        </div>
        <div className="mt-2 text-xs text-stone-500 tabular-nums">
          <span>Остаток на складе: {totalStock} шт.</span>
        </div>
      </div>

      <div className="rounded-lg border border-stone-200 bg-white p-4 shadow-2xs">
        <div className="flex items-center justify-between text-xs text-stone-500 font-sans-clean">
          <span>Фактическая выручка</span>
          <Euro className="h-4 w-4 text-amber-800 shrink-0" />
        </div>
        <div className="mt-2 flex items-baseline gap-1">
          <span className="font-serif-luxury text-2xl sm:text-3xl font-semibold text-stone-900 tabular-nums">
            €{realizedRevenue.toLocaleString('it-IT')}
          </span>
        </div>
        <div className="mt-2 text-xs text-stone-500 tabular-nums">
          <span>Максимальный потенциал: €{potentialRevenue.toLocaleString('ru-RU')}</span>
        </div>
      </div>

      <div className="rounded-lg border border-stone-200 bg-white p-4 shadow-2xs">
        <div className="flex items-center justify-between text-xs text-stone-500 font-sans-clean">
          <span>Оптовая стоимость</span>
          <Euro className="h-4 w-4 text-stone-500 shrink-0" />
        </div>
        <div className="mt-2 flex items-baseline gap-1">
          <span className="font-serif-luxury text-2xl sm:text-3xl font-semibold text-stone-900 tabular-nums">
            €{totalWholesale.toLocaleString('it-IT')}
          </span>
        </div>
        <div className="mt-2 text-xs text-stone-500">
          <span>Средняя наценка ~2,6×</span>
        </div>
      </div>

      <div className="rounded-lg border border-stone-200 bg-white p-4 shadow-2xs">
        <div className="flex items-center justify-between text-xs text-stone-500 font-sans-clean">
          <span>Ассортимент каталога</span>
          <Layers className="h-4 w-4 text-stone-500 shrink-0" />
        </div>
        <div className="mt-2 flex items-baseline gap-1.5">
          <span className="font-serif-luxury text-3xl font-semibold text-stone-900 tabular-nums">
            {products.length}
          </span>
          <span className="text-xs text-stone-500">артикулов</span>
        </div>
        <div className="mt-2 text-xs text-stone-500 tabular-nums">
          <span>В {activePOsCount} активных заказах</span>
        </div>
      </div>

      <div className="rounded-lg border border-stone-200 bg-white p-4 shadow-2xs">
        <div className="flex items-center justify-between text-xs text-stone-500 font-sans-clean">
          <span>Динамика продаж</span>
          <AlertCircle className="h-4 w-4 text-stone-400 shrink-0" />
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="text-base font-semibold text-emerald-800 tabular-nums">
            {bestsellersCount}{' '}
            <span className="text-xs font-normal text-stone-500">Лидеры (≥70%)</span>
          </span>
        </div>
        <div className="mt-2 text-xs text-amber-800 tabular-nums">
          <span>{slowMoversCount} моделей с продажами ниже 40%</span>
        </div>
      </div>
    </section>
  );
}
