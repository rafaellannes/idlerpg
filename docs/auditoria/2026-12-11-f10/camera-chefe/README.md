# Câmera da sala do chefe no celular em pé (F10, 2026-12-11)

`comparar-covil-360-375.png`, da esquerda para a direita: 360×780 antes e depois, 375×812 antes e depois (chefe do
Covil, kit novo da F8, vitrine `tests/browser/layout.test.tsx`, "arena no celular em pé").

- Antes: a câmera segue só a heroína; o Arauto fica a 157 de 180 px lógicos em 360 (colado na borda direita).
- Depois: a câmera olha para o meio dos dois (`panFocus`), presa à sala; os dois ficam a pelo menos 28 px lógicos da
  borda. Se estiverem longe demais para caberem, a heroína fica à vista e o chefe entra quando ela se aproxima.
- Enquanto o Arauto cai, a câmera fica com ele até a morte acabar.

A captura da arena em pé que mostrava o chão xadrez rosa do Covil foi tirada antes do rebase sobre o kit novo
(ba8ba6b). `../arena-retrato/comparar-360.png` foi refeita: os "depois" já têm o kit novo; o "antes" do Covil continua
com o kit antigo, porque é de antes da arena em pé e do kit.
