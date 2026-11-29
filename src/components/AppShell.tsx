'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, type ReactNode } from 'react';
import { titleCase } from '@/lib/text';
import { Icon } from './Icon';
import { LocationSearch } from './LocationSearch';
import { useApp } from './AppProvider';

export const NAV = [
  { href: '/', icon: 'home', label: 'Air Today', title: 'Today’s air, made simple' },
  { href: '/daily-plan', icon: 'cal', label: 'Daily Plan', title: 'Your clean-air day plan' },
  { href: '/home-air', icon: 'door', label: 'Home Air', title: 'Healthier air at home' },
  { href: '/air-map', icon: 'map', label: 'Air Map', title: 'Air around you' },
  { href: '/ask', icon: 'chat', label: 'Ask AirWise', title: 'Ask anything about your air' },
  { href: '/progress', icon: 'leaf', label: 'Progress', title: 'Your clean-air journey' },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { loc, refresh, loading } = useApp();
  const tipRef = useRef<HTMLDivElement>(null);
  const current = NAV.find((n) => n.href === path) ?? NAV[0];
  const isHome = path === '/';

  // One tooltip for everything with a data-tip attribute (hover, keyboard focus and tap).
  useEffect(() => {
    const tip = tipRef.current;
    if (!tip) return;
    const el = (e: Event) => ((e.target as Element | null)?.closest?.('[data-tip]') ?? null) as HTMLElement | null;
    const show = (t: HTMLElement) => {
      const [title, ...rest] = (t.dataset.tip ?? '').split('|');
      tip.replaceChildren();
      const b = document.createElement('b'); b.textContent = title; tip.append(b);
      if (rest.length) { const s = document.createElement('span'); s.textContent = rest.join('|'); tip.append(s); }
      tip.hidden = false;
      const r = t.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
      let y = r.top - h - 10; if (y < 8) y = r.bottom + 10;
      tip.style.left = `${Math.min(Math.max(8, r.left + r.width / 2 - w / 2), window.innerWidth - w - 8)}px`; tip.style.top = `${y}px`;
    };
    const on = (e: Event) => { const t = el(e); if (t) show(t); };
    const off = (e: Event) => { if (el(e)) tip.hidden = true; };
    const click = (e: Event) => { const t = el(e); if (t) show(t); else tip.hidden = true; };
    document.addEventListener('mouseover', on); document.addEventListener('mouseout', off);
    document.addEventListener('focusin', on); document.addEventListener('focusout', off); document.addEventListener('click', click);
    return () => { document.removeEventListener('mouseover', on); document.removeEventListener('mouseout', off); document.removeEventListener('focusin', on); document.removeEventListener('focusout', off); document.removeEventListener('click', click); };
  }, []);

  return (
    <>
      <div id="bg" aria-hidden="true" />
      <div className="app">
        <aside aria-label="Primary">
          <div className="logo"><i><Icon name="gauge" size={18} /></i>AirWise</div>
          <nav>
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} aria-current={n.href === path ? 'page' : undefined}><Icon name={n.icon} /><span>{titleCase(n.label)}</span></Link>
            ))}
          </nav>
          <div className="tip">Don’t just see how polluted the air is. See what you can do about it.</div>
        </aside>
        <main>
          <div className="pagehead">
            <h1>{titleCase(current.title)}</h1>
            <div className="hright">
              {!isHome && <div className="locpill"><Icon name="pin" size={16} /> {loc.name} <small>{loc.region}</small></div>}
              <div className="tools">
                <span className="date">{new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</span>
                <button className="ctl ico" onClick={refresh} aria-label="Refresh air data" title="Refresh air data" disabled={loading}><Icon name="refresh" /></button>
                <button className="ctl ico" aria-label="Notifications"><Icon name="bell" /></button>
                <button className="ctl ico" aria-label="Profile and settings"><Icon name="user" /></button>
              </div>
            </div>
            {isHome && <LocationSearch />}
          </div>
          {children}
        </main>
      </div>
      <div id="tip" ref={tipRef} role="tooltip" hidden />
    </>
  );
}
