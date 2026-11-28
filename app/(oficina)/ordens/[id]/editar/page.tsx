import { notFound, redirect } from 'next/navigation';
import { OrderForm } from '@/components/forms';
import { BackLink, PageTitle } from '@/components/ui';
import { requireUser } from '@/lib/auth';
import { getOrder, team } from '@/lib/data';
import { orderNumber, today } from '@/lib/model';
import { positiveId } from '@/lib/validation';

export const metadata = { title: 'Editar ordem' };

export default async function EditOrder({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const id = positiveId((await params).id);
  if (!id || user.perfil !== 'GERENTE') notFound();
  const [record, staff] = await Promise.all([getOrder(user, id), team()]);
  if (!record) notFound();
  if (record.order.status === 'FINALIZADA') redirect(`/ordens/${id}`);
  return <><BackLink href={`/ordens/${id}`}>Voltar para a ordem</BackLink><PageTitle title={`Editar ${orderNumber(id)}`} subtitle={record.order.aprovada_em ? 'Atualize o prazo e o responsável. O orçamento aprovado fica registrado na ordem.' : 'Atualize o prazo, o responsável e os itens do orçamento.'} /><section className="panel form-panel wide-form"><OrderForm manager customers={[]} vehicles={[]} staff={staff} currentUser={user} day={today()} order={record.order} existingItems={record.items} /></section></>;
}
