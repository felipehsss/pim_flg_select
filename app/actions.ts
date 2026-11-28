'use server';

import { hash } from 'bcryptjs';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { authenticate, endSession, requireUser } from '@/lib/auth';
import { query, transaction } from '@/lib/database';
import { transitions, type ItemKind, type Status, type User } from '@/lib/model';
import { lockOrder, mutationMessage as message, refreshOrder, requireManager } from '@/lib/order-write';
import { emailPattern, field, InputError, isDate, isDocument, moneyInput, requiredId } from '@/lib/validation';

export type FormState = { error?: string; ok?: string };

function isDuplicate(error: unknown) {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === '23505';
}

export async function login(_: FormState, form: FormData): Promise<FormState> {
  try {
    const email = field(form, 'email', 'o e-mail', 254).toLowerCase();
    const password = form.get('senha');
    if (!emailPattern.test(email) || typeof password !== 'string' || !password || Buffer.byteLength(password) > 72) {
      return { error: 'Informe um e-mail e uma senha válidos.' };
    }
    const error = await authenticate(email, password);
    if (error) return { error };
  } catch (error) {
    if (error instanceof InputError) return { error: error.message };
    console.error('Falha no login do FLG Select:', error instanceof Error ? error.message : error);
    return { error: 'Não foi possível entrar. Verifique a conexão com o banco local.' };
  }
  redirect('/painel');
}

export async function logout() {
  await endSession();
  redirect('/entrar');
}

export async function saveCustomer(id: number | null, _: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  let saved: number;
  try {
    if (id !== null) requireManager(user);
    const name = field(form, 'nome', 'o nome', 160);
    const phone = field(form, 'telefone', 'o telefone', 22).replace(/\D/g, '');
    if (!/^\d{10,11}$/.test(phone)) throw new InputError('Informe um telefone com DDD e 10 ou 11 dígitos.');
    const email = user.perfil === 'GERENTE' ? field(form, 'email', 'e-mail', 254, true).toLowerCase() : '';
    const rawDocument = user.perfil === 'GERENTE' ? field(form, 'documento', 'CPF/CNPJ', 24, true) : '';
    const doc = rawDocument.replace(/[.\s/-]/g, '');
    if (email && !emailPattern.test(email)) throw new InputError('Informe um e-mail válido.');
    if (rawDocument && !isDocument(doc)) throw new InputError('Informe um CPF ou CNPJ válido.');
    const result = id === null
      ? await query<{ id: number }>('INSERT INTO clientes (nome, telefone, email, documento) VALUES ($1, $2, $3, $4) RETURNING id', [name, phone, email || null, doc || null])
      : await query<{ id: number }>('UPDATE clientes SET nome = $1, telefone = $2, email = $3, documento = $4 WHERE id = $5 RETURNING id', [name, phone, email || null, doc || null, id]);
    if (!result.rowCount) throw new InputError('Cliente não encontrado.');
    saved = result.rows[0].id;
  } catch (error) {
    return { error: isDuplicate(error) ? 'CPF/CNPJ já cadastrado.' : message(error) };
  }
  revalidatePath('/clientes');
  redirect(`/clientes/${saved}`);
}

export async function saveVehicle(id: number | null, _: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  let saved: number;
  try {
    if (id !== null) requireManager(user);
    const plate = field(form, 'placa', 'a placa', 14).replace(/[\s-]/g, '').toUpperCase();
    if (!/^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(plate)) throw new InputError('Placa inválida. Use o formato ABC1234 ou ABC1D23.');
    const brand = field(form, 'marca', 'a marca', 60);
    const model = field(form, 'modelo', 'o modelo', 80);
    const color = field(form, 'cor', 'cor', 40, true);
    const rawYear = field(form, 'ano', 'ano', 4, true);
    const year = rawYear ? Number(rawYear) : null;
    if (year !== null && (!Number.isInteger(year) || year < 1950 || year > new Date().getFullYear() + 1)) throw new InputError('Informe um ano válido para o veículo.');
    const result = id === null
      ? await query<{ id: number }>('INSERT INTO veiculos (placa, marca, modelo, ano, cor, cliente_id) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id', [plate, brand, model, year, color || null, requiredId(form, 'cliente_id', 'o proprietário')])
      : await query<{ id: number }>('UPDATE veiculos SET placa = $1, marca = $2, modelo = $3, ano = $4, cor = $5 WHERE id = $6 RETURNING id', [plate, brand, model, year, color || null, id]);
    if (!result.rowCount) throw new InputError('Veículo não encontrado.');
    saved = result.rows[0].id;
  } catch (error) {
    const invalidCustomer = typeof error === 'object' && error !== null && 'code' in error && error.code === '23503';
    return { error: isDuplicate(error) ? 'Placa já cadastrada.' : invalidCustomer ? 'Escolha um cliente cadastrado.' : message(error) };
  }
  revalidatePath('/veiculos');
  redirect(`/veiculos/${saved}`);
}

