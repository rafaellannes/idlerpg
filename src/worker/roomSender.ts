/**
 * Decide quando um quadro leva a sala inteira (mapa, paleta, semente): só quando a sala muda desde o último envio.
 * Quadro "forçado" (depois de um comando da interface) não reenvia a sala; antes reenviava, e a arena reconstruía
 * a sala, recriava os monstros e escurecia a tela a cada clique.
 */
export class RoomSender {
  private last = '';

  attach<F extends { roomKey: string; room: R | null }, R>(frame: F, view: () => R): F {
    if (frame.roomKey !== this.last) {
      frame.room = view();
      this.last = frame.roomKey;
    }
    return frame;
  }

  /** Jogo apagado ou recomeçado: o próximo quadro leva a sala de novo. */
  reset(): void {
    this.last = '';
  }
}
