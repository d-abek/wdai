const path = require('node:path');
const { createRequire } = require('node:module');

const loadPackage = createRequire(path.join(__dirname, '..', '.venv', 'package.json'));
const express = loadPackage('express');
const { Sequelize, DataTypes } = loadPackage('sequelize');
const jwt = loadPackage('jsonwebtoken');

const jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret) throw new Error('Ustaw JWT_SECRET jednakowo dla wszystkich trzech serwisów.');

function createService(table, fields) {
  const db = new Sequelize({ dialect: 'sqlite', storage: table + '.sqlite', logging: false });
  const model = db.define(table, fields, { tableName: table, timestamps: false });
  const app = express();
  app.use(express.json());
  async function start(port) {
    await db.sync();
    app.listen(port, '127.0.0.1', () => console.log(table + ' nasłuchuje na porcie ' + port));
  }
  return { app, model, start };
}

function issueToken(userId) {
  return jwt.sign({}, jwtSecret, { subject: String(userId), expiresIn: '1h', algorithm: 'HS256' });
}

function requireToken(req, res, next) {
  const match = /^Bearer (\S+)$/i.exec(req.get('Authorization') || '');
  if (match) {
    try {
      const payload = jwt.verify(match[1], jwtSecret, { algorithms: ['HS256'] });
      req.userId = Number(payload.sub);
    } catch {
      return res.sendStatus(401);
    }
    if (positiveInteger(req.userId)) return next();
  }
  return res.sendStatus(401);
}

function positiveInteger(value) {
  return Number.isSafeInteger(value) && value > 0;
}

module.exports = { createService, DataTypes, loadPackage, issueToken, requireToken, positiveInteger };
