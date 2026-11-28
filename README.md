# FLG Select

Sistema de gestão para oficinas automotivas. Com o FLG Select você pode cadastrar clientes e veículos, acompanhar ordens de serviço e consultar pagamentos. Este guia mostra como instalar e testar o sistema no seu computador com Windows.

## Como instalar e abrir no Windows

Você precisa instalar **Node.js 24 LTS** e **PostgreSQL 18**. Use uma conexão com a internet para baixar os instaladores, o projeto e as bibliotecas usadas pelo sistema. O navegador e o PowerShell já vêm com o Windows. Pelo caminho **Download ZIP**, você pode pular a instalação do Git.

### 1. Instale o Node.js

O Node.js executa o sistema. O instalador também inclui o **npm**, que baixa as bibliotecas do projeto.

1. Escolha a versão **24 LTS**, o sistema **Windows** e o **Windows Installer (.msi)**. [Baixar Node.js](https://nodejs.org/en/download)
2. Abra o instalador e mantenha as opções padrão, incluindo **npm package manager** e **Add to PATH**, se aparecerem.
3. Abra o menu **Iniciar**, digite **PowerShell** e abra o programa. Cole cada comando abaixo, um por vez, e pressione **Enter**.

```powershell
node --version
npm.cmd --version
```

Devem aparecer dois números de versão. Se algum comando não for reconhecido, feche o PowerShell, abra uma janela nova e tente novamente.

### 2. Instale o PostgreSQL

O PostgreSQL é o banco de dados que guarda os registros do sistema.

1. Clique em **Download the installer** e baixe a versão **18** para **Windows x86-64**. [Baixar PostgreSQL para Windows](https://www.postgresql.org/download/windows/)
2. Abra o instalador e mantenha a pasta sugerida. Na tela de componentes, deixe **PostgreSQL Server** e **Command Line Tools** marcados. **pgAdmin 4** e **Stack Builder** são opcionais para este projeto.
3. Crie e guarde a senha pedida na instalação. Ela é do PostgreSQL. As senhas para entrar no FLG Select estão no passo 6.
4. Mantenha a porta padrão **5432** e conclua a instalação. Se o instalador oferecer abrir o Stack Builder ao terminar, desmarque a caixa e clique em **Finish**.

O FLG Select prepara seu próprio banco de demonstração na primeira execução, na porta **55432**. Isso já inclui as tabelas e os dados de teste. Pode seguir direto para o próximo passo, com a configuração padrão do projeto.

### 3. Baixe e extraia o projeto

1. No GitHub, acima da lista de arquivos, clique em **Code → Download ZIP**. [Abrir o repositório](https://github.com/felipehsss/pim_flg_select)
2. Na pasta **Downloads**, clique com o botão direito no ZIP, escolha **Extrair Tudo** e confirme.
3. Abra a pasta extraída. Se houver uma pasta dentro dela, entre até encontrar o arquivo **`package.json`**. O Windows pode mostrar esse arquivo como **package**, com o tipo **Arquivo JSON**.

Se você já recebeu uma cópia do código, abra a pasta dessa cópia que contém o `package.json` e siga para o passo 4.

### 4. Abra o PowerShell na pasta do projeto

No **Explorador de Arquivos**, com a pasta que contém o `package.json` aberta, clique na barra de endereço no topo da janela. Apague o texto da barra, digite **powershell** e pressione **Enter**. A janela abre na pasta do projeto.

Para conferir, cole o comando abaixo e pressione **Enter**. O PowerShell deve listar o arquivo `package.json`.

```powershell
Get-Item package.json
```

### 5. Inicie o sistema

Na janela do PowerShell que você acabou de abrir, cole este comando e pressione **Enter**. Ele baixa as bibliotecas do projeto. Espere o comando terminar e o PowerShell voltar a aceitar digitação.

```powershell
npm.cmd ci
```

Agora execute o comando abaixo. Na primeira vez, ele prepara o banco de dados e carrega os exemplos. Aguarde aparecer **Ready** e mantenha a janela do PowerShell aberta enquanto usa o sistema.

```powershell
npm.cmd run dev
```

Nas próximas vezes, abra o PowerShell na mesma pasta e execute apenas `npm.cmd run dev`. Os registros ficam na pasta `.local/postgres` do projeto e continuam disponíveis entre reinícios.

### 6. Abra no navegador e entre

Abra o navegador e cole `http://127.0.0.1:3000/entrar` na barra de endereço. Esse endereço abre o sistema no seu próprio computador depois que ele inicia. Se o PowerShell mostrar outra porta, use a porta que aparece lá. [Abrir FLG Select](http://127.0.0.1:3000/entrar)

| Perfil | E-mail | Senha de demonstração |
| --- | --- | --- |
| Gerente | `gerente@flgselect.local` | `Oficina2026` |
| Funcionário | `funcionario@flgselect.local` | `Oficina2026` |

Você pode digitar o e-mail e a senha da tabela ou usar um dos botões de demonstração para preencher os campos. Depois, clique em **Entrar**.

### Como fechar o sistema

Volte à janela do PowerShell em que o sistema está aberto e pressione **Ctrl+C**. Para parar também o banco de dados do projeto, execute o comando abaixo na mesma pasta. Na próxima vez, o comando de início abre os dois.

```powershell
npm.cmd run db:stop
```

## Problemas ao iniciar

- **O PowerShell não encontrou `package.json`.** Volte ao passo 3 e encontre a pasta correta no Explorador de Arquivos. Abra o PowerShell novamente a partir dessa pasta.
- **O comando `npm` deu erro de script bloqueado.** Use `npm.cmd` como nos exemplos deste guia.
- **O comando `npm.cmd ci` falhou durante o download.** Confira a conexão com a internet e execute o mesmo comando de novo na pasta do projeto.
- **Apareceu um erro com `initdb` ou `pg_ctl`.** Confira se instalou o PostgreSQL 18 com os componentes do passo 2. Se ele estiver em outra pasta, informe o caminho da pasta `bin` da instalação no primeiro comando e execute o segundo na mesma janela.

  ```powershell
  $env:FLG_POSTGRES_BIN = 'C:\Program Files\PostgreSQL\18\bin'
  npm.cmd run dev
  ```

- **O navegador diz que não consegue acessar a página.** Confira se a janela do PowerShell continua aberta, se apareceu **Ready** e se o endereço começa com `http://`. Se a porta 3000 estiver ocupada, execute `npm.cmd run dev -- --port 3001` para escolher a porta 3001. [Abrir FLG Select na porta 3001](http://127.0.0.1:3001/entrar)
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

Se preferir baixar o projeto com Git, instale o [Git para Windows](https://git-scm.com/install/windows) e use os comandos abaixo na pasta em que deseja salvá-lo. Depois, siga a partir do passo 5.

```powershell
git clone https://github.com/felipehsss/pim_flg_select.git
cd pim_flg_select
```

Verifique os tipos com `npm.cmd run typecheck`. Para compilar e executar a versão de produção localmente, use os comandos abaixo.

```powershell
npm.cmd run build
npm.cmd run start
```

O comando `npm.cmd run db:init` prepara o banco sem abrir a interface. Para usar uma instância PostgreSQL própria, defina `$env:DATABASE_URL` na mesma janela antes de iniciar. A URL deve apontar para um banco já criado e dedicado ao projeto, com um usuário que possa criar e alterar as tabelas.
