# Publicar no GitHub Pages

Endereço final: **https://rafaellannes.github.io/idlerpg/**. O workflow `.github/workflows/pages.yml` monta o jogo e
publica a cada push no `master`. Nada foi enviado ainda: os passos abaixo são seus.

## Antes de enviar: repositório público ou privado

- **Plano gratuito:** o Pages só funciona com repositório **público**. Para repositório privado é preciso GitHub Pro (ou
  outro plano pago).
- **O site publicado é público nos dois casos.** O privado esconde o código, não o jogo.
- **Se o repositório for público, vai junto, além do código:**
  - o histórico inteiro do `master`, com o seu e-mail em cada commit;
  - `docs/` (design, decisões, auditorias com capturas; os jogos de referência são citados pelo nome);
  - `CLAUDE.md` e `.claude/` (skills, inclusive as de terceiros listadas em `.claude/skills/SOURCES.md`);
  - caminhos da sua máquina (`C:\Users\...`) em alguns documentos e scripts.
- **Não há arquivo `LICENSE`:** sem ele, outras pessoas podem ver o código, mas não têm permissão de uso.

Conferido em 2026-12-13: nenhum arquivo acima de 50 MB (o maior tem 2,3 MB; o GitHub recusa acima de 100 MB), nenhum
`.env`, `pixellabtoken.json` ou valor com cara de chave em nenhum commit, e `art/raw/` e `art/licensed/` nunca entraram no
histórico.

## Passo a passo

1. No repositório `rafaellannes/idlerpg`, em **Settings → General**, escolha a visibilidade.
2. Em **Settings → Pages → Build and deployment → Source**, escolha **GitHub Actions**.
3. Na pasta principal do projeto, com o `master` já integrado, envie **só o master**:

```powershell
git push -u origin master
```

   Não use `--all` nem `--mirror`: eles mandariam todos os branches de trabalho.
   Se o GitHub recusar o push por expor o e-mail, é a opção **Settings → Emails → Block command line pushes that expose
   my email** da sua conta.
4. Na aba **Actions**, espere o workflow **Pages** ficar verde (poucos minutos). O **CI** roda ao lado, com os testes.
5. Abra https://rafaellannes.github.io/idlerpg/ e crie um herói.

Se o passo 2 não estiver disponível com o repositório vazio, faça o push primeiro, ligue a fonte "GitHub Actions" e rode
o workflow de novo em **Actions → Pages → Run workflow**.

## Depois de publicado

- **Atualizar:** todo push no `master` republica.
- **Save:** fica no navegador de quem joga (IndexedDB), por endereço. O save do `localhost` não passa para o site.
- **App instalado (PWA):** dá para instalar, mas não há service worker, então **não funciona sem internet**.

## Conferir o build no subcaminho antes de enviar

```powershell
npm run build
```

```powershell
npx tsx scripts/playtest/subcaminho.ts
```

Serve o `dist/` só em `/idlerpg/` e confere arena, worker, fontes, arte em segundo plano e o save depois de recarregar,
sem nenhum 404. Depois abre o roadmap em `/idlerpg/roadmap/` em 1440, 1024, 768 e 360 px (`--roadmap` roda só essa
parte; `ROADMAP_SHOTS=<pasta>` diz onde salvar as capturas).

## Roadmap

https://rafaellannes.github.io/idlerpg/roadmap/ é uma página estática em `public/roadmap/index.html`, publicada junto
com o jogo (o Vite copia `public/` para `dist/`). É HTML e CSS à mão, sem script. As fontes e a arte ficam copiadas
dentro da pasta, porque os arquivos do build do jogo mudam de nome a cada build; `tests/scripts/roadmap.test.ts` avisa
quando uma cópia fica diferente da original em `src/assets`. Para mudar uma etapa, edite o HTML: o mesmo teste confere
que o texto não tem datas, nomes de outros jogos nem nada interno do projeto.

## Ainda não verificado

O build nunca rodou em Linux (não há como na máquina atual sem instalar coisas). Os nomes de arquivo batem em maiúsculas
e o `package-lock.json` traz os pacotes de Linux, mas a primeira execução em **Actions** é a prova.
