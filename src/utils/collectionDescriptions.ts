import * as XLSX from 'xlsx';
import type {
  CollectionColorVariant,
  CollectionModelData,
  CollectionObjection,
  OrderLine,
  ProductPerformance,
  TrainingCardData,
  TrainingLanguage,
} from '../types/merchandising';
import { parseCsvString } from './excelParser';

let cachedCollectionPromise: Promise<CollectionModelData[]> | null = null;

function normalizeTitle(val: string): string {
  return (val || '').trim().toUpperCase().replace(/\s+/g, ' ');
}

function parseColorVariants(raw: string): CollectionColorVariant[] {
  return (raw || '')
    .split(' | ')
    .map((chunk) => {
      const colonIdx = chunk.indexOf(': ');
      const label = colonIdx >= 0 ? chunk.slice(0, colonIdx) : chunk;
      const url = colonIdx >= 0 ? chunk.slice(colonIdx + 2).trim() : '';
      const m = label.match(/^(.*?)\s*\(([^)]*)\)\s*$/);
      return {
        name: (m ? m[1] : label).trim(),
        code: m ? m[2].trim() : '',
        image: /^https?:\/\//.test(url) ? url : null,
      };
    })
    .filter((c) => c.name);
}

function defaultObjections(modelName?: string): CollectionObjection[] {
  const name = modelName || 'questo modello';
  return [
    {
      objection: `Il design di ${name} sembra troppo essenziale`,
      response: `L'autentica eleganza Luisa Spagnoli risiede nella purezza delle linee; ${name} è concepito come una tela sartoriale che esalta la nobiltà dei tessuti e degli accessori.`,
    },
    {
      objection: 'Timore sulla portabilità delle tonalità proposte',
      response: `Le varianti colore di ${name} sono state accuratamente calibrate dai nostri stilisti per valorizzare ogni incarnato con un'allure sofisticata e senza tempo.`,
    },
    {
      objection: `Come abbinare ${name} nei look quotidiani o da sera?`,
      response: 'Si presta a molteplici interpretazioni: perfetto di giorno con capispalla coordinati o accessori iconici, e luminoso di sera con gioielli scultura e calzature d’impatto.',
    },
    {
      objection: 'Richiesta di dettagli sulla cura e durata del capo',
      response: 'Ogni creazione Luisa Spagnoli nasce da fibre selezionate e controlli artigianali rigorosi, garantendo comfort sensoriale e durata eccezionale nel corso delle stagioni.',
    },
  ];
}

function parseObjections(raw: string, modelName = ''): CollectionObjection[] {
  const cleaned = (raw || '')
    .replace(/!\[\]\([^)]*\)(\{[^}]*\})?/g, ' ')
    .replace(/^\s*Возражение\s+Стратегия преодоления\s*/, '')
    .replace(/---/g, '—')
    .trim();

  if (cleaned.includes('||') || cleaned.includes('->')) {
    const items = cleaned
      .split('||')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((item) => {
        const idx = item.indexOf('->');
        if (idx < 0) return { objection: item, response: '' };
        return {
          objection: item.slice(0, idx).trim().replace(/^\[|\]$/g, '').trim(),
          response: item.slice(idx + 2).trim(),
        };
      })
      .filter((x) => x.objection || x.response);
    if (items.length >= 2) return items;
  }

  const sentences = cleaned
    .split(/(?<=[.?!])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 5);
  const pairs: CollectionObjection[] = [];
  for (let i = 0; i < sentences.length; i += 2) {
    const obj = sentences[i];
    const resp = sentences[i + 1] || obj;
    if (obj) {
      pairs.push({
        objection: obj.replace(/^\[|\]$/g, '').trim(),
        response: resp.replace(/^\[|\]$/g, '').trim(),
      });
    }
  }
  return pairs.length < 2 ? defaultObjections(modelName) : pairs;
}

