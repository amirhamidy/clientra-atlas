import CreateRecord from '@/features/records/CreateRecord';

export const metadata = { title: 'ثبت اول دوره | کلاینترا' };

export default function InitialStockPage() {
  return <CreateRecord name="stocks" />;
}
