# Esqueleto: Insígnias (Skills) e prateleira do Mercador

Pedido do usuário: "Faça uma analise no esquema de insígnias, tá meio confuso ainda", "Adicionar efeito nas insígnias também".
Proposta aprovada ("Aprovo tudo"): `docs/analise-insignias-2026-12-11.md`. Montar: `node docs/auditoria/2026-12-10-ui/montar-prototipo.cjs prototipo-insignias insignias.html`.

O que o esqueleto mostra (dados fictícios):
- **Barra**: as 4 skills equipadas, com os encaixes cheios em losango. Pele de Ferro (aura) diz "Auras não recebem Insígnias".
- **Encaixes**: 2 por skill, com a gema na forma da família. Embaixo, "Na arena" diz o que cada Insígnia encaixada muda na tela. Ao encaixar, a gema pulsa (o brilho de runas do 1º golpe é da F3b, na arena).
- **Sacola por família**: Força (losango violeta), Elemento (círculo na cor do elemento) e Gatilho (estrela em brasa), cada uma com uma linha do que faz. A gema que não cabe fica apagada, com o motivo em palavras. O "▲" leva o ícone do que sobe: alvo, limpeza, defesa.
- **Carta fixa** (no celular, folha que sobe ao tocar, com Fechar): descrição, a dependência (Fagulha: "Redemoinho choca 0%", que vira 10% com o Trovão), a prévia em três barras, "Na arena" e o botão com o nome da ação.
- **Elemento**: pôr um segundo elemento pede confirmação ("Trocar a Insígnia do Trovão pela Insígnia da Brasa?").
- **Mercador → Prateleira**: 3 ofertas por rodada (escolhe 1; novas em N mapas), com família, preço e "Cabe em: …" das skills da barra. Embaixo, a troca 3 iguais → 1 à escolha.

Para a tela de verdade (F10, F10b): tudo que é regra, motivo, dependência e prévia vem pronto do worker (F13); o esqueleto só simula.
