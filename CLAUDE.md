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


## FASES DE IMPLEMENTAÇÃO - MARCELO SILK SCREEN

### 🔒 FASE 1: SEGURANÇA & FUNDAÇÃO (CRÍTICO)
Bloqueia acesso público e simplifica autenticação
- [x] elimine as páginas públicas, se não logado vai para login
- [x] retire cadastro de usuário, apenas login/logout (criação via Supabase)

### 🎨 FASE 2: BRANDING (RÁPIDO & VISÍVEL)
Muda identidade visual do site
- [x] Trocar nome do site para "Marcelo Silk Screen"
- [x] Trocar ícone do site com ícone de tinta/silk screen

### 🐛 FASE 3: BUG FIXES CRÍTICOS (BLOQUEIA USUÁRIO)
Corrige funcionalidades quebradas
- [x] marcar como cobrado não está funcionando (modal não fecha, não atualiza)

### 📊 FASE 4: MELHORIAS EM /ESTOQUE (UX + CAMPOS)
Organiza e melhora módulo de estoque
- [x] retirar entradas e saídas da visualização da tabela de saldo consolidado
- [x] adicionar campo de observação na movimentação de estoque
- [x] adicionar campo de data na movimentação de estoque (default atual)
- [x] filtro de data está com design feio - usar componente shadcn/ui (DayPicker)

### 📋 FASE 5: MELHORIAS EM /PEDIDOS - PARTE 1 (DADOS & VALIDAÇÃO)
Corrige campos, validações e regras de negócio
- [x] ao criar pedido, remover validação de email (vai ser string qualquer)
- [x] adicionar campo de data na criação do pedido (default atual)
- [x] após criar pedido, manter dados de cliente/peso/tipo de saca no modal (não limpar)
- [x] ao clicar em criar novo pedido, manter labels e valores dos campos (não dar erro)
- [x] retirar filtros de produção e cobrança (já existem tabs para isso)
- [x] adicionar campo de data na conclusão do pedido (default atual)

### 📋 FASE 6: MELHORIAS EM /FINANCEIRO - PARTE 2 (CONCLUSÃO & COBRANÇA)
Adiciona datas e regras de negócio na conclusão
- [X] no gerar cobrança: validar que todos selecionados estão na MESMA EMPRESA
- [X] retirar campo de número da NF (usar apenas data da geração)

### 📸 FASE 7: EXPORTAÇÃO COM FOTOS (RASTREABILIDADE)
Adiciona foto do pedido nos exports
- [x] nos exports (txt, csv, pdf): adicionar coluna de link foto da sacaria pronta
- [x] permitir identificação visual do pedido nos documentos


### 🖼️ FASE 8: NOVO MÓDULO - FOTOS & ARTES (ORGANIZAÇÃO)
Novo módulo/página/rota dedicado, que buscará do storage do s3 as fotos das sacarias prontas e as artes enviadas
- [x] criar página/rota de fotos e artes
- [x] separar em TAB: Fotos (sacarias prontas) | Artes (enviadas)
- [x] filtros padrão: data, cliente, peso, tipo de sacaria
- [x] mostrar fotos das sacarias prontas na tab "Fotos"
- [x] mostrar artes enviadas na tab "Artes"

### 🚚 FASE 9: NOVO MÓDULO - ENTREGAS (LOGÍSTICA)
Novo módulo para controlar entregas
- [x] criar página/rota de entregas
- [x] separar em TABs: Pendente | Atrasada | Entregue
- [x] mostrar pedidos pendentes de entrega
- [x] mostrar pedidos atrasados (verificar regra de cálculo)
- [x] mostrar pedidos já entregues
- [x] permitir motorista/usuário marcar como entregue
- [x] ao marcar entregue, sair da tab "Pendente" e ir para "Entregue"

### 🚚 FASE 10: AJUSTES FINOS
- [x] permitir upload de múltiplas fotos (ex: foto da sacaria pronta + foto do processo de produção) EM UM MESMO PEDIDO(ART) E TAMBÉM AO CONCLUIR O PEDIDO - crie também o script para rodar no banco conforme alterações — script SQL em `supabase/migrations/0001_multi_photos.sql`
- [x] com a permissão de upload de mais de um arquivo em ambos os casos, página fotos e artes mostra cada arquivo individualmente na galeria; exportação separa links por vírgula (TXT/CSV) e exibe múltiplas thumbnails no PDF
- [x] Nos filtros de Data se for selecionada um dia só no range significa que é somente desse dia, não um range (ex: 01/01/2024 a 01/01/2024 = somente pedidos do dia 01/01/2024), ou seja, não existe o apartir de ou até o
- [x] Na tabela de Cobranças emitidas - Financeiro, assim como você pode selecionar uma linha e gerar uma cobrança você pode selecionar uma linha em coibranças emitidas e voltar a pendente, ou seja, retirar a cobrança (ex: erro na geração da cobrança, ou cliente desistiu, ou qualquer outro motivo que faça com que a cobrança precise ser retirada)

### 🚚 FASE 11: AUTORIZAÇÃO E AUTENTICAÇÃO
[ ] Implementar controle de acesso baseado em roles (ADMIN, GERENTE, USER, MOTORISTA)
[ ] Proteção de rotas no Next.js usando middleware para validar role do usuário
[ ] Restringir ações (ex: criação de pedido, movimentação de estoque) conforme role
[ ] Implementar trigger no supabase
[ ] Esconder funcionalidades UI para usuários sem permissão (ex: botões de criar pedido, editar estoque)