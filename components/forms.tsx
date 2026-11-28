'use client';

import { startTransition, useActionState, useRef, useState, type FormEvent, type ReactNode } from 'react';
import Link from 'next/link';
import { Check, Plus, Save, Trash2 } from 'lucide-react';
import { createAccount, saveCustomer, saveOrder, saveVehicle, toggleAccount, updateOrder, type FormState } from '@/app/actions';
import { money, statusLabels, type Customer, type Order, type OrderItem, type Status, type User, type Vehicle } from '@/lib/model';

type Action = (state: FormState, data: FormData) => Promise<FormState>;

export function Feedback({ state }: { state: FormState }) {
  return <>{state.error && <p role="alert" className="form-alert error">{state.error}</p>}{state.ok && <p role="status" className="form-alert success">{state.ok}</p>}</>;
}

export function ManagedForm({ action, children, label, cancel, confirm }: { action: Action; children: ReactNode; label: string; cancel?: string; confirm?: string }) {
  const [state, send, pending] = useActionState(action, {});
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (confirm && !window.confirm(confirm)) return;
    const data = new FormData(event.currentTarget);
    startTransition(() => send(data));
  }
  return <form action={send} onSubmit={submit} className="form-stack"><fieldset disabled={pending} className="form-fields">{children}</fieldset><Feedback state={state} /><div className="form-actions">{cancel && <Link className="button secondary" href={cancel}>Cancelar</Link>}<button className="button primary" type="submit" disabled={pending}><Save size={17} />{pending ? 'Salvando…' : label}</button></div></form>;
}

export function CustomerForm({ customer, manager }: { customer?: Customer; manager: boolean }) {
  return <ManagedForm action={saveCustomer.bind(null, customer?.id ?? null)} label={customer ? 'Salvar alterações' : 'Cadastrar cliente'} cancel={customer ? `/clientes/${customer.id}` : '/clientes'}>
    <div className="form-grid"><label className="field">Nome ou razão social<input name="nome" required maxLength={160} defaultValue={customer?.nome} placeholder="Nome completo" /></label><label className="field">Telefone com DDD<input name="telefone" type="tel" required maxLength={22} defaultValue={customer?.telefone} placeholder="(11) 90000-0000" /></label>
      {manager && <><label className="field">CPF ou CNPJ <span className="optional">Opcional</span><input name="documento" inputMode="numeric" maxLength={24} defaultValue={customer?.documento ?? ''} /></label><label className="field">E-mail <span className="optional">Opcional</span><input name="email" type="email" maxLength={254} defaultValue={customer?.email ?? ''} /></label></>}
    </div>
  </ManagedForm>;
}

export function VehicleForm({ customers, vehicle, customerId }: { customers: Pick<Customer, 'id' | 'nome'>[]; vehicle?: Vehicle; customerId?: number }) {
  return <ManagedForm action={saveVehicle.bind(null, vehicle?.id ?? null)} label={vehicle ? 'Salvar alterações' : 'Cadastrar veículo'} cancel={vehicle ? `/veiculos/${vehicle.id}` : '/veiculos'}>
    <div className="form-grid"><label className="field">Proprietário{vehicle ? <input value={vehicle.cliente} disabled readOnly /> : <select name="cliente_id" required defaultValue={customerId ?? ''}><option value="" disabled>Selecione um cliente</option>{customers.map(({ id, nome }) => <option key={id} value={id}>{nome}</option>)}</select>}</label><label className="field">Placa<input name="placa" required maxLength={14} defaultValue={vehicle?.placa} placeholder="ABC1D23" className="uppercase" /></label><label className="field">Marca<input name="marca" required maxLength={60} defaultValue={vehicle?.marca} placeholder="Ex. Volkswagen" /></label><label className="field">Modelo<input name="modelo" required maxLength={80} defaultValue={vehicle?.modelo} placeholder="Ex. Polo" /></label><label className="field">Ano <span className="optional">Opcional</span><input name="ano" type="number" min={1950} max={new Date().getFullYear() + 1} defaultValue={vehicle?.ano ?? ''} /></label><label className="field">Cor <span className="optional">Opcional</span><input name="cor" maxLength={40} defaultValue={vehicle?.cor ?? ''} /></label></div>
  </ManagedForm>;
}

