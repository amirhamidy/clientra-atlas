import type { Operation } from '@/shared/contract';
import type { Row } from '@/shared/model';
import type { LucideIcon } from 'lucide-react';

export type Read = Extract<Operation, `GET ${string}`>;
export type Write = Exclude<Operation, Read>;
export type Group = 'فروش' | 'انبار' | 'ارتباط با مشتری' | 'مدیریت';
export type Field = {
  key: string;
  kind?:
    | 'text'
    | 'date'
    | 'email'
    | 'password'
    | 'tel'
    | 'area'
    | 'switch'
    | 'file'
    | 'int'
    | 'decimal'
    | 'float'
    | 'choice'
    | 'lookup'
    | 'lines'
    | 'units';
  label?: string;
  section?: string;
  required?: boolean;
  choices?: string[];
  source?: string;
  children?: Field[];
  min?: number;
  max?: number;
  maxlength?: number;
  places?: number;
  initial?: string | number | boolean;
  nullable?: boolean;
  hint?: string;
};
export type Action = {
  op: Write;
  title: string;
  fields?: Field[];
  confirm?: string;
  danger?: boolean;
  multipart?: boolean;
  seed?: (row: Row) => Row;
  hint?: string;
};
export type Resource = {
  group: Group;
  title: string;
  english: string;
  icon: LucideIcon;
  list: Read;
  columns: string[];
  detail?: Read;
  page?: boolean;
  search?: boolean;
  filters?: Field[];
  needsUser?: boolean;
  create?: Action;
  edit?: Action;
  replace?: { op: Extract<Write, `PUT ${string}`>; fields?: Field[] };
  remove?: Write;
  extra?: Action[];
  actions?: Action[];
  summary?: Read;
};
export type Catalog = Record<string, Resource>;
export const text = (key: string, required = false, maxlength?: number): Field => ({
  key,
  required,
  maxlength,
});
export const choice = (key: string, values: string, required = false, initial?: string): Field => ({
  key,
  kind: 'choice',
  choices: values.split(' '),
  required,
  initial,
});
export const lookup = (key: string, source: string, required = true): Field => ({
  key,
  kind: 'lookup',
  source,
  required,
});
export const num = (key: string, min = 0, required = false): Field => ({ key, kind: 'int', min, required });
export const decimal = (key: string, places = 0, required = false): Field => ({
  key,
  kind: 'decimal',
  places,
  required,
});
export const area = (key: string): Field => ({ key, kind: 'area' });
export const lines = (key: string, ...children: Field[]): Field => ({
  key,
  kind: 'lines',
  required: true,
  children,
});
export const date = (key: string): Field => ({ key, kind: 'date', nullable: true });
export const active: Field = { key: 'is_active', kind: 'switch', initial: true };
export const yesNo = (key: string) => choice(key, 'true false');
export const activeFilter = yesNo('is_active');
export const note = area('note');
export const warehouse = lookup('warehouse', 'warehouses', false);
export const product = lookup('product', 'products', false);
export const menu = lookup('menu_item', 'menu', false);
export const dates = [date('created_from'), date('created_to')];
export const productList: Read = 'GET /menu/api/v1/warehouse-catalog/warehouses/{warehouse_id}/products/';
export const salesWarehouses: Read = 'GET /menu/api/v1/warehouse-catalog/warehouses/';
