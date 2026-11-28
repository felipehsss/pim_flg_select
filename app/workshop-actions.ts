'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import type { FormState } from './actions';
import { requireUser } from '@/lib/auth';
import { transaction } from '@/lib/database';
import { channelLabels, decisionLabels, orderNumber, paymentMethods, today, type Decision, type OrderItem } from '@/lib/model';
import { lockOrder, mutationMessage, refreshOrder, requireManager } from '@/lib/order-write';
import { field, InputError, isDate, moneyInput } from '@/lib/validation';

function contactChannel(form: FormData) {
  const channel = field(form, 'canal', 'o canal', 15);
  if (!Object.hasOwn(channelLabels, channel)) throw new InputError('Selecione o canal de contato.');
  return channel;
}

export async function saveApproval(id: number, _: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  try {
    requireManager(user);
    const channel = contactChannel(form);
    await transaction(async (client) => {
      const order = await lockOrder(client, id, user);
      if (order.aprovada_em || order.status === 'FINALIZADA') throw new InputError('Esta ordem já está fechada para aprovação.');
      const items = (await client.query<Pick<OrderItem, 'id' | 'valor_centavos'>>('SELECT id, valor_centavos FROM itens_ordem WHERE ordem_id = $1 ORDER BY id', [id])).rows;
      if (!items.length || items.some((item) => item.valor_centavos === null)) throw new InputError('Preencha o valor de todos os itens antes de registrar a decisão.');
      let authorized = 0;
      for (const item of items) {
        const decision = field(form, `decisao-${item.id}`, 'a decisão de cada item', 10) as Decision;
        if (!Object.hasOwn(decisionLabels, decision)) throw new InputError('Escolha a decisão de cada item.');
        if (decision === 'APROVADO') authorized++;
        const date = decision === 'ADIADO' ? field(form, `retorno-${item.id}`, 'a data de retorno dos itens adiados', 10) : null;
        if (date !== null && (!isDate(date) || date < today())) throw new InputError('A data de retorno deve ser hoje ou uma data futura.');
        await client.query('UPDATE itens_ordem SET decisao = $2, retorno_em = $3 WHERE id = $1', [item.id, decision, date]);
      }
      if (!authorized && order.status !== 'ABERTA') throw new InputError('Uma ordem que já está em execução precisa de pelo menos um item aprovado.');
      await client.query(`UPDATE ordens SET aprovada_em = now(), aprovado_por = $2, canal_aprovacao = $3,
        status = CASE WHEN $4::boolean THEN 'FINALIZADA' ELSE status END,
        finalizada_em = CASE WHEN $4 THEN now() ELSE finalizada_em END WHERE id = $1`, [id, user.id, channel, authorized === 0]);
    });
  } catch (error) {
    return { error: mutationMessage(error) };
  }
  refreshOrder(id);
  return { ok: 'Decisão do cliente registrada.' };
}

export async function startReturn(originId: number, itemId: number, _: FormState): Promise<FormState> {
  const user = await requireUser();
  let nextId: number;
  try {
    requireManager(user);
    nextId = await transaction(async (client) => {
      const order = await lockOrder(client, originId, user);
      const result = await client.query<OrderItem>('SELECT * FROM itens_ordem WHERE id = $1 AND ordem_id = $2 AND decisao = \'ADIADO\' FOR UPDATE', [itemId, originId]);
      const item = result.rows[0];
      if (!item) throw new InputError('Serviço adiado não encontrado.');
      if (item.retorno_ordem_id) return item.retorno_ordem_id;
      const created = await client.query<{ id: number }>(`INSERT INTO ordens (cliente_id, veiculo_id, criado_por, responsavel_id, descricao, prazo)
        VALUES ($1, $2, $3, coalesce((SELECT id FROM usuarios WHERE id = $4 AND ativo), $3), $5,
          greatest((now() AT TIME ZONE 'America/Sao_Paulo')::date, $6::date)) RETURNING id`,
        [order.cliente_id, order.veiculo_id, user.id, order.responsavel_id, `Retorno da ${orderNumber(originId)} — ${item.descricao}`, item.retorno_em]);
      const id = created.rows[0].id;
      await client.query(`INSERT INTO itens_ordem (ordem_id, tipo, descricao, quantidade, valor_centavos, custo_centavos)
        VALUES ($1, $2, $3, $4, $5, $6)`, [id, item.tipo, item.descricao, item.quantidade, item.valor_centavos, item.custo_centavos]);
      await client.query('UPDATE itens_ordem SET retorno_ordem_id = $2 WHERE id = $1', [itemId, id]);
      return id;
    });
  } catch (error) {
    return { error: mutationMessage(error) };
  }
  refreshOrder(originId);
  redirect(`/ordens/${nextId}`);
}

