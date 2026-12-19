import CreateRecord from '@/features/records/CreateRecord';

export const metadata = { title: 'رسید ورود جدید | کلاینترا' };

export default function NewReceiptPage() {
  return <CreateRecord name="receipts" />;
}
