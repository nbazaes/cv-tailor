import { describe, expect, it } from 'vitest';
import {
  buildModalErrorFromApi,
  buildModalErrorFromCatch,
  classifyApiError,
} from '../src/lib/ai-errors';

describe('AI and API error classification for modals', () => {
  it('classifies Gemini free-tier 429 / RESOURCE_EXHAUSTED as AI_RATE_LIMITED without leaking raw SDK text', () => {
    const rawSdkErr = new Error(
      '{"error":{"code":429,"message":"You exceeded your current quota, please check your plan and billing details.","status":"RESOURCE_EXHAUSTED"}}'
    );
    const es = classifyApiError(rawSdkErr, 'es');
    const en = classifyApiError(rawSdkErr, 'en');

    expect(es.code).toBe('AI_RATE_LIMITED');
    expect(es.retryable).toBe(true);
    expect(es.status).toBe(503);
    expect(es.message).not.toContain('RESOURCE_EXHAUSTED');
    expect(es.message).not.toContain('billing');
    expect(en.code).toBe('AI_RATE_LIMITED');
    expect(en.title).toContain('busy');
  });

  it('classifies 503 overloaded, 504 timeout, and model not found cleanly', () => {
    const overloaded = classifyApiError(new Error('503 UNAVAILABLE: The model is overloaded'), 'es');
    expect(overloaded.code).toBe('AI_OVERLOADED');
    expect(overloaded.retryable).toBe(true);

    const timeout = classifyApiError(new Error('DEADLINE_EXCEEDED: Request timed out'), 'en');
    expect(timeout.code).toBe('AI_TIMEOUT');
    expect(timeout.status).toBe(504);

    const badModel = classifyApiError(
      new Error('404 NOT_FOUND: models/gemini-99-ultra is not found for API version v1beta'),
      'es'
    );
    expect(badModel.code).toBe('AI_MODEL_ERROR');
    expect(badModel.retryable).toBe(false);
    expect(badModel.message).not.toContain('gemini-99-ultra');
  });

  it('classifies unreadable CV files, safety blocks, DB/R2 issues, and client network drops', () => {
    const badPdf = classifyApiError(new Error('Invalid zip / corrupted DOCX file'), 'es');
    expect(badPdf.code).toBe('FILE_UNREADABLE');
    expect(badPdf.retryable).toBe(false);

    const blocked = classifyApiError(new Error('Response blocked due to SAFETY filter'), 'en');
    expect(blocked.code).toBe('AI_CONTENT_BLOCKED');

    const storage = classifyApiError(new Error('Supabase PGRST301 error'), 'es');
    expect(storage.code).toBe('STORAGE_OR_DB_ERROR');

    const net = buildModalErrorFromCatch(new TypeError('Failed to fetch'), 'en');
    expect(net.code).toBe('NETWORK_ERROR');
    expect(net.retryable).toBe(true);
  });

  it('normalizes structured API payloads and daily quota codes for modal display', () => {
    const fromStructured = buildModalErrorFromApi(
      {
        code: 'AI_RATE_LIMITED',
        errorTitle: 'El servidor está con mucha demanda ahora',
        error: 'Espera un par de minutos.',
        errorHint: 'Tus datos siguen guardados.',
        retryable: true,
      },
      503,
      'es'
    );
    expect(fromStructured.title).toBe('El servidor está con mucha demanda ahora');
    expect(fromStructured.retryable).toBe(true);

    const dailyLimit = buildModalErrorFromApi(
      { code: 'DAILY_AI_LIMIT_REACHED', error: 'Daily limit' },
      429,
      'en'
    );
    expect(dailyLimit.code).toBe('DAILY_AI_LIMIT_REACHED');
    expect(dailyLimit.retryable).toBe(false);
  });
});
