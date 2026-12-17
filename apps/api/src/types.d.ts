import 'fastify';

declare module 'fastify' {
  interface FastifyRequest {
    userId: string;
    // From the JWT user_metadata; used once to activate the account.
    inviteCode: string | null;
    // null means no limit (the owner).
    limitMicroUsd: number | null;
    // From the JWT: an anonymous Supabase user (the "Try the demo" button).
    isAnonymous: boolean;
    // From the budget row: this account is a demo sandbox.
    isDemo: boolean;
  }
}