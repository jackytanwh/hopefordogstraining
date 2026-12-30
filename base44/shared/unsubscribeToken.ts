// Signs and verifies the per-lead token carried by unsubscribe links.
// Without a token the unsubscribe endpoint would let any visitor change or delete
// any lead record just by obtaining its id, so every link carries an HMAC of the id.

const encoder = new TextEncoder();

const signingKey = () =>
  Deno.env.get('UNSUBSCRIBE_SECRET') ||
  Deno.env.get('HITPAY_SALT') ||
  Deno.env.get('RESEND_API_KEY') ||
  '';

async function hmacHex(leadId: string): Promise<string> {
  const secret = signingKey();
  if (!secret) throw new Error('Unsubscribe signing key is not configured');
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(String(leadId)));
  return Array.from(new Uint8Array(signature))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

export async function createUnsubscribeToken(leadId: string): Promise<string> {
  return await hmacHex(leadId);
}

export async function verifyUnsubscribeToken(leadId: string, token: unknown): Promise<boolean> {
  const provided = String(token ?? '').trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(provided)) return false;
  const expected = await hmacHex(leadId);
  // Constant-time comparison.
  let diff = 0;
  for (let i = 0; i < expected.length; i++) {
    diff |= expected.charCodeAt(i) ^ provided.charCodeAt(i);
  }
  return diff === 0;
}