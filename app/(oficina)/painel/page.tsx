import Link from 'next/link';
import { CalendarClock, CircleAlert, CircleCheck, ClipboardList, Cog, Plus, Wallet } from 'lucide-react';
import { OrderTable } from '@/components/order-table';
import { Empty, PageTitle, PanelHeading, Plate } from '@/components/ui';
import { DeferredList } from '@/components/workshop-panels';
import { requireUser } from '@/lib/auth';
import { counts, listDeferred, listOrders, revenue, upcomingOrders } from '@/lib/data';
import { money, orderNumber, shortDate, today } from '@/lib/model';

export const metadata = { title: 'Visão geral' };

const dayFormatter = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'full', timeZone: 'America/Sao_Paulo' });
const monthFormatter = new Intl.DateTimeFormat('pt-BR', { month: 'short', timeZone: 'UTC' });

function RevenueChart({ months }: { months: { month: string; cents: string }[] }) {
  const peak = Math.max(100000, ...months.map(({ cents }) => Number(cents)));
  const scale = Math.ceil(peak / 400000) * 400000;
  return <section className="panel overview-panel">
    <PanelHeading title="Recebimentos" subtitle="Valores recebidos nos últimos 6 meses"><span className="period-chip"><CalendarClock size={15} />6 meses</span></PanelHeading>
    <div className="chart">
      <div className="axis" aria-hidden="true">{[4, 3, 2, 1, 0].map((step) => <span key={step}>{step ? `R$ ${scale * step / 400000} mil` : 'R$ 0'}</span>)}</div>
      <div className="chart-right">
        <div className="chart-lines" aria-hidden="true"><i /><i /><i /><i /><i /></div>
        <ul className="chart-columns" aria-label="Recebimentos por mês">{months.map(({ month, cents }, index) => {
          const name = monthFormatter.format(new Date(`${month}T12:00:00Z`)).replace('.', '');
          const label = name.charAt(0).toUpperCase() + name.slice(1);
          return <li key={month} aria-label={`${label}, ${money(cents)}`}><div className="bar-track"><div title={`${label}: ${money(cents)}`} className={index === months.length - 1 ? 'chart-bar current' : 'chart-bar'} style={{ height: `${Math.max(0.8, 100 * Number(cents) / scale)}%` }} /></div><span>{label}</span></li>;
        })}</ul>
      </div>
    </div>
  </section>;
}

export default async function Dashboard() {
  const user = await requireUser();
  const manager = user.perfil === 'GERENTE';
  const [totals, monthly, recent, upcoming, deferred] = await Promise.all([counts(user), revenue(user), listOrders(user, { limit: 5 }), upcomingOrders(user), listDeferred(user, undefined, 4)]);
  const currentDate = today();
  const day = dayFormatter.format(new Date());
  const metrics = [
    { text: 'OS abertas', value: totals.ABERTA ?? 0, sub: 'Aguardando início', icon: ClipboardList, color: 'blue', href: '/ordens?status=ABERTA' },
    { text: 'Em andamento', value: totals.EM_ANDAMENTO ?? 0, sub: `Aguardando peças: ${totals.AGUARDANDO_PECAS ?? 0}`, icon: Cog, color: 'orange', href: '/ordens?status=EM_ANDAMENTO' },
    { text: 'Finalizadas', value: totals.FINALIZADA ?? 0, sub: 'Neste mês', icon: CircleCheck, color: 'green', href: '/ordens?status=FINALIZADA' },
    manager
      ? { text: 'Recebido no mês', value: money(monthly.at(-1)?.cents ?? 0), sub: 'Pagamentos confirmados', icon: Wallet, color: 'purple', href: '/financeiro' }
      : { text: 'Aguardando peças', value: totals.AGUARDANDO_PECAS ?? 0, sub: 'Ordens pausadas', icon: CalendarClock, color: 'purple', href: '/ordens?status=AGUARDANDO_PECAS' },
  ];
  return <>
    <PageTitle title="Visão geral" subtitle={day.charAt(0).toUpperCase() + day.slice(1)}><Link href="/ordens/nova" className="button primary"><Plus size={18} />Nova ordem</Link></PageTitle>
    <section className="metrics-grid" aria-label="Indicadores da oficina">{metrics.map(({ text, value, sub, icon: Icon, color, href }) => <Link href={href} key={text} className="metric panel"><div className="metric-label"><span>{text}</span><span className={`metric-icon tint-${color}`}><Icon size={19} /></span></div><strong>{value}</strong><span className="metric-caption">{sub}</span></Link>)}</section>
    <div className={manager ? 'overview-grid' : 'overview-grid employee-overview'}>
      {manager && <RevenueChart months={monthly} />}
      <section className="panel overview-panel deadlines-panel">
        <PanelHeading title="Prazos de entrega" subtitle="Atrasadas e para os próximos 3 dias"><span className="metric-icon tint-blue"><CalendarClock size={18} /></span></PanelHeading>
        {upcoming.length ? <ul className="deadlines">{upcoming.map((order) => {
          const delay = order.prazo < currentDate;
          return <li key={order.id}><Link href={`/ordens/${order.id}`}><span className={`deadline-icon ${delay ? 'tint-red' : 'tint-blue'}`}>{delay ? <CircleAlert size={17} /> : <CalendarClock size={17} />}</span><span className="deadline-info"><strong>{order.descricao}</strong><small>#{orderNumber(order.id)} <span>·</span> <Plate plate={order.placa} /></small></span><time className={delay ? 'overdue' : ''} dateTime={order.prazo}>{delay ? 'Atrasada' : order.prazo === currentDate ? 'Hoje' : shortDate(order.prazo)}</time></Link></li>;
        })}</ul> : <Empty title="Tudo em dia" subtitle="Nenhuma ordem vence nos próximos dias." icon={CalendarClock} />}
      </section>
    </div>
    <section className="panel recent-panel"><PanelHeading title="Ordens recentes" subtitle={manager ? 'Últimas ordens registradas na oficina' : 'Últimas ordens atribuídas a você'}><Link href="/ordens" className="button secondary compact">Ver todas</Link></PanelHeading><OrderTable orders={recent} manager={manager} compact /></section>
    {manager && <section className="panel recent-panel"><PanelHeading title="Próximos retornos" subtitle="Serviços adiados que ainda aguardam uma nova ordem"><Link href="/retornos" className="button secondary compact">Ver retornos</Link></PanelHeading><DeferredList items={deferred} /></section>}
  </>;
}
