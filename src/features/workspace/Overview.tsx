'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { CalendarDays, ChevronLeft, Plus } from 'lucide-react';
import { todayText } from '@/shared/calendar';
import { useIdentity } from '@/shared/client';
import { can } from '@/shared/model';
import { catalog, type CreatableName } from '../catalog';
import { createPath, resourceNames, routes } from '../catalog/routes';
import { Availability, Metrics, Orders } from './HomeCards';
import { actionTitle } from './actions';

const priority: CreatableName[] = [
  'orders', 'customers', 'receipts', 'products', 'issues', 'menu', 'warehouses',
  'users', 'stocks', 'categories', 'productCategories', 'images', 'availability',
];

function Today() {
  const [date, setDate] = useState(todayText);
  useEffect(() => {
    const update = () => setDate(todayText());
    const timer = window.setInterval(update, 60000);
    document.addEventListener('visibilitychange', update);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);
  return <span className="today"><CalendarDays size={18} />{date}</span>;
}

export default function Overview() {
  const user = useIdentity();
  const pages = resourceNames.filter((key) => can(user, catalog[key].list));
  const quick = priority
    .filter((key) => pages.includes(key) && can(user, catalog[key].create?.op))
    .slice(0, 4);
  const orders = pages.includes('orders');
  const stock = pages.includes('availability') && can(user, catalog.availability.summary);

  return (
    <section className="overview entry-anim" aria-label="خانه">
      <header className="welcome">
        <div>
          <Today />
          <h1>سلام، <bdi>{user.employee?.name || user.employee?.username}</bdi></h1>
        </div>
        <div className="store-art" aria-hidden="true" />
      </header>

      {quick.length > 0 && (
        <nav className="quick-actions" aria-label="کارهای روزانه">
          {quick.map((key, index) => {
            const Icon = catalog[key].icon;
            return (
              <Link key={key} href={createPath(key)} prefetch={false}
                className={'btn ' + (index === 0 ? 'primary' : 'subtle')}>
                <Icon size={20} />{actionTitle(key)}
                {key !== 'availability' && <Plus size={17} />}
              </Link>
            );
          })}
        </nav>
      )}

      <Metrics />
      {(orders || stock) && (
        <div className={orders && stock ? 'digest split' : 'digest'}>
          {orders && <Orders />}
          {stock && <Availability />}
        </div>
      )}
      {!orders && !stock && (pages.length ? (
        <section className="home-links">
          <h2>بخش‌های من</h2>
          <nav aria-label="بخش‌های من">
            {pages.map((key) => {
              const { icon: Icon, title } = catalog[key];
              return (
                <Link key={key} href={routes[key]} prefetch={false}>
                  <Icon size={20} />{title}<ChevronLeft size={17} />
                </Link>
              );
            })}
          </nav>
        </section>
      ) : (
        <p className="notice">هنوز به بخشی دسترسی ندارید. از مدیر سازمان کمک بگیرید.</p>
      ))}
    </section>
  );
}
