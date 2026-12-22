# 💰 FinanceControl

Aplicação web de controle financeiro pessoal desenvolvida para ajudar usuários a organizar suas finanças, acompanhar receitas e despesas, visualizar seu saldo e planejar objetivos financeiros.

O projeto separa frontend e backend: uma API REST em Node.js e TypeScript, com o banco no Supabase (PostgreSQL) e autenticação por JWT, e uma interface em React. Todos os cálculos financeiros (saldo, totais, progresso das metas, relatórios) são feitos pelo backend; o frontend apenas exibe os resultados.

## 📌 Sumário

- [Sobre o projeto](#-sobre-o-projeto)
- [Funcionalidades](#-funcionalidades)
- [Tecnologias utilizadas](#-tecnologias-utilizadas)
- [Arquitetura](#-arquitetura)
- [Demonstração](#-demonstração)
- [Pré-requisitos](#-pré-requisitos)
- [Como executar localmente](#-como-executar-localmente)
- [Variáveis de ambiente](#-variáveis-de-ambiente)
- [Autenticação e segurança](#-autenticação-e-segurança)
- [Principais endpoints](#-principais-endpoints)
- [Banco de dados](#-banco-de-dados)
- [Docker](#-docker)
- [Testes](#-testes)
- [Deploy](#-deploy)
- [Melhorias futuras](#-melhorias-futuras)

## 🎯 Sobre o projeto

O FinanceControl nasceu com o objetivo de facilitar o gerenciamento das finanças pessoais por meio de uma interface intuitiva e de uma API REST responsável pelo processamento e armazenamento dos dados.

A aplicação permite registrar movimentações financeiras, acompanhar o saldo, organizar metas de economia e visualizar informações que auxiliam no planejamento financeiro.

O desenvolvimento também envolve conceitos importantes de engenharia de software, como autenticação, autorização, validação de dados, persistência relacional, separação de responsabilidades e containerização.

## ✨ Funcionalidades

### 👤 Usuários e autenticação

- Cadastro de usuários.
- Login com email e senha.
- Autenticação por JSON Web Token (JWT).
- Proteção de rotas privadas.
- Integração entre frontend e API autenticada.

### 💸 Controle financeiro

- Cadastro de receitas e despesas.
- Consulta de registros financeiros.
- Organização das movimentações.
- Atualização do saldo conforme as movimentações realizadas.

### 🎯 Cofres e metas financeiras

- Criação de cofres para objetivos financeiros.
- Definição do nome e da meta de cada cofre.
- Registro de aportes financeiros.
- Acompanhamento do valor acumulado em cada meta.

### 📊 Interface e visualização

- Dashboard financeiro.
- Visualização de informações e indicadores.
- Gráficos e componentes de resumo financeiro.
- Interface adaptável a diferentes tamanhos de tela.
- Páginas de login, cadastro, registros, cofres e perfil.

## 🛠️ Tecnologias utilizadas

### Backend

| Tecnologia | Utilização |
|---|---|
| Node.js | Ambiente de execução |
| TypeScript | Linguagem, com tipagem estática |
| Express | Criação dos endpoints REST |
| node-postgres (`pg`) | Acesso ao banco, com SQL parametrizado e transações |
| Zod | Validação dos dados recebidos e das variáveis de ambiente |
| jsonwebtoken + bcryptjs | Autenticação por JWT e hash de senhas |
| Helmet, CORS, express-rate-limit | Cabeçalhos de segurança, origens permitidas e limite de tentativas de login |
| Vitest + Supertest + PGlite | Testes unitários e de integração contra um Postgres real (WASM) |
| Supabase (PostgreSQL) | Banco de dados relacional |

### Frontend

| Tecnologia | Utilização |
|---|---|
| React | Construção da interface |
| TypeScript | Tipagem estática |
| Vite | Desenvolvimento e build |
| React Router | Navegação entre páginas |
| CSS | Estilização e responsividade |
| Fetch API | Comunicação com o backend |

### Infraestrutura

- Supabase para o banco de dados.
- Docker para empacotar o backend (`backend/Dockerfile`).
- Render para hospedagem do backend.
- Vercel para hospedagem do frontend.

## 🏗️ Arquitetura

O projeto separa a interface de usuário da API responsável pelas regras de negócio e pela persistência.

```mermaid
flowchart TD
    U[Usuário] --> F[Frontend React + TypeScript]
    F -->|HTTP / JSON / JWT| R[Rotas Express]
    R --> V[Validação Zod]
    R --> C[Cálculos do domínio]
    R --> D[(Supabase / PostgreSQL)]
    R --> F
```

### Estrutura

```
backend/                  API Node.js + TypeScript
  src/routes/             endpoints (usuários, registros, cofres, dashboard e relatórios)
  src/domain/calculos.ts  regras de cálculo: saldo, progresso, categorias, variação, insights
  src/lib/money.ts        dinheiro em centavos inteiros (sem ponto flutuante)
  src/lib/dates.ts        datas de calendário, meses e períodos no fuso configurado
  test/                   testes unitários e de integração
frontend/                 interface React + Vite
supabase/migrations/      schema do banco (tabelas, índices, RLS)
```

### Onde ficam os cálculos

O frontend não soma, subtrai nem calcula percentuais: ele recebe tudo pronto da API.

- **Dinheiro:** o banco guarda `numeric(14,2)` e a API calcula em centavos inteiros, sem os erros de arredondamento de `0.1 + 0.2`.
- **Saldo:** é calculado a partir dos registros a cada consulta, em vez de ficar em uma tabela atualizada aos poucos, que podia divergir dos registros.
- **Valores digitados:** a API aceita `1.234,56`, `1234,56` ou `1234.56` e rejeita entradas ambíguas.
- **Datas:** "hoje", o mês atual e os períodos dos relatórios usam o fuso `APP_TIMEZONE`, e não UTC.

## 🌐 Demonstração

- **Aplicação web:** https://finance-control-springboot.vercel.app/
- **Repositório do backend:** https://github.com/rodrigoreisrsz/finance-control-springboot
- **API hospedada:** https://controle-financeiro-pessoal-wpzz.onrender.com

A disponibilidade dos serviços depende do estado dos ambientes de hospedagem.

## 📋 Pré-requisitos

Para executar o projeto localmente, tenha instalado:

- Git.
- Node.js 20 ou superior, com npm.
- Um projeto no [Supabase](https://supabase.com) (o plano gratuito atende).

## 🚀 Como executar localmente

O frontend e o backend podem ser executados separadamente durante o desenvolvimento.

### 1. Clonar o repositório

```bash
git clone https://github.com/rodrigoreisrsz/finance-control-springboot.git
cd finance-control-springboot
```

### 2. Configurar o Supabase

1. Crie um projeto no Supabase e guarde a senha do banco.
2. Em **Project Settings > Database > Connection string**, copie a string do **Session pooler** (porta `5432`). Ela funciona em redes só com IPv4.
3. Crie o schema de uma destas formas:
   - **Pelo backend:** com o `backend/.env` configurado (passo 3), rode `npm run db:migrate` em `backend/`.
   - **Pelo painel:** cole o conteúdo de cada arquivo de `supabase/migrations/`, em ordem, no **SQL Editor** e execute.
   - **Pela CLI do Supabase:** `supabase link --project-ref <ref>` e depois `supabase db push`.

As tabelas ficam com Row Level Security ativado e sem permissões para os roles `anon` e `authenticated`. Assim, a API REST automática do Supabase não expõe os dados, nem para quem tiver a anon key. Só o backend, que conecta com a senha do banco, acessa as tabelas.

### 3. Configurar e executar o backend

```bash
cd backend
npm install
cp .env.example .env   # preencha DATABASE_URL e JWT_SECRET
npm run db:migrate     # cria as tabelas no Supabase
npm run dev            # API em http://localhost:8080
```

Para gerar um `JWT_SECRET`: `node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"`.

#### Testar sem o Supabase

Para desenvolver sem Supabase e sem Docker, há um Postgres local (PGlite) que usa as mesmas migrations:

```bash
cd backend
npm run db:local      # terminal 1: deixe rodando (dados em backend/.pglite-data)
npm run db:migrate    # terminal 2: cria as tabelas (antes de subir a API)
npm run dev           # terminal 2: API em http://localhost:8080
```

No `backend/.env`, use `DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres`, `DATABASE_SSL=disable` e `DATABASE_POOL_MAX=1`. Para zerar os dados, pare o `db:local` e apague `backend/.pglite-data`.

### 4. Configurar e executar o frontend

```bash
cd frontend
npm install
cp .env.example .env   # VITE_API_URL=http://localhost:8080
npm run dev
```

O Vite exibirá no terminal o endereço local para abrir a aplicação no navegador.

Na raiz há atalhos: `npm run install:all`, `npm run dev:backend`, `npm run dev:frontend`, `npm test` e `npm run build`.

### 5. Gerar as versões de produção

```bash
cd backend && npm run build && npm start   # compila para dist/ e inicia
cd frontend && npm run build               # gera frontend/dist
```

## ⚙️ Variáveis de ambiente

As credenciais e configurações sensíveis devem ser fornecidas por variáveis de ambiente, sem serem incluídas no código-fonte.

### Backend

Modelo completo em `backend/.env.example`. A API não inicia se alguma variável obrigatória estiver ausente ou inválida.

| Variável | Obrigatória | Descrição |
|---|---|---|
| `DATABASE_URL` | sim | Connection string do Postgres do Supabase (Session pooler). |
| `DATABASE_SSL` | não | `require` (padrão, necessário no Supabase) ou `disable` para um Postgres local. |
| `DATABASE_CA_CERT` | não | Caminho do certificado CA do Supabase. Com ele, o certificado do servidor é verificado. |
| `JWT_SECRET` | sim | Segredo do JWT, com pelo menos 32 caracteres. |
| `JWT_EXPIRES_IN` | não | Validade do token (padrão `2h`). |
| `CORS_ALLOWED_ORIGINS` | sim | Origens do frontend, separadas por vírgula. |
| `APP_TIMEZONE` | não | Fuso para "hoje" e para os períodos (padrão `America/Sao_Paulo`). |
| `PORT` | não | Porta HTTP (padrão `8080`). |

### Frontend

```env
VITE_API_URL=http://localhost:8080
```

Em produção, `VITE_API_URL` deve apontar para a URL pública do backend.

No Vite, as variáveis com prefixo `VITE_` são incorporadas ao código disponibilizado ao navegador. Portanto, não armazene senhas, segredos JWT ou credenciais privadas nessas variáveis.

## 🔐 Autenticação e segurança

A aplicação utiliza JWT para autenticar as requisições à API.

### Fluxo de autenticação

1. O usuário realiza o cadastro ou envia suas credenciais para o login.
2. O backend valida as credenciais.
3. Após a autenticação bem-sucedida, a API retorna os dados de acesso, incluindo o token JWT.
4. O frontend armazena o token durante a sessão.
5. As requisições a endpoints protegidos enviam o token no cabeçalho HTTP `Authorization`.

Exemplo:

```http
Authorization: Bearer SEU_TOKEN_JWT
```

### Regras de autorização

A proteção dos dados pessoais deve assegurar que:

- Endpoints privados exijam autenticação válida.
- Cada usuário consulte somente os próprios registros e cofres.
- A busca, edição e exclusão de recursos verifiquem a propriedade do recurso.
- A criação de recursos associe o usuário autenticado no backend, sem confiar em um `userId` enviado pelo cliente.
- A criação ou exclusão de aportes valide se o cofre relacionado pertence ao usuário autenticado.
- Operações não autorizadas não modifiquem registros, saldos, cofres ou aportes.

Essas regras devem ser verificadas por testes de integração e autorização, além de testes manuais com contas diferentes.

## 🔌 Principais endpoints

Valores monetários são devolvidos em reais (`1234.56`) e datas no formato `AAAA-MM-DD`. Erros têm o formato `{ "error": "mensagem" }`.

| Método | Endpoint | Descrição |
|---|---|---|
| POST | `/user` | Cadastro (`name`, `email`, `password`); devolve o JWT |
| POST | `/user/login` | Login (`email`, `password`); devolve o JWT |
| GET | `/user/me` | Perfil do usuário autenticado |
| GET | `/registros` | Registros do usuário, do mais recente ao mais antigo |
| GET / PUT / DELETE | `/registros/{id}` | Consulta, edição e exclusão de um registro |
| POST | `/registros` | Criação (`nome`, `valor`, `data`, `descricao`, `tipoRegistro`: `GANHO` ou `GASTO`) |
| GET | `/saldo` | Entradas, despesas e saldo totais |
| GET | `/dashboard` | Resumo, distribuição, entradas x despesas dos últimos 6 meses e os 3 primeiros cofres |
| GET | `/relatorios/mensal?mes=AAAA-MM` | Totais do mês, variação em relação ao mês anterior, histórico, despesas por categoria e insights |
| GET | `/relatorios/periodo?periodo=...` | Registros e totais de um período (`current-month`, `previous-month`, `last-3-months`, `last-6-months`, `current-year`, `previous-year`, `all-time` ou `custom` com `inicio` e `fim`) |
| GET / POST | `/cofre` | Lista de cofres com progresso; criação (`nome`, `meta`, `deposito` opcional) |
| GET | `/cofre/resumo` | Total guardado, total das metas e progresso geral |
| GET / PUT / DELETE | `/cofre/{id}` | Consulta, edição (`nome`, `meta`) e exclusão (remove também os aportes) |
| GET | `/cofre/{id}/aportes` | Histórico de aportes de um cofre |
| GET / POST | `/cofre/aportes` | Aportes do usuário (filtro opcional `?cofreId=`); registro de aporte |
| DELETE | `/cofre/aportes/{id}` | Exclusão de um aporte |

Todos os endpoints, exceto `/user` e `/user/login`, exigem um token JWT válido.

### Exemplo de login

```http
POST /user/login
Content-Type: application/json
```

```json
{ "email": "voce@exemplo.com", "password": "sua-senha" }
```

### Exemplo de criação de aporte

```http
POST /cofre/aportes
Content-Type: application/json
Authorization: Bearer SEU_TOKEN_JWT
```

```json
{
  "cofreId": 1,
  "valor": "250,00",
  "data": "2026-10-15"
}
```

O exemplo usa um cofre existente. `valor` pode ser número ou texto em formato brasileiro, e `data` é opcional (o padrão é hoje). A resposta é o cofre com `valorAtual`, `restante`, `percentual` e `metaAlcancada` recalculados.

## 🤖 Bot do Telegram

O bot recebe texto ou áudio, identifica se é ganho ou gasto e cria o registro na conta conectada. O dashboard aberto se atualiza em até 10 segundos.

Padrão da mensagem: **valor, produto, data**. Exemplo: `Gastei 20R$, sorvete, hoje`. Sem a data, vale o dia atual.

Metas seguem o mesmo fluxo, por texto ou áudio:

- **Criar:** `definir nova meta, iphone 15, 5 mil reais`.
- **Adicionar progresso:** `progresso de 300 reais à meta do iphone 15`. Basta uma parte do nome, desde que só uma meta corresponda. O valor entra como aporte e não altera o saldo.

1. Em `backend/.env`, preencha `TELEGRAM_BOT_TOKEN` com o token do [@BotFather](https://t.me/BotFather).
2. Para aceitar áudios, preencha `TRANSCRICAO_API_KEY`. O padrão é a [Groq](https://console.groq.com/keys); os áudios são enviados a esse serviço.
3. Em `backend`, aplique a migration com `npm run db:migrate` e inicie com `npm run dev`.
4. No site, abra **Configurações > Telegram**, clique em **Conectar Telegram** e toque em **Iniciar** no bot.

O bot usa long polling dentro do processo da API: não precisa de URL pública, mas a API deve ficar sempre ligada e em uma única instância. Hospedagens que suspendem o serviço por inatividade também param o bot.

## 🗄️ Banco de dados

O banco é o PostgreSQL do Supabase. O schema fica versionado em `supabase/migrations/`:

| Tabela | Conteúdo |
|---|---|
| `usuarios` | Usuários (e-mail único sem diferenciar maiúsculas, senha com hash bcrypt) |
| `registros` | Movimentações: `valor numeric(14,2) > 0`, `data date`, `tipo_registro` (`GANHO`/`GASTO`) |
| `cofres` | Metas: `meta numeric(14,2) > 0` |
| `aportes` | Contribuições para um cofre: `valor > 0`, `data` |

As chaves estrangeiras usam `on delete cascade`: excluir um cofre remove os aportes dele, e excluir um usuário remove todos os dados dele. O saldo não é armazenado; ele é calculado a partir dos registros.

> **Migração do projeto antigo:** o schema anterior (Spring Boot/JPA) usava as tabelas `usuario`, `registro`, `cofre`, `aporte` e `saldo`. Para trazer dados de lá, copie as linhas para as tabelas novas. As senhas em bcrypt continuam válidas, porque o backend Node usa o mesmo algoritmo.

## 🐳 Docker

O banco roda no Supabase; o Docker serve apenas para empacotar a API:

```bash
cd backend
docker build -t finance-control-api .
docker run --env-file .env -p 8080:8080 finance-control-api
```

## 🧪 Testes

```bash
cd backend && npm test               # testes unitários e de integração da API
cd frontend && npm run test:export   # exportação de relatórios (CSV)
```

Os testes de integração sobem um PostgreSQL real em memória (PGlite), aplicam as mesmas migrations do Supabase e cobrem:

- Cadastro, login, e-mail duplicado e senha incorreta.
- Proteção dos endpoints privados e isolamento dos dados entre usuários.
- Saldo após criação, edição e exclusão de registros, sem erro de arredondamento.
- Validação de tipo, valor e data.
- Depósito inicial do cofre, aportes, progresso, exclusão de cofre com aportes e aporte em cofre de outro usuário.
- Dashboard, relatório mensal (variação e categorias) e relatório por período.

`npm run typecheck` (backend) e `npm run build` (frontend) verificam os tipos.

## ☁️ Deploy

### Site e API — Vercel

Um único projeto na Vercel, com **Root Directory** na raiz do repositório, publica os dois no mesmo domínio: o site em `/` e a API em `/api` (entrada `backend/src/vercel.ts`). São dois serviços, `frontend` e `backend`, definidos em `vercel.json` ([Vercel Services](https://vercel.com/docs/services), em beta).

Configure na Vercel as variáveis da seção [Variáveis de ambiente](#-variáveis-de-ambiente) e estas:

- `DATABASE_URL`: use o **Transaction pooler** do Supabase (porta `6543`), indicado para funções serverless.
- `DATABASE_POOL_MAX=3`
- `VITE_API_URL=/api`
- `TELEGRAM_WEBHOOK_SECRET`: 32 ou mais letras, números, `_` ou `-`.

### Bot do Telegram na Vercel

A Vercel não mantém um processo contínuo, então o bot recebe as mensagens por webhook. Depois do deploy, em `backend` e com as mesmas credenciais do bot no ambiente:

```bash
npm run telegram:webhook -- https://seu-site.vercel.app
```

Com o webhook ligado, o long polling local do mesmo bot deixa de funcionar. Use outro bot no desenvolvimento ou rode `npm run telegram:webhook -- desligar`.

Não publique credenciais do banco, segredos JWT ou arquivos `.env` com dados reais no repositório.

## 🛠️ Solução de problemas

### Erro de CORS

Confira se `CORS_ALLOWED_ORIGINS` contém a origem exata do frontend, incluindo o protocolo `https://` e sem barra no final.

### Erro 401 — Unauthorized

Confira se as credenciais estão corretas, se o login retorna um token válido e se o frontend envia o cabeçalho `Authorization: Bearer ...` nas requisições privadas.

### A API não inicia

A mensagem `Configuração inválida` lista as variáveis ausentes ou inválidas. As causas mais comuns são `JWT_SECRET` com menos de 32 caracteres e `DATABASE_URL` vazia.

### Erro de conexão com o Supabase

- Use a connection string do **Session pooler** (porta `5432`); a conexão direta só funciona em redes com IPv6.
- Confira se a senha na URL é a senha do banco, e não a anon key. Caracteres especiais na senha precisam ser codificados (`@` vira `%40`).
- Mantenha `DATABASE_SSL=require`.
- Se as tabelas não existirem, rode `npm run db:migrate` em `backend/`.

### Falha no build ou nos testes

Use Node.js 20 ou superior e reinstale as dependências com `npm ci` dentro de `backend/` e `frontend/`.

## 🗺️ Melhorias futuras

Possíveis evoluções do projeto incluem:

- Expansão da cobertura de testes automatizados.
- Aprimoramento do tratamento padronizado de erros.
- Melhorias contínuas de acessibilidade e responsividade.
- Evolução dos relatórios e gráficos financeiros.
- Paginação e filtros para consultas com muitos registros.
- Documentação interativa da API, caso seja adicionada ao backend.
- Pipeline de integração contínua para build e testes.

## 👨‍💻 Autor

**Rodrigo Reis**

- GitHub: https://github.com/rodrigoreisrsz

---

Projeto desenvolvido para praticar e consolidar conhecimentos em desenvolvimento web, APIs REST, Node.js, TypeScript, React, Supabase/PostgreSQL e autenticação JWT.
