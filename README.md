# 🎾 BeachCam

Aplicativo PWA de placar em tempo real, rotação de fila, controle remoto e ranking para sessões de **Beach Tennis**.

## Principais Funcionalidades

- **Gestão de Arena & Check-in**: cadastro persistido de jogadores, seleção local de quem está presente no dia, sorteio rápido ou montagem manual de duplas.
- **Placar Digital em Tempo Real (Retrato & Modo Telão Paisagem)**:
  - Modo prático para o dia a dia: **Melhor de 3, 5 ou 7 games** (`0 → 15 → 30 → 40 → Game`).
  - Modos opcionais de Beach Tennis oficial (em *Ajustes → Mais modos*): **Mini-Set (4 games)** e **Set Oficial (6 games)** com **Tie-Break até 7**, alternância automática de saque e aviso de troca de lado.
  - **Screen Wake Lock API**: mantém a tela acesa durante a partida na quadra.
- **Controle Remoto & Mãos Livres**:
  - **Smartwatch / Segundo Celular (`/remote.html`)**: pareamento por código de 4 dígitos ou link direto (`/remote.html?code=XXXX`), mantendo conexão entre partidas e exibindo placar e duplas em tempo real.
  - **Modo Headphone (MediaSession API)**: controle de pontos pelos botões físicos do fone Bluetooth + narração de placar em voz alta (PT-BR).
- **Rotação de Fila & Substituições**: vencedores permanecem em quadra, desempate justo no banco por tempo de espera e jogos jogados, fura-fila intencional, entrada de atrasados no meio da sessão e substituição em quadra.
- **Ranking, Estatísticas & Share Cards**: ranking **Hoje**, **Geral**, **Duplas**, **Histórico**, **Calendário de Sessões**, modal de **Head-to-Head + Parceiros** e geração de imagens para Story/Feed.
- **Resiliência Offline & Multi-Quadra**: cache local de jogadores/ranking/fontes PWA, fila automática de sincronização de partidas offline, seleção de **Quadras 1 a 4** (`?quadra=N`) e backup/restauração local.

## Configuração Local

1. Copie `.env.example` para `.env` e preencha suas credenciais do Supabase:

```bash
cp .env.example .env
```

```env
VITE_APP_VERSION=v4.2
VITE_SUPABASE_URL=https://SEU-PROJETO.supabase.co
VITE_SUPABASE_KEY=SUA_CHAVE_ANON_OU_PUBLISHABLE
```

2. Instale as dependências e inicie o servidor:

```bash
npm install
npm run dev
```

## Scripts Disponíveis

- `npm run dev` — servidor de desenvolvimento (acessível em `/` e `/remote.html`)
- `npm run build` — build de produção (inclui PWA e entrada `/remote.html`)
- `npm run lint` — verificação ESLint
- `npm test` — executa a suíte de testes automatizados (Vitest)

## Schema Supabase Esperado

Tabelas utilizadas no schema `public`:
- `players (id, name, created_at)`
- `ranking (player_name primary key, wins, games, updated_at)`
- `matches (id, winner_1, winner_2, loser_1, loser_2, sets_winner, sets_loser, played_at)`
- `live_match (id int primary key, state jsonb, updated_at)`

Uma migration SQL opcional de hardening (chave de idempotência `client_match_id`, índices e RPC atômica) está disponível em `supabase/migrations/001_optional_hardening.sql`.
