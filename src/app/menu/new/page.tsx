import CreateRecord from '@/features/records/CreateRecord';

export const metadata = { title: 'آیتم فروش جدید | کلاینترا' };

export default function NewMenuItemPage() {
  return <CreateRecord name="menu" />;
}
