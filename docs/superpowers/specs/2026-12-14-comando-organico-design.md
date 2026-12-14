# Comando Orgânico — design (curto)

Data: 14/12/2026 · Status: aguardando aprovação

## Intenção
Ter, dentro da aba **Marketing** do hub, uma área só de **orgânico** que mostre **todas** as pessoas que entraram pelo orgânico no Pipedrive. Hoje elas caem na caixa de entrada de Leads (a "mirinha", o ícone de alvo) e, até agosto/2026, caíam como negócio direto no funil do programa.

## Regra de "orgânico" (decidida pelo usuário: "todos têm que ser do orgânico")
- Entra quem tem o campo **Origem = "Google Orgânico"** (`c97837bdad4790ce74faec90894706ee98f4ad93` = 299), seja **lead** da caixa de entrada, seja **negócio** em qualquer funil.
- Ficam de fora quem tem Origem paga (Instagram ADS, Google ADS etc.), mesmo que tenha vindo por formulário, e quem tem a Origem vazia.

## Abordagens
- **A. O hub lê direto do Pipedrive usando um filtro salvo (escolhida).** Criar no Pipedrive o filtro "Hub · Orgânico" (Origem = Google Orgânico). O browser chama `/api/v2/deals?filter_id=` e `/v1/leads?filter_id=` com o token que o hub já usa, no mesmo padrão do Comando B2C. Mostra os dados na hora e não depende de n8n. Ponto fraco: lead excluído some da tela.
- B. n8n + Supabase, no padrão do Comando Eventos: guarda histórico, mas os dados ficam atrasados e é mais uma automação para manter. Fica para depois, se fizer falta.
- C. Baixar todos os ~27 mil negócios e filtrar no browser: lento demais. Descartada.

## O que será construído
1. **Pipedrive:** criar o filtro "Hub · Orgânico" para negócios e, se a API de leads não aceitar o mesmo filtro, filtrar os leads no browser. São só alguns leads, então não pesa. O id do filtro fica em `src/config/organico.js`.
2. **Card na aba Marketing** (`PktHub.jsx`): "Comando Orgânico", que leva para a rota `/organico`.
3. **Página `/organico`** (`src/pages/ComandoOrganico.jsx`), no mesmo visual do Comando Eventos (topbar com eyebrow "Pekatê Brasil · Marketing", botão voltar e botão de atualizar):
   - Contadores no topo: total, **na caixa de entrada** (lead ainda não convertido), em aberto, ganhos e perdidos.
   - **Lista com todo mundo:** nome, programa (nome do funil, ou etiqueta/formulário quando for lead), data de entrada, vendedor, situação (Na caixa de entrada · Aberto · Ganho · Perdido, com o motivo da perda) e link para o Pipedrive.
   - Filtros simples: ano de entrada (padrão = ano atual, com opção "Todos"), programa e situação.
   - Ordenação pela entrada mais recente primeiro.
4. **Dados:** `src/services/organicoApi.js` (busca negócios e leads) + `src/hooks/useOrganicoData.js` (normaliza tudo num formato único e atualiza a cada 30 minutos, igual ao resto).

## Fora do escopo
- Modo TV, gráficos de evolução, cruzar ganhos em outro funil (padrão Laura) e histórico de leads excluídos.

## Decisões minhas (podem ser corrigidas)
- Ano atual como padrão, com "Todos" disponível, porque existem 177 negócios desde 2020.
- O lead de dez/2026 que já foi convertido aparece como negócio, sem duplicar.
- Visual seguindo a paleta do hub (teal / laranja / creme).

## Validação
Rodar `npm run dev` com os dados reais (é só `GET`, sem risco) e tirar um screenshot com o Playwright antes de reportar. Conferir que os 4 leads atuais da caixa de entrada e os 50 negócios "Google Orgânico" de 2026 aparecem.
