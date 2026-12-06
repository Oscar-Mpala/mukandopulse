export default async (request) => {
  try {
    if (request.method !== 'POST') {
      return new Response(JSON.stringify({ error: 'Method not allowed' }), {
        status: 405,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const apiKey =
      (typeof Netlify !== 'undefined' && Netlify.env?.get('CAIMEX_API_KEY')) ||
      (typeof Deno !== 'undefined' && Deno.env?.get('CAIMEX_API_KEY'));

    if (!apiKey) {
      return new Response(
        JSON.stringify({ error: 'Missing CAIMEX_API_KEY in Netlify Environment Variables.' }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      );
    }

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
  } catch (err) {
    return new Response(
      JSON.stringify({ error: `Edge function error: ${err?.message || String(err)}` }),
      { status: 502, headers: { 'Content-Type': 'application/json' } }
    );
  }
};