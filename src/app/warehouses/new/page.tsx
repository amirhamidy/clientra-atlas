import CreateRecord from '@/features/records/CreateRecord';

export const metadata = { title: 'انبار جدید | کلاینترا' };

export default function NewWarehousePage() {
  return <CreateRecord name="warehouses" />;
}
