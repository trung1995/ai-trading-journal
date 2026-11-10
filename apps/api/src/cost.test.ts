import { describe, it, expect } from "vitest";
import { transcriptionCost } from "./cost";

describe('transcriptionCost', () => {
  it('counts audio, text and output tokens', () => {
    const cost = transcriptionCost('gpt-4o-transcribe', {
      type: 'tokens', input_tokens: 1100, output_tokens: 50,
      input_token_details: { audio_tokens: 1000, text_tokens: 100 },
    });
    expect(cost).toBeCloseTo((1000 * 6 + 100 * 2.5 + 50 * 10) / 1e6, 10);
  });

  it('missing usage → null', () => expect(transcriptionCost('gpt-4o-transcribe', undefined)).toBeNull());
  it('unknown model → null', () => expect(transcriptionCost('unknown', { type: 'tokens' })).toBeNull());
});