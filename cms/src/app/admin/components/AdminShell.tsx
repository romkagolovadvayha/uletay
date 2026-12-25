'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import {
  ArrowUpRight,
  Bell,
  ChevronDown,
  ChevronRight,
  LogOut,
  Menu,
  MessageSquareText,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  Users,
  Settings2,
} from 'lucide-react';
import type { FestivalInfo } from '@/types';
import {
  adminSections,
  canOpenAdminTab,
  sectionHref,
  type SectionKey,
  type AdminSearchItem,
} from '@/lib/admin-navigation';
import { AppIcon } from './AppIcon';
import { AdminIcon } from './AdminIcon';
import { AdminSearch } from './AdminSearch';
import { ThemeToggle } from './ThemeToggle';
import type { AdminUser } from '@/lib/admin-access';

type Props = {
  activeTab: SectionKey;
  admin: Pick<AdminUser, 'displayName' | 'role'>;
  children: ReactNode;
  logoutAction: () => void | Promise<void>;
  searchItems: AdminSearchItem[];
  festival: FestivalInfo;
  queues: Partial<Record<SectionKey, number>> | null;
  edit?: string;
  preview: boolean;
};
const editTitles: Partial<Record<SectionKey, [string, string]>> = {
  schedule: ['Новое выступление', 'Редактирование выступления'],
  headliners: ['Новый артист', 'Карточка артиста'],
  autographs: ['Новая автограф-сессия', 'Редактирование встречи'],
  foodcourt: ['Новая точка питания', 'Карточка заведения'],
};

function subscribeNavigation(notify: () => void) {
  window.addEventListener('storage', notify);
  window.addEventListener('admin-navigation', notify);
  return () => {
    window.removeEventListener('storage', notify);
    window.removeEventListener('admin-navigation', notify);
  };
}
let fallbackCollapsed = false;
function isCollapsed() {
  try {
    return localStorage.getItem('uletay.navigation') === 'compact';
  } catch {
    return fallbackCollapsed;
  }
}

