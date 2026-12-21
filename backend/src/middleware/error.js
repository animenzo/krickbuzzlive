export function notFoundHandler(_req, res) {
  res.status(404).json({ error: 'Route not found' });
}

export function errorHandler(err, _req, res, _next) {
  if (err?.name === 'ZodError') {
    return res.status(400).json({
      error: 'Validation failed',
      details: err.errors.map((e) => ({ path: e.path.join('.'), message: e.message })),
    });
  }
  if (err?.code === 11000) {
    return res.status(409).json({ error: 'Resource already exists.' });
  }
  console.error('[server:error]', err);
  return res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
}
