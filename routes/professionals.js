const express = require('express');
const { pool } = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// Liste / recherche des professionnels vérifiés ou non (visible par tous les comptes connectés)
router.get('/', requireAuth, async (req, res) => {
  const { q, specialite } = req.query;
  let sql = `SELECT id, name, profession, specialite, etablissement, ville, verified, statut
             FROM users WHERE role IN ('pro','admin') `;
  const params = [];
  if(specialite && specialite !== 'Tous'){
    params.push(specialite);
    sql += ` AND specialite = $${params.length}`;
  }
  if(q){
    params.push('%' + q.toLowerCase() + '%');
    sql += ` AND (LOWER(name) LIKE $${params.length} OR LOWER(specialite) LIKE $${params.length} OR LOWER(ville) LIKE $${params.length} OR LOWER(etablissement) LIKE $${params.length})`;
  }
  sql += ' ORDER BY verified DESC, name ASC';
  try{
    const result = await pool.query(sql, params);
    res.json({ professionals: result.rows });
  }catch(err){
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// Réservé admin : valider un professionnel
router.post('/:id/verify', requireAuth, async (req, res) => {
  if(req.user.role !== 'admin') return res.status(403).json({ error: 'Réservé à l\'administration' });
  try{
    await pool.query('UPDATE users SET verified=TRUE WHERE id=$1', [req.params.id]);
    await pool.query('INSERT INTO audit_logs (user_id, action, details) VALUES ($1,$2,$3)',
      [req.user.id, 'verify_professional', JSON.stringify({ target: req.params.id })]);
    res.json({ ok: true });
  }catch(err){
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

module.exports = router;
