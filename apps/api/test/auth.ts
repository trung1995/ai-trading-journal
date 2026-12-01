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
};

export function tokenFor(userId: string, opts: TokenOptions = {}): Promise<string> {
  return new SignJWT({ role: 'authenticated' })
    .setProtectedHeader({ alg: 'ES256', kid: KID })
    .setSubject(userId)
    .setIssuer(`${process.env.SUPABASE_URL}/auth/v1`)
    .setAudience(opts.audience ?? 'authenticated')
    .setIssuedAt()
    .setExpirationTime(opts.expiresIn ?? '1h')
    .sign(opts.signWith ?? privateKey)
}