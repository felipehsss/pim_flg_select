import { query } from './database';
import type { Customer, DeferredItem, DeliveryNotice, Inspection, Order, OrderItem, Payment, Status, User, Vehicle } from './model';

const manager = (user: User) => user.perfil === 'GERENTE';

const ordersSelect = `SELECT o.id, o.cliente_id, o.veiculo_id, o.responsavel_id,
  c.nome AS cliente, c.telefone, v.placa, v.marca, v.modelo, u.nome AS responsavel,
  o.descricao, o.status, o.abertura::text, o.prazo::text, o.finalizada_em, o.requer_aprovacao,
  o.aprovada_em, o.canal_aprovacao, aprovador.nome AS aprovado_por,
  CASE WHEN $1::boolean THEN t.total_centavos::text END AS total_centavos,
  CASE WHEN $1 THEN t.pago_centavos::text END AS pago_centavos,
  CASE WHEN $1 THEN t.saldo_centavos::text END AS saldo_centavos,
  CASE WHEN $1 THEN t.custo_centavos::text END AS custo_centavos,
  CASE WHEN $1 THEN t.custos_pendentes::int END AS custos_pendentes,
  $1 AND EXISTS (SELECT 1 FROM itens_ordem i WHERE i.ordem_id = o.id AND i.valor_centavos IS NULL) AS orcamento_pendente
  FROM ordens o JOIN clientes c ON c.id = o.cliente_id JOIN veiculos v ON v.id = o.veiculo_id
  JOIN usuarios u ON u.id = o.responsavel_id LEFT JOIN usuarios aprovador ON aprovador.id = o.aprovado_por
  JOIN financeiro_ordem t ON t.ordem_id = o.id`;

export async function listOrders(user: User, filters: { search?: string; status?: string; customer?: number; vehicle?: number; limit?: number; offset?: number } = {}) {
  const { search = '', status = '', customer, vehicle, limit = 50, offset = 0 } = filters;
  const term = search.trim().slice(0, 100);
  return (await query<Order>(`${ordersSelect}
    WHERE ($1 OR o.responsavel_id = $2)
      AND ($3 = '' OR o.status = $3)
      AND ($4 = '' OR strpos(lower(c.nome), $4) > 0 OR strpos(lower(o.descricao), $4) > 0
        OR strpos(lower(v.placa), replace(replace($4, '-', ''), ' ', '')) > 0
        OR strpos(lower('OS-' || o.id::text), $4) > 0)
      AND ($5::int IS NULL OR o.cliente_id = $5) AND ($6::int IS NULL OR o.veiculo_id = $6)
    ORDER BY o.id DESC LIMIT $7 OFFSET $8`, [manager(user), user.id, status, term.toLowerCase(), customer ?? null, vehicle ?? null, limit, offset])).rows;
}

export async function getOrder(user: User, id: number) {
  const result = await query<Order>(`${ordersSelect} WHERE ($1 OR o.responsavel_id = $2) AND o.id = $3`, [manager(user), user.id, id]);
  if (!result.rowCount) return null;
  const items = await query<OrderItem>(`SELECT id, tipo, descricao, quantidade, decisao, retorno_em::text, retorno_ordem_id,
    CASE WHEN $1::boolean THEN valor_centavos END AS valor_centavos, CASE WHEN $1 THEN custo_centavos END AS custo_centavos
    FROM itens_ordem WHERE ordem_id = $2 ORDER BY id`, [manager(user), id]);
  return { order: result.rows[0], items: items.rows };
}

