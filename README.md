# MSS — Marcelo Silk Screen

Sistema de gestão para uma empresa de silk screen em sacarias. Substitui um legado em Django e centraliza **clientes**, **estoque de sacarias**, **pedidos de serviço**, **produção**, **entregas**, **financeiro** e **acervo de fotos/artes** em uma única aplicação web.

---

## Stack

| Camada | Tecnologia |
|---|---|
| Framework | Next.js 15 (App Router) + React 19 |
| Linguagem | TypeScript (strict) |
| Estilo | Tailwind CSS 3 + shadcn/ui (Radix UI) |
| Backend | Supabase (Auth + PostgreSQL + Storage) |
| Formulários | React Hook Form + Zod |
| Tabelas | TanStack Table |
| Gráficos | Recharts |
| Notificações | Sonner |
| Utilidades | date-fns, browser-image-compression, clsx/tailwind-merge |

---

## Módulos

### 📊 Dashboard (`/dashboard`)
Métricas do negócio para ADMIN e MANAGER: sacarias estampadas no mês, entregas do dia, top cliente por volume de sacarias, média diária da semana (base de 5 dias úteis), distribuição por tipo de sacaria e por peso (pizza) e ranking de clientes em barras, com logo da empresa em cada barra.

### 📦 Estoque (`/dashboard/estoque`)
Movimentações manuais de **entrada** e **saída**, com data, nota fiscal e observações. A view `consolidated_inventory` calcula o saldo por `(cliente, peso, tipo de sacaria)`:

```
saldo_atual = total_entradas − total_saídas − consumo dos pedidos
```

### 📋 Pedidos (`/dashboard/pedidos`)
Ordens de serviço com cliente, peso, tipo de sacaria, quantidade, OIC, datas e anexos de arte. Duas visualizações: **tabela detalhada** (desktop) e **cards** (padrão no mobile). Abas por status de produção e cobrança. A conclusão da produção registra data e fotos da sacaria pronta.

### 🚚 Entregas (`/dashboard/entregas`)
Abas **Pendente · Atrasada · Entregue**, com marcação de entrega pelo motorista/operador e cálculo automático de atraso pela data prevista.

### 💰 Financeiro (`/dashboard/financeiro`)
Seleção de pedidos concluídos para geração de cobrança (validando que todos pertencem à **mesma empresa**), reversão de cobranças emitidas de volta para pendente, e exportação em **TXT/CSV/PDF** com links das fotos de produção.

### 🖼️ Fotos & Artes (`/dashboard/fotos-artes`)
Galeria alimentada pelo Storage, separada em abas **Fotos** (sacarias prontas) e **Artes** (enviadas na criação do pedido), com filtros por data, cliente, peso, tipo de sacaria e OIC.

### ⚙️ Configurações (`/dashboard/settings`)
CRUD de **clientes** (com upload de logo), **pesos**, **tipos de sacaria** e gestão de **usuários/roles**.

### 🧾 Logs de auditoria (`/admin/logs`)
Trilha imutável de `CREATE / UPDATE / DELETE` com status, entidade, `record_id`, usuário e metadados (`before`/`after`). Gravada por todos, legível apenas pelo papel DEV, com filtros e paginação.

---

## Controle de acesso

Papéis definidos em `types/database.ts` e a matriz de capacidades em `lib/auth/can.ts`:

| Capacidade | ADMIN | MANAGER | USER | DEV |
|---|:---:|:---:|:---:|:---:|
| `settings.manage` | ✅ | ❌ | ❌ | ✅ |
| `users.manage` | ✅ | ❌ | ❌ | ✅ |
| `inventory.manage` | ✅ | ✅ | ❌ | ✅ |
| `orders.create` / `edit` / `delete` | ✅ | ✅ | ❌ | ✅ |
| `orders.production` / `deliver` | ✅ | ✅ | ✅ | ✅ |
| `finance.manage` | ✅ | ✅ | ❌ | ✅ |
| `logs.read` | ❌ | ❌ | ❌ | ✅ |

