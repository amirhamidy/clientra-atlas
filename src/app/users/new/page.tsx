import CreateRecord from '@/features/records/CreateRecord';

export const metadata = { title: 'کاربر جدید | کلاینترا' };

export default function NewUserPage() {
  return <CreateRecord name="users" />;
}
