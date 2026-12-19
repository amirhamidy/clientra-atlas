import CreateRecord from '@/features/records/CreateRecord';

export const metadata = { title: 'مشتری جدید | کلاینترا' };

export default function NewCustomerPage() {
  return <CreateRecord name="customers" />;
}
