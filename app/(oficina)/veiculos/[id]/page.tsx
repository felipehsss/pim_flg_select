import Link from 'next/link';
import { Pencil } from 'lucide-react';
import { notFound } from 'next/navigation';
import { OrderTable } from '@/components/order-table';
import { BackLink, Empty, PageTitle, PanelHeading, Plate } from '@/components/ui';
import { DeferredList } from '@/components/workshop-panels';
import { requireUser } from '@/lib/auth';
import { getVehicle, listDeferred, listOrders } from '@/lib/data';
import { positiveId } from '@/lib/validation';

export const metadata = { title: 'Veículo' };

export default async function VehicleDetail({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const id = positiveId((await params).id);
  if (!id) notFound();
  const manager = user.perfil === 'GERENTE';
  const [vehicle, orders, deferred] = await Promise.all([getVehicle(id), listOrders(user, { vehicle: id }), listDeferred(user, id)]);
  if (!vehicle) notFound();
  return <><BackLink href="/veiculos">Veículos</BackLink><PageTitle title={`${vehicle.marca} ${vehicle.modelo}`} subtitle="Cadastro do veículo"><Plate plate={vehicle.placa} />{manager && <Link className="button secondary" href={`/veiculos/${id}/editar`}><Pencil size={16} />Editar veículo</Link>}</PageTitle>
    <section className="panel detail-panel vehicle-overview"><PanelHeading title="Dados do veículo" /><dl className="details"><div><dt>Proprietário</dt><dd><Link className="inline-link" href={`/clientes/${vehicle.cliente_id}`}>{vehicle.cliente}</Link></dd></div><div><dt>Placa</dt><dd>{vehicle.placa}</dd></div><div><dt>Ano</dt><dd>{vehicle.ano ?? '—'}</dd></div><div><dt>Cor</dt><dd>{vehicle.cor ?? '—'}</dd></div></dl></section>
    <section className="panel recent-panel"><PanelHeading title="Histórico de atendimentos" subtitle={manager ? undefined : 'Ordens atribuídas a você'} />{orders.length ? <OrderTable orders={orders} manager={manager} compact /> : <Empty title="Nenhum atendimento encontrado" />}</section>
    {manager && <section className="panel recent-panel"><PanelHeading title="Serviços adiados" /><DeferredList items={deferred} showVehicle={false} /></section>}
  </>;
}