export function loadCollectionCatalog(): Promise<CollectionModelData[]> {
  if (!cachedCollectionPromise) {
    cachedCollectionPromise = fetch('/assets/226FWCollectionMultilinguaXLS.xlsx')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.arrayBuffer();
      })
      .then((buf) => {
        const wb = XLSX.read(buf, { type: 'array' });
        const rows = XLSX.utils.sheet_to_json<string[]>(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' });
        const headers = (rows[0] || []).map((h) => normalizeTitle(String(h)));
        const colIdx = (...candidates: string[]) =>
          headers.findIndex((h) => candidates.some((c) => h === normalizeTitle(c)));

        const idCol = colIdx('ID');
        const nameCol = colIdx('Nome Modello');
        const descCol = colIdx('Descrizione');
        const colorsCol = colIdx('Colori');
        const stylingCol = colIdx('Styling / Abbinamenti Eng', 'Styling / Abbinamenti');
        const tipsCol = colIdx('Consigli di Vendita');
        const objCol = colIdx('Gestione Obiezioni');

        return rows
          .slice(1)
          .filter((r) => r && r[nameCol])
          .map((r) => {
            const name = String(r[nameCol] || '').trim();
            return {
              id: String(r[idCol] || '').trim(),
              name,
              description: String(r[descCol] || '').trim(),
              colors: parseColorVariants(String(r[colorsCol] || '')),
              styling: String(r[stylingCol] || '')
                .split(/\s*\|\s*/)
                .map((s) => s.trim())
                .filter(Boolean),
              salesTips: String(r[tipsCol] || '')
                .split('|')
                .map((s) => s.trim().replace(/^[-–•]\s*/, '').replace(/^\d+[.)]\s*/, ''))
                .filter(Boolean),
              objections: parseObjections(String(r[objCol] || ''), name),
            };
          });
      })
      .catch(async (err) => {
        try {
          const res = await fetch('/static/226FWCollectionMultilingua.csv');
          const text = (await res.text()).replace(/^\uFEFF/, '');
          const rows = parseCsvString(text, ';');
          return rows
            .slice(1)
            .filter((r) => r && r[0])
            .map((r, idx) => ({
              id: String(idx + 1),
              name: String(r[0] || '').trim(),
              description: '',
              colors: r[1] ? [{ name: String(r[1]).trim(), code: String(r[1]).trim(), image: r[2] || null }] : [],
              styling: String(r[6] || r[5] || '')
                .split(';')
                .map((s) => s.trim())
                .filter(Boolean),
              salesTips: [],
              objections: defaultObjections(String(r[0] || '').trim()),
            }));
        } catch {
          cachedCollectionPromise = null;
          throw err;
        }
      });
  }
  return cachedCollectionPromise;
}

export function findCollectionModel(catalog: CollectionModelData[], styleName: string): CollectionModelData | null {
  const target = normalizeTitle(styleName);
  if (!target) return null;
  const exact = catalog.find((m) => normalizeTitle(m.name) === target);
  if (exact) return exact;
  const firstWord = target.split(' ')[0];
  return (
    catalog.find((m) => normalizeTitle(m.name) === firstWord) ||
    catalog.find((m) => normalizeTitle(m.name).split(' ')[0] === firstWord) ||
    null
  );
}

const wrapMultilingual = (val: string) => ({ it: val, en: val, ru: val, pl: val });

export function mapCollectionModelToTrainingData(model: CollectionModelData, fallbackImage: string): TrainingCardData {
  const hero = model.colors.find((c) => c.image)?.image || fallbackImage || '';
  return {
    modelName: model.name,
    modelId: `ID #${model.id}`,
    season: {
      it: 'Scheda di Formazione Autunno-Inverno 2026/2027',
      en: 'Training Materials Fall-Winter 2026/2027',
      ru: 'Учебные материалы Осень-Зима 2026/2027',
      pl: 'Materiały szkoleniowe Jesień-Zima 2026/2027',
    },
    heroImage: hero,
    hasTechnicalData: true,
    description: wrapMultilingual(model.description),
    colors: model.colors.map((c) => ({
      name: wrapMultilingual(c.name),
      code: c.code,
      image: c.image || hero,
    })),
    stylingLooks: { it: [], en: [], ru: [], pl: [] },
    stylingRaw: model.styling,
    salesTips: {
      it: model.salesTips,
      en: model.salesTips,
      ru: model.salesTips,
      pl: model.salesTips,
    },
    objections: {
      it: model.objections,
      en: model.objections,
      ru: model.objections,
      pl: model.objections,
    },
  };
}

