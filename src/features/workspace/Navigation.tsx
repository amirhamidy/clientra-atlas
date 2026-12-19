import Link from 'next/link';
import { useId, useRef, useState } from 'react';
import {
  BookOpen, Boxes, ChevronDown, ChevronLeft, House, Menu, PackageOpen,
  Search, SearchX, ShoppingBag, UserRoundCog, type LucideIcon,
} from 'lucide-react';
import { DigitInput, Panel } from '@/shared/ui';
import { searchKey as normalize } from '@/shared/locale';
import { can, type Identity } from '@/shared/model';
import { catalog, type ResourceName } from '../catalog';
import { createPath, hasCreatePage, routes } from '../catalog/routes';
import { actionTitle } from './actions';

// Group by task, without changing the API catalog or route names.
const sections = {
  sales: { title: 'فروش', icon: ShoppingBag },
  inventory: { title: 'انبار', icon: Boxes },
  goods: { title: 'کالاها', icon: PackageOpen },
  menu: { title: 'منوی فروش', icon: BookOpen },
  accounts: { title: 'مدیریت کاربران', icon: UserRoundCog },
};
const sectionOf = {
  customers: 'direct',
  orders: 'sales', carts: 'sales',
  stocks: 'inventory', receipts: 'inventory', issues: 'inventory', transactions: 'inventory',
  alerts: 'inventory', warehouses: 'inventory',
  products: 'goods', productCategories: 'goods',
  menu: 'menu', availability: 'menu', categories: 'menu', images: 'menu', ingredients: 'menu',
  users: 'accounts', profiles: 'accounts', grants: 'accounts', permissions: 'accounts',
} as const satisfies Record<ResourceName, keyof typeof sections | 'direct'>;

const home = { href: '/', title: 'خانه', icon: House };
type NavLink = { href: string; title: string; icon: LucideIcon };
type NavProps = {
  pages: ResourceName[];
  pathname: string;
  navigate: (href: string) => (event: { preventDefault: () => void }) => void;
};
function destination(key: ResourceName): NavLink {
  const { title, icon } = catalog[key];
  return { title, icon, href: routes[key] };
}
function currentSection(pathname: string, href: string): 'page' | 'location' | undefined {
  if (pathname === href) return 'page';
  if (href !== '/' && pathname.startsWith(href + '/')) return 'location';
}

export function MainMenu({ pages, pathname, navigate }: NavProps) {
  const id = useId();
  const groups = (Object.keys(sections) as (keyof typeof sections)[])
    .map((group) => ({ ...sections[group], items: pages.filter((key) => sectionOf[key] === group) }))
    .filter(({ items }) => items.length);
  const active = groups.find(({ items }) => items.some((key) => currentSection(pathname, routes[key])));
  const expanded = active ?? groups.find(({ items }) => items.length > 1);
  function link({ href, title, icon: Icon }: NavLink) {
    return (
      <Link key={href} href={href} prefetch={false} onNavigate={navigate(href)}
        aria-current={currentSection(pathname, href)}>
        <Icon size={20} />{title}
      </Link>
    );
  }
  return (
    <nav className="main-menu" aria-label="منوی اصلی">
      {link(home)}
      {pages.filter((key) => sectionOf[key] === 'direct').map((key) => link(destination(key)))}
      {groups.map((group) => {
        const { title, icon: Icon, items } = group;
        if (items.length === 1) return link(destination(items[0]));
        return (
          <details key={title} name={id} open={group === expanded}>
            <summary><Icon size={20} />{title}<ChevronDown size={17} /></summary>
            <div>{items.map((key) => link(destination(key)))}</div>
          </details>
        );
      })}
    </nav>
  );
}

