const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { pool } = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

function publicUser(u){
  return {
    id: u.id, phone: u.phone, name: u.name, role: u.role,
    profession: u.profession, specialite: u.specialite,
    etablissement: u.etablissement, ville: u.ville,
    verified: u.verified, statut: u.statut
  };
}

router.post('/register', async (req, res) => {
  const { phone, name, password, role, profession, specialite, etablissement, ville } = req.body || {};
  if(!phone || !name || !password || password.length < 6){
    return res.status(400).json({ error: 'Nom, téléphone et mot de passe (6+ caractères) requis' });
  }
  try{
    const existing = await pool.query('SELECT id FROM users WHERE phone=$1', [phone]);
    if(existing.rows.length) return res.status(409).json({ error: 'Un compte existe déjà avec ce numéro' });

    const hash = await bcrypt.hash(password, 10);
    const result = await pool.query(
      `INSERT INTO users (phone, name, password_hash, role, profession, specialite, etablissement, ville)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [phone, name, hash, role || 'patient', profession || null, specialite || null, etablissement || null, ville || 'Abidjan']
    );
    const user = result.rows[0];
    const token = jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '30d' });
    res.json({ token, user: publicUser(user) });
  }catch(err){
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur lors de l\'inscription' });
  }
});

router.post('/login', async (req, res) => {
  const { phone, password } = req.body || {};
  if(!phone || !password) return res.status(400).json({ error: 'Téléphone et mot de passe requis' });
  try{
    const result = await pool.query('SELECT * FROM users WHERE phone=$1', [phone]);
    const user = result.rows[0];
    if(!user) return res.status(401).json({ error: 'Aucun compte trouvé pour ce numéro' });
    const ok = await bcrypt.compare(password, user.password_hash);
    if(!ok) return res.status(401).json({ error: 'Mot de passe incorrect' });
    const token = jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '30d' });
    res.json({ token, user: publicUser(user) });
  }catch(err){
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur lors de la connexion' });
  }
});

router.get('/me', requireAuth, async (req, res) => {
  const result = await pool.query('SELECT * FROM users WHERE id=$1', [req.user.id]);
  if(!result.rows[0]) return res.status(404).json({ error: 'Utilisateur introuvable' });
  res.json({ user: publicUser(result.rows[0]) });
});

module.exports = router;
