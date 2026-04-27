# CLAUDE.md — Marcelo Silk Screen

Guia de contexto para o Claude Code trabalhar neste projeto.

---

## Visão Geral do Projeto

Sistema de gestão para uma empresa de silk screen. Substitui um legado em Django.
Gerencia **clientes**, **estoque de sacarias**, **pedidos de serviço** e **financeiro**.

**Stack:** Next.js 15 (App Router) · TypeScript · Tailwind CSS 3 · Supabase (Auth + DB + Storage) · shadcn/ui · Zustand · React Hook Form · Zod · TanStack Table · Sonner

---

## Estrutura de Pastas

```
/
├── app/                         # Next.js App Router
│   ├── (auth)/
│   │   └── page.tsx             # Login
│   └── dashboard/
│       ├── layout.tsx           # Layout protegido (valida role via middleware)
│       ├── configuracoes/
│       ├── estoque/
│       ├── pedidos/
│       └── financeiro/
├── components/
│   ├── ui/                      # Componentes shadcn/ui (não editar diretamente)
│   └── [feature]/               # Componentes específicos de feature
├── lib/
│   ├── supabase/
│   │   ├── client.ts            # createBrowserClient
│   │   ├── server.ts            # createServerClient (Server Components / Actions)
│   │   └── middleware.ts        # createServerClient para middleware
│   ├── validations/             # Schemas Zod reutilizáveis
│   └── utils.ts                 # cn() e utilitários gerais
├── actions/                     # Server Actions do Next.js
│   ├── clientes.ts
│   ├── estoque.ts
│   ├── pedidos.ts
│   └── financeiro.ts
├── types/
│   └── database.ts              # Tipos gerados/mantidos do Supabase
└── middleware.ts                 # Proteção de rotas e validação de role
```

---

## Regras de Código

### Geral

- **TypeScript strict** em tudo. Sem `any` implícito.
- Imports com alias `@/` (ex: `import { cn } from "@/lib/utils"`).
- Componentes em **PascalCase**, arquivos de componente em `kebab-case.tsx`.
- Server Actions em `/actions/*.ts` com `"use server"` no topo do arquivo.
- Nenhuma lógica de banco em componentes — toda query vai em Server Actions ou em Server Components diretamente.

### Supabase

- **Server Components e Server Actions:** usar `createServerClient` de `@/lib/supabase/server.ts`.
- **Client Components:** usar `createBrowserClient` de `@/lib/supabase/client.ts`.
- **Nunca** expor `SERVICE_ROLE_KEY` no cliente.
- Variáveis de ambiente obrigatórias:
  ```
  NEXT_PUBLIC_SUPABASE_URL=
  NEXT_PUBLIC_SUPABASE_ANON_KEY=
  ```

### Formulários

- **React Hook Form** + **Zod** em todos os formulários.
- Schema Zod definido em `/lib/validations/` e reutilizado no formulário e na Server Action.
- Usar `zodResolver` do `@hookform/resolvers/zod`.
- Feedback de erros e loading sempre via **Sonner** (`toast.success`, `toast.error`).

### Componentes UI

- Usar componentes do **shadcn/ui** como base. Não recriar botões, inputs, dialogs do zero.
- Modais de criação/edição usam `<Dialog>` do shadcn.
- Tabelas usam **TanStack Table** + componentes `<Table>` do shadcn.
- Classes CSS com utilitário `cn()` (`clsx` + `tailwind-merge`).

### Tratamento de Erros em Server Actions

Padrão obrigatório de retorno:

```ts
type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string };
```

Exemplo de Server Action:

```ts
"use server";
import { createServerClient } from "@/lib/supabase/server";

export async function criarCliente(formData: FormData): Promise<ActionResult> {
  const supabase = await createServerClient();
  const { error } = await supabase.from("clientes").insert({ nome: formData.get("nome") });
  if (error) return { success: false, error: error.message };
  return { success: true, data: undefined };
}
```

---

## Banco de Dados (Supabase PostgreSQL)

### Tabelas Principais

