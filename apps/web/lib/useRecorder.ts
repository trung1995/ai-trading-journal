'use client';

import { useRef, useState } from 'react';

const MAX_MS = 120_000;
const MIN_MS = 1_000;
const TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'];

export type Recording = { blob: Blob; mineType: string; durationMS: number };

// Codes, not text: the coach panel shows them in the user's language.
export type RecorderError = 'unsupported' | 'permission' | 'too_short';

export function useRecorder(onRecorded: (r: Recording) => void) {
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState<RecorderError | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);

  async function start() {
    setError(null);
    const mimeType = TYPES.find(t => MediaRecorder.isTypeSupported(t));
    if (!mimeType) return setError('unsupported');

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({audio: true});
    } catch {
      return setError('permission');
    }

    const recorder = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 32_000 });
    const chunks: Blob[] = [];
    const startedAt = Date.now();
    const timer = setTimeout(() => recorder.stop(), MAX_MS);

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    }
    recorder.onstop = () => {
      clearTimeout(timer);
      stream.getTracks().forEach((t) => t.stop());
      setRecording(false);

      const durationMS = Date.now() - startedAt;
      if (durationMS < MIN_MS) return setError('too_short');
      onRecorded({ blob: new Blob(chunks, { type: recorder.mimeType }), mineType: recorder.mimeType, durationMS });
    }

    recorderRef.current = recorder;
    recorder.start();
    setRecording(true);
  }

  function stop() {
    recorderRef.current?.stop();
  }

  return { recording, error, start, stop };
}