export async function getOrderActivity(user: User, id: number) {
  const allowed = [id, manager(user), user.id];
  const [inspections, notice, payments, origin] = await Promise.all([
    query<Inspection>(`SELECT v.id, v.tipo, v.quilometragem, v.observacoes, v.registrada_em, u.nome AS usuario,
      coalesce(array_agg(f.id ORDER BY f.id) FILTER (WHERE f.id IS NOT NULL), '{}') AS fotos
      FROM vistorias v JOIN ordens o ON o.id = v.ordem_id JOIN usuarios u ON u.id = v.usuario_id
      LEFT JOIN fotos_vistoria f ON f.vistoria_id = v.id
      WHERE o.id = $1 AND ($2::boolean OR o.responsavel_id = $3) GROUP BY v.id, u.nome ORDER BY v.tipo`, allowed),
    query<DeliveryNotice>(`SELECT a.canal, a.avisado_em, u.nome AS usuario FROM avisos_entrega a
      JOIN ordens o ON o.id = a.ordem_id JOIN usuarios u ON u.id = a.usuario_id
      WHERE o.id = $1 AND ($2::boolean OR o.responsavel_id = $3)`, allowed),
    manager(user) ? listPayments(user, { orderId: id }) : [],
    manager(user) ? query<{ ordem_id: number }>('SELECT ordem_id FROM itens_ordem WHERE retorno_ordem_id = $1', [id]) : null,
  ]);
  return { inspections: inspections.rows, notice: notice.rows[0], payments, origin: origin?.rows[0]?.ordem_id };
}

export async function listDeferred(user: User, vehicleId?: number, limit?: number) {
  if (!manager(user)) return [];
  return (await query<DeferredItem>(`SELECT i.id, i.ordem_id, i.descricao, i.retorno_em::text, i.retorno_ordem_id,
    o.veiculo_id, c.nome AS cliente, v.placa, v.marca, v.modelo
    FROM itens_ordem i JOIN ordens o ON o.id = i.ordem_id JOIN clientes c ON c.id = o.cliente_id JOIN veiculos v ON v.id = o.veiculo_id
    WHERE i.decisao = 'ADIADO' AND (($1::int IS NULL AND i.retorno_ordem_id IS NULL) OR o.veiculo_id = $1)
    ORDER BY (i.retorno_ordem_id IS NOT NULL), i.retorno_em NULLS LAST, i.id DESC LIMIT $2`, [vehicleId ?? null, limit ?? null])).rows;
}

export async function listCustomers(user: User, search = '', limit?: number, offset = 0) {
  const term = search.trim().slice(0, 100);
  return (await query<Customer>(`SELECT c.id, c.nome, c.telefone, CASE WHEN $1::boolean THEN c.email END AS email,
    CASE WHEN $1 THEN c.documento END AS documento, count(v.id)::int AS veiculos
    FROM clientes c LEFT JOIN veiculos v ON v.cliente_id = c.id
    WHERE ($2 = '' OR strpos(lower(c.nome), $2) > 0 OR ($3 <> '' AND (strpos(c.telefone, $3) > 0 OR ($1 AND strpos(c.documento, $3) > 0))))
    GROUP BY c.id ORDER BY c.nome, c.id LIMIT $4 OFFSET $5`, [manager(user), term.toLowerCase(), term.replace(/\D/g, ''), limit ?? null, offset])).rows;
}

export async function getCustomer(user: User, id: number) {
  return (await query<Customer>(`SELECT id, nome, telefone, CASE WHEN $1::boolean THEN email END AS email,
    CASE WHEN $1 THEN documento END AS documento FROM clientes WHERE id = $2`, [manager(user), id])).rows[0];
}

export async function listVehicles(filters: { search?: string; customer?: number; limit?: number; offset?: number } = {}) {
  const { search = '', customer, limit, offset = 0 } = filters;
  const term = search.trim().slice(0, 100).toLowerCase();
  return (await query<Vehicle>(`SELECT v.*, c.nome AS cliente FROM veiculos v JOIN clientes c ON c.id = v.cliente_id
    WHERE ($1 = '' OR strpos(lower(v.placa), replace(replace($1, '-', ''), ' ', '')) > 0
      OR strpos(lower(v.marca || ' ' || v.modelo), $1) > 0 OR strpos(lower(c.nome), $1) > 0)
      AND ($2::int IS NULL OR v.cliente_id = $2) ORDER BY v.marca, v.modelo, v.id LIMIT $3 OFFSET $4`, [term, customer ?? null, limit ?? null, offset])).rows;
}

