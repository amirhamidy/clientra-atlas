'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useIdentity } from '@/shared/client';
import { can } from '@/shared/model';
import { catalog, type CreatableName } from '../catalog';
import { routes } from '../catalog/routes';
import { filterSuffix, readFilters } from './filters';
import Editor from './Editor';

export default function CreateRecord({ name }: { name: CreatableName }) {
  const user = useIdentity();
  const router = useRouter();
  const query = useSearchParams();
  const resource = catalog[name];
  const action = resource.create;
  const list = routes[name] + filterSuffix(readFilters(resource, query));
  const allowed = can(user, resource.list);
  if (!allowed || !action || !can(user, action.op)) {
    return (
      <div className="empty" role="alert">
        دسترسی به این فرم ندارید.
        <Link className="btn primary" href={allowed ? list : '/'}>
          {allowed ? 'بازگشت به فهرست' : 'نمای کلی'}
        </Link>
      </div>
    );
  }
  const leave = () => router.replace(list);
  return <Editor inline context={resource.title} action={action} close={leave} done={leave} />;
}
