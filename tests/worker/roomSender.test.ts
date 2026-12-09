import { describe, expect, it } from 'vitest';
import { RoomSender } from '../../src/worker/roomSender';

describe('RoomSender', () => {
  it('deve mandar a sala no primeiro quadro', () => {
    // Arrange
    const rooms = new RoomSender();

    // Act
    const f = rooms.attach(frame('1:0'), () => 'sala 0');

    // Assert
    expect(f.room).toBe('sala 0');
  });

  it('não deve reenviar a mesma sala (cada comando da interface fazia a arena reconstruir a sala e piscar)', () => {
    // Arrange
    const rooms = new RoomSender();
    rooms.attach(frame('1:0'), () => 'sala 0');

    // Act: quadro forçado depois de um comando, ainda na mesma sala
    const f = rooms.attach(frame('1:0'), () => 'sala 0');

    // Assert
    expect(f.room).toBeNull();
  });

  it('deve mandar a sala nova quando o herói troca de sala', () => {
    // Arrange
    const rooms = new RoomSender();
    rooms.attach(frame('1:0'), () => 'sala 0');

    // Act
    const f = rooms.attach(frame('1:1'), () => 'sala 1');

    // Assert
    expect(f.room).toBe('sala 1');
  });

  it('deve mandar a sala de novo depois de reiniciar (jogo apagado)', () => {
    // Arrange
    const rooms = new RoomSender();
    rooms.attach(frame('1:0'), () => 'sala 0');
    rooms.reset();

    // Act
    const f = rooms.attach(frame('1:0'), () => 'sala 0');

    // Assert
    expect(f.room).toBe('sala 0');
  });
});

// Helpers

function frame(roomKey: string): { roomKey: string; room: string | null } {
  return { roomKey, room: null };
}
