const { createService, DataTypes, positiveInteger, requireToken } = require('./common');

const { app, model: Order, start } = createService('orders', {
  userId: { type: DataTypes.INTEGER, allowNull: false },
  bookId: { type: DataTypes.INTEGER, allowNull: false },
  quantity: { type: DataTypes.INTEGER, allowNull: false },
});

app.get('/api/orders/:userId', async (req, res) => {
  res.json(await Order.findAll({ where: { userId: req.params.userId } }));
});

app.post('/api/orders', requireToken, async (req, res) => {
  const { userId, bookId, quantity } = req.body || {};
  if (![userId, bookId, quantity].every(positiveInteger)) {
    return res.status(400).json({ error: 'userId, bookId i quantity muszą być dodatnimi liczbami całkowitymi.' });
  }
  if (userId !== req.userId) return res.sendStatus(403);

  try {
    const book = await fetch('http://127.0.0.1:3001/api/books/' + bookId, {
      signal: AbortSignal.timeout(3000),
    });
    await book.body.cancel();
    if (book.status === 404) return res.status(404).json({ error: 'Książka nie istnieje.' });
    if (!book.ok) return res.sendStatus(503);
  } catch {
    return res.sendStatus(503);
  }

  const order = await Order.create({ userId, bookId, quantity });
  res.status(201).json({ id: order.id });
});

app.patch('/api/orders/:orderId', requireToken, async (req, res) => {
  const { quantity } = req.body || {};
  if (!positiveInteger(quantity)) return res.sendStatus(400);
  const [updated] = await Order.update({ quantity }, {
    where: { id: req.params.orderId, userId: req.userId },
  });
  res.sendStatus(updated ? 204 : 404);
});

app.delete('/api/orders/:orderId', requireToken, async (req, res) => {
  const deleted = await Order.destroy({ where: { id: req.params.orderId, userId: req.userId } });
  res.sendStatus(deleted ? 204 : 404);
});

start(3002);
