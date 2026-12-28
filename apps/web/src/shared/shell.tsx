import { fa, fmtAgo, fmtWeekdayDate, type Notification, today, toJalali } from '@mindset/shared';
import { useQueryClient } from '@tanstack/react-query';
import { Bell, BellRing, CalendarClock, ClipboardCheck, FileText, HeartHandshake, LifeBuoy, LogOut, type LucideIcon, Menu, NotebookPen, Settings, Sun, UserRound } from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router';
import { api } from '../lib/api.ts';
import { setSession, useAct, useApi, useUser } from '../lib/hooks.tsx';
import { Avatar, cx, Empty, Load, Modal, Name } from '../ui/kit.tsx';
import { Mark } from '../ui/weather.tsx';
import { CrisisHelp } from './help.tsx';

export interface NavItem { to: string; label: string; icon: LucideIcon }

export function Shell({ items, pro, children }: { items: NavItem[]; pro?: boolean; children: ReactNode }) {
  const me = useUser();
  const [sheet, setSheet] = useState<'help' | 'more' | 'bell' | null>(null);
  const { pathname } = useLocation();
  const client = useQueryClient();
  const go = useNavigate();
  const logout = useAct(() => api.post('/auth/logout'), { onDone: () => { setSession(client, null); void go('/', { replace: true }); } });
  useEffect(() => { setSheet(null); window.scrollTo(0, 0); }, [pathname]);

  const link = ({ to, label, icon: Icon }: NavItem) => <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => cx(isActive && 'active')}><Icon size={20} strokeWidth={1.8} />{label}</NavLink>;
  const foot = (
    <>
      {!pro && <button className="nav-btn" style={{ color: 'var(--rose)' }} onClick={() => setSheet('help')}><LifeBuoy size={20} strokeWidth={1.8} />کمک فوری</button>}
      {link({ to: '/settings', label: 'تنظیمات', icon: Settings })}
      <button className="nav-btn" onClick={() => logout.mutate()}><LogOut size={20} strokeWidth={1.8} />خروج</button>
    </>
  );
  const bottom = items.slice(0, 4);
  return (
    <div className={cx('shell', pro && 'pro')}>
      <aside className="side">
        <Link to="/" className="brand"><Mark />MINDSET</Link>
        <nav className="nav" aria-label="بخش‌ها">{items.map(link)}</nav>
        <div className="foot nav">{foot}</div>
      </aside>
      <main className="main">
        <div className="topbar no-print">
          <Link to="/" className="brand"><Mark />MINDSET</Link>
          <span className="date">{fmtWeekdayDate(today())} {fa(toJalali(today()).y)}</span>
          {!pro && <button className="icon-btn" aria-label="کمک فوری" onClick={() => setSheet('help')}><LifeBuoy size={20} /></button>}
          <button className="icon-btn" aria-label={me.unread ? `اعلان‌ها، ${fa(me.unread)} خوانده‌نشده` : 'اعلان‌ها'} onClick={() => setSheet('bell')}>{me.unread ? <BellRing size={20} /> : <Bell size={20} />}{me.unread > 0 && <span className="badge">{fa(Math.min(me.unread, 99))}</span>}</button>
          <Link to="/settings" aria-label="حساب من" className="icon-btn"><Avatar name={me.name} size={34} /></Link>
        </div>
        {children}
      </main>
      <nav className="bottom" aria-label="ناوبری">{bottom.map(({ to, label, icon: Icon }) => <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => cx(isActive && 'active')}><Icon size={21} strokeWidth={1.8} />{label}</NavLink>)}<button onClick={() => setSheet('more')} className={cx(items.slice(4).some((i) => pathname.startsWith(i.to)) && 'active')}><Menu size={21} strokeWidth={1.8} />بیشتر</button></nav>
      {sheet === 'help' && <CrisisHelp onClose={() => setSheet(null)} />}
      {sheet === 'bell' && <Notifications onClose={() => setSheet(null)} />}
      {sheet === 'more' && <Modal title="بخش‌ها" onClose={() => setSheet(null)}><div className="nav"><div className="row" style={{ padding: '4px 13px 12px' }}><Avatar name={me.name} /><b><Name>{me.name}</Name></b></div>{items.slice(4).map(link)}{foot}</div></Modal>}
    </div>
  );
}

const ICONS: Record<string, LucideIcon> = { appointment: CalendarClock, task: ClipboardCheck, mood: Sun, report: FileText, journal: NotebookPen, attention: HeartHandshake, account: UserRound };
function Notifications({ onClose }: { onClose: () => void }) {
  const q = useApi<Notification[]>('/notifications');
  const go = useNavigate();
  const read = useAct((id?: string) => api.post('/notifications/read', { id }));
  return (
    <Modal title="اعلان‌ها" onClose={onClose}>
      <Load q={q}>{(list) => list.length === 0 ? <Empty icon={<Bell size={30} />} title="اعلانی ندارید" /> : (
        <>
          {list.some((n) => !n.read) && <button className="btn sm" onClick={() => read.mutate(undefined)}>همه را خواندم</button>}
          <div style={{ marginTop: 8 }}>{list.map((n) => {
            const Icon = ICONS[n.kind] ?? Bell;
            return (
              <button key={n.id} className="track" onClick={() => { if (!n.read) read.mutate(n.id); onClose(); if (n.link) void go(n.link); }}>
                <span className="glyph"><Icon size={20} /></span>
                <span className="grow"><b style={{ fontWeight: n.read ? 400 : 640 }}>{n.title}</b><span className="small muted" style={{ display: 'block' }}>{n.body}</span><span className="small faint">{fmtAgo(n.at)}</span></span>
                {!n.read && <span role="img" aria-label="خوانده‌نشده" style={{ width: 9, height: 9, borderRadius: 9, background: 'var(--primary)' }} />}
              </button>
            );
          })}</div>
        </>
      )}</Load>
    </Modal>
  );
}
