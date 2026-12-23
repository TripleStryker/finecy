import { createClient } from 'npm:@supabase/supabase-js@2';
import type { OwnCategory } from './categories.ts';
import {
  buildPrompt,
  buildSchema,
  checkExtraction,
  imageType,
} from './extraction.ts';

const MAX_IMAGE_BYTES = 6 * 1024 * 1024;
const MODEL_TIMEOUT_MS = 90_000;

const setting = (name: string, fallback: number) => {
  const value = Number(Deno.env.get(name));

  return Number.isInteger(value) && value > 0 ? value : fallback;
};

const reply = (status: number, body: Record<string, unknown>) =>
  Response.json(body, { status });

const secretKey = () => {
  const keys = Deno.env.get('SUPABASE_SECRET_KEYS');

  return (
    (keys && JSON.parse(keys).default) ||
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ||
    ''
  );
};

class ScanError extends Error {}

async function readReceipt(
  image: string,
  type: string,
  model: string,
  own: OwnCategory[],
) {
  const response = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST',
    signal: AbortSignal.timeout(MODEL_TIMEOUT_MS),
    headers: {
      Authorization: `Bearer ${Deno.env.get('OPENAI_API_KEY')}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      store: false,
      max_output_tokens: 16_000,
      reasoning: { effort: Deno.env.get('OPENAI_EFFORT') || 'low' },
      instructions: buildPrompt(own),
      input: [
        {
          role: 'user',
          content: [
            {
              type: 'input_image',
              image_url: `data:${type};base64,${image}`,
              detail: 'high',
            },
          ],
        },
      ],
      text: {
        format: {
          type: 'json_schema',
          name: 'receipt',
          strict: true,
          schema: buildSchema(own),
        },
      },
    }),
  });

  if (!response.ok) {
    // The error code says what is wrong with the account or request. It holds no receipt data.
    const problem = await response.json().catch(() => null);
    console.error('OpenAI refused', response.status, problem?.error?.code);
    throw new ScanError(
      response.status === 401 || response.status === 403
        ? 'reader_not_configured'
        : 'reader_unavailable',
    );
  }

  const result = await response.json();
  const parts = (result.output ?? []).flatMap(
    (entry: { content?: unknown[] }) => entry.content ?? [],
  ) as { type: string; text?: string }[];
  const output = parts.find((part) => part.type === 'output_text')?.text;

  if (result.status !== 'completed' || !output) {
    throw new ScanError('unreadable');
  }

  return {
    extraction: checkExtraction(JSON.parse(output), own),
    usage: result.usage,
  };
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return reply(405, { error: 'bad_request' });

  const admin = createClient(Deno.env.get('SUPABASE_URL') ?? '', secretKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // The user comes from their verified session, never from the request body.
  const token = (req.headers.get('Authorization') ?? '').replace('Bearer ', '');
  const { data: session } = await admin.auth.getUser(token);
  const user = session?.user;

  if (!user) return reply(401, { error: 'not_signed_in' });

  if (!Deno.env.get('OPENAI_API_KEY')) {
    return reply(503, { error: 'reader_not_configured' });
  }

  if (Number(req.headers.get('Content-Length')) > MAX_IMAGE_BYTES * 1.4) {
    return reply(413, { error: 'image_too_large' });
  }

  const body = await req.json().catch(() => null);
  const scanId = String(body?.scan_id ?? '').toLowerCase();
  const image = body?.image;

  if (
    !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(scanId) ||
    typeof image !== 'string'
  ) {
    return reply(400, { error: 'bad_request' });
  }

  let bytes: Uint8Array<ArrayBuffer>;

  try {
    bytes = Uint8Array.from(atob(image), (char) => char.charCodeAt(0));
  } catch {
    return reply(400, { error: 'bad_image' });
  }

  const type = imageType(bytes);

  if (!type) return reply(400, { error: 'bad_image' });
  if (bytes.length > MAX_IMAGE_BYTES) {
    return reply(413, { error: 'image_too_large' });
  }

  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const hash = Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
  const path = `${user.id}/${scanId}.${type === 'image/png' ? 'png' : 'jpg'}`;

  const { data: begun, error: beginError } = await admin.rpc('begin_scan', {
    p_user: user.id,
    p_id: scanId,
    p_hash: hash,
    p_path: path,
    p_user_daily: setting('SCANS_PER_USER_PER_DAY', 30),
    p_total_daily: setting('SCANS_TOTAL_PER_DAY', 200),
  });

  if (beginError) {
    console.error('begin_scan failed', beginError.code);

    return reply(500, { error: 'server_error' });
  }

  if (begun.state === 'ready') {
    return reply(200, { extraction: begun.extraction, already_saved: false });
  }

  if (begun.state !== 'started') {
    const limited = ['daily_limit', 'too_many_attempts'].includes(begun.state);

    return reply(limited ? 429 : 409, { error: begun.state });
  }

  const model = Deno.env.get('OPENAI_MODEL') || 'gpt-6-luna';
  const finish = async (values: Record<string, unknown>) => {
    const { error } = await admin
      .from('scans')
      .update({ model, ...values })
      .eq('id', scanId);

    if (error) console.error('saving the scan failed', error.code);

    return !error;
  };

  try {
    const { error: uploadError } = await admin.storage
      .from('invoices')
      .upload(path, bytes, { contentType: type, upsert: true });

    if (uploadError) throw new ScanError('server_error');

    // Without them the scan still works; it just can't suggest the person's own categories.
    const { data: own } = await admin
      .from('categories')
      .select('id, name, parent_id')
      .eq('user_id', user.id)
      .eq('archived', false);

    const { extraction, usage } = await readReceipt(
      image,
      type,
      model,
      own ?? [],
    );

    if (!extraction) {
      await finish({ status: 'failed', error_code: 'unreadable', usage });

      return reply(422, { error: 'unreadable' });
    }

    await finish({ status: 'ready', extraction, usage });

    return reply(200, { extraction, already_saved: begun.already_saved });
  } catch (error) {
    const code =
      error instanceof ScanError ? error.message : 'reader_unavailable';

    console.error('scan failed', code, (error as Error)?.name);
    await finish({ status: 'failed', error_code: code });

    return reply(code === 'unreadable' ? 422 : 502, { error: code });
  }
});
