import CreateRecord from '@/features/records/CreateRecord';

export const metadata = { title: 'دسته فروش جدید | کلاینترا' };

export default function NewCategoryPage() {
  return <CreateRecord name="categories" />;
}