type ItemInput = { rowId: number; kind: string; description: string; quantity: string; price: string; cost: string };
const emptyItem = (rowId: number): ItemInput => ({ rowId, kind: 'SERVICO', description: '', quantity: '1', price: '', cost: '' });

export function OrderForm({ manager, customers, vehicles, staff, currentUser, day, order, existingItems = [] }: {
  manager: boolean; customers: Pick<Customer, 'id' | 'nome'>[]; vehicles: Vehicle[]; staff: User[]; currentUser: User;
  day: string; order?: Order; existingItems?: OrderItem[];
}) {
  const [customer, setCustomer] = useState(String(order?.cliente_id ?? ''));
  const [vehicle, setVehicle] = useState(String(order?.veiculo_id ?? ''));
  const [items, setItems] = useState<ItemInput[]>(() => existingItems.length ? existingItems.map((item) => ({
    rowId: item.id, kind: item.tipo, description: item.descricao, quantity: String(item.quantidade),
    price: item.valor_centavos === null ? '' : (item.valor_centavos / 100).toFixed(2).replace('.', ','),
    cost: item.custo_centavos === null ? '' : (item.custo_centavos / 100).toFixed(2).replace('.', ','),
  })) : [emptyItem(0)]);
  const nextRow = useRef(Math.max(0, ...items.map(({ rowId }) => rowId)) + 1);
  const lockedBudget = Boolean(order?.aprovada_em);
  const available = vehicles.filter((entry) => String(entry.cliente_id) === customer);
  const total = items.reduce((sum, item) => {
    const price = Number(item.price.replace(',', '.'));
    return Number.isFinite(price) ? sum + Math.round(100 * price) * Number(item.quantity || 0) : sum;
  }, 0);

  function changeItem(rowId: number, key: keyof Omit<ItemInput, 'rowId'>, value: string) {
    setItems((current) => current.map((item) => item.rowId === rowId ? { ...item, [key]: value } : item));
  }

  return <ManagedForm action={saveOrder.bind(null, order?.id ?? null)} label={order ? 'Salvar alterações' : 'Criar ordem'} cancel={order ? `/ordens/${order.id}` : '/ordens'}>
    <section className="form-section"><h2>Cliente e veículo</h2><div className="form-grid">
      {order ? <><label className="field">Cliente<input value={order.cliente} disabled readOnly /></label><label className="field">Veículo<input value={`${order.marca} ${order.modelo} · ${order.placa}`} disabled readOnly /></label></> : <>
        <label className="field">Cliente<select name="cliente_id" required value={customer} onChange={(event) => { setCustomer(event.target.value); setVehicle(''); }}><option value="" disabled>Selecione o cliente</option>{customers.map(({ id, nome }) => <option key={id} value={id}>{nome}</option>)}</select></label>
        <label className="field">Veículo<select name="veiculo_id" required value={vehicle} onChange={(event) => setVehicle(event.target.value)} disabled={!available.length}><option value="" disabled>{!customer ? 'Selecione o cliente primeiro' : available.length ? 'Selecione o veículo' : 'Sem veículos cadastrados'}</option>{available.map(({ id, marca, modelo, placa }) => <option key={id} value={id}>{marca} {modelo} · {placa}</option>)}</select></label>
        {customer && !available.length && <Link className="inline-link" href={`/veiculos/novo?cliente=${customer}`}>Cadastrar veículo para este cliente</Link>}
      </>}
    </div></section>
    <section className="form-section"><h2>Serviço e entrega</h2><div className="form-grid">
      {!lockedBudget && <label className="field span-two">Descrição do serviço<textarea name="descricao" rows={4} required maxLength={2000} defaultValue={order?.descricao} placeholder="Descreva o problema relatado ou o serviço solicitado" /></label>}
      <label className="field">Prazo de entrega<input name="prazo" type="date" required min={order?.abertura ?? day} defaultValue={order?.prazo ?? day} /></label>
      {manager ? <label className="field">Responsável<select name="responsavel_id" required defaultValue={order?.responsavel_id ?? currentUser.id}>{order && !staff.some(({ id }) => id === order.responsavel_id) && <option value={order.responsavel_id} disabled>{order.responsavel} (inativo)</option>}{staff.map(({ id, nome }) => <option key={id} value={id}>{nome}</option>)}</select></label> : <label className="field">Responsável<input value={currentUser.nome} readOnly disabled /></label>}
    </div></section>
    {!lockedBudget && <section className="form-section"><div className="form-section-heading"><div><h2>Peças e mão de obra</h2><p>{manager ? 'Preencha os valores antes de registrar a aprovação.' : 'Registre os itens a incluir no orçamento.'}</p></div><button type="button" className="button secondary compact" disabled={items.length >= 30} onClick={() => { const id = nextRow.current++; setItems((current) => [...current, emptyItem(id)]); }}><Plus size={16} />Adicionar item</button></div>
      <div className="item-list">{items.map((item, index) => <div key={item.rowId} className={`item-entry${manager ? ' with-price' : ''}`}><label className="field">Tipo<select name="item_tipo" value={item.kind} onChange={(event) => changeItem(item.rowId, 'kind', event.target.value)}><option value="SERVICO">Serviço</option><option value="PECA">Peça</option></select></label><label className="field">Descrição<input name="item_descricao" required maxLength={240} value={item.description} onChange={(event) => changeItem(item.rowId, 'description', event.target.value)} placeholder="Ex. Troca de óleo" /></label><label className="field">Quantidade<input name="item_quantidade" type="number" min={1} max={999} required value={item.quantity} onChange={(event) => changeItem(item.rowId, 'quantity', event.target.value)} /></label>{manager && <label className="field">Valor unitário<input name="item_valor" inputMode="decimal" maxLength={9} pattern="[0-9]{1,6}([.,][0-9]{1,2})?" value={item.price} onChange={(event) => changeItem(item.rowId, 'price', event.target.value)} placeholder="0,00" /></label>}<button className="icon-button remove-item" type="button" title={`Remover item ${index + 1}`} aria-label={`Remover item ${index + 1}`} disabled={items.length === 1} onClick={() => setItems((current) => current.filter(({ rowId }) => rowId !== item.rowId))}><Trash2 size={17} /></button></div>)}</div>
      {manager && <>{items.map((item) => <input key={item.rowId} type="hidden" name="item_custo" value={item.kind === 'PECA' ? item.cost : ''} />)}<div className="order-total"><span>{items.some(({ price }) => !price.trim()) ? 'Subtotal informado' : 'Total do orçamento'}</span><strong>{money(total)}</strong></div></>}
    </section>}
  </ManagedForm>;
}

