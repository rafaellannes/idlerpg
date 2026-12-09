# Decisões de implementação

Registro curto das decisões tomadas durante o código (o design de jogo está em `design.md`).
Formato: data — decisão — por quê.

- 2026-12-09 — Classe da Fase 1: **Guerreiro** (FOR, Fúria). — O herói "Exilado" usa lâmina; corpo a corpo é o
  mais legível para validar combate, Insígnias e IA.
- 2026-12-09 — Arte do protótipo **gerada por código** (templates pixel + contorno sel-out automático +
  iluminação em faixas com dithering), sem baixar packs LPC. — Mantém o download < 2 MB, sem pendência de
  licença; o render lê sprites por uma camada de atlas, então packs LPC/Mana Seed entram depois sem mudar a lógica.
- 2026-12-09 — Áudio da Fase 1 via **WebAudio sintetizado** (bipes por raridade/level up), sem howler. — Zero assets.
- 2026-12-09 — Carteira (ouro + materiais) e baú pertencem à **Era**, não ao personagem. — "Economia separada por
  temporada" + baú compartilhado.
- 2026-12-09 — Todo item (inclusive Encantado/Primoroso) tem 1–2 implícitos básicos; eles não contam no limite
  de 3/5 afixos. — Pendência #1 do design.
- 2026-12-09 — Escolha da Ruptura é uma **configuração permanente** ("ao encontrar: entrar/ignorar"), não um
  popup. — O jogador não está olhando; a escolha vale para todos os mapas até mudar.
- 2026-12-09 — Árvore da classe na Fase 1: 8 skills (ranks 1–10) + passivas; dados em `data/classes.json`.
  Meta de ~40 nós completa na Fase 2.
- 2026-12-09 — **Inventário cheio**: se o drop guardado for melhor que o equipado (ou valer mais que o pior item
  destravado), o pior item é vendido para abrir espaço; senão o drop é vendido. Tudo passa pela lixeira (desfazível).
  — Bug achado no simulador: com o inventário cheio, todo drop era vendido e o herói parava de evoluir.
  Bolsa de transbordo limitada + opções configuráveis ficaram no backlog (pedido do usuário).
- 2026-12-09 — Curvas de monstro = base × L^pot × cresc^L (vida, dano, XP). — Exponencial pura divergia do poder do
  herói (fácil cedo ou impossível tarde). Números em `monsters.json → scaling`.
- 2026-12-09 — **Avanço/recuo automático** (modo "advance"): zona nova logo após o 1º clear; conteúdo já visto só
  depois de 8 mapas seguidos sem morrer e com todos os checks passando; 2 mortes seguidas → recua um nível.
  — "Progresso sempre": o herói nunca fica preso morrendo enquanto o jogador está fora.
- 2026-12-09 — Herói sai de golpes marcados de chefe depois de 0,5 s de reação (se não estiver atacando).
  — "O herói se posiciona sozinho"; golpe marcado continua ignorando esquiva/bloqueio.
- 2026-12-09 — **Skills do Claude Code só no projeto** (`.claude/skills/`, nunca globais). Terceiros copiados sem
  alteração e só de fontes oficiais/mantenedores com licença: `pixijs` (PixiJS), `vite` e `vitest` (antfu),
  `javascript-testing-expert` (fast-check). Locais: `preact-ui`, `browser-platform`, `zod-v4`, `arpg-balance`.
  Origem, commit e motivos de recusa em `.claude/skills/SOURCES.md`. — Pedido do usuário; diretrizes técnicas §12.
- 2026-12-09 — **Trava de aba sem Web Locks**: posse no localStorage com pulsação (5 s); outra aba viva = aviso,
  não simula. Sem Web Locks e sem storage = não simula. — Diretrizes: nunca duas simulações do mesmo save.
- 2026-12-09 — **Save por evento**: comandos que mudam o save, mapa concluído e subida de nível pedem save; o worker
  agrupa e grava 2 s depois (além do autosave de 30 s e ao ocultar a aba). Falha de save vira mensagem própria
  (`saveFailed`) para a UI avisar. — Diretrizes §6.
- 2026-12-09 — **Registro de comandos** (últimos 100, com tick) + relatório de bug local (seed, tick, comandos, erros).
  Não vai para o save. — Reproduzir bugs com a simulação determinística.
- 2026-12-09 — **Plataformas futuras** (pedido do usuário): versão Windows e Steam depois; online com instâncias
  separadas por jogador, mercado e grupos (party) na Fase 3. Hoje isso só impõe: bundle estático com caminhos
  relativos, nada de CDN, recursos de plataforma (conquistas, nuvem) atrás de interfaces como o `EconomyService`,
  e simulação determinística por seed + comandos (base para validação no servidor). Party em tempo real exigirá
  revisar a arquitetura (instância hospedada no servidor ou no anfitrião) — decisão em aberto.
- 2026-12-09 — Vida efetiva pesa o **pior** elemento (50% pior + 50% média). — Faz "Equipar melhorias" corrigir o
  furo de resistência que mata, em vez de empilhar a resistência que já sobra.