export const CAPRESE_TRAINING_DATA: TrainingCardData = {
  modelName: 'Caprese B',
  modelId: 'ID #3',
  season: {
    it: 'Scheda di Formazione Autunno-Inverno 2026/2027',
    en: 'Training Materials Fall-Winter 2026/2027',
    ru: 'Учебные материалы Осень-Зима 2026/2027',
    pl: 'Materiały szkoleniowe Jesień-Zima 2026/2027',
  },
  heroImage: '/assets/training/caprese_b_hero.png',
  hasTechnicalData: true,
  description: {
    ru: 'Пуловер Caprese B от Luisa Spagnoli — это воплощение изысканного минимализма и безупречного итальянского мастерства. Модель представляет собой фундаментальный элемент гардероба в стиле «тихой роскоши», обеспечивающий идеальный баланс между тактильным комфортом и аристократичной эстетикой.',
    it: 'Il pullover Caprese B di Luisa Spagnoli è la quintessenza del minimalismo raffinato e dell’impeccabile maestria artigianale italiana. Il capo rappresenta un pilastro essenziale del guardaroba in stile «quiet luxury».',
    en: 'The Caprese B pullover by Luisa Spagnoli is the embodiment of refined minimalism and impeccable Italian craftsmanship in the "quiet luxury" aesthetic.',
    pl: 'Sweter Caprese B od Luisa Spagnoli to ucieleśnienie wyrafinowanego minimalizmu i nieskazitelnego włoskiego kunsztu.',
  },
  colors: [
    { name: { ru: 'Cammello', it: 'Cammello', en: 'Camel', pl: 'Wielbłądzi' }, code: '2331', image: '/assets/training/caprese_cammello.png' },
    { name: { ru: 'Nero', it: 'Nero', en: 'Black', pl: 'Czarny' }, code: '0101', image: '/assets/training/caprese_nero.png' },
    { name: { ru: 'Panna', it: 'Panna', en: 'Cream', pl: 'Kremowy' }, code: '0202', image: '/assets/training/caprese_panna.png' },
  ],
  stylingLooks: {
    ru: [
      {
        title: 'Total Look (Cammello)',
        itemsListText: 'Cremina 2331 2219, Caprese B 2331, Fragolino 3274, Ulisside 2240 0038, Iago 2240 0002, Nagorno 0002.',
        items: [
          { name: 'Cremina 2331 2219', image: '/assets/training/look_cremina_cammello.png', role: 'Жилет с капюшоном' },
          { name: 'Caprese B 2331', image: '/assets/training/look_caprese_cammello.png', role: 'Пуловер водолазка' },
          { name: 'Fragolino 3274', image: '/assets/training/look_fragolino.png', role: 'Юбка-карандаш в клетку' },
          { name: 'Ulisside 2240 0038', image: '/assets/training/look_ulisside_cammello.png', role: 'Кожаные сапоги' },
          { name: 'Iago 2240 0002', image: '/assets/training/look_iago.png', role: 'Сумка на плечо' },
          { name: 'Nagorno 0002', image: '/assets/training/look_nagorno.png', role: 'Скульптурные серьги' },
        ],
      },
      {
        title: 'Total Look (Nero)',
        itemsListText: 'Cremina 0101 0101, Caprese B 0101, Fabula 0101, Ulisside 0101 0038, Neanide 0002.',
        items: [
          { name: 'Cremina 0101 0101', image: '/assets/training/look_cremina_nero.png', role: 'Чёрный жилет' },
          { name: 'Caprese B 0101', image: '/assets/training/look_caprese_nero.png', role: 'Чёрная водолазка' },
          { name: 'Fabula 0101', image: '/assets/training/look_fabula.png', role: 'Юбка миди' },
          { name: 'Ulisside 0101 0038', image: '/assets/training/look_ulisside_nero.png', role: 'Чёрные сапоги' },
          { name: 'Neanide 0002', image: '/assets/training/look_neanide.png', role: 'Золотые серьги' },
        ],
      },
    ],
    it: [],
    en: [],
    pl: [],
  },
  salesTips: {
    ru: [
      'Предлагайте Caprese B как универсальную кашемирово-шерстяную основу под жакеты, жилеты и пальто коллекции FW 2026.',
      'Подчёркивайте благородство палитры и идеальную посадку воротника-стойки без сдавливания.',
      'Рекомендуйте сочетать с юбкой-карандаш Fragolino или кожаной юбкой для деловых и вечерних выходов.',
    ],
    it: ['Proponi Caprese B come base versatile sotto blazer e cappotti FW 2026.'],
    en: ['Position Caprese B as a versatile quiet-luxury foundation under blazers and coats.'],
    pl: ['Polecaj Caprese B jako uniwersalną bazę pod marynarki i płaszcze FW 2026.'],
  },
  objections: {
    ru: defaultObjections('Caprese B'),
    it: defaultObjections('Caprese B'),
    en: defaultObjections('Caprese B'),
    pl: defaultObjections('Caprese B'),
  },
};

