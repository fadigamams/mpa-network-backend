const express = require('express');
const { pool } = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// Liste des conversations de l'utilisateur connecté, avec dernier message
router.get('/', requireAuth, async (req, res) => {
  try{
    const result = await pool.query(`
      SELECT c.id, c.updated_at,
        CASE WHEN c.user_a = $1 THEN c.user_b ELSE c.user_a END AS with_id,
        u.name AS with_name,
        (SELECT text FROM messages m WHERE m.conversation_id = c.id ORDER BY m.created_at DESC LIMIT 1) AS last_text,
        (SELECT created_at FROM messages m WHERE m.conversation_id = c.id ORDER BY m.created_at DESC LIMIT 1) AS last_time
      FROM conversations c
      JOIN users u ON u.id = CASE WHEN c.user_a = $1 THEN c.user_b ELSE c.user_a END
      WHERE c.user_a = $1 OR c.user_b = $1
      ORDER BY c.updated_at DESC
    `, [req.user.id]);
    res.json({ conversations: result.rows });
  }catch(err){
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// Crée (ou récupère) une conversation avec un autre utilisateur
router.post('/with/:userId', requireAuth, async (req, res) => {
  const otherId = parseInt(req.params.userId, 10);
  if(otherId === req.user.id) return res.status(400).json({ error: 'Impossible de démarrer une conversation avec soi-même' });
  try{
    const a = Math.min(req.user.id, otherId);
    const b = Math.max(req.user.id, otherId);
    let result = await pool.query('SELECT * FROM conversations WHERE user_a=$1 AND user_b=$2', [a, b]);
    if(!result.rows.length){
      result = await pool.query('INSERT INTO conversations (user_a, user_b) VALUES ($1,$2) RETURNING *', [a, b]);
    }
    res.json({ conversation: result.rows[0] });
  }catch(err){
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// Messages d'une conversation (avec vérification d'appartenance)
router.get('/:id/messages', requireAuth, async (req, res) => {
  try{
    const conv = await pool.query('SELECT * FROM conversations WHERE id=$1', [req.params.id]);
    if(!conv.rows.length) return res.status(404).json({ error: 'Conversation introuvable' });
    if(conv.rows[0].user_a !== req.user.id && conv.rows[0].user_b !== req.user.id){
      return res.status(403).json({ error: 'Accès non autorisé à cette conversation' });
    }
    const messages = await pool.query(
      'SELECT id, sender_id, text, created_at FROM messages WHERE conversation_id=$1 ORDER BY created_at ASC',
      [req.params.id]
    );
    res.json({ messages: messages.rows });
  }catch(err){
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

module.exports = router;
