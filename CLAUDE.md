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
obs: por enquanto só estou usando o auth do supabase para autenticação, ou seja, login/logout, sem controle de acesso baseado em roles, ou seja, qualquer usuário autenticado tem acesso a tudo, o que não é ideal, então a ideia é implementar um controle de acesso baseado em roles (ADMIN, GERENTE, USER) para restringir funcionalidades e rotas conforme o papel do usuário, me ajude a implementar isso, por favor, ate mesmo com codigos sql para implementar restrições etc, ou seja, tudo que for necessário para implementar isso da forma mais segura possível, ou seja, garantindo que mesmo que um usuário malicioso tente acessar rotas ou funcionalidades que não tem permissão, ele seja bloqueado tanto no frontend quanto no backend, ou seja, mesmo que ele tente fazer uma requisição diretamente para uma Server Action ou API Route sem passar pelo frontend, ele deve ser bloqueado se não tiver a role adequada
[X] Implementar controle de acesso baseado em roles (ADMIN, GERENTE, USER)
  = ADMIN -> PODE FAZER TUDO, menos alterar logs, ou seja a ideia é que logs sejam criados por todos, lidos somente pelo admin, mas imutavel
  = GERENTE -> Não pode mexer em configurações e tudo relacionado (clientes, pesos, tipos de sacas), não tem acesso a logs, não tem acesso a financeiro
  = USER -> Só pode acessar a parte de produção (concluir pedidos, ver pedidos)[não pode deletar um pedido, de edição somente o conluir pedido], e tambem acesso a fotos e artes, mas não tem acesso a financeiro, nem estoque, nem configurações, logs
[X] Proteção de rotas no Next.js usando middleware para validar role do usuário
[X] Restringir ações (ex: criação de pedido, movimentação de estoque) conforme role
[X] Implementar trigger no supabase
[X] Esconder funcionalidades UI para usuários sem permissão (ex: botões de criar pedido, editar estoque)