export async function getVehicle(id: number) {
  return (await query<Vehicle>('SELECT v.*, c.nome AS cliente FROM veiculos v JOIN clientes c ON c.id = v.cliente_id WHERE v.id = $1', [id])).rows[0];
}

export async function team(includeInactive = false) {
  return (await query<User & { ativo: boolean }>('SELECT id, nome, email, perfil, ativo FROM usuarios WHERE $1::boolean OR ativo ORDER BY nome', [includeInactive])).rows;
}

export async function counts(user: User) {
  const result = await query<{ status: Status; total: number }>(`SELECT status, count(*)::int AS total FROM ordens
    WHERE ($1::boolean OR responsavel_id = $2) AND (status <> 'FINALIZADA' OR
      date_trunc('month', finalizada_em AT TIME ZONE 'America/Sao_Paulo') = date_trunc('month', now() AT TIME ZONE 'America/Sao_Paulo'))
    GROUP BY status`, [manager(user), user.id]);
  return Object.fromEntries(result.rows.map(({ status, total }) => [status, total])) as Partial<Record<Status, number>>;
}

export async function upcomingOrders(user: User) {
  const result = await query<Pick<Order, 'id' | 'descricao' | 'prazo' | 'cliente' | 'placa'>>(`
    SELECT o.id, o.descricao, o.prazo::text, c.nome AS cliente, v.placa
    FROM ordens o JOIN clientes c ON c.id = o.cliente_id JOIN veiculos v ON v.id = o.veiculo_id
    WHERE ($1::boolean OR o.responsavel_id = $2) AND o.status <> 'FINALIZADA'
      AND o.prazo <= (now() AT TIME ZONE 'America/Sao_Paulo')::date + 3
    ORDER BY o.prazo, o.id DESC LIMIT 5`, [manager(user), user.id]);
  return result.rows;
}

export async function revenue(user: User) {
  if (!manager(user)) return [];
  const result = await query<{ month: string; cents: string }>(`
    WITH months AS (
      SELECT date_trunc('month', now() AT TIME ZONE 'America/Sao_Paulo') - n * interval '1 month' AS month
      FROM generate_series(0, 5) AS n
    )
    SELECT to_char(m.month, 'YYYY-MM-DD') AS month, COALESCE(sum(p.valor_centavos), 0)::text AS cents
    FROM months m LEFT JOIN pagamentos_ordem p ON p.recebido_em >= (m.month AT TIME ZONE 'America/Sao_Paulo')
      AND p.recebido_em < ((m.month + interval '1 month') AT TIME ZONE 'America/Sao_Paulo')
    GROUP BY m.month ORDER BY m.month`);
  return result.rows;
}

export async function listPayments(user: User, filters: { orderId?: number; from?: string; to?: string }) {
  if (!manager(user)) throw new Error('Acesso negado.');
  return (await query<Payment>(`SELECT p.id, p.ordem_id, p.tipo, p.forma, p.valor_centavos::text, p.recebido_em, u.nome AS usuario, c.nome AS cliente
    FROM pagamentos_ordem p JOIN usuarios u ON u.id = p.usuario_id JOIN ordens o ON o.id = p.ordem_id JOIN clientes c ON c.id = o.cliente_id
    WHERE ($1::int IS NULL OR o.id = $1) AND ($2::date IS NULL OR p.recebido_em >= ($2::date::timestamp AT TIME ZONE 'America/Sao_Paulo'))
      AND ($3::date IS NULL OR p.recebido_em < (($3::date + 1)::timestamp AT TIME ZONE 'America/Sao_Paulo'))
    ORDER BY p.recebido_em DESC, p.id DESC`, [filters.orderId ?? null, filters.from ?? null, filters.to ?? null])).rows;
}

export async function finance(user: User) {
  if (!manager(user)) throw new Error('Acesso negado.');
  const result = await query<Order>(`${ordersSelect}
    WHERE $1::boolean AND (o.aprovada_em IS NOT NULL OR o.status = 'FINALIZADA') AND t.saldo_centavos > 0
    ORDER BY o.prazo, o.id DESC`, [true]);
  return result.rows;
}
