'use client';

import { useEffect, useState, useRef } from 'react';
import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport, lastAssistantMessageIsCompleteWithToolCalls } from 'ai';
import { api, authHeader } from '@/lib/api';
import { useRecorder } from '@/lib/useRecorder';
import { uploadVoice } from '@/lib/voice';
import { DiaryCard } from '@/components/DiaryCard';
import { PlanCard } from '@/components/PlanCard';
import { CoachPart, CoachUIMessage, type DiaryEntryInput, ENTRY_TOOL_BY_TYPE, EntryToolName, type UpdatePlanInput } from '@journal/shared';
import { Button } from '@/components/ui/button';
import { Mic, SendHorizontal, Square } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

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
  const busy = status === 'submitted' || status === 'streaming';

  const [voiceStatus, setVoiceStatus] = useState('');
  const recorder = useRecorder(async (rec) => {
    try {
      setVoiceStatus('Загружаю…');
      const path = await uploadVoice(rec);
      setVoiceStatus('Распознаю…');
      const { text } = await api<{ text: string }>('/api/transcribe', {
        method: 'POST',
        body: JSON.stringify({ path }),
      });
      setVoiceStatus('');
      sendMessage({ text, metadata: { source: 'voice' } });
    } catch (e) {
      setVoiceStatus('Не удалось распознать запись. Попробуй ещё раз.' + e);
    }
  });

  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages, voiceStatus])

  const [plan, setPlan] = useState<Record<string, string>>({});
  useEffect(() => {
    api<{ sections: { sectionKey: string; content: { text: string } | null }[] }>('/api/plan')
      .then(({ sections }) => setPlan(Object.fromEntries(sections.map(s => [s.sectionKey, s.content?.text ?? '']))))
  }, [])

  async function acceptEntry(toolCallId: string, entry: DiaryEntryInput) {
    const rawTranscript = transcriptFor(toolCallId);
    await api('/api/diary', {
      method: 'POST',
      headers: { 'Idempotency-Key': toolCallId },
      body: JSON.stringify({ ...entry, rawTranscript })
    });
    switch (entry.type) {
      case 'trade': {
        const { type, occurredAt, ...saved } = entry;
        return addToolOutput({ tool: ENTRY_TOOL_BY_TYPE[type], toolCallId, output: { status: 'saved', saved } });
      }
      case 'pre_session': {
        const { type, occurredAt, ...saved } = entry;
        return addToolOutput({ tool: ENTRY_TOOL_BY_TYPE[type], toolCallId, output: { status: 'saved', saved } });
      }
      case 'post_session': {
        const { type, occurredAt, ...saved } = entry;
        return addToolOutput({ tool: ENTRY_TOOL_BY_TYPE[type], toolCallId, output: { status: 'saved', saved } });
      }
    }
  }

  async function acceptPlan(toolCallId: string, edited: UpdatePlanInput) {
    await api(`/api/plan/${edited.sectionKey}`, { method: 'PUT', body: JSON.stringify({ text: edited.text }) });
    setPlan((s) => ({ ...s, [edited.sectionKey]: edited.text }));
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
    <aside
      aria-label="AI-коуч"
      className="flex flex-col border-t border-border bg-card md:col-span-2 xl:sticky xl:top-0 xl:col-span-1 xl:h-dvh xl:border-l xl:border-t-0"
    >
      <header className="flex items-center gap-2.5 border-b border-border px-5 pb-4 pt-6">
        <div className="flex size-8 items-center justify-center rounded-full bg-accent text-xs font-semibold text-primary">
          AI
        </div>
        <div className="flex flex-col">
          <span className="text-[15px] font-semibold">Коуч</span>
          <span className="text-xs text-muted-foreground">Записывает сделки и помогает с планом</span>
        </div>
      </header>

      <div className="flex min-h-64 flex-1 flex-col gap-3 overflow-y-auto p-5">
        {messages.length === 0 && (
          <p className="max-w-[320px] self-start rounded-2xl rounded-bl-sm bg-muted px-3.5 py-3 text-sm leading-relaxed">
            Расскажи о сделке или спроси про план — голосом или текстом.
          </p>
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
                        <Mic className="mr-1 inline size-3.5" aria-label="Голосом" />
                      )}
                      {p.text}
                    </p>
                  );
                case 'tool-add_trade':
                case 'tool-add_pre_session':
                case 'tool-add_post_session':
                case 'tool-update_plan':
                  if (p.state === 'input-streaming')
                    return <p key={i} className="text-xs text-muted-foreground">Коуч готовит запись…</p>;
                  if (p.state !== 'input-available')
                    return <p key={i} className="text-xs text-muted-foreground">✓ Обработано</p>;
                  return <div key={i} className="w-full">{renderCard(p)}</div>;
                default:
                  return null;
              }
            })}
          </div>
        ))}

        {error && <p role="alert" className="text-sm text-destructive">Не удалось получить ответ. Попробуй ещё раз.</p>}
        {recorder.error && <p role="alert" className="text-sm text-destructive">{recorder.error}</p>}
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
        <label htmlFor="coach-input" className="sr-only">Сообщение коучу</label>
        <Input
          id="coach-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={pendingCard ? 'Сначала прими или отмени карточку' : 'Спроси коуча или надиктуй запись'}
          disabled={busy || pendingCard}
          className="h-11 bg-muted"
        />
        {busy ? (
          <Button type="button" variant="outline" size="icon" className="size-11" onClick={stop} aria-label="Остановить ответ">
            <Square />
          </Button>
        ) : input.trim() ? (
          <Button type="submit" size="icon" className="size-11" aria-label="Отправить">
            <SendHorizontal />
          </Button>
        ) : (
          <Button
            type="button"
            size="icon"
            className={cn('size-11 rounded-full', recorder.recording && 'bg-loss hover:bg-loss/90')}
            onClick={recorder.recording ? recorder.stop : recorder.start}
            disabled={!recorder.recording && pendingCard}
            aria-label={recorder.recording ? 'Остановить запись' : 'Надиктовать голосом'}
          >
            {recorder.recording ? <Square /> : <Mic />}
          </Button>
        )}
      </form>
    </aside>
  );
}