export function AdminShell({
  activeTab,
  admin,
  children,
  logoutAction,
  searchItems,
  festival,
  queues,
  edit,
  preview,
}: Props) {
  const mobile = useRef<HTMLDialogElement>(null);
  const tools = useRef<HTMLDivElement>(null);
  const collapsed = useSyncExternalStore(subscribeNavigation, isCollapsed, () => false);
  const [popup, setPopup] = useState<'account' | 'attention' | null>(null);
  const meta = adminSections.find((i) => i.key === activeTab)!;
  const sections = adminSections.filter((i) => canOpenAdminTab(i.key, admin.role));
  const groups = Array.from(new Set(sections.map((i) => i.group)));
  const alerts = sections.filter((i) => queues?.[i.key] !== undefined);
  const total = alerts.reduce((n, item) => n + (queues?.[item.key] || 0), 0);
  const title = edit && editTitles[activeTab]?.[edit === 'new' ? 0 : 1];
  useEffect(() => {
    const close = (e: Event) => {
      if (!tools.current?.contains(e.target as Node)) setPopup(null);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPopup(null);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('focusin', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('focusin', close);
      document.removeEventListener('keydown', esc);
    };
  }, []);
  function toggle() {
    fallbackCollapsed = !collapsed;
    try {
      localStorage.setItem('uletay.navigation', collapsed ? 'full' : 'compact');
    } catch {
      // Browser storage may be unavailable in a private window.
    }
    window.dispatchEvent(new Event('admin-navigation'));
  }
  function dismiss() {
    mobile.current?.close();
    setPopup(null);
  }
  function navigation(small = false) {
    return (
      <>
        <div className="suite-brand">
          <Link onClick={dismiss} href="/admin" aria-label="Улетай · Обзор">
            <AppIcon />
            <span className="suite-brand-label">
              <strong>Улетай</strong>
              <b>{festival.year}</b>
              <small>Управление фестивалем</small>
            </span>
          </Link>
          {small && (
            <button type="button" className="suite-tool" onClick={dismiss} aria-label="Закрыть меню">
              <X size={19} />
            </button>
          )}
        </div>
        <nav className="suite-nav" aria-label="Разделы админки">
          {groups.map((group) => (
            <div key={group}>
              <p>{group}</p>
              {sections
                .filter((item) => item.group === group)
                .map((item) => {
                  const count = queues?.[item.key] || 0;
                  return (
                    <Link
                      key={item.key}
                      prefetch={false}
                      aria-current={item.key === activeTab ? 'page' : undefined}
                      href={sectionHref(item.key)}
                      onClick={dismiss}
                      title={item.label}
                      aria-label={item.label}
                    >
                      <AdminIcon name={item.icon} size={16} />
                      <span>{item.label}</span>
                      {count > 0 && <b>{count}</b>}
                    </Link>
                  );
                })}
            </div>
          ))}
        </nav>
        {!small && (
          <div className="suite-bottom">
            <button
              className="suite-collapse"
              type="button"
              onClick={toggle}
              aria-label={collapsed ? 'Развернуть меню' : 'Свернуть меню'}
              title={collapsed ? 'Развернуть меню' : 'Свернуть меню'}
            >
              {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
              <span>Свернуть меню</span>
            </button>
          </div>
        )}
      </>
    );
  }
  return (
    <div className={'suite' + (collapsed ? ' suite-compact' : '')}>
      <a href="#admin-content" className="skip-link">
        К содержимому
      </a>
      <aside className="suite-aside">{navigation()}</aside>
      <dialog
        className="suite-mobile"
        ref={mobile}
        aria-label="Разделы админки"
        onClick={(e) => {
          if (e.currentTarget === e.target) dismiss();
        }}
      >
        <div>{navigation(true)}</div>
      </dialog>
      <div className="suite-work">
        <header className="suite-header">
          <button
            type="button"
            aria-label="Открыть меню"
            className="suite-tool suite-hamburger"
            onClick={() => mobile.current?.showModal()}
          >
            <Menu size={21} />
          </button>
          <AdminSearch items={searchItems} />
          <div
            className="suite-tools"
            ref={tools}
            onClick={(e) => {
              if ((e.target as Element).closest('a')) dismiss();
            }}
          >
            {preview ? (
              <span className="suite-live">
                <i />
                Локальная версия
              </span>
            ) : (
              <a href="https://uletayapp.ru/" className="suite-live" target="_blank" rel="noreferrer">
                <i />
                Открыть сайт <ArrowUpRight size={14} />
              </a>
            )}
            <ThemeToggle />
            <div className="suite-dropdown">
              <button
                type="button"
                title="Требуют внимания"
                className="suite-tool"
                aria-expanded={popup === 'attention'}
                aria-label={'Требуют внимания, ' + total}
                onClick={() => setPopup(popup === 'attention' ? null : 'attention')}
              >
                <Bell size={19} />
                {!!total && <em>{total}</em>}
              </button>
              {popup === 'attention' && (
                <div className="suite-pop">
                  <strong>Требуют внимания</strong>
                  {!queues ? (
                    <p>Не удалось получить сводку.</p>
                  ) : !total ? (
                    <p>Новых жалоб и отзывов нет.</p>
                  ) : null}
                  {alerts
                    .sort((a, b) => (queues?.[b.key] || 0) - (queues?.[a.key] || 0))
                    .map((i) => (
                      <Link key={i.key} href={sectionHref(i.key)}>
                        <AdminIcon name={i.icon} size={16} />
                        {i.label}
                        <b>{queues?.[i.key]}</b>
                      </Link>
                    ))}
                </div>
              )}
            </div>
            <Link
              className="suite-tool suite-chat"
              href="/admin/chat"
              title="Чат фестиваля"
              aria-label="Чат фестиваля"
            >
              <MessageSquareText size={19} />
              {!!queues?.chat && <em>{queues.chat}</em>}
            </Link>
            <div className="suite-dropdown">
              <button
                className="suite-profile"
                type="button"
                aria-label="Меню профиля"
                aria-expanded={popup === 'account'}
                onClick={() => setPopup(popup === 'account' ? null : 'account')}
              >
                <span className="suite-avatar">
                  {admin.displayName
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((word) => word[0])
                    .join('')
                    .toUpperCase()}
                </span>
                <span>
                  <strong>{admin.displayName}</strong>
                  <small>{admin.role === 'owner' ? 'Владелец' : 'Администратор'}</small>
                </span>
                <ChevronDown size={14} />
              </button>
              {popup === 'account' && (
                <div className="suite-pop">
                  <strong>{admin.displayName}</strong>
                  <Link href={sectionHref('festival')}>
                    <Settings2 size={16} />
                    Настройки фестиваля
                  </Link>
                  {admin.role === 'owner' && (
                    <Link href={sectionHref('access')}>
                      <Users size={16} />
                      Доступы команды
                    </Link>
                  )}
                  <a href="https://uletayapp.ru/" target="_blank" rel="noreferrer">
                    <ArrowUpRight size={16} />
                    Открыть сайт
                  </a>
                  <form action={logoutAction}>
                    <button className="admin-logout" type="submit">
                      <LogOut size={16} />
                      Выйти
                    </button>
                  </form>
                </div>
              )}
            </div>
          </div>
        </header>
        <main key={activeTab + (edit || '')} className="admin-content" id="admin-content" tabIndex={-1}>
          {activeTab !== 'overview' && (
            <header className="section-intro">
              <nav aria-label="Путь к разделу">
                <Link href="/admin">Обзор</Link>
                <ChevronRight size={13} />
                {meta.group}
                <ChevronRight size={13} />
                <Link href={sectionHref(activeTab)}>{meta.label}</Link>
              </nav>
              <h1>{title || (activeTab === 'festival' ? 'Настройки фестиваля' : meta.label)}</h1>
              {!title && <p>{meta.description}</p>}
            </header>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
