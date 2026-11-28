'use client';

import { useActionState, useState } from 'react';
import { Feedback, ManagedForm } from './forms';
import { recordNotice, recordPayment, saveApproval, saveCosts, saveInspection, startReturn } from '@/app/workshop-actions';
import { channelLabels, decisionLabels, money, paymentMethods, type Decision, type Inspection, type InspectionType, type OrderItem } from '@/lib/model';

const valueInput = (cents: number) => (cents / 100).toFixed(2).replace('.', ',');
const pricePattern = '[0-9]{1,6}([.,][0-9]{1,2})?';

function ChannelField() {
  return <label className="field">Canal do contato<select name="canal" defaultValue="" required><option value="" disabled>Selecione o canal</option>{Object.entries(channelLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>;
}

export function ApprovalForm({ id, items, day }: { id: number; items: OrderItem[]; day: string }) {
  const [decisions, setDecisions] = useState<Partial<Record<number, Decision>>>({});
  const total = items.reduce((sum, item) => sum + (decisions[item.id] === 'APROVADO' ? (item.valor_centavos ?? 0) * item.quantidade : 0), 0);
  return <ManagedForm action={saveApproval.bind(null, id)} label="Registrar decisão" confirm="Registrar estas decisões? Os valores do orçamento ficarão salvos na ordem.">
    <div className="approval-rows">{items.map((item) => <div key={item.id} className="approval-row">
      <div><strong>{item.descricao}</strong><small>{item.quantidade} × {money(item.valor_centavos)}</small></div>
      <label className="field">Decisão<span className="sr-only"> de {item.descricao}</span><select name={`decisao-${item.id}`} defaultValue="" required onChange={(event) => setDecisions((current) => ({ ...current, [item.id]: event.target.value as Decision }))}><option value="" disabled>Selecione</option>{Object.entries(decisionLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
      {decisions[item.id] === 'ADIADO' && <label className="field">Data de retorno<input name={`retorno-${item.id}`} type="date" min={day} required /></label>}
    </div>)}</div>
    <ChannelField />
    <div className="order-total"><span>Total aprovado</span><strong>{money(total)}</strong></div>
  </ManagedForm>;
}

export function ReturnButton({ orderId, itemId }: { orderId: number; itemId: number }) {
  const [state, action, pending] = useActionState(startReturn.bind(null, orderId, itemId), {});
  return <form action={action}><button className="button secondary compact" type="submit" disabled={pending}>{pending ? 'Abrindo…' : 'Abrir ordem de retorno'}</button><Feedback state={state} /></form>;
}

export function InspectionForm({ id, type, record, minimum }: { id: number; type: InspectionType; record?: Inspection; minimum: number }) {
  const remaining = 3 - (record?.fotos.length ?? 0);
  return <ManagedForm action={saveInspection.bind(null, id, type)} label="Salvar vistoria">
    <div className="form-grid"><label className="field">Quilometragem<input name="quilometragem" type="number" min={minimum} max={9999999} step={1} required defaultValue={record?.quilometragem} /></label>
      {remaining > 0 && <label className="field">Fotos<input type="file" name="fotos" multiple={remaining > 1} accept="image/jpeg,image/png,image/webp" /><small>Até {remaining} {remaining === 1 ? 'foto' : 'fotos'} de 2 MB cada.</small></label>}
      <label className="field span-two">Observações<textarea name="observacoes" defaultValue={record?.observacoes} maxLength={1500} rows={3} placeholder="Registre avarias, estado do veículo e itens conferidos" /></label>
    </div>
  </ManagedForm>;
}

export function NoticeForm({ id }: { id: number }) {
  return <ManagedForm action={recordNotice.bind(null, id)} label="Registrar aviso"><ChannelField /></ManagedForm>;
}

export function PaymentForm({ id, paymentKey, balance }: { id: number; paymentKey: string; balance: number }) {
  return <ManagedForm action={recordPayment.bind(null, id)} label="Registrar pagamento">
    <input type="hidden" name="chave" value={paymentKey} />
    <div className="form-grid"><label className="field">Valor recebido<input name="valor" inputMode="decimal" pattern={pricePattern} maxLength={9} defaultValue={balance <= 99999999 ? valueInput(balance) : ''} required /></label>
      <label className="field">Forma de pagamento<select name="forma" defaultValue="" required><option value="" disabled>Selecione</option>{Object.entries(paymentMethods).filter(([key]) => key !== 'NAO_INFORMADO').map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label></div>
  </ManagedForm>;
}

export function CostsForm({ id, parts }: { id: number; parts: OrderItem[] }) {
  return <ManagedForm action={saveCosts.bind(null, id)} label="Salvar custos">
    <div className="approval-rows">{parts.map((item) => <label className="field" key={item.id}>Custo unitário de {item.descricao}<input name={`custo-${item.id}`} inputMode="decimal" pattern={pricePattern} maxLength={9} defaultValue={item.custo_centavos === null ? '' : valueInput(item.custo_centavos)} placeholder="0,00" /></label>)}</div>
  </ManagedForm>;
}
