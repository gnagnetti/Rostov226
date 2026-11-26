import { BarChart3, Download, FileText, Grid, LayoutGrid, Ruler, Search } from 'lucide-react';
import type { FilterState, ViewMode } from '../types/merchandising';

interface FilterBarProps {
  filters: FilterState;
  onFilterChange: (next: FilterState) => void;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  allSilhouettes: string[];
  allPOs: string[];
  resultCount: number;
  totalCount: number;
  onOpenReport: () => void;
}

export function FilterBar({
  filters,
  onFilterChange,
  viewMode,
  onViewModeChange,
  allSilhouettes,
  allPOs,
  resultCount,
  totalCount,
  onOpenReport,
}: FilterBarProps) {
  const tabs: Array<{ id: ViewMode; label: string; icon: typeof LayoutGrid }> = [
    { id: 'lookbook', label: 'Галерея моделей', icon: LayoutGrid },
    { id: 'table', label: 'Таблица', icon: Grid },
    { id: 'categories', label: 'Категории', icon: BarChart3 },
    { id: 'sizes', label: 'Размерная сетка', icon: Ruler },
    { id: 'linesheets', label: 'Заказы', icon: FileText },
  ];

  return (
    <div className="space-y-3 rounded-lg border border-stone-200 bg-white p-3 sm:p-4 shadow-2xs">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-md bg-stone-100 p-1">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = viewMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onViewModeChange(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active ? 'bg-white text-stone-900 shadow-2xs' : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="relative min-w-[260px] flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
          <input
            type="text"
            value={filters.search}
            onChange={(e) => onFilterChange({ ...filters, search: e.target.value })}
            placeholder="Поиск по модели, артикулу, цвету или составу ткани…"
            className="w-full rounded border border-stone-200 bg-stone-50/60 py-1.5 pl-9 pr-7 text-xs text-stone-900 placeholder-stone-400 focus:border-stone-400 focus:bg-white focus:outline-hidden"
          />
          {filters.search && (
            <button
              type="button"
              onClick={() => onFilterChange({ ...filters, search: '' })}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-stone-400 hover:text-stone-700 cursor-pointer"
              aria-label="Очистить поиск"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-stone-100 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            <span className="text-stone-500">Категория:</span>
            <select
              value={filters.silhouette}
              onChange={(e) => onFilterChange({ ...filters, silhouette: e.target.value })}
              className="rounded border border-stone-200 bg-white py-1 px-2 text-xs text-stone-800 focus:border-stone-400 focus:outline-hidden"
            >
              <option value="all">Все категории</option>
              {allSilhouettes.map((sil) => (
                <option key={sil} value={sil}>
                  {sil}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-stone-500">Уровень продаж:</span>
            <select
              value={filters.performanceTier}
              onChange={(e) => onFilterChange({ ...filters, performanceTier: e.target.value })}
              className="rounded border border-stone-200 bg-white py-1 px-2 text-xs text-stone-800 focus:border-stone-400 focus:outline-hidden"
            >
              <option value="all">Все уровни</option>
              <option value="bestseller">Лидеры продаж (≥70%)</option>
              <option value="healthy">Стабильные продажи (40–69%)</option>
              <option value="slow">Низкие продажи (&lt;40%)</option>
              <option value="soldout">Распродано (100%)</option>
            </select>
          </div>

          {allPOs.length > 0 && (
            <div className="flex items-center gap-1.5">
              <span className="text-stone-500">Заказ:</span>
              <select
                value={filters.poFilter}
                onChange={(e) => onFilterChange({ ...filters, poFilter: e.target.value })}
                className="rounded border border-stone-200 bg-white py-1 px-2 text-xs text-stone-800 focus:border-stone-400 focus:outline-hidden"
              >
                <option value="all">Все заказы</option>
                {allPOs.map((po) => (
                  <option key={po} value={po}>
                    {po}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span className="text-stone-500">Сортировка:</span>
            <select
              value={filters.sortBy}
              onChange={(e) => onFilterChange({ ...filters, sortBy: e.target.value })}
              className="rounded border border-stone-200 bg-white py-1 px-2 text-xs font-medium text-stone-800 focus:border-stone-400 focus:outline-hidden"
            >
              <option value="soldDesc">Продано: от большего к меньшему</option>
              <option value="sellOutDesc">Продажи %: от большего к меньшему</option>
              <option value="orderedDesc">Заказано: от большего к меньшему</option>
              <option value="stockDesc">Остаток: от большего к меньшему</option>
              <option value="revenueDesc">Выручка (€)</option>
              <option value="nameAsc">Название модели (А → Я)</option>
              <option value="sellOutAsc">Продажи %: от меньшего к большему</option>
            </select>
          </div>

          <span className="text-stone-300" aria-hidden="true">|</span>
          <span className="text-stone-500 tabular-nums">
            Показано <strong className="text-stone-800">{resultCount}</strong> из {totalCount} моделей
          </span>

          <button
            type="button"
            onClick={onOpenReport}
            className="inline-flex items-center gap-1.5 rounded border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 shadow-2xs transition hover:bg-stone-50 hover:border-stone-400 whitespace-nowrap shrink-0 cursor-pointer"
            title="Скачать отчёт"
          >
            <Download className="h-3.5 w-3.5 text-stone-600" />
            <span>Скачать отчёт</span>
          </button>
        </div>
      </div>
    </div>
  );
}
