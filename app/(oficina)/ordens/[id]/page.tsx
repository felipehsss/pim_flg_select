import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Pencil } from 'lucide-react';
import { StatusForm } from '@/components/forms';
import { BackLink, Badge, PageTitle, PanelHeading, Plate } from '@/components/ui';
import { ApprovalForm } from '@/components/workshop-forms';
import { DeliveryPanel, InspectionPanel, OrderFinance } from '@/components/workshop-panels';
import { requireUser } from '@/lib/auth';
import { getOrder, getOrderActivity } from '@/lib/data';
import { channelLabels, dateLabel, dateTimeLabel, decisionLabels, money, orderNumber, today, transitions } from '@/lib/model';
import { positiveId } from '@/lib/validation';

export const metadata = { title: 'Ordem de serviço' };

export default async function OrderDetail({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const id = positiveId((await params).id);
  if (!id) notFound();
  const record = await getOrder(user, id);
  if (!record) notFound();
  const { order, items } = record;
  const { inspections, notice, payments, origin } = await getOrderActivity(user, id);
  const manager = user.perfil === 'GERENTE';
  const awaitingApproval = order.requer_aprovacao && !order.aprovada_em;
  const closedWithoutService = order.aprovada_em && !items.some(({ decisao }) => decisao === 'APROVADO');
  const options = transitions[order.status].filter((status) => manager || status !== 'FINALIZADA');

  return <><BackLink href="/ordens">Ordens de serviço</BackLink><PageTitle title={`Ordem ${orderNumber(id)}`} subtitle={`Aberta em ${dateLabel(order.abertura)}`}>
    {awaitingApproval && <span className="badge tint-orange">Aguardando aprovação</span>}
    {closedWithoutService ? <span className="badge tint-purple">Encerrada sem serviço</span> : <Badge status={order.status} />}
    {manager && order.status !== 'FINALIZADA' && <Link className="button secondary" href={`/ordens/${id}/editar`}><Pencil size={17} />Editar ordem</Link>}
  </PageTitle>
    <div className="detail-grid"><div className="detail-column"><section className="panel detail-panel"><PanelHeading title="Dados do serviço" />
      <dl className="details"><div><dt>Cliente</dt><dd><Link className="inline-link" href={`/clientes/${order.cliente_id}`}>{order.cliente}</Link></dd></div><div><dt>Veículo</dt><dd><Link className="inline-link" href={`/veiculos/${order.veiculo_id}`}>{order.marca} {order.modelo}</Link> <Plate plate={order.placa} /></dd></div><div><dt>Responsável</dt><dd>{order.responsavel}</dd></div><div><dt>Prazo de entrega</dt><dd>{dateLabel(order.prazo)}</dd></div></dl>
      <div className="detail-description"><h3>Descrição do serviço</h3><p>{order.descricao}</p>{origin && <p className="field-note">Retorno da <Link className="inline-link" href={`/ordens/${origin}`}>{orderNumber(origin)}</Link></p>}</div></section>
      <section className="panel" id="orcamento"><PanelHeading title={manager ? 'Orçamento e aprovação' : 'Peças e mão de obra'} subtitle={order.aprovada_em && order.canal_aprovacao ? `Decisão registrada por ${order.aprovado_por} · ${channelLabels[order.canal_aprovacao]} · ${dateTimeLabel(order.aprovada_em)}` : undefined} />
        <div className="table-scroll"><table className="data-table detail-table"><thead><tr><th>Item</th><th>Qtd.</th>{order.aprovada_em && <th>Decisão</th>}{manager && <th className="align-right">Subtotal</th>}</tr></thead><tbody>{items.map((item) => <tr key={item.id}>
          <td><span className="cell-primary">{item.descricao}</span><span className="cell-secondary">{item.tipo === 'SERVICO' ? 'Serviço' : 'Peça'}</span></td><td>{item.quantidade}</td>
          {order.aprovada_em && <td>{item.decisao && <span className={`badge tint-${item.decisao === 'APROVADO' ? 'green' : item.decisao === 'ADIADO' ? 'orange' : 'red'}`}>{decisionLabels[item.decisao]}</span>}
            {manager && item.retorno_em && <Link className="cell-secondary inline-link" href={item.retorno_ordem_id ? `/ordens/${item.retorno_ordem_id}` : '/retornos'}>{item.retorno_ordem_id ? orderNumber(item.retorno_ordem_id) : dateLabel(item.retorno_em)}</Link>}</td>}
          {manager && <td className="align-right nowrap">{item.valor_centavos === null ? 'A definir' : money(item.valor_centavos * item.quantidade)}</td>}
        </tr>)}</tbody></table></div>
        {manager && <><div className="order-total detail-total"><span>{order.aprovada_em ? 'Total aprovado' : order.orcamento_pendente ? 'Subtotal informado' : 'Total do orçamento'}</span><strong>{money(order.total_centavos)}</strong></div>
          {!order.aprovada_em && !order.finalizada_em && <div className="panel-body">{order.orcamento_pendente ? <p className="muted">Preencha os valores em <Link className="inline-link" href={`/ordens/${id}/editar`}>Editar ordem</Link> para registrar a decisão do cliente.</p> : <ApprovalForm id={id} items={items} day={today()} />}</div>}</>}
      </section>
      <InspectionPanel order={order} records={inspections} />
    </div><div className="detail-column">
      <section className="panel detail-panel"><PanelHeading title="Acompanhamento" /><div className="panel-body">{order.finalizada_em ? <p className="muted">{closedWithoutService ? 'Ordem encerrada sem itens aprovados em' : 'Serviço finalizado em'} {dateLabel(order.finalizada_em)}.</p> : awaitingApproval ? <p className="muted">A execução começa após o gerente registrar a decisão do cliente.</p> : options.length ? <><StatusForm id={id} options={options} />{!manager && <p className="field-note">O gerente confere o orçamento e finaliza o serviço.</p>}</> : <p className="muted">Aguarde a revisão do gerente.</p>}</div></section>
      {order.finalizada_em && <DeliveryPanel order={order} notice={notice} />}
      {manager && <OrderFinance order={order} items={items} payments={payments} />}
    </div></div>
  </>;
}
