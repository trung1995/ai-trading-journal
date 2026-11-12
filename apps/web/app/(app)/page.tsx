'use client';

import { useEffect, useState } from 'react';
import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import { api, authHeader } from '@/lib/api';
import { useRecorder } from '@/lib/useRecorder';
import { uploadVoice } from '@/lib/voice';
import { DiaryCard } from '@/components/DiaryCard';
import { PlanCard } from '@/components/PlanCard';

const transport = new DefaultChatTransport({
  api: `${process.env.NEXT_PUBLIC_API_URL}/api/chat`,
  headers: authHeader,
  body: () => ({
    screen: 'coach',
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  })
});

export default function Coach() {
  const { messages, sendMessage, status, error, stop } = useChat({ transport });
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
      setVoiceStatus(text);
    } catch (e) {
      setVoiceStatus('Не удалось распознать запись. Попробуй ещё раз.' + e);
    }
  });

  const ENTRY_TOOLS: Record<string, 'trade' | 'pre_session' | 'post_session'> = {
    'tool-add_trade': 'trade',
    'tool-add_pre_session': 'pre_session',
    'tool-add_post_session': 'post_session',
  };

  const [plan, setPlan] = useState<Record<string, string>>({});
  useEffect(() => {
    api<{ sections: { key: string; content: { text: string } | null }[] }>('/api/plan')
      .then(({ sections }) => setPlan(Object.fromEntries(sections.map(s => [s.key, s.content?.text ?? '']))))
  }, [])

  const accept = (toolCallId: string, edited: any) => console.log('accept', toolCallId, edited);
  const reject = (toolCallId: string) => console.log('reject', toolCallId);

  return (
    <main style={{ maxWidth: 640, margin: '40px auto', fontFamily: 'system-ui' }}>
      {messages.map((m) => (
        <div key={m.id} style={{ margin: '12px 0' }}>
          <b>{m.role === 'user' ? 'Ты' : 'Коуч'}:</b>{' '}
          {m.parts.map((p: any, i) => {
            if (p.type === 'text') return <span key={i}>{p.text}</span>;

            const entryType = ENTRY_TOOLS[p.type];
            const isPlan = p.type === 'tool-update_plan';
            if (!entryType && !isPlan) return null;

            if (p.state === 'input-streaming') return <p key={i}>Коуч готовит запись…</p>;
            if (p.state !== 'input-available') return <p key={i}>✓ Обработано</p>;

            return entryType
              ? <DiaryCard key={p.toolCallId} input={{ ...p.input, type: entryType }}
                onAccept={(v) => accept(p.toolCallId, v)} onReject={() => reject(p.toolCallId)} />
              : <PlanCard key={p.toolCallId} input={p.input} currentText={plan[p.input.sectionKey] ?? ''}
                onAccept={(v) => accept(p.toolCallId, v)} onReject={() => reject(p.toolCallId)} />;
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
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Спроси коуча" disabled={busy} />
        {busy ? <button type="button" onClick={stop}>Стоп</button> : <button type="submit">Отправить</button>}
      </form>

      <button onClick={recorder.recording ? recorder.stop : recorder.start}>
        {recorder.recording ? '⏹ Остановить' : '🎤 Записать'}
      </button>
      {recorder.error && <p style={{ color: 'crimson' }}>{recorder.error}</p>}
      <p>{voiceStatus}</p>
    </main>
  );
}