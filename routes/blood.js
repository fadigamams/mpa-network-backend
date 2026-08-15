const express = require('express');
const { pool } = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAuth, async (req, res) => {
  try{
    const result = await pool.query('SELECT * FROM blood_inventory ORDER BY updated_at DESC LIMIT 200');
    res.json({ entries: result.rows });
  }catch(err){
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

router.post('/', requireAuth, async (req, res) => {
  const { groupe, statut, etablissement, ville } = req.body || {};
  if(!groupe || !statut || !etablissement || !ville){
    return res.status(400).json({ error: 'Groupe, statut, établissement et ville requis' });
  }
  try{
    const result = await pool.query(
      'INSERT INTO blood_inventory (groupe, statut, etablissement, ville, reported_by) VALUES ($1,$2,$3,$4,$5) RETURNING *',
      [groupe.toUpperCase(), statut, etablissement, ville, req.user.id]
    );
    res.json({ entry: result.rows[0] });
  }catch(err){
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

module.exports = router;
