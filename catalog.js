export const WORKSHOPS = {
  sebaku: { name: '세바쿠', art: 'cookie' },
  farmer: { name: '낭만농부', art: 'farm' },
  silso: { name: '실소', art: 'craft' },
};

const CATALOG_VERSION = 2;
const INITIAL_STOCK = 100;
const LEGACY_SAMPLE_IDS = new Set(['sebaku-cookie', 'farmer-harvest', 'silso-macrame', 'farmer-eco-set']);

const initialProducts = [
  ['sebaku-walnut-choco', '호두초코쿠키(5개입)', 'sebaku', 5000],
  ['sebaku-walnut-cranberry', '호두크렌베리쿠키(5개입)', 'sebaku', 5000],
  ['sebaku-almond', '아몬드쿠키(5개입)', 'sebaku', 5000],
  ['farmer-eco-set-small', '친환경 설거지 세트 小', 'farmer', 15000, '고체세제 2개, 천연수세미 1개', 'eco'],
  ['farmer-eco-set-large', '친환경 설거지 세트 大', 'farmer', 25000, '고체세제 4개, 천연수세미 2개', 'eco'],
  ['silso-lily-keyring', '은방울 꽃 키링', 'silso', 8000],
  ['silso-butterfly-keyring', '나비 키링', 'silso', 8000],
  ['silso-bouquet-coaster', '꽃다발 컵받침', 'silso', 20000],
  ['silso-blanket', '담요', 'silso', null],
  ['silso-angel-keyring', '천사 키링', 'silso', null],
  ['silso-cup-holder', '컵 홀더', 'silso', null],
];

export function migrateCatalog(store) {
  const previousVersion = store.catalogVersion ?? 0;
  if (previousVersion >= CATALOG_VERSION) return false;

  if (previousVersion < 1) {
    const remaining = store.products.filter((product) => !LEGACY_SAMPLE_IDS.has(product.id));
    const existingIds = new Set(remaining.map((product) => product.id));
    const additions = initialProducts
      .filter(([id]) => !existingIds.has(id))
      .map(([id, name, category, price, short = '', art = WORKSHOPS[category].art]) => ({
        id,
        name,
        category,
        categoryLabel: WORKSHOPS[category].name,
        price,
        stock: INITIAL_STOCK,
        costPrice: null,
        short,
        description: '',
        story: '',
        art,
        active: true,
        sample: false,
      }));
    store.products = [...additions, ...remaining];
  }

  const initialIds = new Set(initialProducts.map(([id]) => id));
  for (const product of store.products) {
    if (initialIds.has(product.id) && !product.archivedAt && product.stock == null) {
      product.stock = INITIAL_STOCK;
    }
  }
  store.catalogVersion = CATALOG_VERSION;
  return true;
}
