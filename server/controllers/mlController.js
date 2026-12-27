// The Python function trusts the server, never a browser cookie or client header.
function forward(envKey, valid) {
  return async (req, res) => {
    const url = process.env[envKey];
    const token = process.env.ML_SERVICE_TOKEN;
    if (!url || !token) return res.status(503).json({ error: 'Service not configured' });
    try {
      if (process.env.VERCEL && new URL(url).origin !== process.env.CLIENT_URL) {
        return res.status(503).json({ error: 'Invalid service origin' });
      }
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(req.body),
        redirect: 'error',
        signal: AbortSignal.timeout(150000),
      });
      if (response.status === 422) return res.status(422).json({ error: 'Invalid input' });
      if (response.status === 503) return res.status(503).json({ error: 'Service unavailable' });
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
