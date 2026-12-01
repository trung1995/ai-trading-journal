'use client';

import { useEffect, useState } from 'react';
import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport, lastAssistantMessageIsCompleteWithToolCalls } from 'ai';
import { api, authHeader } from '@/lib/api';
import { useRecorder } from '@/lib/useRecorder';
import { uploadVoice } from '@/lib/voice';
import { DiaryCard } from '@/components/DiaryCard';
import { PlanCard } from '@/components/PlanCard';
import { CoachPart, CoachUIMessage, type DiaryEntryInput, ENTRY_TOOL_BY_TYPE, EntryToolName, type UpdatePlanInput } from '@journal/shared';

const transport = new DefaultChatTransport({
  api: `${process.env.NEXT_PUBLIC_API_URL}/api/chat`,
  headers: authHeader,
  body: () => ({
    screen: 'coach',
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  })
});

export default function Coach() {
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
    <main style={{ maxWidth: 640, margin: '40px auto', fontFamily: 'system-ui' }}>
      {messages.map((m) => (
        <div key={m.id} style={{ margin: '12px 0' }}>
          <b>{m.role === 'user' ? 'Ты' : 'Коуч'}:</b>{' '}
          {m.role === 'user' && m.metadata?.source === 'voice' && '🎤 '}
          {m.parts.map((p, i) => {
            switch (p.type) {
              case 'text':
                return <span key={i}>{p.text}</span>
              case 'tool-add_trade':
              case 'tool-add_pre_session':
              case 'tool-add_post_session':
              case 'tool-update_plan':
                if (p.state === 'input-streaming') return <p key={i}>Коуч готовит запись...</p>
                if (p.state !== 'input-available') return <p key={i}>✓ Обработано</p>
                return renderCard(p);
              default:
                return null;
            }
          })}
        </div>
      ))}

      {error && <p style={{ color: 'crimson' }}>Не удалось получить ответ. Попробуй ещё раз.</p>}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!input.trim() || busy) return;
          sendMessage({ text: input });
          setInput('');
        }}
      >
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder={pendingCard ? "Сначала прими или отмени карточку" : "Спроси коуча"} disabled={busy || pendingCard} />
        {busy ? <button type="button" onClick={stop}>Стоп</button> : <button type="submit">Отправить</button>}
      </form>

      <button
        onClick={recorder.recording ? recorder.stop : recorder.start}
        disabled={!recorder.recording && (busy || pendingCard)}
      >
        {recorder.recording ? '⏹ Остановить' : '🎤 Записать'}
      </button>
      {recorder.error && <p style={{ color: 'crimson' }}>{recorder.error}</p>}
      <p>{voiceStatus}</p>
    </main>
  );
}