export function StatusForm({ id, options }: { id: number; options: Status[] }) {
  const [state, action, pending] = useActionState(updateOrder.bind(null, id), {});
  return <form action={action} className="form-stack status-form" onSubmit={(event) => {
    if (new FormData(event.currentTarget).get('status') === 'FINALIZADA' && !window.confirm('Finalizar esta ordem de serviço? O orçamento ficará disponível para consulta.')) event.preventDefault();
  }}><label className="field">Alterar status<select name="status" required defaultValue=""><option value="" disabled>Selecione o próximo status</option>{options.map((status) => <option key={status} value={status}>{statusLabels[status]}</option>)}</select></label><Feedback state={state} /><button className="button primary" type="submit" disabled={pending}><Check size={17} />{pending ? 'Atualizando…' : 'Atualizar status'}</button></form>;
}

export function AccountForm() {
  const [state, action, pending] = useActionState(createAccount, {});
  return <form action={action} className="form-stack"><div className="form-grid"><label className="field">Nome<input name="nome" required maxLength={120} /></label><label className="field">E-mail<input name="email" type="email" required maxLength={254} /></label><label className="field">Perfil<select name="perfil" defaultValue="FUNCIONARIO"><option value="FUNCIONARIO">Funcionário</option><option value="GERENTE">Gerente</option></select></label><label className="field">Senha inicial<input name="senha" type="password" minLength={8} maxLength={72} autoComplete="new-password" required /><small>Mínimo de 8 caracteres, com letras e números.</small></label></div><Feedback state={state} /><div className="form-actions"><button type="submit" className="button primary" disabled={pending}><Plus size={17} />{pending ? 'Criando…' : 'Criar conta'}</button></div></form>;
}

export function AccountToggle({ id, active }: { id: number; active: boolean }) {
  const [state, action, pending] = useActionState(toggleAccount.bind(null, id, !active), {});
  return <form action={action}><button className="button secondary compact" type="submit" disabled={pending}>{active ? 'Desativar' : 'Ativar'}</button><Feedback state={state} /></form>;
}
