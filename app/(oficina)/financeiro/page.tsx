import Link from 'next/link';
import { CalendarClock, Wallet } from 'lucide-react';
import { notFound } from 'next/navigation';
import { Empty, PageTitle, PanelHeading } from '@/components/ui';
import { requireUser } from '@/lib/auth';
import { finance, listPayments } from '@/lib/data';
import { dateLabel, money, orderNumber, paymentLabels, paymentMethods, today, type Order, type Payment } from '@/lib/model';
import { isDate } from '@/lib/validation';

export const metadata = { title: 'Financeiro' };

function OutstandingTable({ rows }: { rows: Order[] }) {
  return <section className="panel recent-panel"><PanelHeading title="Ordens a receber" subtitle="Saldo das ordens aprovadas e dos serviços finalizados" />
    {rows.length ? <div className="table-scroll"><table className="data-table"><thead><tr><th>Ordem</th><th>Cliente</th><th className="align-right">Total</th><th className="align-right">Recebido</th><th className="align-right">Saldo</th></tr></thead><tbody>{rows.map((order) => <tr key={order.id}>
      <td><Link href={`/ordens/${order.id}#pagamentos`} className="order-id">#{orderNumber(order.id)}</Link><span className="cell-secondary order-description">{order.descricao}</span></td><td>{order.cliente}</td><td className="align-right nowrap">{money(order.total_centavos)}</td><td className="align-right nowrap">{money(order.pago_centavos)}</td><td className="align-right amount nowrap">{money(order.saldo_centavos)}</td>
    </tr>)}</tbody></table></div> : <Empty title="Nenhuma ordem a receber" icon={Wallet} />}
  </section>;
}

function PaymentsTable({ rows }: { rows: Payment[] }) {
  return <section className="panel recent-panel"><PanelHeading title="Pagamentos do período" />
    {rows.length ? <div className="table-scroll"><table className="data-table"><thead><tr><th>Ordem</th><th>Cliente</th><th>Pagamento</th><th>Data</th><th className="align-right">Recebido</th></tr></thead><tbody>{rows.map((payment) => <tr key={payment.id}>
      <td><Link href={`/ordens/${payment.ordem_id}#pagamentos`} className="order-id">#{orderNumber(payment.ordem_id)}</Link></td><td>{payment.cliente}</td><td>{paymentLabels[payment.tipo]}<small className="cell-secondary">{paymentMethods[payment.forma]}</small></td><td className="nowrap">{dateLabel(payment.recebido_em)}</td><td className="align-right amount nowrap">{money(payment.valor_centavos)}</td>
    </tr>)}</tbody></table></div> : <Empty title="Nenhum pagamento no período" icon={Wallet} />}
  </section>;
}

export default async function Finance({ searchParams }: { searchParams: Promise<{ inicio?: string; fim?: string }> }) {
  const user = await requireUser();
  if (user.perfil !== 'GERENTE') notFound();
  const params = await searchParams;
  const day = today();
  const from = typeof params.inicio === 'string' && isDate(params.inicio) ? params.inicio : `${day.slice(0, 7)}-01`;
  const to = typeof params.fim === 'string' && isDate(params.fim) ? params.fim : day;
  const [pending, paid] = await Promise.all([finance(user), from <= to ? listPayments(user, { from, to }) : []]);
  const received = paid.reduce((sum, payment) => sum + Number(payment.valor_centavos), 0);
  const outstanding = pending.reduce((sum, order) => sum + Number(order.saldo_centavos), 0);
  return <><PageTitle title="Financeiro" subtitle="Acompanhe os valores recebidos e o saldo das ordens." />
    <div className="metrics-grid finance-metrics"><div className="panel metric"><div className="metric-label"><span>Recebido no período</span><span className="metric-icon tint-green"><Wallet size={19} /></span></div><strong>{money(received)}</strong><span className="metric-caption">{paid.length} {paid.length === 1 ? 'pagamento' : 'pagamentos'}</span></div><div className="panel metric"><div className="metric-label"><span>Total a receber</span><span className="metric-icon tint-orange"><CalendarClock size={19} /></span></div><strong>{money(outstanding)}</strong><span className="metric-caption">{pending.length} {pending.length === 1 ? 'ordem pendente' : 'ordens pendentes'}</span></div></div>
    <section className="panel finance-filters"><form className="date-filter" action="/financeiro"><label className="field">Recebimentos desde<input name="inicio" type="date" defaultValue={from} required /></label><label className="field">Até<input name="fim" type="date" defaultValue={to} required /></label><button type="submit" className="button secondary">Aplicar período</button></form>{from > to && <p className="form-alert error" role="alert">A data inicial deve ser anterior ou igual à data final.</p>}</section>
    <OutstandingTable rows={pending} /><PaymentsTable rows={paid} />
  </>;
}
