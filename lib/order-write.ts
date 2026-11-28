import type { PoolClient } from 'pg';
import { revalidatePath } from 'next/cache';
import type { Status, User } from './model';
import { InputError } from './validation';

export function mutationMessage(error: unknown) {
  if (error instanceof InputError) return error.message;
  console.error('Falha ao salvar no FLG Select:', error instanceof Error ? error.message : error);
  return 'Não foi possível salvar. Tente novamente.';
}

export function requireManager(user: User) {
  if (user.perfil !== 'GERENTE') throw new InputError('Esta ação é exclusiva do gerente.');
}

type EditableOrder = {
  id: number; status: Status; responsavel_id: number; abertura: string; cliente_id: number; veiculo_id: number;
  aprovada_em: Date | null; requer_aprovacao: boolean;
};

export async function lockOrder(client: PoolClient, id: number, user: User) {
  const result = await client.query<EditableOrder>(`SELECT id, status, responsavel_id, abertura::text,
    cliente_id, veiculo_id, aprovada_em, requer_aprovacao FROM ordens
    WHERE id = $1 AND ($2::boolean OR responsavel_id = $3) FOR UPDATE`, [id, user.perfil === 'GERENTE', user.id]);
  if (!result.rowCount) throw new InputError('Ordem de serviço não encontrada.');
  return result.rows[0];
}

export function refreshOrder(id: number) {
  revalidatePath(`/ordens/${id}`);
  revalidatePath('/ordens');
  revalidatePath('/painel');
  revalidatePath('/financeiro');
  revalidatePath('/retornos');
}
