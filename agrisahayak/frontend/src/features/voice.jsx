import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useMutation } from '@tanstack/react-query';
import { Mic, Square } from 'lucide-react';
import { farms } from '../lib/api';
import { Button, ErrorNote, Field } from '../components/ui';
import { LANGUAGES } from './farms';

export function Voice({ farm }) {
  const { register, handleSubmit, formState: { errors } } = useForm({ defaultValues: { language: farm.language } });
  const [clip, setClip] = useState(null);
  const [recording, setRecording] = useState(false);
  const [problem, setProblem] = useState(null);
  const recorder = useRef(null);
  const alive = useRef(true);
  const send = useMutation({
    mutationFn: (v) => {
      const form = new FormData();
      Object.entries(v).forEach(([k, value]) => form.append(k, value));
      form.append('audio', clip.blob, 'question');
      return farms.voice(farm._id, form);
    },
  });
  const stop = () => recorder.current?.state === 'recording' && recorder.current.stop();
  useEffect(() => { alive.current = true; return () => { alive.current = false; stop(); }; }, []);
  useEffect(() => () => { if (clip) URL.revokeObjectURL(clip.url); }, [clip]);
  useEffect(() => {
    if (!recording) return undefined;
    const limit = setTimeout(stop, 60000);
    return () => clearTimeout(limit);
  }, [recording]);

  const start = async () => {
    setProblem(null);
    if (!navigator.mediaDevices || !window.MediaRecorder) return setProblem({ message: 'This browser cannot record audio.' });
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const release = () => stream.getTracks().forEach((t) => t.stop());
      if (!alive.current) return release();
      const type = ['audio/webm', 'audio/mp4', 'audio/ogg'].find((t) => MediaRecorder.isTypeSupported(t));
      const chunks = [];
      const rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
      rec.ondataavailable = (e) => chunks.push(e.data);
      rec.onstop = () => {
        release();
        if (!alive.current) return;
        const blob = new Blob(chunks, { type: rec.mimeType.split(';')[0] });
        setClip({ blob, url: URL.createObjectURL(blob) });
        setRecording(false);
      };
      recorder.current = rec;
      send.reset();
      setClip(null);
      rec.start();
      setRecording(true);
    } catch {
      setProblem({ message: 'Allow microphone access in your browser settings, then try again.' });
    }
  };
  const data = send.data;
  return (
    <form className="space-y-4 border-t border-line pt-4" onSubmit={handleSubmit((v) => send.mutate(v))}>
      <h2 className="text-xl font-bold">Ask by voice</h2>
      <Field label="Crop" options={farm.crops} {...register('crop')} />
      <Field label="Growth stage" error={errors.growthStage} {...register('growthStage', { required: true, maxLength: 60 })} />
      <Field label="Language" options={LANGUAGES} {...register('language')} />
      <button type="button" className="flex min-h-12 items-center gap-2 rounded-lg border border-leaf px-5" onClick={recording ? stop : start}>
        {recording ? <><Square size={18} /> Stop recording</> : <><Mic size={18} /> Start recording</>}
      </button>
      {clip && <audio controls src={clip.url} aria-label="Your recording" />}
      <ErrorNote error={problem || send.error} />
      <Button busy={send.isPending} disabled={!clip}>Send recording</Button>
      {data && <section aria-live="polite" className="space-y-2 bg-white p-4">
        <p><b>You asked:</b> {data.transcript}</p>
        <p className="whitespace-pre-wrap">{data.answer}</p>
        {data.audio && <audio controls src={`data:${data.audio.contentType};base64,${data.audio.audioBase64}`} />}
        <p className="text-sm">{data.notice}</p>
      </section>}
    </form>
  );
}
