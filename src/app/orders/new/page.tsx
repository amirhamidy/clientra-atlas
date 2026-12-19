import CreateRecord from '@/features/records/CreateRecord';

export const metadata = { title: 'سفارش جدید | کلاینترا' };

export default function NewOrderPage() {
  return <CreateRecord name="orders" />;
}
