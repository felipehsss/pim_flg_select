import { notFound } from 'next/navigation';
import { PageTitle } from '@/components/ui';
import { DeferredList } from '@/components/workshop-panels';
import { requireUser } from '@/lib/auth';
import { listDeferred } from '@/lib/data';

export const metadata = { title: 'Retornos' };

export default async function Returns() {
  const user = await requireUser();
  if (user.perfil !== 'GERENTE') notFound();
  const items = await listDeferred(user);
  return <><PageTitle title="Retornos" subtitle="Serviços que o cliente adiou, do retorno mais próximo ao mais distante." /><section className="panel"><DeferredList items={items} /></section></>;
}
