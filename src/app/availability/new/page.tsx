import CreateRecord from '@/features/records/CreateRecord';

export const metadata = { title: 'محاسبه مجدد موجودی فروش | کلاینترا' };

export default function RecomputeAvailabilityPage() {
  return <CreateRecord name="availability" />;
}
