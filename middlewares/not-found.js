function notFound(req, res) {
  const message = `The requested path "${req.originalUrl}" was not found.`;

  if (req.originalUrl.startsWith('/api/')) {
    return res.status(404).json({
      error: 'NotFound',
      message,
    });
  }

  return res.status(404).render('error', {
    title: '404 Not Found',
    activeNav: '',
    status: 404,
    heading: 'Page Not Found',
    message,
    details: null,
  });
}

module.exports = notFound;