function photoType(bytes: Buffer) {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return 'image/png';
  if (bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  throw new InputError('Use fotos JPEG, PNG ou WebP.');
}

export async function saveInspection(id: number, type: 'ENTRADA' | 'ENTREGA', _: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  try {
    if (type !== 'ENTRADA' && type !== 'ENTREGA') throw new InputError('Tipo de vistoria inválido.');
    const raw = field(form, 'quilometragem', 'a quilometragem', 7);
    if (!/^\d{1,7}$/.test(raw)) throw new InputError('Informe a quilometragem em quilômetros inteiros.');
    const km = Number(raw);
    const notes = field(form, 'observacoes', 'as observações', 1500, true);
    const uploads = form.getAll('fotos').filter((file): file is File => typeof file !== 'string' && file.size > 0);
    if (uploads.length > 3 || uploads.some((file) => file.size > 2 * 1024 * 1024)) throw new InputError('Envie até 3 fotos de, no máximo, 2 MB cada.');
    const photos = await Promise.all(uploads.map(async (file) => {
      const bytes = Buffer.from(await file.arrayBuffer());
      return { mime: photoType(bytes), bytes };
    }));
    await transaction(async (client) => {
      const order = await lockOrder(client, id, user);
      if ((type === 'ENTRADA') === (order.status === 'FINALIZADA')) throw new InputError('Esta vistoria não está disponível na etapa atual da ordem.');
      const inspections = await client.query<{ id: number; tipo: string; quilometragem: number; fotos: number }>(`
        SELECT v.id, v.tipo, v.quilometragem, count(f.id)::int AS fotos FROM vistorias v
        LEFT JOIN fotos_vistoria f ON f.vistoria_id = v.id WHERE v.ordem_id = $1 GROUP BY v.id`, [id]);
      const entry = inspections.rows.find((record) => record.tipo === 'ENTRADA');
      if (type === 'ENTREGA' && entry && km < entry.quilometragem) throw new InputError('A quilometragem de entrega deve ser igual ou maior que a de entrada.');
      const existing = inspections.rows.find((record) => record.tipo === type);
      if ((existing?.fotos ?? 0) + photos.length > 3) throw new InputError('Cada vistoria aceita até 3 fotos.');
      const saved = await client.query<{ id: number }>(`INSERT INTO vistorias (ordem_id, tipo, quilometragem, observacoes, usuario_id)
        VALUES ($1, $2, $3, $4, $5) ON CONFLICT (ordem_id, tipo) DO UPDATE SET quilometragem = EXCLUDED.quilometragem,
        observacoes = EXCLUDED.observacoes, usuario_id = EXCLUDED.usuario_id, registrada_em = now() RETURNING id`, [id, type, km, notes, user.id]);
      for (const photo of photos) {
        await client.query('INSERT INTO fotos_vistoria (vistoria_id, mime, dados) VALUES ($1, $2, $3)', [saved.rows[0].id, photo.mime, photo.bytes]);
      }
    });
  } catch (error) {
    return { error: mutationMessage(error) };
  }
  revalidatePath(`/ordens/${id}`);
  return { ok: 'Vistoria registrada.' };
}

export async function recordNotice(id: number, _: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  try {
    const channel = contactChannel(form);
    await transaction(async (client) => {
      const order = await lockOrder(client, id, user);
      if (order.status !== 'FINALIZADA') throw new InputError('Finalize o serviço antes de registrar o aviso.');
      const inserted = await client.query(`INSERT INTO avisos_entrega (ordem_id, usuario_id, canal) VALUES ($1, $2, $3)
        ON CONFLICT (ordem_id) DO NOTHING RETURNING ordem_id`, [id, user.id, channel]);
      if (!inserted.rowCount) throw new InputError('O aviso desta ordem já foi registrado.');
    });
  } catch (error) {
    return { error: mutationMessage(error) };
  }
  revalidatePath(`/ordens/${id}`);
  return { ok: 'Aviso registrado.' };
}

export async function recordPayment(id: number, _: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  try {
    requireManager(user);
    const method = field(form, 'forma', 'a forma de pagamento', 20);
    if (method === 'NAO_INFORMADO' || !Object.hasOwn(paymentMethods, method)) throw new InputError('Selecione a forma de pagamento.');
    const paymentId = field(form, 'chave', 'a referência do pagamento', 36);
    if (!/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(paymentId)) throw new InputError('Recarregue a página para registrar o pagamento.');
    const amount = moneyInput(field(form, 'valor', 'o valor recebido', 9));
    if (amount <= 0) throw new InputError('Informe um valor maior que zero.');
    await transaction(async (client) => {
      const order = await lockOrder(client, id, user);
      const duplicate = await client.query('SELECT 1 FROM pagamentos_ordem WHERE ordem_id = $1 AND chave = $2', [id, paymentId]);
      if (duplicate.rowCount) return;
      if (!order.aprovada_em && order.status !== 'FINALIZADA') throw new InputError('Registre a aprovação do orçamento antes de receber.');
      const result = await client.query<{ saldo_centavos: string; pago_centavos: string }>('SELECT saldo_centavos, pago_centavos FROM financeiro_ordem WHERE ordem_id = $1', [id]);
      const balance = Number(result.rows[0].saldo_centavos);
      if (!balance || amount > balance) throw new InputError('O valor deve ser igual ou inferior ao saldo da ordem.');
      const type = amount === balance ? 'QUITACAO' : Number(result.rows[0].pago_centavos) === 0 && order.status !== 'FINALIZADA' ? 'SINAL' : 'PARCIAL';
      await client.query(`INSERT INTO pagamentos_ordem (ordem_id, usuario_id, valor_centavos, tipo, forma, chave)
        VALUES ($1, $2, $3, $4, $5, $6)`, [id, user.id, amount, type, method, paymentId]);
    });
  } catch (error) {
    return { error: mutationMessage(error) };
  }
  refreshOrder(id);
  return { ok: 'Pagamento registrado.' };
}

export async function saveCosts(id: number, _: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  try {
    requireManager(user);
    await transaction(async (client) => {
      const order = await lockOrder(client, id, user);
      const items = await client.query<{ id: number }>(`SELECT id FROM itens_ordem WHERE ordem_id = $1 AND tipo = 'PECA'
        AND (NOT $2::boolean OR decisao = 'APROVADO')`, [id, Boolean(order.aprovada_em)]);
      for (const item of items.rows) {
        const key = `custo-${item.id}`;
        if (!form.has(key)) throw new InputError('A lista de peças mudou. Recarregue a ordem e tente novamente.');
        const value = field(form, key, 'o custo unitário da peça', 9, true);
        await client.query('UPDATE itens_ordem SET custo_centavos = $2 WHERE id = $1', [item.id, value ? moneyInput(value) : null]);
      }
    });
  } catch (error) {
    return { error: mutationMessage(error) };
  }
  refreshOrder(id);
  return { ok: 'Custos das peças atualizados.' };
}
