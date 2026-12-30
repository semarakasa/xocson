export interface MabarRoomPlayer {
  slotId: number;
  name: string;
  flagId: string;
  isHost: boolean;
}

export interface MabarRoomState {
  code: string;
  started: boolean;
  seed: number;
  config: Record<string, unknown>;
  players: MabarRoomPlayer[];
}

export type MabarListener = (msg: { type: string; [key: string]: unknown }) => void;

class MabarRoomClient {
  private ws: WebSocket | null = null;
  private listeners = new Set<MabarListener>();
  public connected = false;
  public slotId = 1;
  public room: MabarRoomState | null = null;

  public subscribe(fn: MabarListener): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private emit(msg: { type: string; [key: string]: unknown }) {
    for (const fn of this.listeners) {
      fn(msg);
    }
  }

  public connect(): Promise<void> {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      return Promise.resolve();
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      this.connected = false;
      const err = new Error('Mode offline aktif. Tidak perlu koneksi internet untuk bermain.');
      this.emit({ type: 'room_error', message: err.message });
      return Promise.reject(err);
    }
    return new Promise((resolve, reject) => {
      let settled = false;
      const finish = (fn: () => void) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        fn();
      };

      const proto = typeof window !== 'undefined' && window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const host = typeof window !== 'undefined' ? window.location.host : 'localhost:3000';
      let socket: WebSocket;
      try {
        socket = new WebSocket(`${proto}//${host}/ws`);
      } catch {
        this.connected = false;
        reject(new Error('Koneksi Mabar tidak tersedia di mode offline.'));
        return;
      }
      this.ws = socket;

      const timer = window.setTimeout(() => {
        if (socket.readyState !== WebSocket.OPEN) {
          try {
            socket.close();
          } catch {
            // ignore close error
          }
          finish(() => reject(new Error('Koneksi WebSocket timeout (mode offline aktif).')));
        }
      }, 3000);

      socket.onopen = () => {
        this.connected = true;
        this.emit({ type: 'ws_connected' });
        finish(() => resolve());
      };

      socket.onmessage = (ev) => {
        try {
          const data = JSON.parse(String(ev.data)) as { type: string; [k: string]: unknown };
          if (data.type === 'room_joined') {
            this.slotId = Number(data.slotId ?? 1);
            this.room = (data.room as MabarRoomState) ?? null;
          } else if (data.type === 'room_state' || data.type === 'game_start') {
            this.room = (data.room as MabarRoomState) ?? this.room;
          } else if (data.type === 'room_left') {
            this.room = null;
            this.slotId = 1;
          }
          this.emit(data);
        } catch {
          // ignore malformed packet
        }
      };

      socket.onerror = () => {
        this.connected = false;
        this.emit({ type: 'room_error', message: 'Gagal terhubung ke server Mabar.' });
        finish(() => reject(new Error('Gagal terhubung ke server Mabar.')));
      };

      socket.onclose = () => {
        this.connected = false;
        this.ws = null;
        this.emit({ type: 'ws_disconnected' });
      };
    });
  }

  public send(payload: Record<string, unknown>) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  public async createRoom(playerName: string, flagId: string, config: Record<string, unknown>) {
    await this.connect();
    this.send({ type: 'create_room', playerName, flagId, config });
  }

  public async joinRoom(code: string, playerName: string, flagId: string) {
    await this.connect();
    this.send({ type: 'join_room', code: code.trim().toUpperCase(), playerName, flagId });
  }

  public startGame(config: Record<string, unknown>) {
    this.send({ type: 'start_game', config });
  }

  public sendAction(action: { type: string; [k: string]: unknown }, simTime = 0) {
    if (!this.room || !this.connected) return;
    this.send({ type: 'game_action', action, simTime });
  }

  public leaveRoom() {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.send({ type: 'leave_room' });
    }
    this.room = null;
    this.slotId = 1;
  }
}

export const roomClient = new MabarRoomClient();
