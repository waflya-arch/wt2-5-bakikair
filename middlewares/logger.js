function logger(req, res, next) {
  const start = performance.now();

  res.on('finish', () => {
    const durationMs = (performance.now() - start).toFixed(1);
    const timestamp = new Date().toISOString();
    console.log(
      `${timestamp} ${req.method} ${req.originalUrl} ${res.statusCode} ${durationMs}ms`
    );
  });

  next();
}

module.exports = logger;
