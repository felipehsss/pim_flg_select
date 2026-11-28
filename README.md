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

### Atalho de abertura para cópias com iniciador

Se a sua cópia incluir **FLG Select.exe** ou **FLG Select.cmd**, faça as instalações dos passos 1 e 2, extraia o projeto e abra um desses arquivos com dois cliques na pasta do `package.json`. O iniciador baixa as bibliotecas que faltarem, inicia o sistema e tenta abrir o navegador. Mantenha a janela do iniciador aberta durante o uso. Se o navegador não abrir, copie o endereço mostrado nessa janela.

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

1. Entre como **Funcionário**. Cadastre um cliente e um veículo. Abra uma ordem com dois itens e registre a **Vistoria de entrada** com quilometragem, observações e uma foto.
2. Entre como **Gerente**. Em **Editar ordem**, informe os preços. Em **Orçamento e aprovação**, marque um item como **Aprovado** e outro como **Adiado**, com data de retorno. Selecione o canal em que o cliente autorizou o serviço e registre a decisão.
3. Em **Financeiro da ordem**, lance um sinal parcial e informe o custo unitário das peças aprovadas. Compare o valor aprovado, o saldo e a margem bruta estimada. O painel soma cada pagamento na data do recebimento.
4. Mude o status para **Em andamento** e depois **Finalizada**. Registre a **Vistoria de entrega** e quite o saldo. Para demonstrar o aviso, veja a mensagem pronta do botão **Abrir WhatsApp** e registre um contato simulado em **Aviso de retirada**.
5. Em **Retornos** ou no histórico do veículo, abra uma nova ordem para o item adiado. A nova OS mantém o vínculo com a ordem de origem.

### Perfis

| Funcionário | Gerente |
| --- | --- |
| Consulta e cadastra clientes e veículos. Abre ordens, consulta as atribuídas a ele, atualiza o andamento e registra vistorias e avisos de retirada. | Consulta todas as ordens e cadastros. Define responsáveis, registra a autorização do cliente, finaliza ordens, gerencia retornos, pagamentos, custos e contas da equipe. |

Uma ordem nova começa a execução após a aprovação. A decisão preserva os itens e preços originais, e somente os itens aprovados entram no valor a cobrar. Ordens anteriores à atualização conservam seu fluxo e os recebimentos já registrados. A margem bruta estimada usa o valor da ordem menos o custo das peças, com mão de obra interna e despesas gerais fora do cálculo. Cada vistoria aceita até três fotos JPEG, PNG ou WebP de 2 MB cada. O WhatsApp abre uma mensagem pronta para a equipe enviar e confirmar manualmente.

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

Em cópias que incluem o código do iniciador, gere o executável com `.\scripts\build-windows-launcher.ps1` a partir da pasta do projeto em um Windows com .NET Framework 4.x.
