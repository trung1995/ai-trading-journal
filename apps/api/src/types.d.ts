import 'fastify';

declare module 'fastify' {
  interface FastifyRequest {
    userId: string;
    // From the JWT user_metadata; used once to activate the account.
    inviteCode: string | null;
    // null means no limit (the owner).
    limitMicroUsd: number | null;
  }
}