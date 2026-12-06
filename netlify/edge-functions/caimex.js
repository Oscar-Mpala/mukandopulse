export default async (request) => {
  if (request.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const apiKey = Netlify.env.get('CAIMEX_API_KEY');
  if (!apiKey) {
    return new Response(
      JSON.stringify({ error: 'Server missing CAIMEX_API_KEY environment variable.' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }

  try {
    const body = await request.text();
    const response = await fetch('https://api.caimex.ai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey.trim()}`,
      },
      body,
    });

    const text = await response.text();
    return new Response(text, {
      status: response.status,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch {
    return new Response(
      JSON.stringify({ error: 'Edge proxy failed to reach CAIMEx API.' }),
      { status: 502, headers: { 'Content-Type': 'application/json' } }
    );
  }
};

export const config = {
  path: '/api/caimex/chat/completions',
};