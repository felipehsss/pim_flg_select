ALTER TABLE ordens ADD COLUMN IF NOT EXISTS requer_aprovacao boolean NOT NULL DEFAULT false;
ALTER TABLE ordens ALTER COLUMN requer_aprovacao SET DEFAULT true;
ALTER TABLE ordens ADD COLUMN IF NOT EXISTS aprovada_em timestamptz;
ALTER TABLE ordens ADD COLUMN IF NOT EXISTS aprovado_por integer REFERENCES usuarios(id);
ALTER TABLE ordens ADD COLUMN IF NOT EXISTS canal_aprovacao text CHECK (canal_aprovacao IN ('WHATSAPP', 'TELEFONE', 'PRESENCIAL'));

ALTER TABLE itens_ordem ADD COLUMN IF NOT EXISTS decisao text CHECK (decisao IN ('APROVADO', 'RECUSADO', 'ADIADO'));
ALTER TABLE itens_ordem ADD COLUMN IF NOT EXISTS retorno_em date;
ALTER TABLE itens_ordem ADD COLUMN IF NOT EXISTS retorno_ordem_id integer REFERENCES ordens(id);
ALTER TABLE itens_ordem ADD COLUMN IF NOT EXISTS custo_centavos integer CHECK (custo_centavos BETWEEN 0 AND 99999999);

CREATE INDEX IF NOT EXISTS itens_adiados_idx ON itens_ordem (retorno_em, id) WHERE decisao = 'ADIADO' AND retorno_ordem_id IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS itens_ordem_retorno_idx ON itens_ordem (retorno_ordem_id) WHERE retorno_ordem_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS pagamentos_ordem (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ordem_id integer NOT NULL REFERENCES ordens(id) ON DELETE CASCADE,
  usuario_id integer NOT NULL REFERENCES usuarios(id),
  valor_centavos bigint NOT NULL CHECK (valor_centavos > 0),
  tipo text NOT NULL CHECK (tipo IN ('SINAL', 'PARCIAL', 'QUITACAO', 'LEGADO')),
  forma text NOT NULL CHECK (forma IN ('PIX', 'CARTAO', 'DINHEIRO', 'TRANSFERENCIA', 'NAO_INFORMADO')),
  recebido_em timestamptz NOT NULL DEFAULT now(),
  chave uuid UNIQUE
);

CREATE UNIQUE INDEX IF NOT EXISTS pagamentos_legados_idx ON pagamentos_ordem (ordem_id) WHERE tipo = 'LEGADO';
CREATE INDEX IF NOT EXISTS pagamentos_ordem_idx ON pagamentos_ordem (ordem_id);
CREATE INDEX IF NOT EXISTS pagamentos_data_idx ON pagamentos_ordem (recebido_em);

INSERT INTO pagamentos_ordem (ordem_id, usuario_id, valor_centavos, tipo, forma, recebido_em)
SELECT o.id, o.recebido_por, t.total_centavos, 'LEGADO', 'NAO_INFORMADO', o.recebida_em
FROM ordens o JOIN totais_ordem t ON t.ordem_id = o.id
WHERE o.recebida_em IS NOT NULL AND t.total_centavos > 0
ON CONFLICT (ordem_id) WHERE tipo = 'LEGADO' DO NOTHING;

CREATE OR REPLACE VIEW financeiro_ordem AS
WITH itens AS (
  SELECT o.id AS ordem_id,
    sum(i.quantidade::bigint * i.valor_centavos) FILTER (WHERE o.aprovada_em IS NULL OR i.decisao = 'APROVADO') AS total_centavos,
    sum(i.quantidade::bigint * i.custo_centavos) FILTER (WHERE i.tipo = 'PECA' AND (o.aprovada_em IS NULL OR i.decisao = 'APROVADO')) AS custo_centavos,
    count(*) FILTER (WHERE i.tipo = 'PECA' AND (o.aprovada_em IS NULL OR i.decisao = 'APROVADO') AND i.custo_centavos IS NULL) AS custos_pendentes
  FROM ordens o JOIN itens_ordem i ON i.ordem_id = o.id GROUP BY o.id
), pagamentos AS (
  SELECT ordem_id, sum(valor_centavos) AS pago_centavos, max(recebido_em) AS ultimo_pagamento
  FROM pagamentos_ordem GROUP BY ordem_id
)
SELECT o.id AS ordem_id, coalesce(i.total_centavos, 0) AS total_centavos,
  coalesce(i.custo_centavos, 0) AS custo_centavos, coalesce(i.custos_pendentes, 0) AS custos_pendentes,
  coalesce(p.pago_centavos, 0) AS pago_centavos,
  greatest(coalesce(i.total_centavos, 0) - coalesce(p.pago_centavos, 0), 0) AS saldo_centavos,
  p.ultimo_pagamento
FROM ordens o LEFT JOIN itens i ON i.ordem_id = o.id LEFT JOIN pagamentos p ON p.ordem_id = o.id;

CREATE TABLE IF NOT EXISTS vistorias (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ordem_id integer NOT NULL REFERENCES ordens(id) ON DELETE CASCADE,
  tipo text NOT NULL CHECK (tipo IN ('ENTRADA', 'ENTREGA')),
  quilometragem integer NOT NULL CHECK (quilometragem BETWEEN 0 AND 9999999),
  observacoes text NOT NULL,
  usuario_id integer NOT NULL REFERENCES usuarios(id),
  registrada_em timestamptz NOT NULL DEFAULT now(),
  UNIQUE (ordem_id, tipo)
);

CREATE TABLE IF NOT EXISTS fotos_vistoria (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  vistoria_id integer NOT NULL REFERENCES vistorias(id) ON DELETE CASCADE,
  mime text NOT NULL CHECK (mime IN ('image/jpeg', 'image/png', 'image/webp')),
  dados bytea NOT NULL CHECK (octet_length(dados) BETWEEN 1 AND 2097152)
);
CREATE INDEX IF NOT EXISTS fotos_vistoria_idx ON fotos_vistoria (vistoria_id);

CREATE TABLE IF NOT EXISTS avisos_entrega (
  ordem_id integer PRIMARY KEY REFERENCES ordens(id) ON DELETE CASCADE,
  usuario_id integer NOT NULL REFERENCES usuarios(id),
  canal text NOT NULL CHECK (canal IN ('WHATSAPP', 'TELEFONE', 'PRESENCIAL')),
  avisado_em timestamptz NOT NULL DEFAULT now()
);
