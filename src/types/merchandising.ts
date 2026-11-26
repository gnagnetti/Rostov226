export interface BoutiqueInfo {
  name: string;
  location: string;
  address: string;
  representative: string;
  email: string;
  customerId: string;
  reportDate: string;
  orderSeason: string;
  clientLines?: string[];
}

export interface OrderLine {
  id: string;
  poNumber: string;
  styleName: string;
  styleNumber: string;
  color: string;
  colorCode: string;
  silhouette: string;
  materials?: string;
  fabrication: string;
  countryOfOrigin?: string;
  sizes: Record<string, number>;
  suggRetailEur: number;
  wholesaleEur: number;
  unitsOrdered: number;
  totalEur: number;
  status?: string;
}

export interface PhotoCatalogEntry {
  styleName: string;
  colorName: string;
  image: string;
  linesheet: string;
  silhouetteName: string;
}

export interface SellOutRow {
  style: string;
  styleClean: string;
  colour: string;
  colorPrefix: string;
  size: string;
  qtySold: number;
  silhouette?: string;
  rawLine?: string;
}

export interface ProductPerformance {
  id: string;
  styleName: string;
  styleClean: string;
  styleNumber: string;
  color: string;
  colorCode: string;
  colorPrefix: string;
  silhouette: string;
  fabrication: string;
  image: string;
  linesheet: string;
  wholesaleEur: number;
  suggRetailEur: number;
  unitsOrdered: number;
  unitsSold: number;
  stockRemaining: number;
  sellOutPct: number;
  totalWholesaleEur: number;
  totalRetailEur: number;
  realizedRevenueEur: number;
  poNumbers: string[];
  sizesOrdered: Record<string, number>;
  sizesSold: Record<string, number>;
}

export type ViewMode = 'lookbook' | 'table' | 'categories' | 'sizes' | 'linesheets';

export interface FilterState {
  search: string;
  silhouette: string;
  linesheet: string;
  performanceTier: string;
  sortBy: string;
  poFilter: string;
}

export interface ConvertedRow {
  Style: string;
  Name: string;
  Color: string;
  Size: string;
  Units: number | string;
}

export interface CollectionColorVariant {
  name: string;
  code: string;
  image: string | null;
}

export interface CollectionObjection {
  objection: string;
  response: string;
}

export interface CollectionModelData {
  id: string;
  name: string;
  description: string;
  colors: CollectionColorVariant[];
  styling: string[];
  salesTips: string[];
  objections: CollectionObjection[];
}

export type TrainingLanguage = 'ru' | 'it' | 'en' | 'pl';

export interface MultilingualText {
  it: string;
  en: string;
  ru: string;
  pl: string;
}

export interface TrainingLookItem {
  name: string;
  image: string;
  role: string;
}

export interface TrainingLook {
  title: string;
  itemsListText: string;
  items: TrainingLookItem[];
}

export interface TrainingCardData {
  modelName: string;
  modelId: string;
  season: MultilingualText;
  heroImage: string;
  hasTechnicalData: boolean;
  description: MultilingualText;
  colors: Array<{
    name: MultilingualText;
    code: string;
    image: string;
  }>;
  stylingLooks: {
    it: TrainingLook[];
    en: TrainingLook[];
    ru: TrainingLook[];
    pl: TrainingLook[];
  };
  stylingRaw?: string[];
  salesTips: {
    it: string[];
    en: string[];
    ru: string[];
    pl: string[];
  };
  objections: {
    it: CollectionObjection[];
    en: CollectionObjection[];
    ru: CollectionObjection[];
    pl: CollectionObjection[];
  };
}
