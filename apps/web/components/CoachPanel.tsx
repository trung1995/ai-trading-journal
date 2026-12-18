'use client';

import { useEffect, useState, useRef } from 'react';
import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport, lastAssistantMessageIsCompleteWithToolCalls } from 'ai';
import { api, authHeader, apiErrorCode } from '@/lib/api';
import { useRecorder } from '@/lib/useRecorder';
import { uploadVoice } from '@/lib/voice';
import { DiaryCard } from '@/components/DiaryCard';
import { PlanCard } from '@/components/PlanCard';
import { CoachPart, CoachUIMessage, type DiaryEntryInput, ENTRY_TOOL_BY_TYPE, EntryToolName, type UpdatePlanInput } from '@journal/shared';
import { Button } from '@/components/ui/button';
import { Mic, SendHorizontal, Square, MessageCircle, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { usePlan } from '@/lib/plan';
import { notifyDiaryChanged } from '@/lib/diaryEvents';
import { useI18n } from '@/lib/i18n';

const transport = new DefaultChatTransport({
  api: `${process.env.NEXT_PUBLIC_API_URL}/api/chat`,
  headers: authHeader,
  body: () => ({
    screen: 'coach',
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  })
});

export function CoachPanel() {
  const [chatId] = useState(() => crypto.randomUUID());
  const { messages, sendMessage, status, error, stop, addToolOutput } = useChat<CoachUIMessage>({
    id: chatId,
    transport,
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithToolCalls,
  });
  const [input, setInput] = useState('');
  const [open, setOpen] = useState(false);
  const busy = status === 'submitted' || status === 'streaming';
  const { t } = useI18n();

  const [voiceStatus, setVoiceStatus] = useState('');
  const recorder = useRecorder(async (rec) => {
    try {
      setVoiceStatus(t.coach.uploading);
      const path = await uploadVoice(rec);
      setVoiceStatus(t.coach.transcribing);
      const { text } = await api<{ text: string }>('/api/transcribe', {
        method: 'POST',
        body: JSON.stringify({ path }),
      });
      setVoiceStatus('');
      sendMessage({ text, metadata: { source: 'voice' } });
    } catch (err) {
      setVoiceStatus(apiErrorCode(err) === 'quota_exceeded' ? t.common.quotaExceeded : t.coach.transcribeFailed);
    }
  });

  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages, voiceStatus])

  const { plan, savePlan } = usePlan();

  async function acceptEntry(toolCallId: string, entry: DiaryEntryInput) {
    const rawTranscript = transcriptFor(toolCallId);

    await api('/api/diary', {
      method: 'POST',
      headers: { 'Idempotency-Key': toolCallId },
      body: JSON.stringify({ ...entry, rawTranscript })
    });
    notifyDiaryChanged();

    switch (entry.type) {
      case 'trade': {
        const { type, ...saved } = entry;
        return addToolOutput({ tool: ENTRY_TOOL_BY_TYPE[type], toolCallId, output: { status: 'saved', saved } });
      }
      case 'pre_session': {
        const { type, ...saved } = entry;
        return addToolOutput({ tool: ENTRY_TOOL_BY_TYPE[type], toolCallId, output: { status: 'saved', saved } });
      }
      case 'post_session': {
        const { type, ...saved } = entry;
        return addToolOutput({ tool: ENTRY_TOOL_BY_TYPE[type], toolCallId, output: { status: 'saved', saved } });
      }
    }
  }

  async function acceptPlan(toolCallId: string, edited: UpdatePlanInput) {
    await savePlan(edited.sectionKey, edited.text);
    addToolOutput({ tool: 'update_plan', toolCallId, output: { status: 'saved', saved: edited } });
  }

  function reject(tool: EntryToolName | 'update_plan', toolCallId: string) {
    addToolOutput({ tool, toolCallId, output: { status: 'rejected' } });
  }

  function transcriptFor(toolCallId: string): string | undefined {
    const at = messages.findIndex(
      (m) => m.role === 'assistant' && m.parts.some((p) => 'toolCallId' in p && p.toolCallId === toolCallId),
    );
    for (let i = at - 1; i >= 0; i--) {
      const m = messages[i];
      if (m.role !== 'user') continue;
      if (m.metadata?.source !== 'voice') return undefined;
      return m.parts.flatMap((p) => (p.type === 'text' ? [p.text] : [])).join(' ');
    }
    return undefined;
  }

  const pendingCard = messages.some((m) =>
    m.parts.some((p) => p.type?.startsWith('tool-') && 'state' in p && p.state === 'input-available'),
  );

  type CardPart = Extract<CoachPart, { state: 'input-available' }>;
  function renderCard(p: CardPart) {
    switch (p.type) {
      case 'tool-add_trade':
        return <DiaryCard key={p.toolCallId} entry={{ type: 'trade', ...p.input }}
          onAccept={(e) => acceptEntry(p.toolCallId, e)} onReject={() => reject('add_trade', p.toolCallId)} />;
      case 'tool-add_pre_session':
        return <DiaryCard key={p.toolCallId} entry={{ type: 'pre_session', ...p.input }}
          onAccept={(e) => acceptEntry(p.toolCallId, e)} onReject={() => reject('add_pre_session', p.toolCallId)} />;
      case 'tool-add_post_session':
        return <DiaryCard key={p.toolCallId} entry={{ type: 'post_session', ...p.input }}
          onAccept={(e) => acceptEntry(p.toolCallId, e)} onReject={() => reject('add_post_session', p.toolCallId)} />;
      case 'tool-update_plan':
        return <PlanCard key={p.toolCallId} input={p.input} currentText={plan[p.input.sectionKey] ?? ''}
          onAccept={(e) => acceptPlan(p.toolCallId, e)} onReject={() => reject('update_plan', p.toolCallId)} />;
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          'fixed bottom-5 right-5 z-40 flex h-12 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-lg xl:hidden',
          open && 'hidden',
        )}
      >
        <MessageCircle className="size-5" />
        {t.coach.open}
      </button>

      <aside
        aria-label={t.coach.label}
        className={cn(
          'flex-col bg-card',
          open ? 'fixed inset-0 z-50 flex' : 'hidden',
          'xl:sticky xl:top-0 xl:z-auto xl:flex xl:h-dvh xl:border-l xl:border-border',
        )}
      >
        <header className="flex items-center gap-2.5 border-b border-border px-5 pb-4 pt-6">
          <div className="flex size-8 items-center justify-center rounded-full bg-accent text-xs font-semibold text-primary">
            AI
          </div>
          <div className="flex flex-col">
            <span className="text-[15px] font-semibold">{t.coach.title}</span>
            <span className="text-xs text-muted-foreground">{t.coach.subtitle}</span>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label={t.coach.close}
            className="ml-auto flex size-11 items-center justify-center rounded-full hover:bg-muted xl:hidden"
          >
            <X className="size-5" />
          </button>
        </header>

        <div className="flex min-h-64 flex-1 flex-col gap-3 overflow-y-auto p-5">
          {messages.length === 0 && (
            <>
              <p className="max-w-[320px] self-start rounded-2xl rounded-bl-sm bg-muted px-3.5 py-3 text-sm leading-relaxed">
                {t.coach.greeting}
              </p>
              {/* Starter questions: each one shows a different thing the coach can do. */}
              <div className="flex flex-col items-start gap-2">
                <span className="text-xs text-muted-foreground">{t.coach.suggestionsLabel}</span>
                {t.coach.suggestions.map((text) => (
                  <button
                    key={text}
                    type="button"
                    disabled={busy}
                    onClick={() => sendMessage({ text })}
                    className="max-w-[320px] rounded-2xl border border-border px-3.5 py-2 text-left text-sm transition-colors hover:bg-muted disabled:opacity-50"
                  >
                    {text}
                  </button>
                ))}
              </div>
            </>
          )}

          {messages.map((m) => (
            <div key={m.id} className={cn('flex flex-col gap-2', m.role === 'user' ? 'items-end' : 'items-start')}>
              {m.parts.map((p, i) => {
                switch (p.type) {
                  case 'text':
                    return (
                      <p
                        key={i}
                        className={cn(
                          'max-w-[320px] whitespace-pre-wrap rounded-2xl px-3.5 py-3 text-sm leading-relaxed',
                          m.role === 'user'
                            ? 'rounded-br-sm bg-primary text-primary-foreground'
                            : 'rounded-bl-sm bg-muted',
                        )}
                      >
                        {m.role === 'user' && m.metadata?.source === 'voice' && (
                          <Mic className="mr-1 inline size-3.5" aria-label={t.coach.byVoice} />
                        )}
                        {p.text}
                      </p>
                    );
                  case 'tool-add_trade':
                  case 'tool-add_pre_session':
                  case 'tool-add_post_session':
                  case 'tool-update_plan':
                    if (p.state === 'input-streaming')
                      return <p key={i} className="text-xs text-muted-foreground">{t.coach.preparing}</p>;
                    if (p.state !== 'input-available')
                      return <p key={i} className="text-xs text-muted-foreground">{t.coach.handled}</p>;
                    return <div key={i} className="w-full">{renderCard(p)}</div>;
                  default:
                    return null;
                }
              })}
            </div>
          ))}

          {error && (
            <p role="alert" className="text-sm text-destructive">
              {apiErrorCode(error) === 'quota_exceeded' ? t.common.quotaExceeded : t.coach.replyFailed}
            </p>
          )}
          {recorder.error && <p role="alert" className="text-sm text-destructive">{t.coach.recorder[recorder.error]}</p>}
          {voiceStatus && <p className="text-xs text-muted-foreground">{voiceStatus}</p>}
          <div ref={endRef} />
        </div>

        <form
          className="flex items-center gap-2 border-t border-border px-5 pb-6 pt-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!input.trim() || busy) return;
            sendMessage({ text: input });
            setInput('');
          }}
        >
          <label htmlFor="coach-input" className="sr-only">{t.coach.inputLabel}</label>
          <Input
            id="coach-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={pendingCard ? t.coach.placeholderPending : t.coach.placeholder}
            disabled={busy || pendingCard}
            className="h-11 bg-muted"
          />
          {busy ? (
            <Button type="button" variant="outline" size="icon" className="size-11" onClick={stop} aria-label={t.coach.stopReply}>
              <Square />
            </Button>
          ) : input.trim() ? (
            <Button type="submit" size="icon" className="size-11" aria-label={t.coach.send}>
              <SendHorizontal />
            </Button>
          ) : (
            <Button
              type="button"
              size="icon"
              className={cn('size-11 rounded-full', recorder.recording && 'bg-loss hover:bg-loss/90')}
              onClick={recorder.recording ? recorder.stop : recorder.start}
              disabled={!recorder.recording && pendingCard}
              aria-label={recorder.recording ? t.coach.stopRecording : t.coach.dictate}
            >
              {recorder.recording ? <Square /> : <Mic />}
            </Button>
          )}
        </form>
      </aside>
    </>
  );
}