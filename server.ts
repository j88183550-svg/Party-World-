import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { WebSocketServer } from 'ws';
import { roomManager } from './server/rooms.ts';
import { gameStore } from './server/store.ts';
import type { AnimationState, IslandZone, MinigameId } from './src/shared/types.ts';

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws, req) => {
    const url = new URL(req.url || '/ws', `http://${req.headers.host || 'localhost'}`);
    const playerId = (url.searchParams.get('playerId') || `guest_${Date.now()}`).slice(0, 48);
    const initialRoom = url.searchParams.get('room') || 'PARTY1';

    roomManager.joinRoom(ws, playerId, initialRoom);

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as { type: string; payload?: Record<string, unknown> };
        const payload = msg.payload || {};

        switch (msg.type) {
          case 'move':
            roomManager.handleMove(playerId, {
              x: Number(payload.x),
              y: Number(payload.y),
              z: Number(payload.z),
              rotY: Number(payload.rotY),
              anim: (payload.anim as AnimationState) || 'idle',
              zone: (payload.zone as IslandZone) || 'plaza',
            });
            break;
          case 'chat':
            roomManager.handleChat(playerId, String(payload.text || ''));
            break;
          case 'join_room':
            roomManager.joinRoom(ws, playerId, String(payload.code || 'PARTY1'));
            break;
          case 'create_room':
            roomManager.createRoom(ws, playerId, {
              name: String(payload.name || 'Minha Sala'),
              isPublic: payload.isPublic !== false,
              maxPlayers: Number(payload.maxPlayers) || 12,
            });
            break;
          case 'kick_player':
            roomManager.handleKickPlayer(playerId, String(payload.targetId || ''));
            break;
          case 'send_invite':
            roomManager.handleSendInvite(playerId, String(payload.targetId || ''));
            break;
          case 'profile_updated':
            roomManager.handleProfileSync(playerId);
            break;
          case 'minigame_start':
            roomManager.startMinigame(playerId, payload.minigameId as MinigameId | 'random');
            break;
          case 'minigame_action':
            roomManager.handleMinigameAction(playerId, {
              action: payload.action as
                | 'finish_race'
                | 'checkpoint'
                | 'eliminated'
                | 'collect_treasure'
                | 'pass_bomb'
                | 'defuse_bomb'
                | 'pickup_block'
                | 'place_block',
              targetId: payload.targetId ? String(payload.targetId) : undefined,
              checkpointIndex:
                payload.checkpointIndex !== undefined ? Number(payload.checkpointIndex) : undefined,
            });
            break;
        }
      } catch (err) {
        console.error('WS message error:', err);
      }
    });

    ws.on('close', () => {
      roomManager.removePlayerFromCurrentRoom(playerId);
    });
  });

  // -------------------------------------------------------------------------
  // REST API
  // -------------------------------------------------------------------------

  app.get('/api/profile/:playerId', (req, res) => {
    const profile = gameStore.getOrCreateProfile(req.params.playerId, req.query.name as string | undefined);
    res.json({ profile });
  });

  app.post('/api/profile', (req, res) => {
    const { playerId, name, avatar } = req.body || {};
    if (!playerId) return res.status(400).json({ error: 'playerId obrigatório.' });
    const profile = gameStore.updateProfile(playerId, { name, avatar });
    roomManager.handleProfileSync(playerId);
    res.json({ profile });
  });

  app.post('/api/shop/buy', (req, res) => {
    const { playerId, itemId } = req.body || {};
    if (!playerId || !itemId) return res.status(400).json({ error: 'Dados incompletos.' });
    const result = gameStore.buyShopItem(playerId, itemId);
    if (result.ok) roomManager.handleProfileSync(playerId);
    res.json(result);
  });

  app.post('/api/fishing/catch', (req, res) => {
    const { playerId } = req.body || {};
    if (!playerId) return res.status(400).json({ error: 'playerId obrigatório.' });
    const result = gameStore.rollAndSaveFish(playerId);
    roomManager.handleProfileSync(playerId);
    res.json(result);
  });

  app.post('/api/secret/discover', (req, res) => {
    const { playerId, secretId } = req.body || {};
    if (!playerId || !secretId) return res.status(400).json({ error: 'Dados incompletos.' });
    const result = gameStore.discoverSecret(playerId, secretId);
    if (result.isNew) roomManager.handleProfileSync(playerId);
    res.json(result);
  });

  app.get('/api/paintings', (req, res) => {
    const playerId = req.query.playerId as string | undefined;
    res.json({ paintings: gameStore.getPaintings(playerId) });
  });

  app.post('/api/paintings', (req, res) => {
    const { playerId, title, dataUrl, shared } = req.body || {};
    if (!playerId || !dataUrl) return res.status(400).json({ error: 'Dados incompletos.' });
    const result = gameStore.savePainting(playerId, title, dataUrl, shared);
    if (result.ok && shared) {
      roomManager.broadcastGalleryUpdate();
    }
    const profile = gameStore.getOrCreateProfile(playerId);
    res.json({ ...result, profile });
  });

  app.post('/api/paintings/:id/like', (req, res) => {
    const updated = gameStore.likePainting(req.params.id);
    if (!updated) return res.status(404).json({ error: 'Pintura não encontrada.' });
    roomManager.broadcastGalleryUpdate();
    res.json({ painting: updated });
  });

  app.get('/api/rooms', (_req, res) => {
    res.json({ rooms: roomManager.getPublicRooms() });
  });

  app.get('/api/friends/:playerId', (req, res) => {
    const friends = gameStore.getFriendsDetails(req.params.playerId, roomManager.getOnlineMap());
    res.json({ friends });
  });

  app.post('/api/friends/add', (req, res) => {
    const { playerId, friendId } = req.body || {};
    if (!playerId || !friendId) return res.status(400).json({ error: 'Dados inválidos.' });
    const profile = gameStore.addFriend(playerId, friendId);
    const friends = gameStore.getFriendsDetails(playerId, roomManager.getOnlineMap());
    res.json({ profile, friends });
  });

  // Serve os arquivos reais do Blender (.py/.md) e Roblox Studio (.luau) existentes no workspace
  app.get('/api/studio-kit', (_req, res) => {
    const files: Array<{ path: string; category: 'blender' | 'roblox'; language: string; content: string }> = [];
    const collectDir = (dirRel: string, category: 'blender' | 'roblox') => {
      const fullDir = path.resolve(process.cwd(), dirRel);
      if (!fs.existsSync(fullDir)) return;
      const walk = (current: string) => {
        for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
          const full = path.join(current, entry.name);
          if (entry.isDirectory()) {
            walk(full);
          } else {
            const rel = path.relative(process.cwd(), full).replace(/\\/g, '/');
            const ext = path.extname(entry.name);
            files.push({
              path: rel,
              category,
              language: ext === '.py' ? 'python' : ext === '.luau' ? 'lua' : 'markdown',
              content: fs.readFileSync(full, 'utf-8'),
            });
          }
        }
      };
      walk(fullDir);
    };

    collectDir('blender-scripts', 'blender');
    collectDir('roblox-studio', 'roblox');
    res.json({ files });
  });

  // Vite dev middleware or production static serving
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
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

  const PORT = 3000;
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[Party World] Servidor multiplayer rodando em http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Falha ao iniciar servidor:', err);
  process.exit(1);
});