export function generateDefaultTrainingData(
  modelName: string,
  modelNumber: string,
  image: string,
  silhouette: string,
  colorName: string,
  fabrication: string,
): TrainingCardData {
  if (modelName.trim().toUpperCase().includes('CAPRESE')) return CAPRESE_TRAINING_DATA;
  const cat = silhouette || 'Capo Sartoriale';
  const hero = image || '/assets/training/caprese_b_hero.png';
  const idLabel = modelNumber ? `Mod. #${modelNumber}` : 'ID #LS-26';
  const hasTech = Boolean(fabrication && fabrication.length > 3);

  const colors = [
    { name: wrapMultilingual(colorName || 'Marrone Fondente'), code: '3331', image: hero },
    { name: wrapMultilingual('Nero Assoluto'), code: '0101', image: '/assets/training/look_cremina_nero.png' },
    { name: wrapMultilingual('Cammello Caldo'), code: '2331', image: '/assets/training/caprese_cammello.png' },
  ];

  const ruDesc = hasTech
    ? `Модель ${modelName} от Luisa Spagnoli переосмысливает категорию «${cat}» через призму сдержанной роскоши и вневременного итальянского стиля. Модель выполнена из ткани ${fabrication}, обеспечивая идеальную посадку и драпировку.`
    : `Модель ${modelName} от Luisa Spagnoli переосмысливает категорию «${cat}» через призму сдержанной роскоши и вневременного итальянского стиля. Безупречный крой и внимание к каждой детали гарантируют идеальную посадку.`;

  const itDesc = hasTech
    ? `Il modello ${modelName} di Luisa Spagnoli reinterpreta la categoria ${cat} attraverso una visione di lusso discreto e contemporaneo. Realizzato con eccellenza in ${fabrication}, unisce comfort e drappeggio magistrale.`
    : `Il modello ${modelName} di Luisa Spagnoli reinterpreta la categoria ${cat} attraverso una visione di lusso discreto e contemporaneo.`;

  const enDesc = hasTech
    ? `The ${modelName} style by Luisa Spagnoli reinterprets the ${cat} category through the lens of refined Italian quiet luxury. Expertly tailored in ${fabrication}, offering superior comfort and fluid structure.`
    : `The ${modelName} style by Luisa Spagnoli reinterprets the ${cat} category through the lens of refined Italian quiet luxury.`;

  const plDesc = hasTech
    ? `Model ${modelName} od Luisa Spagnoli na nowo definiuje kategorię ${cat} poprzez pryzmat dyskretnego luksusu. Wykonany z materiału ${fabrication}, łączy wygodę z perfekcyjnym układaniem się tkaniny.`
    : `Model ${modelName} od Luisa Spagnoli na nowo definiuje kategorię ${cat} poprzez pryzmat dyskretnego luksusu.`;

  const looksRu = [
    {
      title: 'Дневной подиумный образ (Total Look)',
      itemsListText: `${modelName}, Cremina 2331, Ulisside 2240, Iago 2240, Nagorno 0002.`,
      items: [
        { name: modelName, image: hero, role: 'Ключевая модель' },
        { name: 'Cremina 2331', image: '/assets/training/look_cremina_cammello.png', role: 'Шерстяной жилет с капюшоном' },
        { name: 'Ulisside 2240', image: '/assets/training/look_ulisside_cammello.png', role: 'Высокие кожаные сапоги' },
        { name: 'Iago 2240', image: '/assets/training/look_iago.png', role: 'Знаковая сумка' },
        { name: 'Nagorno 0002', image: '/assets/training/look_nagorno.png', role: 'Золотые серьги' },
      ],
    },
    {
      title: 'Вечерний образ (Runway & Evening)',
      itemsListText: `${modelName}, Fabula 0101, Ulisside 0101, Neanide 0002.`,
      items: [
        { name: modelName, image: hero, role: 'Ключевая модель' },
        { name: 'Fabula 0101', image: '/assets/training/look_fabula.png', role: 'Струящаяся юбка' },
        { name: 'Ulisside 0101', image: '/assets/training/look_ulisside_nero.png', role: 'Чёрные кожаные сапоги' },
        { name: 'Neanide 0002', image: '/assets/training/look_neanide.png', role: 'Двойные золотые серьги' },
      ],
    },
  ];

  const tipsRu = [
    `Подчёркивайте благородство посадки ${modelName} и итальянское происхождение материалов (Made in Italy).`,
    `Предлагайте клиентке готовый Total Look с аксессуарами Iago и обувью Ulisside для повышения среднего чека.`,
    'Делайте акцент на универсальности модели — она легко адаптируется от дневного делового стиля к вечернему.',
  ];

  return {
    modelName: modelName.charAt(0).toUpperCase() + modelName.slice(1),
    modelId: idLabel,
    season: {
      it: 'Scheda di Formazione Autunno-Inverno 2026/2027',
      en: 'Training Materials Fall-Winter 2026/2027',
      ru: 'Учебные материалы Осень-Зима 2026/2027',
      pl: 'Materiały szkoleniowe Jesień-Zima 2026/2027',
    },
    heroImage: hero,
    hasTechnicalData: hasTech,
    description: { it: itDesc, ru: ruDesc, en: enDesc, pl: plDesc },
    colors,
    stylingLooks: { it: looksRu, en: looksRu, ru: looksRu, pl: looksRu },
    salesTips: { it: tipsRu, en: tipsRu, ru: tipsRu, pl: tipsRu },
    objections: {
      it: defaultObjections(modelName),
      en: defaultObjections(modelName),
      ru: defaultObjections(modelName),
      pl: defaultObjections(modelName),
    },
  };
}

const SIZE_ORDER = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'];

