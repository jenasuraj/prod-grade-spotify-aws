import {
  Pause,
  Play,
  Repeat,
  Repeat1,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { formatTime } from '../../utils/helpers';

const RANGE =
  'h-1 cursor-pointer appearance-none rounded-full bg-transparent [&::-moz-range-thumb]:size-3 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-white [&::-webkit-slider-thumb]:size-3 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:opacity-0 [&::-webkit-slider-thumb]:transition group-hover/player:[&::-webkit-slider-thumb]:opacity-100';

const CONTROL = 'shrink-0 text-slate-400 transition hover:text-white';

const fill = (percent: number) => ({
  background: `linear-gradient(to right, var(--color-lime-300) ${percent}%, rgb(255 255 255 / 0.12) ${percent}%)`,
});

interface AudioPlayerProps {
  src: string;
  title: string;
  compact?: boolean; // no volume controls, for narrow cards
  autoPlay?: boolean;
  startAt?: number; // seconds, to resume where you left off
  onSavePosition?: (seconds: number) => void; // on pause, every few seconds and on leaving the page
  loop?: boolean; // repeat this song
  onLoopToggle?: () => void; // each of these shows its button only when given
  onPrevious?: () => void;
  onNext?: () => void;
  onEnded?: () => void;
  onListen?: (seconds: number) => void; // each bit of time actually played, for listening stats
}

export default function AudioPlayer({
  src,
  title,
  compact,
  autoPlay,
  startAt = 0,
  onSavePosition,
  loop,
  onLoopToggle,
  onPrevious,
  onNext,
  onEnded,
  onListen,
}: AudioPlayerProps) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [unavailable, setUnavailable] = useState(false);
  const lastSaved = useRef(startAt);
  const lastTime = useRef(startAt);
  // One song at a time: another audio player starting pauses this one (videos don't count)
  useEffect(() => {
    const handlePlay = (e: Event) => {
      if (e.target instanceof HTMLAudioElement && e.target !== audio.current)
        audio.current?.pause();
    };
    document.addEventListener('play', handlePlay, true);
    return () => document.removeEventListener('play', handlePlay, true);
  }, []);
  // Closing or reloading the tab fires pagehide; it's the last chance to save the position
  useEffect(() => {
    if (!onSavePosition) return;
    const handlePageHide = () => onSavePosition(audio.current?.currentTime ?? 0);
    window.addEventListener('pagehide', handlePageHide);
    return () => window.removeEventListener('pagehide', handlePageHide);
  }, [onSavePosition]);
  const save = (seconds: number) => {
    lastSaved.current = seconds;
    onSavePosition?.(seconds);
  };
  // Saved every 5s too, so a crashed or killed tab loses at most that much.
  // Only small forward steps count as listening: a seek or a loop back to 0 jumps further
  const handleTimeUpdate = (seconds: number) => {
    const played = seconds - lastTime.current;
    lastTime.current = seconds;
    if (played > 0 && played < 2) onListen?.(played);
    setCurrent(seconds);
    if (Math.abs(seconds - lastSaved.current) >= 5) save(seconds);
  };
  const handleLoaded = (el: HTMLAudioElement) => {
    setDuration(el.duration);
    if (!startAt) return;
    el.currentTime = startAt;
    setCurrent(startAt);
  };
  const handlePause = (el: HTMLAudioElement) => {
    setPlaying(false);
    save(el.currentTime);
  };
  // With loop on the browser restarts the song itself and never fires ended
  const handleEnded = () => {
    setPlaying(false);
    onEnded?.();
  };
  const handleToggle = () => {
    const el = audio.current;
    if (!el) return;
    if (el.paused) void el.play().catch(() => setUnavailable(true));
    else el.pause();
  };
  const handleSeek = (e: ChangeEvent<HTMLInputElement>) => {
    const time = Number(e.target.value);
    if (audio.current) audio.current.currentTime = time;
    setCurrent(time);
  };
  const handleVolume = (e: ChangeEvent<HTMLInputElement>) => {
    const level = Number(e.target.value);
    if (audio.current) audio.current.volume = level;
    setVolume(level);
  };
  const handleMute = () => {
    const level = volume ? 0 : 1;
    if (audio.current) audio.current.volume = level;
    setVolume(level);
  };
  const percent = duration ? (current / duration) * 100 : 0;

  return (
    <div className="group/player flex min-w-0 items-center gap-3">
      <audio
        ref={audio}
        src={src}
        autoPlay={autoPlay}
        loop={loop}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={(e) => handlePause(e.currentTarget)}
        onEnded={handleEnded}
        onTimeUpdate={(e) => handleTimeUpdate(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => handleLoaded(e.currentTarget)}
        onError={() => setUnavailable(true)}
      />
      {onPrevious && (
        <button type="button" onClick={onPrevious} aria-label="Previous song" className={CONTROL}>
          <SkipBack className="size-5 fill-current" />
        </button>
      )}
      <button
        type="button"
        onClick={handleToggle}
        disabled={unavailable}
        aria-label={`${playing ? 'Pause' : 'Play'} ${title}`}
        className="grid size-9 shrink-0 place-items-center rounded-full bg-white text-ink-950 transition hover:scale-105 hover:bg-lime-300 active:scale-95 disabled:bg-ink-700 disabled:text-slate-500 motion-reduce:transition-none motion-reduce:hover:scale-100"
      >
        {playing ? (
          <Pause className="size-4 fill-current" />
        ) : (
          <Play className="size-4 translate-x-px fill-current" />
        )}
      </button>
      {onNext && (
        <button type="button" onClick={onNext} aria-label="Next song" className={CONTROL}>
          <SkipForward className="size-5 fill-current" />
        </button>
      )}
      {unavailable ? (
        <span className="text-xs text-slate-500">Audio unavailable</span>
      ) : (
        <>
          <span className="w-9 shrink-0 text-right text-[11px] text-slate-400 tabular-nums">
            {formatTime(current)}
          </span>
          <input
            type="range"
            min={0}
            max={duration || 0}
            step={0.1}
            value={current}
            onChange={handleSeek}
            aria-label={`Seek ${title}`}
            style={fill(percent)}
            className={`${RANGE} min-w-0 flex-1`}
          />
          <span className="w-9 shrink-0 text-[11px] text-slate-500 tabular-nums">
            {formatTime(duration)}
          </span>
          {onLoopToggle && (
            <button
              type="button"
              onClick={onLoopToggle}
              aria-label="Repeat this song"
              aria-pressed={!!loop}
              className={`${CONTROL} relative ${loop ? 'text-lime-300 hover:text-lime-200' : ''}`}
            >
              {/* Off: plain repeat. On: repeat-one in lime with a dot under it, like Spotify */}
              {loop ? <Repeat1 className="size-5" /> : <Repeat className="size-5" />}
              {loop && (
                <span className="absolute -bottom-1.5 left-1/2 size-1 -translate-x-1/2 rounded-full bg-lime-300" />
              )}
            </button>
          )}
          {!compact && (
            <>
              <button
                type="button"
                onClick={handleMute}
                aria-label={volume ? 'Mute' : 'Unmute'}
                className="hidden shrink-0 text-slate-400 transition hover:text-white sm:block"
              >
                {volume ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={volume}
                onChange={handleVolume}
                aria-label="Volume"
                style={fill(volume * 100)}
                className={`${RANGE} hidden w-16 shrink-0 lg:block`}
              />
            </>
          )}
        </>
      )}
    </div>
  );
}
