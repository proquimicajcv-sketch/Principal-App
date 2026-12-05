import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  blobToDataUrl,
  formatAudioDuration,
  getSupportedAudioMimeType,
  MAX_AUDIO_DATA_URL_LENGTH,
  MAX_AUDIO_RECORDING_SEC,
  processUploadedAudioFile,
} from '../lib/audioUtils';
import { AudioMessagePlayer } from './AudioMessagePlayer';

interface VoiceRecorderBarProps {
  autoStart?: boolean;
  onSendAudio: (payload: { audioUrl: string; audioDurationSec: number }) => Promise<void>;
  onCancel: () => void;
}

const REC_BAR_HEIGHTS = [35, 65, 90, 50, 82, 42, 95, 68, 48, 88, 60, 76, 44, 58];

export function VoiceRecorderBar({
  autoStart = true,
  onSendAudio,
  onCancel,
}: VoiceRecorderBarProps) {
  const [status, setStatus] = useState<'idle' | 'recording' | 'preview' | 'sending'>('idle');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [previewAudioUrl, setPreviewAudioUrl] = useState('');
  const [previewDurationSec, setPreviewDurationSec] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');

  // Keep latest callbacks in refs so parent re-renders NEVER restart recording
  const onSendAudioRef = useRef(onSendAudio);
  const onCancelRef = useRef(onCancel);
  useEffect(() => {
    onSendAudioRef.current = onSendAudio;
    onCancelRef.current = onCancel;
  }, [onSendAudio, onCancel]);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const startedAtRef = useRef<number>(0);
  const sendImmediatelyRef = useRef<boolean>(false);
  const discardedRef = useRef<boolean>(false);
  const sessionIdRef = useRef<number>(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const cleanupStreams = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    mediaRecorderRef.current = null;
  }, []);

  const stopRecording = useCallback((sendNow: boolean) => {
    sendImmediatelyRef.current = sendNow;
    const rec = mediaRecorderRef.current;
    if (rec && rec.state === 'recording') {
      rec.stop();
    }
  }, []);

  const startRecording = useCallback(async () => {
    // Cancel any previous in-flight session cleanly before starting a new one
    sessionIdRef.current += 1;
    const mySessionId = sessionIdRef.current;

    const prevRec = mediaRecorderRef.current;
    if (prevRec && prevRec.state !== 'inactive') {
      discardedRef.current = true;
      try {
        prevRec.stop();
      } catch {
        // Ignore
      }
    }
    cleanupStreams();

    // Pause any playing chat audio so the microphone never picks up playback echo
    if (typeof document !== 'undefined') {
      document.querySelectorAll('audio').forEach((el) => {
        try {
          el.pause();
        } catch {
          // Ignore
        }
      });
    }

    setErrorMsg('');
    setPreviewAudioUrl('');
    setPreviewDurationSec(0);
    setElapsedSec(0);
    discardedRef.current = false;
    sendImmediatelyRef.current = false;

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setErrorMsg(
        'Este navegador no permite grabar micrófono directamente. Puedes subir un archivo de audio corto.'
      );
      setStatus('idle');
      return;
    }

    try {
      // Clean mono 48kHz voice constraints; disable autoGainControl to prevent room-echo pumping
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: { ideal: 1 },
          sampleRate: { ideal: 48000 },
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: false,
        },
      });

      // If unmounted or superseded while awaiting microphone permission, stop immediately
      if (sessionIdRef.current !== mySessionId) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      streamRef.current = stream;

      const mimeType = getSupportedAudioMimeType();
      const options: MediaRecorderOptions = {
        // 48 kbps mono Opus/AAC gives natural, clear speech without metallic artifacts
        audioBitsPerSecond: 48000,
      };
      if (mimeType) {
        options.mimeType = mimeType;
      }

      const recorder = new MediaRecorder(stream, options);
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];
      startedAtRef.current = Date.now();

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        const finalDuration = Math.max(
          1,
          Math.min(MAX_AUDIO_RECORDING_SEC, Math.round((Date.now() - startedAtRef.current) / 1000))
        );
        const recordedMime = recorder.mimeType || mimeType || 'audio/webm';
        const blobs = chunksRef.current;
        cleanupStreams();

        if (discardedRef.current || sessionIdRef.current !== mySessionId) {
          return;
        }

        if (blobs.length === 0) {
          setErrorMsg('No se capturó audio. Intenta grabar de nuevo.');
          setStatus('idle');
          return;
        }

        try {
          const blob = new Blob(blobs, { type: recordedMime });
          const dataUrl = await blobToDataUrl(blob);
          if (dataUrl.length > MAX_AUDIO_DATA_URL_LENGTH) {
            setErrorMsg(
              'La nota de voz superó el tamaño permitido. Intenta grabar un mensaje más breve.'
            );
            setStatus('idle');
            return;
          }

          if (sendImmediatelyRef.current) {
            setStatus('sending');
            await onSendAudioRef.current({ audioUrl: dataUrl, audioDurationSec: finalDuration });
            onCancelRef.current();
            return;
          }

          setPreviewAudioUrl(dataUrl);
          setPreviewDurationSec(finalDuration);
          setStatus('preview');
        } catch (err) {
          setErrorMsg(
            err instanceof Error ? err.message : 'No se pudo procesar la grabación de audio.'
          );
          setStatus('idle');
        }
      };

      // Record as one continuous clean container (no choppy timeslice chunks)
      recorder.start();
      setStatus('recording');

      timerRef.current = window.setInterval(() => {
        const sec = Math.floor((Date.now() - startedAtRef.current) / 1000);
        setElapsedSec(sec);
        if (sec >= MAX_AUDIO_RECORDING_SEC) {
          stopRecording(false);
        }
      }, 250);
    } catch (err) {
      if (sessionIdRef.current !== mySessionId) return;
      cleanupStreams();
      const name = err instanceof DOMException ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setErrorMsg(
          'Permiso de micrófono denegado. Habilítalo en tu navegador o sube un archivo de audio.'
        );
      } else if (name === 'NotFoundError') {
        setErrorMsg('No se detectó micrófono. Puedes subir un archivo de audio desde tu equipo.');
      } else {
        setErrorMsg('No se pudo activar el micrófono. Puedes intentar de nuevo o subir un audio.');
      }
      setStatus('idle');
    }
  }, [cleanupStreams, stopRecording]);

  useEffect(() => {
    if (autoStart) {
      void startRecording();
    }
    return () => {
      sessionIdRef.current += 1;
      discardedRef.current = true;
      const rec = mediaRecorderRef.current;
      if (rec && rec.state !== 'inactive') {
        try {
          rec.stop();
        } catch {
          // Ignore stop errors during unmount
        }
      }
      cleanupStreams();
    };
  }, [autoStart, startRecording, cleanupStreams]);

  const handleDiscard = () => {
    sessionIdRef.current += 1;
    discardedRef.current = true;
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== 'inactive') {
      try {
        rec.stop();
      } catch {
        // Ignore
      }
    }
    cleanupStreams();
    onCancelRef.current();
  };

  const handleSendPreview = async () => {
    if (!previewAudioUrl || status === 'sending') return;
    setStatus('sending');
    try {
      await onSendAudioRef.current({
        audioUrl: previewAudioUrl,
        audioDurationSec: previewDurationSec || 1,
      });
      onCancelRef.current();
    } catch {
      setErrorMsg('No se pudo enviar el audio. Intenta nuevamente.');
      setStatus('preview');
    }
  };

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    try {
      const processed = await processUploadedAudioFile(file);
      setPreviewAudioUrl(processed.audioUrl);
      setPreviewDurationSec(processed.durationSec);
      setStatus('preview');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo cargar el audio.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="mx-3 mb-2 rounded-[18px] bg-surface-container-high border border-sage-green/65 p-3 flex flex-col gap-2.5 shadow-lg shrink-0">
      {status === 'recording' && (
        <>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="relative flex h-2.5 w-2.5 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#FF5449] opacity-80" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#FF5449]" />
              </span>
              <span className="font-label text-[12px] font-medium text-on-surface">
                Grabando nota de voz...
              </span>
            </div>
            <span className="font-mono text-[12px] text-[#FFB4AB] tabular-nums shrink-0">
              {formatAudioDuration(elapsedSec)} / {formatAudioDuration(MAX_AUDIO_RECORDING_SEC)}
            </span>
          </div>

          {/* Smooth visual recording indicator (no AudioContext tapping the mic stream) */}
          <div className="h-7 px-2.5 rounded-[12px] bg-surface-container/80 border border-outline-variant/60 flex items-center gap-1.5">
            {REC_BAR_HEIGHTS.map((h, idx) => (
              <span
                key={idx}
                style={{
                  height: `${h}%`,
                  animationDelay: `${(idx % 5) * 140}ms`,
                }}
                className="flex-1 rounded-full bg-sage-green/85 animate-pulse"
              />
            ))}
          </div>

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleDiscard}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-surface-container text-[#FFB4AB] border border-[#FFB4AB]/30 hover:bg-[#93000A]/35 text-[11px] font-label transition-colors"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                delete
              </span>
              <span>Cancelar</span>
            </button>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => stopRecording(false)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-surface-container text-on-surface border border-outline-variant hover:border-sage-green text-[11px] font-label transition-colors"
              >
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  stop_circle
                </span>
                <span>Escuchar</span>
              </button>

              <button
                type="button"
                onClick={() => stopRecording(true)}
                className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-secondary text-on-secondary hover:bg-primary-soft text-[11px] font-label font-medium transition-colors"
              >
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  send
                </span>
                <span>Enviar</span>
              </button>
            </div>
          </div>
        </>
      )}

      {status === 'preview' && previewAudioUrl && (
        <>
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-[11px] font-medium text-sage-green flex items-center gap-1">
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                graphic_eq
              </span>
              <span>Vista previa de nota de voz</span>
            </span>
            <button
              type="button"
              onClick={handleDiscard}
              aria-label="Descartar audio"
              className="text-soft-lilac hover:text-[#FFB4AB] transition-colors"
            >
              <span className="material-symbols-outlined text-[16px]">close</span>
            </button>
          </div>

          <AudioMessagePlayer
            src={previewAudioUrl}
            durationSec={previewDurationSec}
            variant="preview"
          />

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleDiscard}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-surface-container text-[#FFB4AB] border border-[#FFB4AB]/30 hover:bg-[#93000A]/35 text-[11px] font-label transition-colors"
              >
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  delete
                </span>
                <span>Borrar</span>
              </button>
              <button
                type="button"
                onClick={() => void startRecording()}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-surface-container text-soft-lilac hover:text-on-surface border border-outline-variant text-[11px] font-label transition-colors"
              >
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  mic
                </span>
                <span>Grabar otro</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleSendPreview}
              className="inline-flex items-center gap-1 px-4 py-1.5 rounded-full bg-secondary text-on-secondary hover:bg-primary-soft text-[11px] font-label font-medium transition-colors"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                send
              </span>
              <span>Enviar audio</span>
            </button>
          </div>
        </>
      )}

      {status === 'sending' && (
        <div className="flex items-center justify-center gap-2 py-2 text-[12px] text-sage-green font-label">
          <span className="material-symbols-outlined text-[18px] animate-spin" aria-hidden="true">
            progress_activity
          </span>
          <span>Enviando nota de voz...</span>
        </div>
      )}

      {status === 'idle' && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-[11px] font-medium text-sage-green flex items-center gap-1">
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                mic
              </span>
              <span>Enviar nota de voz o audio</span>
            </span>
            <button
              type="button"
              onClick={handleDiscard}
              aria-label="Cerrar grabadora"
              className="text-soft-lilac hover:text-on-surface"
            >
              <span className="material-symbols-outlined text-[16px]">close</span>
            </button>
          </div>

          {errorMsg && (
            <p className="text-[11px] leading-[16px] text-[#FFDAD6] bg-[#93000A]/35 border border-[#FFB4AB]/30 rounded-[12px] px-2.5 py-1.5">
              {errorMsg}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void startRecording()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-secondary text-on-secondary hover:bg-primary-soft text-[11px] font-label font-medium transition-colors"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                mic
              </span>
              <span>Reintentar micrófono</span>
            </button>

            <label className="cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-surface-container text-on-surface border border-outline-variant hover:border-sage-green text-[11px] font-label transition-colors">
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                audio_file
              </span>
              <span>Subir archivo de audio</span>
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
          </div>
        </div>
      )}
    </div>
  );
}
