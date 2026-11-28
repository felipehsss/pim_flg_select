import { CarFront, ClipboardCheck } from 'lucide-react';
import Image from 'next/image';
import { redirect } from 'next/navigation';
import { LoginForm } from '@/components/login-form';
import { Brand, ThemeSwitch } from '@/components/navigation';
import { getUser } from '@/lib/auth';

export const metadata = { title: 'Entrar' };

export default async function LoginPage() {
  if (await getUser()) redirect('/painel');
  return <main className="login-layout">
    <section className="login-brand-panel" aria-label="FLG Select">
      <div className="login-brand-logo">
        <Image src="/flg-select.png" width={108} height={148} alt="FLG Select" unoptimized />
      </div>
      <div className="login-brand-copy"><h1>Gestão da oficina<br />MN Motors</h1><p>Acompanhe os serviços de cada veículo, da entrada até a entrega.</p></div>
      <div className="login-brand-footer"><span><CarFront size={18} />Clientes e veículos</span><span><ClipboardCheck size={18} />Ordens de serviço</span></div>
    </section>
    <section className="login-main" aria-labelledby="login-heading">
      <div className="login-theme"><ThemeSwitch /></div>
      <div className="login-card"><div className="login-mobile-brand"><Brand /></div><h2 id="login-heading">Entrar no sistema</h2><p>Use sua conta para acessar a oficina.</p><LoginForm demo={process.env.FLG_DEMO !== '0'} /></div>
    </section>
  </main>;
}
