import CreateRecord from '@/features/records/CreateRecord';

export const metadata = { title: 'کالای جدید | کلاینترا' };

export default function NewProductPage() {
  return <CreateRecord name="products" />;
}
