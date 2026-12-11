const { createService, DataTypes, requireToken } = require('./common');

const { app, model: Book, start } = createService('books', {
  title: { type: DataTypes.STRING, allowNull: false },
  author: { type: DataTypes.STRING, allowNull: false },
  year: { type: DataTypes.INTEGER, allowNull: false },
});

app.get('/api/books', async (req, res) => {
  res.json(await Book.findAll());
});

app.get('/api/books/:bookId', async (req, res) => {
  const book = await Book.findByPk(req.params.bookId);
  if (!book) return res.sendStatus(404);
  res.json(book);
});

app.post('/api/books', requireToken, async (req, res) => {
  const { title, author, year } = req.body || {};
  if (typeof title !== 'string' || !title.trim() ||
      typeof author !== 'string' || !author.trim() || !Number.isSafeInteger(year)) {
    return res.status(400).json({ error: 'Podaj tytuł, autora i rok wydania.' });
  }
  const book = await Book.create({ title: title.trim(), author: author.trim(), year });
  res.status(201).json({ id: book.id });
});

app.delete('/api/books/:bookId', requireToken, async (req, res) => {
  const deleted = await Book.destroy({ where: { id: req.params.bookId } });
  res.sendStatus(deleted ? 204 : 404);
});

start(3001);
