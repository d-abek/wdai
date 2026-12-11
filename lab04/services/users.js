const { createService, DataTypes, loadPackage, issueToken } = require('./common');
const bcrypt = loadPackage('bcryptjs');

const { app, model: User, start } = createService('users', {
  email: { type: DataTypes.STRING, allowNull: false, unique: true },
  password: { type: DataTypes.STRING, allowNull: false },
});

app.post('/api/register', async (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      typeof password !== 'string' || !password || Buffer.byteLength(password) > 72) {
    return res.status(400).json({ error: 'Podaj poprawny e-mail i hasło do 72 bajtów.' });
  }
  const hash = await bcrypt.hash(password, 10);
  try {
    const user = await User.create({ email: email.trim().toLowerCase(), password: hash });
    res.status(201).json({ id: user.id });
  } catch (error) {
    if (error.name === 'SequelizeUniqueConstraintError') return res.sendStatus(409);
    throw error;
  }
});

app.post('/api/login', async (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string' || Buffer.byteLength(password) > 72) {
    return res.sendStatus(401);
  }
  const user = await User.findOne({ where: { email: email.trim().toLowerCase() } });
  if (!user || !(await bcrypt.compare(password, user.password))) return res.sendStatus(401);
  res.json({ userId: user.id, token: issueToken(user.id) });
});

start(3003);
