import Records from '@/features/records/Records';

export const metadata = { title: 'فهرست مجوزها | کلاینترا' };

export default function PermissionsPage() {
  return <Records name="permissions" />;
}
