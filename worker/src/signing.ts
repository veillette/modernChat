// Signatures on the tutor's own replies. The conversation lives in the student's browser,
// so without them a student could write a fake "tutor" turn (one that starts giving away the
// solution) and the model would carry on from it. The Worker signs each reply it sends and
// drops any assistant turn that comes back without a valid signature.

const enc = new TextEncoder();

/** The HMAC key from the SIGNING_KEY secret, or null if it is not set. */
export async function signingKey(secret: string | undefined): Promise<CryptoKey | null> {
  if (!secret) return null;
  return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

// The problem id is part of what is signed, so a reply can't be moved to another problem.
const payload = (problemId: string, content: string) => enc.encode(`${problemId}\n${content}`);

export async function sign(key: CryptoKey, problemId: string, content: string): Promise<string> {
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, payload(problemId, content)));
  return btoa(String.fromCharCode(...mac)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function verify(key: CryptoKey, problemId: string, content: string, sig: string): Promise<boolean> {
  let mac: Uint8Array;
  try {
    mac = Uint8Array.from(atob(sig.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  } catch {
    return false;
  }
  return crypto.subtle.verify('HMAC', key, mac, payload(problemId, content));
}