A proteção acontece em três camadas: **proxy/middleware** (`proxy.ts`, que mapeia rotas para capacidades), **Server Actions** (revalidação da role no servidor) e **RLS no Postgres** — além do ocultamento condicional dos controles na UI.

---

## Modelo de dados

**Tabelas:** `profiles`, `clients`, `weights`, `bag_types`, `inventory_movements`, `orders`, `audit_logs`
**View:** `consolidated_inventory`

**Enums (TypeScript):**
- `RoleType`: `ADMIN` | `MANAGER` | `USER` | `DEV`
- `MovementType`: `IN` | `OUT`
- `ProductionStatusType`: `PENDING` | `COMPLETED`

**Storage** — bucket `anexos_pedidos`, com artes e fotos de produção por pedido (múltiplos arquivos, campos `artwork_urls[]` e `production_photo_urls[]`) e logos de clientes.

---

## Como rodar localmente

**Pré-requisitos:** Node.js 20+ e um projeto Supabase.

```bash
git clone https://github.com/joaopedromsantos/MSS-SAAS.git
cd MSS-SAAS
npm install
cp .env.example .env.local
```

Preencha o `.env.local` com as credenciais em *Project Settings → API* do Supabase:

```env
NEXT_PUBLIC_SUPABASE_URL=your-project-url
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-or-anon-key
```

```bash
npm run dev   # http://localhost:3000
```

> Não há tela de cadastro: os usuários são criados diretamente no painel do Supabase e recebem a role em `profiles`.

---

## Scripts

| Comando | Descrição |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Build de produção |
| `npm run start` | Sobe o build de produção |
| `npm run lint` | ESLint |
| `npm run lint:fix` | ESLint com correção automática |
| `npm run type-check` | `tsc --noEmit` |
| `npm run validate` | type-check + lint + build |

CI no GitHub Actions (`.github/workflows/ci.yml`) roda type-check, lint e build em todo push e PR para `main`/`master`.

---

## Estrutura do projeto

```
.
├── app/
│   ├── auth/                 # login, recuperação e troca de senha
│   ├── admin/logs/           # trilha de auditoria (DEV)
│   └── dashboard/
│       ├── pedidos/          # ordens de serviço (tabela + cards)
│       ├── estoque/          # movimentações e saldo consolidado
│       ├── entregas/         # pendente | atrasada | entregue
│       ├── financeiro/       # cobranças e exportações
│       ├── fotos-artes/      # galeria do Storage
│       └── settings/         # clients, weights, bag-types, users
├── actions/                  # Server Actions (clients, orders, inventory, finance, users, metrics, settings)
├── components/ui/            # shadcn/ui
├── lib/
│   ├── supabase/             # clients de browser e server
│   ├── auth/                 # can(), get-current-user, require-role
│   ├── audit/                # serviço, repositório e wrapper with-audit
│   ├── validations.ts        # schemas Zod compartilhados
│   └── image-compression.ts  # compressão antes do upload
├── types/                    # database.ts, audit.ts
└── proxy.ts                  # proteção de rotas por capacidade
```

---

## Convenções

- **TypeScript strict**, sem `any` implícito; imports com alias `@/`.
- Nenhuma query ao Supabase dentro de Client Components — tudo em Server Actions ou Server Components.
- Toda Server Action retorna:
  ```ts
  type ActionResult<T = void> =
    | { success: true; data: T }
    | { success: false; error: string };
  ```
- Schemas Zod definidos uma única vez em `lib/validations.ts` e reutilizados no formulário e na action.
- Arquivos de componente em `kebab-case.tsx`, componentes em `PascalCase`.
- Somente shadcn/ui como biblioteca de componentes; classes combinadas com `cn()`.
- Imagens passam por `lib/image-compression.ts` antes do upload; uploads também aceitam captura direta pela câmera do celular.