function cleanStyleMatch(val: string): string {
  return (val || '')
    .toUpperCase()
    .replace(/\b\d{3,4}\b/g, ' ')
    .replace(/[^A-Z0-9À-Ü\u0400-\u04FF ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function compareSizes(a: string, b: string): number {
  const ai = SIZE_ORDER.indexOf(a.toUpperCase());
  const bi = SIZE_ORDER.indexOf(b.toUpperCase());
  if (ai >= 0 && bi >= 0) return ai - bi;
  const an = Number(a);
  const bn = Number(b);
  if (!isNaN(an) && !isNaN(bn)) return an - bn;
  return a.localeCompare(b);
}

function matchesColorCode(product: ProductPerformance, colorCode: string): boolean {
  const extract = (v: string) => (String(v).match(/\d{3,4}/g) || []).map((d) => d.replace(/^0+/, ''));
  const target = extract(colorCode);
  if (!target.length) return false;
  const prodNums = [...extract(product.colorCode || ''), ...extract(product.colorPrefix || '')];
  return prodNums.some((d) => target.includes(d));
}

export interface SizeCurveSummary {
  found: boolean;
  sizes: Array<{ size: string; ordered: number; sold: number; left: number }>;
  ordered: number;
  sold: number;
  left: number;
  verified: boolean;
}

export function checkSizeCurve(modelName: string, products: ProductPerformance[], colorCode?: string): SizeCurveSummary {
  const key = cleanStyleMatch(modelName);
  if (!key) return { found: false, sizes: [], ordered: 0, sold: 0, left: 0, verified: false };

  let matched = products.filter(
    (p) => cleanStyleMatch(p.styleClean || '') === key || cleanStyleMatch(p.styleName) === key,
  );
  if (!matched.length) {
    matched = products.filter(
      (p) => cleanStyleMatch(p.styleName).startsWith(`${key} `) || cleanStyleMatch(p.styleClean || '').startsWith(`${key} `),
    );
  }
  if (colorCode) {
    matched = matched.filter((p) => matchesColorCode(p, colorCode));
  }

  const sizeAcc: Record<string, { size: string; ordered: number; sold: number; left: number }> = {};
  let ordered = 0;
  let sold = 0;

  for (const p of matched) {
    ordered += Number(p.unitsOrdered || 0);
    sold += Number(p.unitsSold || 0);
    const keys = new Set([...Object.keys(p.sizesOrdered || {}), ...Object.keys(p.sizesSold || {})]);
    keys.forEach((sz) => {
      const ord = Number((p.sizesOrdered || {})[sz] || 0);
      const sld = Number((p.sizesSold || {})[sz] || 0);
      if (!sizeAcc[sz]) sizeAcc[sz] = { size: sz, ordered: 0, sold: 0, left: 0 };
      sizeAcc[sz].ordered += ord;
      sizeAcc[sz].sold += sld;
    });
  }

  const sizes = Object.values(sizeAcc)
    .filter((s) => s.ordered > 0 || s.sold > 0)
    .map((s) => ({ ...s, left: Math.max(0, s.ordered - s.sold) }))
    .sort((a, b) => compareSizes(a.size, b.size));

  const sumOrd = sizes.reduce((s, x) => s + x.ordered, 0);
  const sumSld = sizes.reduce((s, x) => s + x.sold, 0);

  return {
    found: matched.length > 0,
    sizes,
    ordered,
    sold,
    left: Math.max(0, ordered - sold),
    verified: matched.length > 0 && sumOrd === ordered && sumSld === sold && sizes.every((s) => s.sold <= s.ordered),
  };
}

export function extractStylingMentions(text: string): Array<{ name: string; code: string }> {
  const withoutUrls = text.replace(/\(https?:\/\/[^)]*?\.(?:jpe?g|png|webp|gif)\)/gi, ' ');
  const re = /\b([A-ZÀ-Þ][A-Za-zÀ-ÿ]*(?: [A-ZÀ-Þ](?![A-Za-zÀ-ÿ]))?)\s+(\d{4})\b/g;
  const result: Array<{ name: string; code: string }> = [];
  const seen = new Set<string>();
  const stopWords = new Set(['Vetrina', 'Look', 'Bambola', 'Variant', 'Total']);
  let m: RegExpExecArray | null;
  while ((m = re.exec(withoutUrls)) !== null) {
    if (stopWords.has(m[1])) continue;
    const key = `${m[1]}|${m[2]}`;
    if (!seen.has(key)) {
      seen.add(key);
      result.push({ name: m[1], code: m[2] });
    }
  }
  return result;
}

export function splitStylingParts(text: string): Array<{ type: 'text' | 'img'; value: string }> {
  const re = /\((https?:\/\/[^)]*?\.(?:jpe?g|png|webp|gif))\)/gi;
  const parts: Array<{ type: 'text' | 'img'; value: string }> = [];
  const seenImgs = new Set<string>();
  let lastIdx = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m.index > lastIdx) parts.push({ type: 'text', value: text.slice(lastIdx, m.index) });
    if (!seenImgs.has(m[1])) {
      parts.push({ type: 'img', value: encodeURI(m[1]) });
      seenImgs.add(m[1]);
    }
    lastIdx = m.index + m[0].length;
  }
  if (lastIdx < text.length) parts.push({ type: 'text', value: text.slice(lastIdx) });
  return parts.filter((p) => p.type === 'img' || p.value.trim());
}