### Ajustes Finais
[X] Filtro de OIC em fotos e artes
[X] Dashboard com métricas (PARA GERENTE E ADMIN, para os outros mantém a que está) (ex: pedidos por mês, entregas para hoje, empresa que mais solicitou pedidos no mes, media de sacarias estampadas na semana (segunda a sexta o calculo ou seja pega de segunda a domingo e divide por 5 pois sao 5 dias trabalhados, tipo de sacaria mais estampados no mes um grafico como de pizza, por exemplo juta e poli e outros que tiverem cadastrado, mesmo grafico para peso da sacaria))
[X] "error": "Could not find the 'observations' column of 'inventory_movements' in the schema cache", ao adicionar uma movimentação com estoque
[X] no mobile, ao clicar em qualquer select de algum modal e clicar no modal com o select aberto ele fecha o modal(isso porque nao to clicando fora do modal, basicamente se eu abrir sem querer nao consigo clicar fora, ele fechar o modal, isso ta errado
[X] O input de quantidade(qualquer um, estoque, pedido etc) esta esquisito, ele vem padrão valor 1, porem se eu apagar ele vai pra zero, ai eu digito fica o 0 e o numero que digitei tipo: 0987, ai fica estranho, o ideal é que se eu apagar ele fique vazio, sem o zero, e ai quando eu digitar o numero fica só o numero mesmo, sem o zero na frente, ou algo assim

### Mais ajustes

[X] Todos os inputs de quantidade devem ser validados como números positivos > 0, porém o input de número está esquisito, ele vem padrão valor 1, porem se eu apagar ele vai pra zero, ai eu digito fica o 0 e o numero que digitei tipo: 0987, ai fica estranho, o ideal é que se eu apagar ele fique vazio, sem o zero, e ai quando eu digitar o numero fica só o numero mesmo, sem o zero na frente, ou algo assim
[X] Filtro de OIC em pedidos e entregas também
[X] Em fotos e artes, temos dado emc ada foto como empresa, kg, tipo, data e quantidade, além disso coloque OIC ->  OIC: xxxx
[X] Ao adicionar um cliente/empresa o usuario poderá subir imagem da empresa, crie uma pasta no bucket pra isso
[X] Em pedidos, vai ter uma segunda forma de visualizar, use o padrão do mercado, mas a ideia é que o usuario possa escolher entre a visualização atual (que é mais detalhada, com tudo em colunas) ou uma visualização mais compacta, tipo um card, onde cada pedido é um card, e dentro do card tem as informações principais (cliente com nome e foto, peso, tipo de sacaria, data, status, e OIC) deixe mais customizado com cores os campos, e ai o usuario pode clicar no card para ver os detalhes do pedido, ou seja, a ideia é ter essas duas formas de visualizar os pedidos e o usuario pode escolher qual ele prefere usar. Para mobile fica como padrão a visualização em card, e para desktop o usuario pode escolher entre as duas visualizações
[X] Sobre imagens: crie um utilitario para reduzir ou comprimir as imagens e aplique em todo local que o usuario pode subir uma imagem, ou seja, tanto na criação do pedido, quanto na conclusão do pedido, quanto na criação do cliente, ou seja, em todo local onde o usuario pode subir uma imagem, aplique esse utilitario para reduzir o tamanho da imagem antes de subir para o storage, isso vai ajudar a economizar espaço e também melhorar a performance do site
[X] Sobre imagens além de subir arquivos, você deve permitir que o usuário tire uma foto usando a câmera do celular, ou seja, em vez de apenas permitir o upload de um arquivo, você deve ter um botão "Tirar Foto" que abre a câmera do celular e permite que o usuário tire uma foto na hora e suba diretamente para o storage, isso é especialmente útil para a parte de produção, onde o usuário pode tirar uma foto da sacaria pronta e subir na hora, sem precisar salvar no celular e depois subir como arquivo, isso torna o processo mais fluido e rápido para o usuário.
[X] No visualziar pedido, não aparece as fotos de produção, e nem na edição aparece apra visualziar e editar assim como arte, apenas no concluir pedido aparece ela de alguma forma, o ideal é que em visualizar pedido e editar pedido também apareça as fotos de produção, e que o usuário possa adicionar mais fotos de produção tanto em visualizar pedido quanto em editar pedido, ou seja, não fique restrito a adicionar fotos de produção apenas na conclusão do pedido, isso torna o processo mais flexível para o usuário, pois ele pode ir adicionando fotos de produção ao longo do processo, e não precisa esperar até a conclusão do pedido para adicionar as fotos
[X] Header que esta com itens do menu ficou muito grande, feio e nao responsivo, para mobile ta muito bom alguns pontos: retire o botao dashboar, clicando no logo já redireciona para dashboard, e retire o nome do usuario, troque a media query para tornar mobile antes, pois demora e ele quebra
[X]Dasboard: temos alguns dados como pedidos no mês e top cliente do mes que é baseado em pedidos, mas esse dado deveria ser em quantidade de sacarias, ou seja, pedidos no mês não é um dado tão relevante, o que importa mesmo é a quantidade de sacarias estampadas no mês, e o top cliente do mês também deveria ser baseado na quantidade de sacarias estampadas para cada cliente, e não no número de pedidos, isso porque um pedido pode ter 1 sacaria ou 100 sacarias, então o número de pedidos não reflete a realidade do negócio, o que importa mesmo é a quantidade de sacarias estampadas, então ajuste esses dados para refletir a quantidade de sacarias estampadas no mês e por cliente, coloque um grafico extra para graficos por cliente, um grafico de barras mostrando os clientes no eixo x e a quantidade de sacarias estampadas no eixo y, isso ajuda a visualizar melhor quais são os clientes que mais estampam sacarias no mês, e também ajuste o top cliente do mês para ser baseado na quantidade de sacarias estampadas, e não no número de pedidos. nesse grafico permita ter a foto da empresa do cliente, para ficar mais visual, ou seja, cada barra do grafico tem a foto do cliente correspondente, isso torna o grafico mais visual e fácil de entender, pois o usuário pode associar a barra com a foto do cliente, e assim identificar rapidamente quais são os clientes que mais estampam sacarias no mês