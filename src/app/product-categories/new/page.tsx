import CreateRecord from '@/features/records/CreateRecord';

export const metadata = { title: 'دسته کالای جدید | کلاینترا' };

export default function NewProductCategoryPage() {
  return <CreateRecord name="productCategories" />;
}
