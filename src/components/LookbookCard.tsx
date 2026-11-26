import { AlertTriangle, Eye } from 'lucide-react';
import type { ProductPerformance } from '../types/merchandising';
import { ProductImage } from './ProductImage';

interface LookbookCardProps {
  product: ProductPerformance;
  onSelect: (product: ProductPerformance) => void;
}

export function LookbookCard({ product, onSelect }: LookbookCardProps) {
  const isBestseller = product.sellOutPct >= 70;
  const isSoldOut = product.stockRemaining === 0 && product.unitsOrdered > 0;
  const isSlow = product.sellOutPct < 40;

  return (
    <div
      onClick={() => onSelect(product)}
      className="group relative flex flex-col overflow-hidden rounded-lg border border-stone-200 bg-white transition-all hover:border-stone-400 hover:shadow-md cursor-pointer"
    >
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-stone-100">
        <ProductImage
          src={product.image}
          alt={product.styleName}
          className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
          fallbackClassName="h-full w-full"
        />

        <div className="absolute top-2 left-2 flex items-center gap-1.5 bg-white/90 backdrop-blur-xs px-2 py-0.5 text-[11px] font-medium text-stone-800 rounded shadow-2xs">
          <span>{product.silhouette}</span>
        </div>

        <div
          className={`absolute top-2 right-2 px-2 py-0.5 text-xs font-semibold rounded shadow-2xs backdrop-blur-xs tabular-nums ${
            isSoldOut
              ? 'bg-rose-900 text-white'
              : isBestseller
                ? 'bg-emerald-900 text-white'
                : isSlow
                  ? 'bg-amber-100 text-amber-900 border border-amber-300'
                  : 'bg-white/90 text-stone-900'
          }`}
        >
          {isSoldOut ? 'РАСПРОДАНО' : `Продано: ${product.unitsSold} шт.`}
        </div>

        <div className="absolute inset-0 flex items-center justify-center bg-stone-900/30 opacity-0 backdrop-blur-[2px] transition-opacity duration-300 group-hover:opacity-100">
          <span className="inline-flex items-center gap-1.5 rounded bg-white px-3 py-1.5 text-xs font-medium text-stone-900 shadow">
            <Eye className="h-3.5 w-3.5" />
            Открыть карточку
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="font-serif-luxury text-lg font-semibold tracking-wide text-stone-900 group-hover:text-amber-900 transition-colors">
              {product.styleName}
            </h3>
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-stone-500 font-sans-clean">
              <span>{product.colorCode || product.color}</span>
              {product.styleNumber && (
                <>
                  <span aria-hidden="true" className="text-stone-300">·</span>
                  <span className="font-mono text-[11px] tabular-nums">#{product.styleNumber}</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="mt-3">
          <div className="flex justify-between text-xs font-sans-clean tabular-nums">
            <span className="text-stone-600 font-medium">
              Продано: <strong className="text-stone-900">{product.unitsSold} шт.</strong>
            </span>
            <span className="font-semibold text-stone-800">Заказано: {product.unitsOrdered} шт.</span>
          </div>
          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-stone-100">
            <div
              className={`h-full transition-all duration-300 ${
                isBestseller ? 'bg-emerald-600' : isSlow ? 'bg-amber-500' : 'bg-stone-600'
              }`}
              style={{ width: `${Math.min(100, product.sellOutPct)}%` }}
            />
          </div>
          <div className="mt-1 flex items-center justify-between text-[10px] text-stone-400 font-mono tabular-nums">
            <span>Остаток: {product.stockRemaining} шт.</span>
            <span>{product.sellOutPct.toFixed(1)}%</span>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 border-t border-stone-100 pt-3 text-xs tabular-nums">
          <div>
            <span className="block text-stone-400 text-[11px]">Розница / опт</span>
            <span className="font-medium text-stone-800">
              €{product.suggRetailEur}{' '}
              <span className="text-stone-400 font-normal">/ €{product.wholesaleEur}</span>
            </span>
          </div>
          <div className="text-right">
            <span className="block text-stone-400 text-[11px]">Остаток</span>
            <span className="font-medium text-stone-800">
              {product.stockRemaining === 0 ? (
                <span className="text-rose-700 font-semibold">0 шт.</span>
              ) : (
                `${product.stockRemaining} шт.`
              )}
            </span>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-1 text-[11px] text-stone-500">
          {Object.entries(product.sizesOrdered).map(([size, ordered]) => {
            const sold = product.sizesSold[size] || 0;
            const rem = ordered - sold;
            return (
              <span
                key={size}
                className={`px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums ${
                  rem <= 0
                    ? 'bg-rose-50 text-rose-800 line-through decoration-rose-400'
                    : 'bg-stone-100 text-stone-700'
                }`}
                title={`Size ${size}: ${sold} sold of ${ordered} ordered (${rem} remaining)`}
              >
                {size}:{sold}/{ordered}
              </span>
            );
          })}
        </div>

        <div className="mt-auto pt-2.5 border-t border-stone-100 text-[10px] text-stone-400 flex items-center justify-between gap-2">
          <span className="truncate">{product.poNumbers.join(', ')}</span>
          {product.stockRemaining === 1 && (
            <span className="inline-flex items-center gap-1 text-amber-700 font-medium shrink-0">
              <AlertTriangle className="h-3 w-3" /> 1 Left
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
