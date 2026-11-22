# FLG Select

Sistema de gestão local para a oficina MN Motors. O aplicativo usa Next.js (App Router) para interface e regras de negócio e PostgreSQL para persistência.

## Como rodar o app no Windows

Após instalar o Node.js e o PostgreSQL, abra **FLG Select.exe** com dois cliques
na pasta que contém `package.json`. Se estiver usando uma cópia que veio sem o
executável, abra **FLG Select.cmd**. Os dois iniciadores instalam as dependências
caso faltem, iniciam o app com o banco local do projeto e abrem o navegador.
Mantenha a janela aberta durante o uso. Pressione **Ctrl+C** nessa janela para
encerrar o servidor do app.

Para gerar o executável a partir do código-fonte em um Windows com .NET
Framework 4.x, abra o PowerShell na pasta do projeto e execute
`.\scripts\build-windows-launcher.ps1`. O arquivo é gerado na pasta do projeto.

### 1. Instale os pré-requisitos

- **Node.js** 20.9 ou superior, de preferência uma versão LTS. [Baixar Node.js](https://nodejs.org/en/download)
- **PostgreSQL** 18, incluído na busca automática do script de inicialização. Mantenha o componente **PostgreSQL Server** selecionado no instalador. [Baixar PostgreSQL para Windows](https://www.postgresql.org/download/windows/)
- **Git**, se for clonar o repositório. [Baixar Git para Windows](https://git-scm.com/install/windows)

Depois de instalar, abra um novo PowerShell e confira o Node.js e o npm.

```powershell
node --version
npm.cmd --version
```

### 2. Abra a pasta do projeto

Se já tiver os arquivos, abra o PowerShell na pasta que contém `package.json`. Para baixar o projeto pelo Git, execute os comandos abaixo na pasta em que deseja salvá-lo.

```powershell
git clone https://github.com/felipehsss/pim_flg_select.git
cd pim_flg_select
```

### 3. Instale as dependências e inicie o app

```powershell
npm.cmd ci
npm.cmd run dev
```

Na primeira execução, o app cria uma instância PostgreSQL própria na porta `55432`, aplica o esquema e carrega dados fictícios. A configuração padrão dispensa a criação manual do banco e de um arquivo `.env`. Os registros ficam em `.local/postgres` e permanecem entre reinícios.

### 4. Abra no navegador e faça login

Aguarde a mensagem `Ready` no PowerShell. Deixe a janela aberta e acesse a tela de entrada no navegador. [Abrir FLG Select](http://127.0.0.1:3000/entrar)

| Perfil | E-mail | Senha de demonstração |
| --- | --- | --- |
| Gerente | `gerente@flgselect.local` | `Oficina2026` |
| Funcionário | `funcionario@flgselect.local` | `Oficina2026` |

Os botões na tela de entrada preenchem as credenciais de demonstração. Use o botão de lua ou sol para alternar entre tema claro e escuro.

### 5. Pare o app quando terminar

Pressione `Ctrl+C` no PowerShell. Para encerrar também a instância PostgreSQL do projeto, execute o comando abaixo. Na próxima vez, `npm.cmd run dev` inicia os dois novamente.

```powershell
npm.cmd run db:stop
```

## Problemas ao iniciar

- **O script não encontra `initdb` ou `pg_ctl`.** Informe a pasta `bin` da sua instalação do PostgreSQL e execute `npm.cmd run dev` na mesma janela. Ajuste o caminho ao local da instalação.

  ```powershell
  $env:FLG_POSTGRES_BIN = 'C:\Program Files\PostgreSQL\18\bin'
  npm.cmd run dev
  ```

- **A porta 3000 do app está ocupada.** Execute `npm.cmd run dev -- --port 3001` e abra o novo endereço. [Abrir FLG Select na porta 3001](http://127.0.0.1:3001/entrar)
- **A porta 55432 do PostgreSQL está ocupada.** Escolha uma porta livre, por exemplo `55433`, e mantenha essa configuração nas próximas inicializações.

  ```powershell
  npm.cmd run db:stop
  $env:FLG_POSTGRES_PORT = '55433'
  npm.cmd run dev
  ```

## Roteiro para a banca

1. Entre como **Funcionário**. Cadastre um cliente e depois vincule um veículo ao cadastro.
2. Em **Ordens de serviço**, abra uma OS, descreva o serviço, informe o prazo e adicione pelo menos um item. A ordem já fica atribuída a esse funcionário.
3. Abra a ordem e mude o status para **Em andamento**. Se for necessário esperar uma peça, passe para **Aguardando peças** e volte a **Em andamento** quando o serviço for retomado.
4. Saia e entre como **Gerente**. Abra a mesma OS, clique em **Editar ordem** e informe o preço dos itens. Finalize a ordem e confira o valor em **Financeiro → Ordens a receber**.
5. Abra a ordem e clique em **Registrar recebimento** para confirmar o pagamento integral. Confira **Pagamentos do período**, o indicador **Recebido no mês** e o histórico do cliente ou veículo.

### Perfis

| Funcionário | Gerente |
| --- | --- |
| Consulta e cadastra clientes e veículos. Vê o nome e o telefone para atendimento. Abre ordens, consulta as atribuídas a ele e muda o status operacional. | Consulta todas as ordens e cadastros. Edita o orçamento e define o responsável. Finaliza ordens, registra o recebimento, consulta o Financeiro e administra as contas da equipe. |

## Comandos locais

Verifique os tipos com `npm.cmd run typecheck`. Para compilar e executar a versão de produção localmente, use os comandos abaixo.

```powershell
npm.cmd run build
npm.cmd run start
```

O comando `npm.cmd run db:init` prepara o banco sem abrir a interface. Para usar uma instância PostgreSQL própria, defina `$env:DATABASE_URL` na mesma janela antes de iniciar. A URL deve apontar para um banco já criado e dedicado ao projeto, com um usuário que possa criar e alterar as tabelas.
