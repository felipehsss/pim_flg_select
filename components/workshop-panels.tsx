import { randomUUID } from 'node:crypto';
import Image from 'next/image';
import Link from 'next/link';
import { Camera, CalendarClock, MessageCircle, Wallet } from 'lucide-react';
import { CostsForm, InspectionForm, NoticeForm, PaymentForm, ReturnButton } from './workshop-forms';
import { Empty, PanelHeading, Plate } from './ui';
import { channelLabels, dateLabel, dateTimeLabel, money, orderNumber, paymentLabels, paymentMethods, type DeferredItem,
  type DeliveryNotice, type Inspection, type InspectionType, type Order, type OrderItem, type Payment } from '@/lib/model';

export function DeferredList({ items, showVehicle = true }: { items: DeferredItem[]; showVehicle?: boolean }) {
  if (!items.length) return <Empty title="Nenhum serviço adiado" icon={CalendarClock} />;
  return <ul className="workshop-list">{items.map((item) => <li key={item.id}>
    <div><strong>{item.descricao}</strong><p>{showVehicle && <>{item.cliente} · {item.marca} {item.modelo} <Plate plate={item.placa} /> · </>}
      <Link className="inline-link" href={`/ordens/${item.ordem_id}`}>{orderNumber(item.ordem_id)}</Link>{item.retorno_em && <> · Retorno em {dateLabel(item.retorno_em)}</>}</p></div>
    {item.retorno_ordem_id ? <Link className="button secondary compact" href={`/ordens/${item.retorno_ordem_id}`}>Ver {orderNumber(item.retorno_ordem_id)}</Link> : <ReturnButton orderId={item.ordem_id} itemId={item.id} />}
  </li>)}</ul>;
}

export function InspectionPanel({ order, records }: { order: Order; records: Inspection[] }) {
  const entry = records.find((record) => record.tipo === 'ENTRADA');
  return <section className="panel detail-panel" id="vistorias"><PanelHeading title="Vistorias do veículo"><span className="metric-icon tint-blue"><Camera size={19} /></span></PanelHeading>
    <div className="panel-body inspection-list">{(['ENTRADA', 'ENTREGA'] as InspectionType[]).map((type) => {
      const record = records.find((entry) => entry.tipo === type);
      const active = type === 'ENTRADA' ? !order.finalizada_em : Boolean(order.finalizada_em);
      const label = type === 'ENTRADA' ? 'Entrada' : 'Entrega';
      return <div key={type} className="inspection-stage"><h3>{label}</h3>
        {record && <><p className="inspection-meta"><strong>{record.quilometragem.toLocaleString('pt-BR')} km</strong> · {record.usuario} · {dateTimeLabel(record.registrada_em)}</p>
          {record.observacoes && <p className="inspection-notes">{record.observacoes}</p>}
          {!!record.fotos.length && <div className="inspection-gallery">{record.fotos.map((id, index) => <a key={id} href={`/fotos/${id}`} target="_blank" rel="noreferrer" aria-label={`Abrir foto ${index + 1} da vistoria de ${label.toLowerCase()}`}><Image src={`/fotos/${id}`} width={180} height={128} unoptimized alt={`Foto ${index + 1} da vistoria de ${label.toLowerCase()}`} /></a>)}</div>}</>}
        {active ? <details className="workshop-disclosure" open={!record}><summary>{record ? 'Atualizar vistoria' : `Registrar vistoria de ${label.toLowerCase()}`}</summary><InspectionForm key={record?.fotos.length ?? -1} id={order.id} type={type} record={record} minimum={type === 'ENTREGA' ? entry?.quilometragem ?? 0 : 0} /></details>
          : !record && <p className="muted">{type === 'ENTREGA' ? 'Disponível após a finalização da ordem.' : 'Nenhuma vistoria de entrada registrada.'}</p>}
      </div>;
    })}</div>
  </section>;
}

export function DeliveryPanel({ order, notice }: { order: Order; notice?: DeliveryNotice }) {
  const message = `Olá, ${order.cliente}! Aqui é da MN Motors. Seu ${order.marca} ${order.modelo}, placa ${order.placa}, está disponível para retirada. Referência: ${orderNumber(order.id)}.`;
  const whatsapp = `https://wa.me/55${order.telefone}?text=${encodeURIComponent(message)}`;
  return <section className="panel detail-panel"><PanelHeading title="Aviso de retirada"><span className="metric-icon tint-green"><MessageCircle size={19} /></span></PanelHeading><div className="panel-body">
    {notice ? <><strong className="received">Cliente avisado</strong><p className="muted">{notice.usuario} · {channelLabels[notice.canal]} · {dateTimeLabel(notice.avisado_em)}</p></> : <>
      <a className="button secondary" href={whatsapp} target="_blank" rel="noreferrer"><MessageCircle size={17} />Abrir WhatsApp</a>
      <p className="field-note">Envie a mensagem no WhatsApp ou entre em contato por outro canal. Depois, registre o aviso aqui.</p>
      <NoticeForm id={order.id} />
    </>}
  </div></section>;
}

export function OrderFinance({ order, items, payments }: { order: Order; items: OrderItem[]; payments: Payment[] }) {
  const total = Number(order.total_centavos);
  const balance = Number(order.saldo_centavos);
  const canReceive = Boolean(order.aprovada_em || order.finalizada_em);
  const parts = items.filter((item) => item.tipo === 'PECA' && (!order.aprovada_em || item.decisao === 'APROVADO'));
  const margin = total - Number(order.custo_centavos);
  return <section className="panel detail-panel" id="pagamentos"><PanelHeading title="Financeiro da ordem"><span className="metric-icon tint-blue"><Wallet size={19} /></span></PanelHeading><div className="panel-body">
    <dl className="receipt-totals">
      <div><dt>{order.aprovada_em ? 'Total aprovado' : 'Total do orçamento'}</dt><dd>{money(total)}</dd></div>
      <div><dt>Recebido</dt><dd className="received">{money(order.pago_centavos)}</dd></div>
      {canReceive && <div><dt>Saldo a receber</dt><dd>{money(balance)}</dd></div>}
      <div><dt>Custo das peças</dt><dd>{order.custos_pendentes ? 'A completar' : money(order.custo_centavos)}</dd></div>
      <div><dt>Margem bruta estimada</dt><dd>{order.custos_pendentes || order.orcamento_pendente ? 'A calcular' : money(margin)}</dd></div>
    </dl>
    <p className="field-note">Margem estimada = valor da ordem menos custo das peças.</p>
    {parts.length > 0 && <details className="workshop-disclosure"><summary>Editar custo das peças</summary><CostsForm id={order.id} parts={parts} /></details>}
    {canReceive && balance > 0 && <PaymentForm key={order.saldo_centavos} id={order.id} paymentKey={randomUUID()} balance={balance} />}
    {canReceive && total > 0 && balance === 0 && <strong className="received">Pagamento quitado</strong>}
    {!canReceive && <p className="field-note">Registre a aprovação para lançar sinal ou pagamento.</p>}
    {!!payments.length && <ul className="payment-history">{payments.map((payment) => <li key={payment.id}><div><strong>{paymentLabels[payment.tipo]} · {paymentMethods[payment.forma]}</strong><small>{dateTimeLabel(payment.recebido_em)} · {payment.usuario}</small></div><strong>{money(payment.valor_centavos)}</strong></li>)}</ul>}
  </div></section>;
}
