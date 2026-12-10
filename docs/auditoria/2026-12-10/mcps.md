# MCPs que ajudariam o projeto (2026-12-10)

Pedido do usuário depois da análise de skills. Fontes: o catálogo de conectores do Claude (busca por GitHub/CI,
desempenho/navegador, documentação/erros, áudio/imagem/design), a configuração local (`~/.claude.json`: só o `pixellab`
está ligado a este projeto; nenhum `.mcp.json` no repositório) e busca na web para servidores locais.

## Instalado (2026-12-10, pedido do usuário: "sim, adiciona o chrome devtools")

**Chrome DevTools MCP**, versão 1.16.0, escopo local (`~/.claude.json`, projeto `C:/Users/Rafael/Projetos/idlerpg`;
as sessões nas worktrees também enxergam). Não vai para o git: em outra máquina, rodar na raiz do projeto:

```powershell
claude mcp add --scope local chrome-devtools -- cmd /c npx -y chrome-devtools-mcp@1.16.0 --no-usage-statistics --performanceCrux=false --memoryDebugging=true --isolated
```

- `cmd /c npx`: no Windows o Claude Code precisa do `cmd /c` para rodar `npx`.
- `@1.16.0`: versão fixa (o README do pacote usa `@latest`); atualizar junto com a skill `memory-leak-debugging`.
- `--no-usage-statistics`: a estatística de uso vem ligada por padrão.
- `--performanceCrux=false`: por padrão o servidor manda as URLs dos traces de desempenho para a API CrUX do Google.
- `--memoryDebugging=true`: liga as ferramentas de heap (`take_heapsnapshot`, `compare_heapsnapshots`, retenções).
- `--isolated`: perfil temporário do Chrome, apagado ao fechar; cada medição começa sem save antigo no IndexedDB.
  Abre o Chrome com janela (sem `--headless`), o que também permite medir a aba em segundo plano (RNF-09).

Conferido com `claude mcp get chrome-devtools`: conectado. As ferramentas só aparecem numa sessão nova do Claude Code.
Para remover: `claude mcp remove chrome-devtools -s local`.

## Já conectados e pouco usados

| MCP | O que já dá e o projeto não usa | Observação |
| --- | --- | --- |
| **PixelLab** (conectado ao projeto) | `create_sound_effect` (efeito por descrição, WAV) e `create_music` / `make_music_loop` (trilha por bioma, em loop). O jogo hoje só tem bipes sintetizados (`src/audio/sfx.ts`), e a SPEC pede "efeitos curtos + 1 música por bioma, carregados sob demanda" | Exige assinatura **Tier 2** ou crédito avulso (efeito: 1 geração até 1,6 s, ~US$ 0,0027/s em crédito; música: 10 gerações ou US$ 0,08 por duas versões). O projeto está no Tier 1 (`docs/arte.md`). Também tem `vfx_workbench` (efeitos animados em pixel) e `pixelart_workbench` (edição de pixel grátis), úteis para os efeitos do plano de juice |
| **Navegador do app** (`Claude_Browser`) e **Claude in Chrome** | Revisão visual e jogar o jogo no `npm run dev` | Para medir aba em segundo plano (RNF-09) é preciso navegador com janela: o do app serve |
| **Artifacts** | Publicar o relatório de auditoria ou o mock como página privada para compartilhar | Opcional |

## Recomendados (não instalados)

| MCP | Origem e licença | Para quê aqui | Como e cuidados | Prioridade |
| --- | --- | --- | --- | --- |
| **Chrome DevTools MCP** | Google, [ChromeDevTools/chrome-devtools-mcp](https://github.com/ChromeDevTools/chrome-devtools-mcp), Apache-2.0; servidor local por `npx` | Trace de desempenho, instantâneo de heap e comparação em sessão longa de idle (RNF-03/04), com a skill `memory-leak-debugging` | Ver "Instalado" acima | **Instalado** |
| **Context7** | Catálogo de conectores (remoto, `mcp.context7.com`) | Documentação atual de PixiJS 8, Vite 8, Vitest 5, Preact 11 e zod 4 quando as versões andarem; complementa as skills, que são fotos de uma data | Conector do Claude; não precisa de nada no repositório | Média |
| **Playwright MCP** | Microsoft, `@playwright/mcp`, Apache-2.0 (local) | Gerar e consertar testes de ponta a ponta pela árvore de acessibilidade | Só faz sentido junto com `@playwright/test` e os agentes de teste do Playwright (decisão W3.9); o navegador do app já cobre a navegação manual | Baixa, depois do E2E |
| **ComfyUI (oficial)** | Comfy-Org, [comfy-mcp](https://github.com/Comfy-Org/comfy-mcp) (prova de conceito); alternativa da comunidade: artokun/comfyui-mcp (MIT) | Gerar no FLUX local sem passar pelos scripts `scripts/art/comfy-gen.mjs` e `batch.mjs` | **Não instalar dentro do venv do ComfyUI**: `docs/arte.md` proíbe atualizar o torch (2.14.1+cu126 é o último para a GTX 1080 Ti) e o `pip install` pode puxar dependências; os scripts atuais já funcionam | Baixa |
| **Aseprite MCP** | Comunidade (diivi/aseprite-mcp MIT, willibrandon/aseprite-mcp MIT; nenhum oficial) | Editar e animar sprites no Aseprite por comando | Precisa do Aseprite instalado e licenciado; o fluxo atual não usa Aseprite (PixelLab + scripts) | Baixa |

## Não recomendados agora

- **GitHub MCP**: o repositório tem remoto no GitHub (`origin`) e o CLI `gh` cobre PR, issues e CI sem servidor novo.
- **CircleCI, Datadog, New Relic**: o CI é GitHub Actions e não há backend nem telemetria online.
- **Sentry**: sem servidor e sem envio de erros (o jogo guarda o log local); entra se a Fase 3 trouxer telemetria, com LGPD.
- **Figma, Adobe, geradores de site**: o design do jogo não passa por eles.
- Servidores de "pixel art" e "game assets" de autores sem verificação: a mesma regra das skills (origem e licença verificáveis).
