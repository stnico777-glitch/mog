import 'jsr:@supabase/functions-js/edge-runtime.d.ts';

const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

/** OpenRouter model id (see https://openrouter.ai/models). Prefer a strong model for coach-grade plans. */
const OPENROUTER_MODEL = Deno.env.get('OPENROUTER_MODEL') ?? 'openai/gpt-4o';

const OPENROUTER_TEMPERATURE = Number(Deno.env.get('OPENROUTER_TEMPERATURE') ?? '0.22');

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const body = (await req.json()) as { prompt?: string };
    const prompt = body.prompt;
    if (!prompt || typeof prompt !== 'string') {
      return new Response(JSON.stringify({ error: 'Missing prompt' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const apiKey = Deno.env.get('OPENROUTER_API_KEY');
    if (!apiKey) {
      return new Response(
        JSON.stringify({
          error:
            'OPENROUTER_API_KEY not set. Dashboard → Edge Functions → Secrets, or: npx supabase secrets set OPENROUTER_API_KEY=sk-or-v1-...',
        }),
        {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        'HTTP-Referer': Deno.env.get('OPENROUTER_HTTP_REFERER') ?? 'https://soulpace.app',
        'X-Title': Deno.env.get('OPENROUTER_APP_TITLE') ?? 'Soul Pace',
      },
      body: JSON.stringify({
        model: OPENROUTER_MODEL,
        temperature: Number.isFinite(OPENROUTER_TEMPERATURE) ? OPENROUTER_TEMPERATURE : 0.35,
        messages: [{ role: 'user', content: prompt }],
        response_format: { type: 'json_object' },
        /**
         * Client generates long plans in ~28-day segments; each segment still needs headroom.
         * If the model truncates JSON, increase Edge timeout in Dashboard (Project Settings → Edge Functions).
         */
        max_tokens: 16384,
      }),
    });

    if (!res.ok) {
      const details = await res.text();
      return new Response(JSON.stringify({ error: 'openrouter_error', details }), {
        status: 502,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const json = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const content = json.choices?.[0]?.message?.content;
    if (!content) {
      return new Response(JSON.stringify({ error: 'empty_response' }), {
        status: 502,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ content }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : 'unknown';
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
