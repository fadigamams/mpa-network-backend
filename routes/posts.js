const express = require('express');
const { pool } = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

const BANNED_PATTERNS = [
  /\bprenez?\b.{0,15}\b(mg|comprim|cachet)/i,
  /vend(s|re)\b.{0,20}(médicament|medicament)/i,
  /paracétamol|amoxicilline|ibuprofène/i
];

router.get('/', requireAuth, async (req, res) => {
  try{
    const result = await pool.query(`
      SELECT p.id, p.text, p.reported, p.created_at, u.name AS author
      FROM posts p JOIN users u ON u.id = p.author_id
      ORDER BY p.created_at DESC LIMIT 100
    `);
    res.json({ posts: result.rows });
  }catch(err){
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

router.post('/', requireAuth, async (req, res) => {
  const text = (req.body && req.body.text || '').trim();
  if(!text) return res.status(400).json({ error: 'Texte requis' });
  if(BANNED_PATTERNS.some(rx => rx.test(text))){
    return res.status(422).json({ error: 'Publication bloquée : conseils de médicaments/posologie interdits. Consultez un professionnel.' });
  }
  try{
    const result = await pool.query(
      'INSERT INTO posts (author_id, text) VALUES ($1,$2) RETURNING id, text, reported, created_at',
      [req.user.id, text]
    );
    res.json({ post: result.rows[0] });
  }catch(err){
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

router.post('/:id/report', requireAuth, async (req, res) => {
  try{
    await pool.query('UPDATE posts SET reported=TRUE WHERE id=$1', [req.params.id]);
    res.json({ ok: true });
  }catch(err){
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

module.exports = router;
