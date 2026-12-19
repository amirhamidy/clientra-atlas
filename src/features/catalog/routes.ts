import type { CreatableName, ResourceName } from './index';

// UI routes only. API paths and operations stay in the resource catalog.
export const routes = {
  orders: '/orders',
  carts: '/carts',
  menu: '/menu',
  availability: '/availability',
  categories: '/categories',
  images: '/images',
  ingredients: '/ingredients',
  stocks: '/stocks',
  alerts: '/alerts',
  transactions: '/transactions',
  receipts: '/receipts',
  issues: '/issues',
  products: '/products',
  productCategories: '/product-categories',
  warehouses: '/warehouses',
  customers: '/customers',
  users: '/users',
  profiles: '/profiles',
  permissions: '/permissions',
  grants: '/grants',
} as const satisfies Record<ResourceName, `/${string}`>;
export const resourceNames = Object.keys(routes) as ResourceName[];

// Contextual actions such as granting permissions stay on their parent page.
const creatable = {
  orders: true,
  menu: true,
  availability: true,
  categories: true,
  images: true,
  stocks: true,
  receipts: true,
  issues: true,
  products: true,
  productCategories: true,
  warehouses: true,
  customers: true,
  users: true,
} satisfies Record<CreatableName, true>;

export function hasCreatePage(name: ResourceName): name is CreatableName {
  return Object.hasOwn(creatable, name);
}

export function createPath(name: CreatableName) {
  return `${routes[name]}/new`;
}

export const shortcuts = {
  carts: `${routes.carts}?status=pending`,
  stocks: `${routes.stocks}?low_stock=true`,
  alerts: `${routes.alerts}?status=active`,
};

// Migrate known bookmarks only. Never pass a raw fragment to the router.
export function legacyDestination(hash: string) {
  if (hash === '#home') return '/';
  if (hash === '#carts/pending') return shortcuts.carts;
  if (hash === '#stocks/low') return shortcuts.stocks;
  if (hash === '#alerts/active') return shortcuts.alerts;
  const parts = hash.slice(1).split('/');
  const key = resourceNames.find((name) => name === parts[0]);
  if (!key || parts.length > 2) return;
  const suffix = parts[1];
  if (!suffix) return routes[key];
  if (suffix === 'new' && hasCreatePage(key)) return createPath(key);
  if (!/^[1-9]\d*$/.test(suffix) || !Number.isSafeInteger(Number(suffix))) return;
  if (key === 'grants') return `${routes.grants}?user=${suffix}`;
  if (key === 'carts') return `${routes.carts}?order=${suffix}`;
}
