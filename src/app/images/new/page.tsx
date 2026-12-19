import CreateRecord from '@/features/records/CreateRecord';

export const metadata = { title: 'تصویر جدید | کلاینترا' };

export default function NewImagePage() {
  return <CreateRecord name="images" />;
}
