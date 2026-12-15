import type { APIRoute } from 'astro';
import { buildApiErrorResponse } from '../../../../lib/ai-errors';
import {
  answerApplicationQuestion,
  type ApplicationChatTurn,
} from '../../../../lib/openrouter';
import { getMessages, resolveRequestLocale } from '../../../../lib/i18n';
import { assertAndConsumeAiOp, QuotaExceededError } from '../../../../lib/quota';
import { getOrCreateProfile, getTailoredCvById } from '../../../../lib/supabase';

export const POST: APIRoute = async (context) => {
  const { locale } = resolveRequestLocale(context.request);
  const t = getMessages(locale).api;

  const { userId } = context.locals.auth();
  const id = context.params.id;
  if (!userId || !id) {
    return new Response(JSON.stringify({ error: t.authRequired }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const existing = await getTailoredCvById(userId, id);
    if (!existing) {
      return new Response(JSON.stringify({ error: t.notFound }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const body = (await context.request.json().catch(() => null)) as {
      question?: string;
      history?: ApplicationChatTurn[];
    } | null;

    const question = typeof body?.question === 'string' ? body.question.trim() : '';
    if (question.length < 2) {
      return new Response(JSON.stringify({ error: t.missingChatQuestion }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (question.length > 2000) {
      return new Response(JSON.stringify({ error: t.chatQuestionTooLong }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const history: ApplicationChatTurn[] = Array.isArray(body?.history)
      ? body.history
          .filter(
            (item): item is ApplicationChatTurn =>
              Boolean(item) &&
              (item.role === 'user' || item.role === 'assistant') &&
              typeof item.content === 'string' &&
              item.content.trim().length > 0
          )
          .slice(-10)
          .map((item) => ({
            role: item.role,
            content: item.content.trim().slice(0, 2000),
          }))
      : [];

    await assertAndConsumeAiOp(userId, 'chat');

    const profileRow = await getOrCreateProfile(userId);
    const reply = await answerApplicationQuestion({
      question,
      history,
      tailoredCv: existing.tailored_data,
      masterProfile: profileRow.profile_data,
      jobTitle: existing.job_title,
      companyName: existing.company_name || existing.tailored_data?.targetCompany || undefined,
      jobDescription: existing.job_description,
    });

    return new Response(JSON.stringify({ reply }), {
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    if (err instanceof QuotaExceededError) {
      return new Response(
        JSON.stringify({ error: t.dailyAiLimitReached, code: err.code }),
        {
          status: err.status,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    }
    console.error('[api/tailor/chat] Error:', err);
    return buildApiErrorResponse(err, locale);
  }
};
