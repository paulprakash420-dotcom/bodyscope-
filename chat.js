// Vercel serverless function: forwards chat questions to the Claude API.
// The API key stays secret on the server (set ANTHROPIC_API_KEY in Vercel).
module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return res.status(500).json({ error: 'ANTHROPIC_API_KEY is not set' });

  const msgs = (req.body && req.body.messages) || [];
  const ok = Array.isArray(msgs) && msgs.length > 0 && msgs.length <= 12 &&
    msgs.every(m => (m.role === 'user' || m.role === 'assistant') &&
      typeof m.content === 'string' && m.content.length <= 3000) &&
    msgs[msgs.length - 1].role === 'user';
  if (!ok) return res.status(400).json({ error: 'Bad request' });

  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({
        model: process.env.CLAUDE_MODEL || 'claude-haiku-5-5',
        max_tokens: 500,
        messages: msgs.map(m => ({ role: m.role, content: m.content }))
      })
    });
    const j = await r.json();
    if (!r.ok) return res.status(r.status === 429 ? 429 : 502).json({ error: 'Upstream error' });
    const text = (j.content || []).filter(b => b.type === 'text').map(b => b.text).join('\n');
    return res.status(200).json({ text });
  } catch (e) {
    return res.status(500).json({ error: 'Server error' });
  }
};
