import { useEffect, useMemo, useRef, useState } from 'react';
import { dataUrlToBlob, formatAudioDuration, isValidAudioUrl } from '../lib/audioUtils';

interface AudioMessagePlayerProps {
  src: string;
  durationSec?: number;
  variant?: 'self' | 'other' | 'preview';
}

const WAVE_BARS = [
  0.34, 0.62, 0.86, 0.48, 0.94, 0.72, 0.4, 0.88, 0.98, 0.56, 0.78, 0.44, 0.9, 0.66, 0.5, 0.82,
  0.58, 0.36,
];

const SPEEDS = [1, 1.5, 2] as const;

export function AudioMessagePlayer({
  src,
  durationSec,
  variant = 'other',
}: AudioMessagePlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [totalDuration, setTotalDuration] = useState<number>(durationSec || 0);
  const [speedIdx, setSpeedIdx] = useState(0);
  const [failed, setFailed] = useState(false);
  const [playbackUrl, setPlaybackUrl] = useState('');

  const safeSrc = useMemo(() => (isValidAudioUrl(src) ? src.trim() : ''), [src]);

  // Convert base64 data URI to a native Blob Object URL for glitch-free decoding & seeking
  useEffect(() => {
    if (!safeSrc) {
      setPlaybackUrl('');
      return;
    }

    let objectUrl: string | null = null;
    if (safeSrc.startsWith('data:audio/')) {
      const blob = dataUrlToBlob(safeSrc);
      if (blob) {
        objectUrl = URL.createObjectURL(blob);
        setPlaybackUrl(objectUrl);
      } else {
        setPlaybackUrl(safeSrc);
      }
    } else {
      setPlaybackUrl(safeSrc);
    }

    setTotalDuration(durationSec || 0);
    setCurrentTime(0);
    setPlaying(false);
    setFailed(false);

    return () => {
      if (audioRef.current) {
        try {
          audioRef.current.pause();
        } catch {
          // Ignore
        }
      }
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [safeSrc, durationSec]);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.playbackRate = SPEEDS[speedIdx];
  }, [speedIdx]);

  if (!safeSrc || !playbackUrl) return null;

  const progress =
    totalDuration > 0 ? Math.max(0, Math.min(1, currentTime / totalDuration)) : 0;

  const togglePlay = async () => {
    const el = audioRef.current;
    if (!el) return;
    if (playing) {
      el.pause();
      setPlaying(false);
      return;
    }

    // Pause any other audio players on screen so two voice notes never overlap
    if (typeof document !== 'undefined') {
      document.querySelectorAll('audio').forEach((other) => {
        if (other !== el && !other.paused) {
          try {
            other.pause();
          } catch {
            // Ignore
          }
        }
      });
    }

    try {
      el.playbackRate = SPEEDS[speedIdx];
      await el.play();
      setPlaying(true);
    } catch {
      setFailed(true);
      setPlaying(false);
    }
  };

  const handleSeek = (ratio: number) => {
    const el = audioRef.current;
    if (!el || !Number.isFinite(totalDuration) || totalDuration <= 0) return;
    const target = Math.max(0, Math.min(totalDuration, ratio * totalDuration));
    el.currentTime = target;
    setCurrentTime(target);
  };

  const cycleSpeed = () => {
    setSpeedIdx((prev) => (prev + 1) % SPEEDS.length);
  };

  const isPreview = variant === 'preview';
  const containerClasses = isPreview
    ? 'bg-surface-container/90 border border-sage-green/45 text-on-surface'
    : 'bg-black/15 border border-black/10 text-current';

  const playButtonClasses = isPreview
    ? 'bg-secondary text-on-secondary hover:bg-primary-soft'
    : 'bg-white/90 text-[#2E2538] hover:bg-white shadow-sm';

  const activeBarClass = isPreview ? 'bg-sage-green' : 'bg-current opacity-95';
  const idleBarClass = isPreview ? 'bg-soft-lilac/35' : 'bg-current opacity-30';

  if (failed) {
    return (
      <div className={`rounded-[14px] px-3 py-2 flex items-center gap-2 text-[11px] ${containerClasses}`}>
        <span className="material-symbols-outlined text-[18px] opacity-80" aria-hidden="true">
          volume_off
        </span>
        <span>No se pudo reproducir esta nota de voz en este navegador.</span>
      </div>
    );
  }

  return (
    <div
      className={`rounded-[14px] px-2.5 py-2 flex items-center gap-2.5 min-w-[215px] max-w-full ${containerClasses}`}
    >
      <audio
        ref={audioRef}
        src={playbackUrl}
        preload="metadata"
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) {
            setTotalDuration(d);
          }
        }}
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          setCurrentTime(el.currentTime);
          if (Number.isFinite(el.duration) && el.duration > 0 && el.duration !== totalDuration) {
            setTotalDuration(el.duration);
          }
        }}
        onEnded={() => {
          setPlaying(false);
          setCurrentTime(0);
        }}
        onPause={() => setPlaying(false)}
        onPlay={() => setPlaying(true)}
        onError={() => {
          setFailed(true);
          setPlaying(false);
        }}
        className="hidden"
      />

      <button
        type="button"
        onClick={togglePlay}
        aria-label={playing ? 'Pausar nota de voz' : 'Reproducir nota de voz'}
        className={`w-9 h-9 rounded-full inline-flex items-center justify-center shrink-0 transition-transform active:scale-95 ${playButtonClasses}`}
      >
        <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
          {playing ? 'pause' : 'play_arrow'}
        </span>
      </button>

      <div className="flex-1 min-w-0 flex flex-col gap-1">
        {/* Interactive Waveform */}
        <div
          role="slider"
          aria-label="Progreso de nota de voz"
          aria-valuemin={0}
          aria-valuemax={Math.round(totalDuration || 0)}
          aria-valuenow={Math.round(currentTime)}
          tabIndex={0}
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const ratio = rect.width > 0 ? (e.clientX - rect.left) / rect.width : 0;
            handleSeek(ratio);
          }}
          className="h-6 flex items-center gap-[3px] cursor-pointer select-none"
        >
          {WAVE_BARS.map((heightRatio, idx) => {
            const barPos = (idx + 0.5) / WAVE_BARS.length;
            const filled = barPos <= progress;
            return (
              <span
                key={idx}
                style={{ height: `${Math.round(heightRatio * 100)}%` }}
                className={`flex-1 rounded-full transition-colors duration-100 ${
                  filled ? activeBarClass : idleBarClass
                }`}
              />
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-2 text-[10px] leading-none">
          <span className="inline-flex items-center gap-1 font-label opacity-85">
            <span className="material-symbols-outlined text-[12px]" aria-hidden="true">
              mic
            </span>
            <span>Nota de voz</span>
          </span>
          <span className="font-mono tabular-nums opacity-90">
            {playing || currentTime > 0
              ? `${formatAudioDuration(currentTime)} / ${formatAudioDuration(totalDuration)}`
              : formatAudioDuration(totalDuration)}
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={cycleSpeed}
        title="Cambiar velocidad de reproducción"
        aria-label={`Velocidad ${SPEEDS[speedIdx]}x`}
        className="px-1.5 py-0.5 rounded-full bg-black/15 hover:bg-black/25 font-mono text-[10px] font-semibold tabular-nums shrink-0 transition-colors"
      >
        {SPEEDS[speedIdx]}x
      </button>
    </div>
  );
}