function orderItems(form: FormData, priced: boolean) {
  const descriptions = form.getAll('item_descricao');
  const quantities = form.getAll('item_quantidade');
  const kinds = form.getAll('item_tipo');
  const prices = form.getAll('item_valor');
  const costs = form.getAll('item_custo');
  if (!descriptions.length || descriptions.length > 30 || descriptions.length !== quantities.length || descriptions.length !== kinds.length ||
      (priced && (descriptions.length !== prices.length || descriptions.length !== costs.length))) {
    throw new InputError('Inclua de 1 a 30 itens na ordem de serviço.');
  }
  return descriptions.map((value, index) => {
    const name = typeof value === 'string' ? value.trim() : '';
    if (!name || name.length > 240) throw new InputError('Preencha a descrição de cada item com até 240 caracteres.');
    const kind = kinds[index];
    if (kind !== 'SERVICO' && kind !== 'PECA') throw new InputError('Selecione Serviço ou Peça em cada item.');
    const quantity = Number(quantities[index]);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 999) throw new InputError('Informe uma quantidade de 1 a 999 em cada item.');
    const price = String(prices[index] ?? '').trim();
    const cost = String(costs[index] ?? '').trim();
    return { name, kind: kind as ItemKind, quantity, cents: priced && price ? moneyInput(price) : null,
      cost: priced && kind === 'PECA' && cost ? moneyInput(cost) : null };
  });
}

export async function saveOrder(id: number | null, _: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const isManager = user.perfil === 'GERENTE';
  let saved: number;
  try {
    if (id !== null) requireManager(user);
    const due = field(form, 'prazo', 'o prazo', 10);
    if (!isDate(due)) throw new InputError('Informe uma data de entrega válida.');
    const assignee = isManager ? requiredId(form, 'responsavel_id', 'o responsável') : user.id;
    saved = await transaction(async (client) => {
      const assigneeExists = await client.query('SELECT id FROM usuarios WHERE id = $1 AND ativo', [assignee]);
      if (!assigneeExists.rowCount) throw new InputError('Escolha um responsável ativo.');
      let orderId: number;
      if (id !== null) {
        const order = await lockOrder(client, id, user);
        if (order.status === 'FINALIZADA') throw new InputError('Uma ordem finalizada fica disponível para consulta.');
        if (due < order.abertura) throw new InputError('O prazo não pode ser anterior à data de abertura.');
        if (order.aprovada_em) {
          await client.query('UPDATE ordens SET prazo = $1, responsavel_id = $2 WHERE id = $3', [due, assignee, id]);
          return id;
        }
        const description = field(form, 'descricao', 'a descrição do serviço', 2000);
        await client.query('UPDATE ordens SET descricao = $1, prazo = $2, responsavel_id = $3 WHERE id = $4', [description, due, assignee, id]);
        await client.query('DELETE FROM itens_ordem WHERE ordem_id = $1', [id]);
        orderId = id;
      } else {
        const customer = requiredId(form, 'cliente_id', 'o cliente');
        const vehicle = requiredId(form, 'veiculo_id', 'o veículo');
        const description = field(form, 'descricao', 'a descrição do serviço', 2000);
        const result = await client.query<{ id: number }>(`
          INSERT INTO ordens (cliente_id, veiculo_id, criado_por, responsavel_id, descricao, prazo)
          SELECT $1, $2, $3, $4, $5, $6 FROM veiculos WHERE id = $2 AND cliente_id = $1
          RETURNING id`, [customer, vehicle, user.id, assignee, description, due]);
        if (!result.rowCount) throw new InputError('Selecione um veículo que pertença ao cliente informado.');
        orderId = result.rows[0].id;
      }
      for (const item of orderItems(form, isManager)) {
        await client.query('INSERT INTO itens_ordem (ordem_id, tipo, descricao, quantidade, valor_centavos, custo_centavos) VALUES ($1, $2, $3, $4, $5, $6)', [orderId, item.kind, item.name, item.quantity, item.cents, item.cost]);
      }
      return orderId;
    });
  } catch (error) {
    const invalidDue = typeof error === 'object' && error !== null && 'code' in error && error.code === '23514';
    return { error: invalidDue ? 'O prazo não pode ser anterior à data de abertura.' : message(error) };
  }
  refreshOrder(saved);
  redirect(`/ordens/${saved}`);
}