| Tabela                  | Descrição                              |
|-------------------------|----------------------------------------|
| `perfis`                | Usuários com role (ADMIN/GERENTE/USER) |
| `clientes`              | Empresas/clientes cadastrados          |
| `pesos`                 | Pesos de sacaria disponíveis           |
| `tipos_sacaria`         | Tipos de sacaria disponíveis           |
| `movimentacoes_estoque` | Entradas e saídas manuais de estoque   |
| `pedidos`               | Ordens de serviço                      |

### View

- **`estoque_consolidado`** — saldo calculado automaticamente:
  `saldo_atual = total_entradas - total_saidas - total_pedidos`
  Agrupado por `(cliente_id, peso_id, tipo_sacaria_id)`.

### Enums

- `role_type`: `ADMIN` | `GERENTE` | `USER`
- `tipo_movimento`: `ENTRADA` | `SAIDA`
- `status_producao_type`: `PENDENTE` | `CONCLUIDO`

### Storage

Bucket: `anexos_pedidos`
- `/artes/{pedido_id}/` — arquivo de arte enviado na criação do pedido (PDF ou imagem)
- `/producao/{pedido_id}/` — foto da sacaria pronta enviada ao concluir

---

## Níveis de Acesso (Roles)

| Role    | Configurações | Estoque | Pedidos (criar) | Pedidos (produção) | Financeiro |
|---------|--------------|---------|-----------------|--------------------|-----------|
| ADMIN   | ✅           | ✅      | ✅              | ✅                 | ✅        |
| GERENTE | ✅           | ✅      | ✅              | ✅                 | ✅        |
| USER    | ❌           | ❌      | ❌              | ✅                 | ❌        |

**Validação de role:** feita no `middleware.ts` lendo `perfis.role` via Supabase.

---

## Rotas

| Rota                          | Acesso           | Descrição                            |
|-------------------------------|------------------|--------------------------------------|
| `/`                           | Público          | Tela de login                        |
| `/dashboard`                  | Todos autenticados | Redirect para rota padrão do role  |
| `/dashboard/configuracoes`    | ADMIN, GERENTE   | CRUD de clientes, pesos, tipos       |
| `/dashboard/estoque`          | ADMIN, GERENTE   | Visualização e movimentação          |
| `/dashboard/pedidos`          | Todos            | Listagem; criação restrita ao role   |
| `/dashboard/financeiro`       | ADMIN, GERENTE   | Cobrança e exportação TXT            |

---

## Fluxos Críticos

### Criar Pedido (RPC)

A criação de um pedido **deve ser atômica**: insere em `pedidos` e registra a saída em `movimentacoes_estoque` numa única transação PostgreSQL (RPC `criar_pedido`).
Nunca fazer as duas operações em Server Actions separadas.

### Gerar Cobrança (Financeiro)

1. Usuário seleciona pedidos concluídos via checkbox.
2. Informa NF.
3. Server Action faz `UPDATE pedidos SET status_cobranca = true, nf_cobranca = $1 WHERE id = ANY($2)`.
4. Cliente gera download de `.txt` estruturado via `Blob` + `URL.createObjectURL`.

---

## Convenções de Nomenclatura

- **Banco:** `snake_case` em português (ex: `tipo_sacaria_id`, `data_pedido`).
- **TypeScript:** `camelCase` para variáveis/funções, `PascalCase` para tipos/interfaces.
- **Arquivos de componente:** `kebab-case.tsx` (ex: `tabela-pedidos.tsx`).
- **Server Actions:** verbo + substantivo em português (ex: `criarPedido`, `atualizarEstoque`).

---

## O que NÃO Fazer

- ❌ Não usar `pages/` — projeto usa exclusivamente App Router.
- ❌ Não usar `getServerSideProps` ou `getStaticProps`.
- ❌ Não fazer queries ao Supabase dentro de Client Components — usar Server Actions.
- ❌ Não instalar bibliotecas de UI alternativas (Material UI, Ant Design etc.) — usar shadcn/ui.
- ❌ Não duplicar o schema Zod entre formulário e Server Action — definir em `/lib/validations/` e importar nos dois lugares.
- ❌ Não ignorar o retorno `ActionResult` — sempre tratar `success: false` no cliente.