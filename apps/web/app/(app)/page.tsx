'use client';

import { useState } from 'react';
import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import { api, authHeader } from '@/lib/api';
import { useRecorder } from '@/lib/useRecorder';
import { uploadVoice } from '@/lib/voice';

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

  return (
    <main style={{ maxWidth: 640, margin: '40px auto', fontFamily: 'system-ui' }}>
      {messages.map((m) => (
        <div key={m.id} style={{ margin: '12px 0' }}>
          <b>{m.role === 'user' ? 'Ты' : 'Коуч'}:</b>{' '}
          {m.parts.map((p, i) => (p.type === 'text' ? <span key={i}>{p.text}</span> : null))}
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