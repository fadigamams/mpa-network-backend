require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { pool } = require('./db');

async function migrate(){
  const sql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  try{
    await pool.query(sql);
    console.log('✓ Schéma appliqué avec succès.');
  }catch(err){
    console.error('✗ Échec de la migration :', err.message);
    process.exitCode = 1;
  }finally{
    await pool.end();
  }
}

migrate();