export interface BoutiqueAvailability {
  sizeStock?: Record<string, number>;
  isOrdered: boolean;
  orderedQty: number;
  soldQty: number;
  stockRemaining: number;
  isAvailable: boolean;
  isSoldOut: boolean;
}

export function checkBoutiqueAvailability(
  modelName: string,
  products: ProductPerformance[] = [],
  orders: OrderLine[] = [],
): BoutiqueAvailability {
  if (!modelName) {
    return { isOrdered: false, orderedQty: 0, soldQty: 0, stockRemaining: 0, isAvailable: false, isSoldOut: false };
  }
  const clean = modelName
    .replace(/\b(платье|жакет|пальто|юбка|блузка|брюки|костюм|кардиган|топ|рубашка|сапоги|серьги|сумка|gilet|pullover|gonna|stivali|borsa|orecchini|pantaloni|tunic|dress|skirt|boots|bag|earrings)\b/gi, ' ')
    .replace(/\b\d{3,4}\b/g, ' ')
    .replace(/[^\w\s\u0400-\u04FF]/g, ' ')
    .trim()
    .toUpperCase();
  const key = clean.split(/\s+/).filter((w) => w.length >= 3 && !/^\d+$/.test(w))[0] || clean;

  const matched = products.filter((p) => {
    const sc = (p.styleClean || p.styleName).toUpperCase();
    const sn = (p.styleName || '').toUpperCase();
    return sc === key || sc.startsWith(key) || sn.includes(key) || key.includes(sc);
  });

  if (matched.length > 0) {
    const orderedQty = matched.reduce((s, p) => s + p.unitsOrdered, 0);
    const soldQty = matched.reduce((s, p) => s + p.unitsSold, 0);
    const stockRemaining = Math.max(0, orderedQty - soldQty);
    const sizeStock: Record<string, number> = {};
    matched.forEach((p) => {
      Object.entries(p.sizesOrdered || {}).forEach(([sz, ord]) => {
        const rem = Number(ord || 0) - Number((p.sizesSold || {})[sz] || 0);
        sizeStock[sz] = (sizeStock[sz] || 0) + Math.max(0, rem);
      });
    });
    return {
      sizeStock,
      isOrdered: orderedQty > 0,
      orderedQty,
      soldQty,
      stockRemaining,
      isAvailable: stockRemaining > 0,
      isSoldOut: orderedQty > 0 && stockRemaining === 0,
    };
  }

  const matchedOrders = orders.filter((o) => {
    const sn = (o.styleName || '').toUpperCase();
    return sn === key || sn.startsWith(key) || key.includes(sn);
  });
  if (matchedOrders.length > 0) {
    const orderedQty = matchedOrders.reduce((s, o) => s + o.unitsOrdered, 0);
    return {
      isOrdered: true,
      orderedQty,
      soldQty: 0,
      stockRemaining: orderedQty,
      isAvailable: orderedQty > 0,
      isSoldOut: false,
    };
  }

  return { isOrdered: false, orderedQty: 0, soldQty: 0, stockRemaining: 0, isAvailable: false, isSoldOut: false };
}

export function formatAvailabilityLabels(avail: BoutiqueAvailability, lang: TrainingLanguage) {
  let base: { orderedBadge: string; availabilityBadge: string; shortStatus: string };
  switch (lang) {
    case 'it':
      base = {
        orderedBadge: avail.isOrdered ? `Ordinato (${avail.orderedQty} pz)` : 'Non ordinato',
        availabilityBadge: avail.isOrdered
          ? avail.isAvailable
            ? `Disponibile: ${avail.stockRemaining} pz (non venduto)`
            : 'Esaurito (0 pz disponibili)'
          : 'Non a catalogo boutique',
        shortStatus: avail.isOrdered
          ? avail.isAvailable
            ? `Ordinato (${avail.orderedQty} pz) · Disponibile (${avail.stockRemaining} pz non venduti)`
            : `Ordinato (${avail.orderedQty} pz) · Esaurito`
          : 'Non ordinato (0 pz in boutique)',
      };
      break;
    case 'ru':
      base = {
        orderedBadge: avail.isOrdered ? `Заказано (${avail.orderedQty} шт.)` : 'Не заказывалось',
        availabilityBadge: avail.isOrdered
          ? avail.isAvailable
            ? `В наличии: ${avail.stockRemaining} шт. (не продано)`
            : 'Распродано (0 шт. в наличии)'
          : 'Нет в ассортименте бутика',
        shortStatus: avail.isOrdered
          ? avail.isAvailable
            ? `Заказано (${avail.orderedQty} шт.) · В наличии (${avail.stockRemaining} шт.)`
            : `Заказано (${avail.orderedQty} шт.) · Распродано`
          : 'Не заказывалось (0 шт.)',
      };
      break;
    case 'pl':
      base = {
        orderedBadge: avail.isOrdered ? `Zamówiono (${avail.orderedQty} szt.)` : 'Nie zamówiono',
        availabilityBadge: avail.isOrdered
          ? avail.isAvailable
            ? `Dostępne: ${avail.stockRemaining} szt.`
            : 'Wyprzedane (0 szt.)'
          : 'Brak w katalogu butiku',
        shortStatus: avail.isOrdered
          ? avail.isAvailable
            ? `Zamówiono (${avail.orderedQty} szt.) · Dostępne (${avail.stockRemaining} szt.)`
            : `Zamówiono (${avail.orderedQty} szt.) · Wyprzedane`
          : 'Nie zamówiono (0 szt.)',
      };
      break;
    default:
      base = {
        orderedBadge: avail.isOrdered ? `Ordered (${avail.orderedQty} pcs)` : 'Not ordered',
        availabilityBadge: avail.isOrdered
          ? avail.isAvailable
            ? `In Stock: ${avail.stockRemaining} pcs`
            : 'Sold Out (0 pcs)'
          : 'Not in boutique catalog',
        shortStatus: avail.isOrdered
          ? avail.isAvailable
            ? `Ordered (${avail.orderedQty} pcs) · Available (${avail.stockRemaining} pcs)`
            : `Ordered (${avail.orderedQty} pcs) · Sold Out`
          : 'Not ordered (0 pcs)',
      };
  }

  const sizeEntries = Object.entries(avail.sizeStock || {})
    .map(([sz, qty]) => `${sz}: ${qty}`)
    .join(' · ');
  if (sizeEntries && avail.isAvailable) {
    base.availabilityBadge = sizeEntries;
    base.shortStatus = `${base.shortStatus} · ${sizeEntries}`;
  }
  return base;
}

