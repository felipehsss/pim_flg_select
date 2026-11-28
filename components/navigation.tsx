'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CalendarClock, CarFront, ClipboardList, LayoutDashboard, LogOut, Menu, Moon, Search, Sun, UsersRound, Wallet, X } from 'lucide-react';
import { logout } from '@/app/actions';
import { initials, roleLabel, type User } from '@/lib/model';

const workspace = [
  { title: 'Visão geral', href: '/painel', icon: LayoutDashboard },
  { title: 'Ordens de serviço', href: '/ordens', icon: ClipboardList },
  { title: 'Clientes', href: '/clientes', icon: UsersRound },
  { title: 'Veículos', href: '/veiculos', icon: CarFront },
];
const management = [
  { title: 'Retornos', href: '/retornos', icon: CalendarClock },
  { title: 'Financeiro', href: '/financeiro', icon: Wallet },
  { title: 'Equipe', href: '/equipe', icon: UsersRound },
];

export function Brand({ sub = true }: { sub?: boolean }) {
  return <div className="brand">
    <Image className="brand-icon" src="/icon.png" width={40} height={40} alt="" unoptimized />
    <span><strong>FLG <em>SELECT</em></strong>{sub && <small>MN MOTORS</small>}</span>
  </div>;
}

export function ThemeSwitch() {
  function changeTheme(next: 'light' | 'dark') {
    document.documentElement.dataset.theme = next;
    document.cookie = `flg_theme=${next}; path=/; max-age=31536000; SameSite=Lax`;
  }
  return <div className="theme-switch">
    <button type="button" className="icon-button switch-to-dark" onClick={() => changeTheme('dark')} aria-label="Ativar tema escuro" title="Ativar tema escuro"><Moon size={18} /></button>
    <button type="button" className="icon-button switch-to-light" onClick={() => changeTheme('light')} aria-label="Ativar tema claro" title="Ativar tema claro"><Sun size={18} /></button>
  </div>;
}

export function Shell({ user, children }: { user: User; children: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const manager = user.perfil === 'GERENTE';
  const links = [...workspace, ...(manager ? management : [])];
  const current = links.find((link) => pathname.startsWith(link.href))?.title ?? 'FLG Select';

  function navigation(items: typeof workspace) {
    return items.map(({ title, href, icon: Icon }) => {
      const selected = pathname === href || pathname.startsWith(`${href}/`);
      return <Link key={href} href={href} className={selected ? 'nav-link active' : 'nav-link'} aria-current={selected ? 'page' : undefined} onClick={() => setOpen(false)}><Icon size={18} />{title}</Link>;
    });
  }

  return <div className="app-shell">
    {open && <button type="button" className="nav-backdrop" aria-label="Fechar menu" onClick={() => setOpen(false)} />}
    <aside className={`sidebar${open ? ' is-open' : ''}`}>
      <Link href="/painel" className="sidebar-brand" onClick={() => setOpen(false)}><Brand /></Link>
      <button type="button" className="mobile-close" aria-label="Fechar menu" onClick={() => setOpen(false)}><X size={22} /></button>
      <nav aria-label="Menu principal" className="nav-groups">
        <div><p className="nav-heading">OFICINA</p>{navigation(workspace)}</div>
        {manager && <div><p className="nav-heading">GESTÃO</p>{navigation(management)}</div>}
      </nav>
      <div className="sidebar-footer">
        <div className="sidebar-profile"><span className="avatar">{initials(user.nome)}</span><span><strong>{user.nome}</strong><small>{roleLabel(user.perfil)}</small></span></div>
        <form action={logout}><button type="submit" className="logout-button" title="Sair" aria-label="Sair"><LogOut size={18} /></button></form>
      </div>
    </aside>
    <div className="workspace">
      <header className="topbar">
        <div className="topbar-context"><button type="button" onClick={() => setOpen(true)} className="icon-button menu-button" aria-label="Abrir menu" aria-expanded={open}><Menu size={21} /></button><span className="breadcrumb-root">Oficina</span><span className="breadcrumb-divider" aria-hidden="true">/</span><span className="breadcrumb-current">{current}</span></div>
        <div className="topbar-tools">
          <form action="/ordens" className="header-search"><Search size={17} /><input name="q" aria-label="Buscar ordens de serviço" placeholder="Buscar ordens..." maxLength={100} /></form>
          <ThemeSwitch />
          <span className="topbar-separator" aria-hidden="true" />
          <span className="avatar topbar-avatar" title={user.nome}>{initials(user.nome)}</span>
        </div>
      </header>
      <main id="conteudo" className="main-content">{children}</main>
    </div>
  </div>;
}
