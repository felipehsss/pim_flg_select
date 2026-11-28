export const statusLabels = {
  ABERTA: 'Aberta',
  EM_ANDAMENTO: 'Em andamento',
  AGUARDANDO_PECAS: 'Aguardando peças',
  FINALIZADA: 'Finalizada',
} as const;

export type Status = keyof typeof statusLabels;
export type Role = 'GERENTE' | 'FUNCIONARIO';
export type ItemKind = 'SERVICO' | 'PECA';
export const decisionLabels = { APROVADO: 'Aprovado', RECUSADO: 'Recusado', ADIADO: 'Adiado' } as const;
export const channelLabels = { WHATSAPP: 'WhatsApp', TELEFONE: 'Telefone', PRESENCIAL: 'Presencial' } as const;
export const paymentMethods = { PIX: 'Pix', CARTAO: 'Cartão', DINHEIRO: 'Dinheiro', TRANSFERENCIA: 'Transferência', NAO_INFORMADO: 'Forma anterior' } as const;
export const paymentLabels = { SINAL: 'Sinal', PARCIAL: 'Parcial', QUITACAO: 'Quitação', LEGADO: 'Recebimento anterior' } as const;
export type Decision = keyof typeof decisionLabels;
export type Channel = keyof typeof channelLabels;
export type InspectionType = 'ENTRADA' | 'ENTREGA';
export type User = { id: number; nome: string; email: string; perfil: Role };
export type Customer = { id: number; nome: string; telefone: string; email: string | null; documento: string | null; veiculos?: number };
export type Vehicle = { id: number; cliente_id: number; placa: string; marca: string; modelo: string; ano: number | null; cor: string | null; cliente: string };
export type Order = {
  id: number; cliente_id: number; veiculo_id: number; responsavel_id: number;
  cliente: string; placa: string; marca: string; modelo: string; responsavel: string;
  descricao: string; status: Status; abertura: string; prazo: string; finalizada_em: Date | null;
  total_centavos: string | null; orcamento_pendente: boolean; telefone: string;
  aprovada_em: Date | null; canal_aprovacao: Channel | null; aprovado_por: string | null; requer_aprovacao: boolean;
  pago_centavos: string | null; saldo_centavos: string | null; custo_centavos: string | null; custos_pendentes: number | null;
};
export type OrderItem = { id: number; tipo: ItemKind; descricao: string; quantidade: number; valor_centavos: number | null;
  decisao: Decision | null; retorno_em: string | null; retorno_ordem_id: number | null; custo_centavos: number | null };
export type DeferredItem = { id: number; ordem_id: number; veiculo_id: number; descricao: string; retorno_em: string | null;
  retorno_ordem_id: number | null; cliente: string; placa: string; marca: string; modelo: string };
export type Inspection = { id: number; tipo: InspectionType; quilometragem: number; observacoes: string;
  registrada_em: Date; usuario: string; fotos: number[] };
export type DeliveryNotice = { canal: Channel; avisado_em: Date; usuario: string };
export type Payment = { id: number; ordem_id: number; usuario: string; cliente: string; valor_centavos: string;
  tipo: keyof typeof paymentLabels; forma: keyof typeof paymentMethods; recebido_em: Date };

export const transitions: Record<Status, Status[]> = {
  ABERTA: ['EM_ANDAMENTO'],
  EM_ANDAMENTO: ['AGUARDANDO_PECAS', 'FINALIZADA'],
  AGUARDANDO_PECAS: ['EM_ANDAMENTO'],
  FINALIZADA: [],
};

const zone = 'America/Sao_Paulo';
const moneyFormatter = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const calendarFormatter = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: zone });
const shortFormatter = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', timeZone: zone });
const dateTimeFormatter = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: zone });
const machineDate = new Intl.DateTimeFormat('sv-SE', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: zone });

export const money = (cents: number | string | null) => moneyFormatter.format(Number(cents) / 100);
export const today = () => machineDate.format(new Date());
export const dateLabel = (value: string | Date) => calendarFormatter.format(typeof value === 'string' ? new Date(`${value}T12:00:00Z`) : value);
export const shortDate = (value: string) => shortFormatter.format(new Date(`${value}T12:00:00Z`)).replace('.', '');
export const dateTimeLabel = (value: Date) => dateTimeFormatter.format(value);
export const initials = (name: string) => name.split(' ').filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
export const orderNumber = (id: number) => `OS-${id}`;
export const roleLabel = (role: Role) => role === 'GERENTE' ? 'Gerente' : 'Funcionário';

export function phoneLabel(phone: string) {
  return `(${phone.slice(0, 2)}) ${phone.slice(2, -4)}-${phone.slice(-4)}`;
}