export function MobileMenu({ pages, pathname, navigate, open }: NavProps & { open: () => void }) {
  const keys: ResourceName[] = ['orders', 'customers', 'stocks', 'products', 'menu', 'users'];
  const links = keys.filter((key) => pages.includes(key)).slice(0, 3).map((key) => ({
    ...destination(key),
    title: key === 'stocks' ? 'موجودی' : key === 'menu' ? 'فروشگاه' : catalog[key].title,
  }));
  return (
    <nav className="mobile-menu" aria-label="دسترسی سریع">
      {[home, ...links].map(({ href, title, icon: Icon }) => (
        <Link key={href} href={href} prefetch={false} onNavigate={navigate(href)}
          aria-current={currentSection(pathname, href)}>
          <Icon size={21} />{title}
        </Link>
      ))}
      <button onClick={open} aria-haspopup="dialog"
        aria-current={pathname !== '/' && !links.some(({ href }) => currentSection(pathname, href)) ? 'location' : undefined}>
        <Menu size={21} />منو
      </button>
    </nav>
  );
}

const aliases: Partial<Record<ResourceName, string>> = {
  receipts: 'ورود کالا خرید', issues: 'خروج کالا', transactions: 'تراکنش انبار',
  customers: 'مشتری خریدار', users: 'کارمند کارکنان', grants: 'مجوز',
  products: 'محصول', alerts: 'اخطار کمبود', stocks: 'موجودی کالا', carts: 'سبد خرید',
};

export function FindSection({ pages, user, close, navigate }: Omit<NavProps, 'pathname'> & {
  user: Identity; close: () => void;
}) {
  const [term, setTerm] = useState('');
  const matches = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const words = term.trim().split(/\s+/).map(normalize).filter(Boolean);
  const items = pages.flatMap((key) => {
    const { english, create } = catalog[key];
    const section = sectionOf[key];
    const group = section === 'direct' ? 'مشتریان' : sections[section].title;
    const extra = `${english} ${group} ${aliases[key] ?? ''}`;
    const entries = [{ ...destination(key), group, extra }];
    if (words.length && create && hasCreatePage(key) && can(user, create.op)) {
      entries.push({ ...destination(key), href: createPath(key), title: actionTitle(key),
        group, extra: `${create.title} ثبت افزودن ایجاد ${extra}` });
    }
    return entries;
  });
  const results = [{ ...home, group: '', extra: 'صفحه اصلی داشبورد نمای کلی' }, ...items]
    .filter(({ title, extra }) => words.every((word) => normalize(`${title} ${extra}`).includes(word)))
    .sort((a, b) => Number(normalize(b.title).startsWith(words[0] ?? '')) - Number(normalize(a.title).startsWith(words[0] ?? '')));
  return (
    <Panel small title="جست‌وجو در منو" onClose={close}>
      <div className="find-section">
        <div className="find-input">
          <Search size={20} />
          <DigitInput ref={input} type="search" data-initial-focus aria-label="نام بخش یا کار" placeholder="مثلاً مشتری یا ثبت سفارش"
            autoComplete="off" enterKeyHint="go" value={term} onValue={setTerm}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing || !results.length) return;
              const first = matches.current?.querySelector('a');
              if (event.key === 'Enter') {
                event.preventDefault();
                first?.click();
              } else if (event.key === 'ArrowDown') {
                event.preventDefault();
                first?.focus();
              }
            }} />
        </div>
        <div className="matches" key={term} ref={matches}>
          {results.map(({ href, title, icon: Icon, group }) => (
            <Link key={href} href={href} prefetch={false} onNavigate={navigate(href)}
              onKeyDown={(event) => {
                if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
                event.preventDefault();
                const link = event.currentTarget;
                const next = event.key === 'ArrowUp' ? link.previousElementSibling : link.nextElementSibling;
                if (next instanceof HTMLElement) next.focus();
                else if (event.key === 'ArrowUp') input.current?.focus();
              }}>
              <Icon size={20} />
              <span>{title}{group && group !== title && <small>{group}</small>}</span>
              <ChevronLeft size={17} />
            </Link>
          ))}
          {!results.length && <div className="empty" role="status"><SearchX />چیزی پیدا نشد. نام کوتاه‌تری بنویسید.</div>}
        </div>
      </div>
    </Panel>
  );
}
