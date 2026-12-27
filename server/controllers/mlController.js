// Forward JSON only. Session cookies must never leave the app's origin.
function forward(envKey, valid) {
  return async (req, res) => {
    const url = process.env[envKey];
    if (!url) return res.status(503).json({ error: 'Service not configured' });
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(req.body),
        redirect: 'error',
        signal: AbortSignal.timeout(150000),
      });
      if (response.status === 422) return res.status(422).json({ error: 'Invalid input' });
      if (response.ok) {
        const result = await response.json();
        if (valid(result)) return res.json(result);
      }
    } catch (error) {
      console.error('ML service request failed:', envKey, error.name);
    }
    return res.status(502).json({ error: 'ML service unavailable' });
  };
}

exports.predict = forward('PREDICTION_URL', data =>
  Number.isFinite(data.prob_eligible) && Number.isFinite(data.prob_not_eligible));
exports.analyse = forward('ANALYSIS_URL', data => typeof data.message === 'string');
