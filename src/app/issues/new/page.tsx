import CreateRecord from '@/features/records/CreateRecord';

export const metadata = { title: 'حواله خروج جدید | کلاینترا' };

export default function NewIssuePage() {
  return <CreateRecord name="issues" />;
}
