import { inventory } from './inventory';
import { sales } from './sales';
import { people } from './people';
import type { Catalog } from './schema';
const resources = { ...sales, ...inventory, ...people };
export type ResourceName = keyof typeof resources;
export type CreatableName = {
  [K in ResourceName]: (typeof resources)[K] extends { create: unknown; needsUser?: never } ? K : never;
}[ResourceName];
export const catalog: Catalog = resources;
