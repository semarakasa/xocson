import http from 'node:http';
import path from 'node:path';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';

interface RoomPlayer {
  slotId: number;
  name: string;
  flagId: string;
  isHost: boolean;
  ws: WebSocket;
}

interface RoomConfigPayload {
  mapId?: string;
  botCount?: number;
  difficulty?: string;
  crisisMode?: string;
  victoryMode?: string;
  seed?: number;
}

interface MabarRoom {
  code: string;
  hostSlot: number;
  started: boolean;
  seed: number;
  config: RoomConfigPayload;
  players: RoomPlayer[];
  createdAt: number;
}

const rooms = new Map<string, MabarRoom>();

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

function serializeRoom(room: MabarRoom) {
  return {
    code: room.code,
    started: room.started,
    seed: room.seed,
    config: room.config,
    players: room.players.map((p) => ({
      slotId: p.slotId,
      name: p.name,
      flagId: p.flagId,
      isHost: p.isHost,
    })),
  };
}

function broadcastRoom(room: MabarRoom, payload: Record<string, unknown>, exceptWs?: WebSocket) {
  const text = JSON.stringify(payload);
  for (const p of room.players) {
    if (p.ws !== exceptWs && p.ws.readyState === WebSocket.OPEN) {
      p.ws.send(text);
    }
  }
}

function removePlayerFromRoom(ws: WebSocket) {
  for (const [code, room] of rooms.entries()) {
    const idx = room.players.findIndex((p) => p.ws === ws);
    if (idx < 0) continue;
    const leaving = room.players[idx];
    room.players.splice(idx, 1);
    if (room.players.length === 0) {
      rooms.delete(code);
      return;
    }
    if (leaving.isHost && room.players.length > 0) {
      room.players[0].isHost = true;
      room.hostSlot = room.players[0].slotId;
    }
    broadcastRoom(room, {
      type: 'room_state',
      room: serializeRoom(room),
      notice: `${leaving.name} keluar dari room.`,
    });
    return;
  }
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, activeRooms: rooms.size });
  });

  app.get('/api/rooms', (_req, res) => {
    const list = Array.from(rooms.values())
      .filter((r) => !r.started && r.players.length < 8)
      .slice(0, 12)
      .map((r) => ({
        code: r.code,
        playerCount: r.players.length,
        mapId: r.config.mapId ?? 'world',
        difficulty: r.config.difficulty ?? 'sulit',
      }));
    res.json({ rooms: list });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws: WebSocket) => {
    let currentRoomCode: string | null = null;
    let currentSlotId = 1;

    const send = (data: Record<string, unknown>) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(data));
      }
    };

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(String(raw)) as { type?: string; [k: string]: unknown };
        if (!msg || !msg.type) return;

        if (msg.type === 'create_room') {
          removePlayerFromRoom(ws);
          const code = generateRoomCode();
          const seed = typeof msg.seed === 'number' ? msg.seed : Math.floor(Math.random() * 900_000) + 1000;
          const player: RoomPlayer = {
            slotId: 1,
            name: String(msg.playerName ?? 'Panglima Host').slice(0, 24) || 'Panglima Host',
            flagId: String(msg.flagId ?? 'garuda'),
            isHost: true,
            ws,
          };
          const room: MabarRoom = {
            code,
            hostSlot: 1,
            started: false,
            seed,
            config: (msg.config as RoomConfigPayload) ?? {},
            players: [player],
            createdAt: Date.now(),
          };
          rooms.set(code, room);
          currentRoomCode = code;
          currentSlotId = 1;
          send({ type: 'room_joined', slotId: 1, room: serializeRoom(room) });
          return;
        }

        if (msg.type === 'join_room') {
          const code = String(msg.code ?? '').trim().toUpperCase();
          const room = rooms.get(code);
          if (!room) {
            send({ type: 'room_error', message: `Room ${code || '?'} tidak ditemukan.` });
            return;
          }
          if (room.started) {
            send({ type: 'room_error', message: `Pertandingan di room ${code} sudah berjalan.` });
            return;
          }
          if (room.players.length >= 8) {
            send({ type: 'room_error', message: `Room ${code} sudah penuh (maks 8 pemain).` });
            return;
          }
          removePlayerFromRoom(ws);
          const usedSlots = new Set(room.players.map((p) => p.slotId));
          let nextSlot = 1;
          while (usedSlots.has(nextSlot) && nextSlot <= 8) nextSlot++;
          const player: RoomPlayer = {
            slotId: nextSlot,
            name: String(msg.playerName ?? `Pemain ${nextSlot}`).slice(0, 24) || `Pemain ${nextSlot}`,
            flagId: String(msg.flagId ?? 'indonesia'),
            isHost: false,
            ws,
          };
          room.players.push(player);
          currentRoomCode = code;
          currentSlotId = nextSlot;
          send({ type: 'room_joined', slotId: nextSlot, room: serializeRoom(room) });
          broadcastRoom(room, {
            type: 'room_state',
            room: serializeRoom(room),
            notice: `${player.name} bergabung ke room!`,
          });
          return;
        }

        if (msg.type === 'leave_room') {
          removePlayerFromRoom(ws);
          currentRoomCode = null;
          send({ type: 'room_left' });
          return;
        }

        if (!currentRoomCode) return;
        const room = rooms.get(currentRoomCode);
        if (!room) return;

        if (msg.type === 'update_config') {
          const sender = room.players.find((p) => p.ws === ws);
          if (sender?.isHost && msg.config && typeof msg.config === 'object') {
            room.config = { ...room.config, ...(msg.config as RoomConfigPayload) };
            broadcastRoom(room, { type: 'room_state', room: serializeRoom(room) });
          }
          return;
        }

        if (msg.type === 'start_game') {
          const sender = room.players.find((p) => p.ws === ws);
          if (!sender?.isHost) return;
          room.started = true;
          if (msg.config && typeof msg.config === 'object') {
            room.config = { ...room.config, ...(msg.config as RoomConfigPayload) };
          }
          broadcastRoom(room, {
            type: 'game_start',
            seed: room.seed,
            room: serializeRoom(room),
          });
          return;
        }

        if (msg.type === 'game_action') {
          broadcastRoom(
            room,
            {
              type: 'game_action',
              nationId: currentSlotId,
              action: msg.action,
              simTime: msg.simTime,
            },
            ws
          );
          return;
        }

        if (msg.type === 'chat') {
          const sender = room.players.find((p) => p.ws === ws);
          if (!sender) return;
          const text = String(msg.text ?? '').trim().slice(0, 140);
          if (!text) return;
          broadcastRoom(room, {
            type: 'chat',
            from: sender.name,
            slotId: sender.slotId,
            text,
          });
        }
      } catch {
        // Ignore malformed packets gracefully
      }
    });

    ws.on('close', () => {
      removePlayerFromRoom(ws);
    });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  server.listen(port, '0.0.0.0', () => {
    console.log(`Xocson 2D server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
