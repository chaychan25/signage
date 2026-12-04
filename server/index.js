const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { v4: uuidv4 } = require('uuid');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
  },
});

const PORT = process.env.PORT || 3001;
const DATA_DIR = path.join(__dirname, 'data');
const UPLOAD_DIR = path.join(__dirname, 'uploads');
const DB_FILE = path.join(DATA_DIR, 'db.json');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(UPLOAD_DIR));

// Multer storage for media & floorplan images
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${Date.now()}-${uuidv4().slice(0, 8)}${ext}`);
  },
});
const upload = multer({ storage });

// Simple JSON DB helper
const defaultDb = {
  screens: [
    {
      id: 'screen-1',
      name: 'Main Lobby TV',
      orientation: 0,
      mode: 'playlist',
      playlistId: null,
      floorplanId: null,
      tickerText: 'ยินดีต้อนรับสู่ระบบ Digital Signage — รองรับ Wi-Fi / LAN / Internet และหมุนจออิสระ',
      online: false,
      lastSeen: null,
    },
  ],
  media: [],
  playlists: [
    {
      id: 'playlist-default',
      name: 'Default Playlist',
      items: [],
    },
  ],
  floorplans: [],
};

function readDb() {
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify(defaultDb, null, 2));
    return JSON.parse(JSON.stringify(defaultDb));
  }
  try {
    return JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));
  } catch {
    return JSON.parse(JSON.stringify(defaultDb));
  }
}

function writeDb(db) {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

function getScreenPayload(db, screenId) {
  const screen = db.screens.find((s) => s.id === screenId);
  if (!screen) return null;
  const playlist = db.playlists.find((p) => p.id === screen.playlistId) || null;
  const enrichedPlaylist = playlist
    ? {
        ...playlist,
        items: playlist.items
          .map((item) => ({
            ...item,
            media: db.media.find((m) => m.id === item.mediaId) || null,
          }))
          .filter((item) => item.media !== null),
      }
    : null;
  const floorplan = db.floorplans.find((f) => f.id === screen.floorplanId) || null;
  return {
    screen,
    playlist: enrichedPlaylist,
    floorplan,
  };
}

function broadcastScreenUpdate(db, screenId) {
  const payload = getScreenPayload(db, screenId);
  if (payload) {
    io.to(`screen:${screenId}`).emit('screen-config', payload);
  }
  io.to('admin').emit('state-updated', db);
}

function broadcastAllScreens(db) {
  db.screens.forEach((s) => {
    const payload = getScreenPayload(db, s.id);
    if (payload) {
      io.to(`screen:${s.id}`).emit('screen-config', payload);
    }
  });
  io.to('admin').emit('state-updated', db);
}

// --- API Routes ---

app.get('/api/state', (req, res) => {
  res.json(readDb());
});

app.get('/api/network-info', (req, res) => {
  const interfaces = os.networkInterfaces();
  const addresses = [];
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        addresses.push({ name, address: iface.address });
      }
    }
  }
  res.json({ port: PORT, addresses });
});

// Screens CRUD
app.post('/api/screens', (req, res) => {
  const db = readDb();
  const newScreen = {
    id: `screen-${uuidv4().slice(0, 6)}`,
    name: req.body.name || 'New Screen',
    orientation: Number(req.body.orientation) || 0,
    mode: req.body.mode || 'playlist',
    playlistId: req.body.playlistId || null,
    floorplanId: req.body.floorplanId || null,
    tickerText: req.body.tickerText || '',
    online: false,
    lastSeen: null,
  };
  db.screens.push(newScreen);
  writeDb(db);
  io.to('admin').emit('state-updated', db);
  res.json(newScreen);
});

app.put('/api/screens/:id', (req, res) => {
  const db = readDb();
  const idx = db.screens.findIndex((s) => s.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Screen not found' });
  db.screens[idx] = { ...db.screens[idx], ...req.body };
  writeDb(db);
  broadcastScreenUpdate(db, req.params.id);
  res.json(db.screens[idx]);
});

app.delete('/api/screens/:id', (req, res) => {
  const db = readDb();
  db.screens = db.screens.filter((s) => s.id !== req.params.id);
  writeDb(db);
  io.to('admin').emit('state-updated', db);
  res.json({ ok: true });
});

// Media Upload & Delete
app.post('/api/media', upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
  const db = readDb();
  const ext = path.extname(req.file.originalname).toLowerCase();
  const videoExts = ['.mp4', '.webm', '.ogg', '.mov', '.avi', '.mkv', '.wmv', '.flv', '.m4v', '.3gp', '.ts'];
  const isVideo = req.file.mimetype.startsWith('video/') || videoExts.includes(ext);
  const item = {
    id: `media-${uuidv4().slice(0, 8)}`,
    name: req.body.name || req.file.originalname,
    type: isVideo ? 'video' : 'image',
    url: `/uploads/${req.file.filename}`,
    createdAt: new Date().toISOString(),
  };
  db.media.push(item);
  writeDb(db);
  io.to('admin').emit('state-updated', db);
  res.json(item);
});

app.delete('/api/media/:id', (req, res) => {
  const db = readDb();
  const item = db.media.find((m) => m.id === req.params.id);
  if (item) {
    const filePath = path.join(__dirname, item.url);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  }
  db.media = db.media.filter((m) => m.id !== req.params.id);
  db.playlists.forEach((p) => {
    p.items = p.items.filter((i) => i.mediaId !== req.params.id);
  });
  writeDb(db);
  broadcastAllScreens(db);
  res.json({ ok: true });
});

// Playlists CRUD
app.post('/api/playlists', (req, res) => {
  const db = readDb();
  const playlist = {
    id: `playlist-${uuidv4().slice(0, 6)}`,
    name: req.body.name || 'New Playlist',
    items: req.body.items || [],
  };
  db.playlists.push(playlist);
  writeDb(db);
  io.to('admin').emit('state-updated', db);
  res.json(playlist);
});

app.put('/api/playlists/:id', (req, res) => {
  const db = readDb();
  const idx = db.playlists.findIndex((p) => p.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Playlist not found' });
  db.playlists[idx] = { ...db.playlists[idx], ...req.body };
  writeDb(db);
  broadcastAllScreens(db);
  res.json(db.playlists[idx]);
});

app.delete('/api/playlists/:id', (req, res) => {
  const db = readDb();
  db.playlists = db.playlists.filter((p) => p.id !== req.params.id);
  writeDb(db);
  broadcastAllScreens(db);
  res.json({ ok: true });
});

// Floorplans CRUD (ผังแต่ละจุด)
app.post('/api/floorplans', upload.single('image'), (req, res) => {
  const db = readDb();
  const floorplan = {
    id: `fp-${uuidv4().slice(0, 6)}`,
    name: req.body.name || 'New Floor Plan',
    imageUrl: req.file ? `/uploads/${req.file.filename}` : req.body.imageUrl || '',
    pins: [],
  };
  db.floorplans.push(floorplan);
  writeDb(db);
  io.to('admin').emit('state-updated', db);
  res.json(floorplan);
});

app.put('/api/floorplans/:id', (req, res) => {
  const db = readDb();
  const idx = db.floorplans.findIndex((f) => f.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Floorplan not found' });
  db.floorplans[idx] = { ...db.floorplans[idx], ...req.body };
  writeDb(db);
  broadcastAllScreens(db);
  res.json(db.floorplans[idx]);
});

app.delete('/api/floorplans/:id', (req, res) => {
  const db = readDb();
  db.floorplans = db.floorplans.filter((f) => f.id !== req.params.id);
  writeDb(db);
  broadcastAllScreens(db);
  res.json({ ok: true });
});

// Serve built client in production if it exists
const clientDist = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

// --- Socket.IO Real-time Sync ---
const socketToScreen = new Map();

io.on('connection', (socket) => {
  socket.on('admin-join', () => {
    socket.join('admin');
    socket.emit('state-updated', readDb());
  });

  socket.on('register-screen', ({ screenId }) => {
    if (!screenId) return;
    socket.join(`screen:${screenId}`);
    socketToScreen.set(socket.id, screenId);

    const db = readDb();
    let screen = db.screens.find((s) => s.id === screenId);
    if (!screen) {
      screen = {
        id: screenId,
        name: `Screen ${screenId}`,
        orientation: 0,
        mode: 'playlist',
        playlistId: db.playlists[0]?.id || null,
        floorplanId: null,
        tickerText: '',
        online: true,
        lastSeen: new Date().toISOString(),
      };
      db.screens.push(screen);
    } else {
      screen.online = true;
      screen.lastSeen = new Date().toISOString();
    }
    writeDb(db);

    const payload = getScreenPayload(db, screenId);
    socket.emit('screen-config', payload);
    io.to('admin').emit('state-updated', db);
  });

  socket.on('disconnect', () => {
    const screenId = socketToScreen.get(socket.id);
    if (screenId) {
      socketToScreen.delete(socket.id);
      const db = readDb();
      const screen = db.screens.find((s) => s.id === screenId);
      if (screen) {
        screen.online = false;
        screen.lastSeen = new Date().toISOString();
        writeDb(db);
        io.to('admin').emit('state-updated', db);
      }
    }
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`\n🚀 Signage Server running on port ${PORT}`);
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        console.log(`   LAN/Wi-Fi: http://${iface.address}:${PORT}`);
      }
    }
  }
});
