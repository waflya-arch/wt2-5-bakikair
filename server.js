const app = require('./app');

const PORT = Number(process.env.PORT) || 3000;

app.listen(PORT, () => {
  console.log(`StagePass Express server running on http://localhost:${PORT}`);
});