export async function updateOrder(id: number, _: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  try {
    await transaction(async (client) => {
      const order = await lockOrder(client, id, user);
      const status = form.get('status') as Status;
      if (!transitions[order.status].includes(status)) throw new InputError('Mudança de status não permitida.');
      if (order.requer_aprovacao && !order.aprovada_em) throw new InputError('Registre a aprovação do cliente antes de iniciar o serviço.');
      if (status === 'FINALIZADA') {
        requireManager(user);
        const pending = await client.query('SELECT 1 FROM itens_ordem WHERE ordem_id = $1 AND valor_centavos IS NULL AND ($2::boolean = false OR decisao = \'APROVADO\') LIMIT 1', [id, Boolean(order.aprovada_em)]);
        if (pending.rowCount) throw new InputError('Preencha o valor de todos os itens do orçamento antes de finalizar.');
      }
      await client.query(`UPDATE ordens SET status = $2, finalizada_em = CASE WHEN $2 = 'FINALIZADA' THEN now() END WHERE id = $1`, [id, status]);
    });
  } catch (error) {
    return { error: message(error) };
  }
  refreshOrder(id);
  return { ok: 'Ordem de serviço atualizada.' };
}

export async function createAccount(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  try {
    requireManager(user);
    const name = field(form, 'nome', 'o nome', 120);
    const email = field(form, 'email', 'o e-mail', 254).toLowerCase();
    if (!emailPattern.test(email)) throw new InputError('Informe um e-mail válido.');
    const role = form.get('perfil');
    if (role !== 'FUNCIONARIO' && role !== 'GERENTE') throw new InputError('Selecione um perfil.');
    const password = form.get('senha');
    if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72 || !/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
      throw new InputError('Use uma senha de pelo menos 8 caracteres, com letras e números.');
    }
    await query('INSERT INTO usuarios (nome, email, perfil, senha_hash) VALUES ($1, $2, $3, $4)', [name, email, role, await hash(password, 12)]);
  } catch (error) {
    return { error: isDuplicate(error) ? 'Este e-mail já está cadastrado.' : message(error) };
  }
  revalidatePath('/equipe');
  return { ok: 'Conta criada com sucesso.' };
}

export async function toggleAccount(id: number, active: boolean, _: FormState): Promise<FormState> {
  const user = await requireUser();
  try {
    requireManager(user);
    if (user.id === id) throw new InputError('Sua própria conta precisa permanecer ativa.');
    await transaction(async (client) => {
      await client.query('SELECT pg_advisory_xact_lock(646000102)');
      const manager = await client.query("SELECT id FROM usuarios WHERE id = $1 AND perfil = 'GERENTE' AND ativo", [user.id]);
      if (!manager.rowCount) throw new InputError('A conta do gerente está inativa.');
      await client.query('UPDATE usuarios SET ativo = $2 WHERE id = $1', [id, active]);
      if (!active) await client.query('DELETE FROM sessoes WHERE usuario_id = $1', [id]);
    });
  } catch (error) {
    return { error: message(error) };
  }
  revalidatePath('/equipe');
  return {};
}
