import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose'

const KID = 'test-key';
const { publicKey, privateKey } = await generateKeyPair('ES256');

export const testJwks = createLocalJWKSet({
  keys: [{ ...(await exportJWK(publicKey)), kid: KID, alg: 'ES256' }],
});

type TokenOptions = {
  expiresIn?: string | number;
  audience?: string;
  signWith?: CryptoKey;
  inviteCode?: string;
  anonymous?: boolean;
};

export function tokenFor(userId: string, opts: TokenOptions = {}): Promise<string> {
  const metadata = opts.inviteCode ? { user_metadata: { invite_code: opts.inviteCode } } : {};
  const anonymous = opts.anonymous ? { is_anonymous: true } : {};

  return new SignJWT({ role: 'authenticated', ...metadata, ...anonymous })
    .setProtectedHeader({ alg: 'ES256', kid: KID })
    .setSubject(userId)
    .setIssuer(`${process.env.SUPABASE_URL}/auth/v1`)
    .setAudience(opts.audience ?? 'authenticated')
    .setIssuedAt()
    .setExpirationTime(opts.expiresIn ?? '1h')
    .sign(opts.signWith ?? privateKey)
}