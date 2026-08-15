require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const { Server } = require('socket.io');
const { pool } = require('./db');

const authRoutes = require('./routes/auth');
const professionalsRoutes = require('./routes/professionals');
const conversationsRoutes = require('./routes/conversations');
const postsRoutes = require('./routes/posts');
const casesRoutes = require('./routes/cases');
const bloodRoutes = require('./routes/blood');

const app = express();
app.use(cors({ origin: process.env.CORS_ORIGIN || '*' }));
app.use(express.json());

app.get('/', (req, res) => res.json({ ok: true, service: 'MediPassAfrica — Réseau médical API' }));
app.get('/health', (req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));

app.use('/api/auth', authRoutes);
app.use('/api/professionals', professionalsRoutes);
app.use('/api/conversations', conversationsRoutes);
app.use('/api/posts', postsRoutes);
app.use('/api/cases', casesRoutes);
app.use('/api/blood', bloodRoutes);

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: process.env.CORS_ORIGIN || '*' } });

// Authentification du socket via le token JWT envoyé à la connexion
io.use((socket, next) => {
  try{
    const token = socket.handshake.auth && socket.handshake.auth.token;
    if(!token) return next(new Error('Non authentifié'));
    socket.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  }catch(e){
    next(new Error('Session invalide'));
  }
});

io.on('connection', (socket) => {
  // Chaque utilisateur rejoint sa propre "room" personnelle pour recevoir ses messages
  socket.join('user:' + socket.user.id);

  socket.on('send_message', async ({ conversationId, text }) => {
    if(!text || !text.trim()) return;
    try{
      const conv = await pool.query('SELECT * FROM conversations WHERE id=$1', [conversationId]);
      if(!conv.rows.length) return;
      const c = conv.rows[0];
      if(c.user_a !== socket.user.id && c.user_b !== socket.user.id) return; // pas autorisé

      const result = await pool.query(
        'INSERT INTO messages (conversation_id, sender_id, text) VALUES ($1,$2,$3) RETURNING *',
        [conversationId, socket.user.id, text.trim()]
      );
      await pool.query('UPDATE conversations SET updated_at = now() WHERE id=$1', [conversationId]);

      const message = result.rows[0];
      const otherId = c.user_a === socket.user.id ? c.user_b : c.user_a;

      io.to('user:' + socket.user.id).to('user:' + otherId).emit('new_message', {
        conversationId, message
      });
    }catch(err){
      console.error('Erreur send_message :', err.message);
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log('MediPassAfrica Réseau médical API en écoute sur le port ' + PORT));