export function generateTrainingHtml(
  data: TrainingCardData,
  lang: TrainingLanguage = 'ru',
  products: ProductPerformance[] = [],
  orders: OrderLine[] = [],
): string {
  const labels = {
    it: {
      analysis: `ANALISI ${data.modelName.toUpperCase()}`,
      desc: 'DESCRIZIONE',
      colors: 'VARIANTI COLORE',
      styling: 'STYLING & VETRINE',
      sales: 'CONSIGLI DI VENDITA',
      objections: 'GESTIONE OBIEZIONI',
      objCol: 'Obiezione della Cliente',
      respCol: 'Risposta Strategica',
    },
    en: {
      analysis: `ANALYSIS ${data.modelName.toUpperCase()}`,
      desc: 'DESCRIPTION',
      colors: 'COLOR VARIANTS',
      styling: 'STYLING & SHOWCASES',
      sales: 'SELLING TIPS',
      objections: 'OBJECTION HANDLING',
      objCol: 'Customer Objection',
      respCol: 'Strategic Response',
    },
    ru: {
      analysis: `АНАЛИЗ ${data.modelName.toUpperCase()}`,
      desc: 'ОПИСАНИЕ',
      colors: 'ВАРИАНТЫ ЦВЕТА',
      styling: 'СТАЙЛИНГ И СОЧЕТАНИЯ',
      sales: 'СОВЕТЫ ПО ПРОДАЖАМ',
      objections: 'УПРАВЛЕНИЕ ВОЗРАЖЕНИЯМИ',
      objCol: 'Возражение клиента',
      respCol: 'Стратегический ответ',
    },
    pl: {
      analysis: `ANALIZA ${data.modelName.toUpperCase()}`,
      desc: 'OPIS',
      colors: 'WARIANTY KOLORYSTYCZNE',
      styling: 'STYLIZACJA I WITRYNY',
      sales: 'WSKAZÓWKI SPRZEDAŻOWE',
      objections: 'ZARZĄDZANIE OBIEKCJAMI',
      objCol: 'Obiekcja Klientki',
      respCol: 'Strategiczna Odpowiedź',
    },
  }[lang];

  const colorsHtml = data.colors
    .map(
      (c) =>
        `<span><strong>${c.name[lang]} (${c.code})</strong> <img src="${c.image}" style="width:120px; border-radius:4px; margin:5px;" alt="${c.name[lang]}"></span>`,
    )
    .join(' &nbsp; ');

  const looksHtml = data.stylingLooks[lang]
    .map((look) => {
      const itemsHtml = look.items
        .map((it) => {
          const avail = checkBoutiqueAvailability(it.name, products, orders);
          const badge = formatAvailabilityLabels(avail, lang);
          const bg = avail.isAvailable ? '#f0fdf4' : avail.isOrdered ? '#fef2f2' : '#f5f5f4';
          const fg = avail.isAvailable ? '#166534' : avail.isOrdered ? '#991b1b' : '#57534e';
          const bd = avail.isAvailable ? '#bbf7d0' : avail.isOrdered ? '#fecaca' : '#e7e5e4';
          return `<div style="display:inline-block; margin:6px; vertical-align:top; border:1px solid #e7e5e4; border-radius:6px; padding:8px; background:#fff; text-align:center; max-width:140px;">
            <strong style="font-size:12px; display:block; margin-bottom:2px;">${it.name}</strong>
            <img src="${it.image}" style="width:120px; height:140px; object-fit:contain; border-radius:4px; margin:4px 0;" alt="${it.name}">
            <div style="font-size:10px; margin-top:3px; padding:2px 4px; border-radius:3px; background:${bg}; color:${fg}; border:1px solid ${bd}; font-weight:600;">${badge.orderedBadge}</div>
            <div style="font-size:10px; margin-top:2px; color:#444;">${badge.availabilityBadge}</div>
          </div>`;
        })
        .join('');
      return `<div style="margin-bottom:18px;">
        <h4 style="margin:6px 0; color:#5c4033; font-size:14px; font-weight:bold;">${look.title}</h4>
        <p style="margin:4px 0 8px 0; font-size:13px; color:#444;">${look.itemsListText}</p>
        <div style="display:flex; flex-wrap:wrap; align-items:flex-start; gap:8px;">${itemsHtml}</div>
      </div>`;
    })
    .join('');

  const tipsHtml = `<ol style="margin-top:6px; padding-left:20px; line-height:1.6; font-size:13px; color:#333;">${data.salesTips[lang]
    .map((t) => `<li style="margin-bottom:6px;">${t}</li>`)
    .join('')}</ol>`;

  const objHtml = `<table border="1" cellpadding="8" cellspacing="0" style="width:100%; border-collapse:collapse; font-size:13px; border-color:#e5e7eb; margin-top:8px;">
    <thead>
      <tr style="background-color:#f9fafb; text-align:left; color:#374151;">
        <th style="padding:10px; width:40%;">${labels.objCol}</th>
        <th style="padding:10px; width:60%;">${labels.respCol}</th>
      </tr>
    </thead>
    <tbody>
      ${data.objections[lang]
        .map(
          (o) => `<tr>
        <td style="padding:10px; font-weight:600; color:#1f2937; background-color:#ffffff; vertical-align:top;">${o.objection}</td>
        <td style="padding:10px; color:#4b5563; background-color:#ffffff; vertical-align:top;">${o.response}</td>
      </tr>`,
        )
        .join('')}
    </tbody>
  </table>`;

  return `<div style="font-family:'Georgia', serif; color:#1c1917; max-width:850px; margin:0 auto; padding:20px; background:#fff;">
    <div style="border-bottom:1px solid #d6d3d1; padding-bottom:12px; margin-bottom:18px;">
      <div style="font-size:11px; letter-spacing:3px; text-transform:uppercase; color:#78716c;">LUISA SPAGNOLI · ${data.season[lang]}</div>
      <div style="display:flex; justify-content:space-between; align-items:baseline; margin-top:4px;">
        <h2 style="margin:0; font-size:26px; font-weight:normal; letter-spacing:0.5px; color:#1c1917;">${labels.analysis}</h2>
        <span style="font-family:monospace; font-size:13px; color:#a8a29e;">${data.modelId}</span>
      </div>
    </div>
    <div style="text-align:center; margin-bottom:20px;">
      <img src="${data.heroImage}" style="max-height:360px; object-fit:contain; border-radius:6px; border:1px solid #f5f5f4;" alt="${data.modelName}">
    </div>
    <div style="margin-bottom:20px;">
      <h3 style="font-size:12px; letter-spacing:2px; text-transform:uppercase; color:#854d0e; border-bottom:1px solid #fef08a; padding-bottom:4px; margin-bottom:8px;">${labels.desc}</h3>
      <p style="font-size:13.5px; line-height:1.65; color:#292524; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">${data.description[lang]}</p>
    </div>
    <div style="margin-bottom:20px;">
      <h3 style="font-size:12px; letter-spacing:2px; text-transform:uppercase; color:#854d0e; border-bottom:1px solid #fef08a; padding-bottom:4px; margin-bottom:8px;">${labels.colors}</h3>
      <div style="font-size:13px; color:#292524; line-height:1.8;">${colorsHtml}</div>
    </div>
    <div style="margin-bottom:20px;">
      <h3 style="font-size:12px; letter-spacing:2px; text-transform:uppercase; color:#854d0e; border-bottom:1px solid #fef08a; padding-bottom:4px; margin-bottom:8px;">${labels.styling}</h3>
      ${looksHtml}
    </div>
    <div style="margin-bottom:20px;">
      <h3 style="font-size:12px; letter-spacing:2px; text-transform:uppercase; color:#854d0e; border-bottom:1px solid #fef08a; padding-bottom:4px; margin-bottom:8px;">${labels.sales}</h3>
      ${tipsHtml}
    </div>
    <div style="margin-bottom:10px;">
      <h3 style="font-size:12px; letter-spacing:2px; text-transform:uppercase; color:#854d0e; border-bottom:1px solid #fef08a; padding-bottom:4px; margin-bottom:8px;">${labels.objections}</h3>
      ${objHtml}
    </div>
  </div>`;
}
