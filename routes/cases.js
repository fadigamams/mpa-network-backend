const express = require('express');
const { pool } = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAuth, async (req, res) => {
  try{
    const cases = await pool.query(`
      SELECT c.id, c.specialite, c.agesexe, c.symptomes, c.question, c.created_at, u.name AS author
      FROM clinical_cases c JOIN users u ON u.id = c.author_id
      ORDER BY c.created_at DESC LIMIT 100
    `);
    const ids = cases.rows.map(c => c.id);
    let commentsByCase = {};
    if(ids.length){
      const comments = await pool.query(`
        SELECT cm.case_id, cm.text, cm.created_at, u.name AS author
        FROM case_comments cm JOIN users u ON u.id = cm.author_id
        WHERE cm.case_id = ANY($1) ORDER BY cm.created_at ASC
      `, [ids]);
      comments.rows.forEach(c => {
        (commentsByCase[c.case_id] = commentsByCase[c.case_id] || []).push({ author: c.author, text: c.text, time: c.created_at });
      });
    }
    res.json({ cases: cases.rows.map(c => ({ ...c, comments: commentsByCase[c.id] || [] })) });
  }catch(err){
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

router.post('/', requireAuth, async (req, res) => {
  const { specialite, agesexe, symptomes, question } = req.body || {};
  if(!specialite || !question) return res.status(400).json({ error: 'Spécialité et question requises' });
  try{
    const result = await pool.query(
      'INSERT INTO clinical_cases (author_id, specialite, agesexe, symptomes, question) VALUES ($1,$2,$3,$4,$5) RETURNING *',
      [req.user.id, specialite, agesexe || null, symptomes || null, question]
    );
    res.json({ case: result.rows[0] });
  }catch(err){
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

router.post('/:id/comments', requireAuth, async (req, res) => {
  const text = (req.body && req.body.text || '').trim();
  if(!text) return res.status(400).json({ error: 'Texte requis' });
  try{
    const result = await pool.query(
      'INSERT INTO case_comments (case_id, author_id, text) VALUES ($1,$2,$3) RETURNING *',
      [req.params.id, req.user.id, text]
    );
    res.json({ comment: result.rows[0] });
  }catch(err){
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

module.exports = router;
