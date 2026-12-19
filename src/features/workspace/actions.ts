import { catalog, type CreatableName } from '../catalog';

// Use the same short, unambiguous labels on the home page and in menu search.
const titles: Partial<Record<CreatableName, string>> = {
  orders: 'ثبت سفارش',
  customers: 'ثبت مشتری',
  receipts: 'ورود کالا',
  issues: 'خروج کالا',
  products: 'ثبت کالا',
  categories: 'دسته فروش جدید',
  productCategories: 'دسته کالای جدید',
  menu: 'افزودن به منو',
  images: 'عکس جدید منو',
  availability: 'محاسبه موجودی فروش',
};

export function actionTitle(key: CreatableName) {
  return titles[key] ?? catalog[key].create!.title;
}
