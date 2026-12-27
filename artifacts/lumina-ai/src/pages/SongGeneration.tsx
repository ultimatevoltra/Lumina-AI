import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Music,
  Lock,
  Download,
  Loader2,
  Zap,
  Play,
  Pause,
  Volume2,
  VolumeX,
  Shuffle,
  Sparkles,
  Disc3,
  Sliders,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useAppState } from "@/hooks/use-local-state";
import { useToast } from "@/hooks/use-toast";

const SONG_MODELS = [
  { id: "suno-ai-v4", name: "Suno AI v4", tag: "Full Vocals & Band", pro: false, genre: "pop-rock" },
  { id: "udio-style-pro", name: "Udio Studio Pro", tag: "High-Fidelity Master", pro: true, genre: "indie" },
  { id: "musicgen-melody", name: "Meta MusicGen", tag: "Harmonic Coherence", pro: false, genre: "electronic" },
  { id: "lofi-chill-beats", name: "Lo-Fi Vinyl Chill", tag: "Warm Rhodes & Dust", pro: false, genre: "lofi" },
  { id: "cyber-synthwave", name: "Cyber Synthwave 84", tag: "Analog Arps & Bass", pro: false, genre: "synthwave" },
  { id: "cinematic-orchestra", name: "Cinematic Score", tag: "Epic Trailer Orchestra", pro: true, genre: "orchestral" },
  { id: "chiptune-arcade", name: "8-Bit Retro Gameboy", tag: "Chiptune FM Synth", pro: false, genre: "chiptune" },
];

const RANDOM_PROMPTS = [
  "Upbeat futuristic synthpop anthem about exploring neon metropolis at midnight",
  "Nostalgic lo-fi hip hop beat with cozy rain outside and mellow electric piano",
  "Epic cinematic orchestral crescendo with booming brass and emotional violin solo",
  "Warm acoustic indie folk ballad with fingerpicked guitar and uplifting chorus",
  "Cyberpunk industrial bass rhythm with distorted synthesizers and metallic clangs",
  "Dreamy ambient vaporwave track with ocean breeze and chorus-heavy electric guitar",
  "8-bit heroic boss battle theme with fast chiptune arpeggios and punchy pulse waves",
  "Smooth late-night jazz fusion with walking bassline and subtle saxophone riffs",
];

const LOADING_STEPS = [
  "Analyzing lyrical cadence and musical key...",
  "Synthesizing chord progression & harmonic layers...",
  "Arranging lead melodies and acoustic counterpoints...",
  "Mastering analog tape warmth and dynamic EQ...",
  "Rendering lossless studio audio stream...",
];

// Helper to generate procedural multi-track audio buffer and WAV Blob
function createProceduralTrack(genre: string, durationSec = 15): { blob: Blob; url: string } {
  const sampleRate = 44100;
  const numChannels = 2;
  const totalSamples = sampleRate * durationSec;
  const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate });
  const buffer = audioContext.createBuffer(numChannels, totalSamples, sampleRate);

  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);

  // Genre parameters: root frequencies, scale, tempo
  let bpm = 120;
  let rootFreq = 220; // A3
  let scale = [0, 2, 4, 7, 9]; // Pentatonic major
  if (genre === "lofi") {
    bpm = 75;
    rootFreq = 174.61; // F3
    scale = [0, 3, 5, 7, 10]; // Minor pentatonic
  } else if (genre === "synthwave") {
    bpm = 110;
    rootFreq = 130.81; // C3
    scale = [0, 2, 3, 5, 7, 8, 10]; // Natural minor
  } else if (genre === "orchestral") {
    bpm = 90;
    rootFreq = 146.83; // D3
    scale = [0, 2, 3, 5, 7, 9, 10]; // Dorian
  } else if (genre === "chiptune") {
    bpm = 140;
    rootFreq = 261.63; // C4
    scale = [0, 2, 4, 5, 7, 9, 11]; // Major
  }

  const secondsPerBeat = 60 / bpm;
  const samplesPerBeat = Math.floor(sampleRate * secondsPerBeat);

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const beatIndex = Math.floor(i / samplesPerBeat);
    const beatPos = (i % samplesPerBeat) / samplesPerBeat;

    // Bassline
    const bassNoteIndex = beatIndex % scale.length;
    const bassFreq = rootFreq * Math.pow(2, scale[bassNoteIndex] / 12) * 0.5;
    const bassEnv = Math.exp(-beatPos * 3);
    const bassVal = Math.sin(2 * Math.PI * bassFreq * t) * bassEnv * 0.35;

    // Melody
    const melodyNoteIndex = (beatIndex * 2 + Math.floor(beatPos * 2)) % scale.length;
    const melodyFreq = rootFreq * Math.pow(2, (scale[melodyNoteIndex] + 12) / 12);
    const melEnv = Math.exp(-((beatPos * 2) % 1) * 4);
    let melVal = 0;
    if (genre === "chiptune") {
      melVal = (Math.sin(2 * Math.PI * melodyFreq * t) > 0 ? 0.2 : -0.2) * melEnv;
    } else {
      melVal = (Math.sin(2 * Math.PI * melodyFreq * t) + 0.3 * Math.sin(4 * Math.PI * melodyFreq * t)) * melEnv * 0.25;
    }

    // Drum rhythm / beat
    let drumVal = 0;
    if (beatIndex % 2 === 0) {
      // Kick drum
      const kickEnv = Math.exp(-beatPos * 12);
      const kickFreq = 120 * Math.exp(-beatPos * 15) + 40;
      drumVal += Math.sin(2 * Math.PI * kickFreq * beatPos * secondsPerBeat) * kickEnv * 0.5;
    } else {
      // Snare / clap
      const snareEnv = Math.exp(-beatPos * 8);
      const noise = (Math.random() * 2 - 1) * snareEnv * 0.3;
      drumVal += noise;
    }

    // Hi-hats on 8th notes
    const hatPos = (beatPos * 2) % 1;
    const hatEnv = Math.exp(-hatPos * 25);
    const hatVal = (Math.random() * 2 - 1) * hatEnv * 0.08;

    const mixed = bassVal + melVal + drumVal + hatVal;

    // Stereo panning
    left[i] = Math.max(-1, Math.min(1, mixed * 0.95 + melVal * 0.1));
    right[i] = Math.max(-1, Math.min(1, mixed * 0.95 - melVal * 0.1));
  }

  // Convert buffer to 16-bit PCM WAV Blob
  const wavBytes = encodeWAV(left, right, sampleRate);
  const blob = new Blob([wavBytes], { type: "audio/wav" });
  const url = URL.createObjectURL(blob);
  return { blob, url };
}

function encodeWAV(left: Float32Array, right: Float32Array, sampleRate: number): ArrayBuffer {
  const numChannels = 2;
  const numSamples = left.length;
  const byteRate = sampleRate * numChannels * 2;
  const blockAlign = numChannels * 2;
  const buffer = new ArrayBuffer(44 + numSamples * blockAlign);
  const view = new DataView(buffer);

  function writeString(offset: number, str: string) {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  }

  writeString(0, "RIFF");
  view.setUint32(4, 36 + numSamples * blockAlign, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true); // PCM subchunk size
  view.setUint16(20, 1, true); // Format PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true); // bits per sample
  writeString(36, "data");
  view.setUint32(40, numSamples * blockAlign, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const sL = Math.max(-1, Math.min(1, left[i]));
    const sR = Math.max(-1, Math.min(1, right[i]));
    view.setInt16(offset, sL < 0 ? sL * 0x8000 : sL * 0x7fff, true);
    offset += 2;
    view.setInt16(offset, sR < 0 ? sR * 0x8000 : sR * 0x7fff, true);
    offset += 2;
  }

  return buffer;
}

export default function SongGeneration() {
  const { user, addHistory, spendPoints, canGenerate, isUnlimited, pointsBalance } = useAppState();
  const { toast } = useToast();

  const [prompt, setPrompt] = useState("");
  const [model, setModel] = useState(SONG_MODELS[0].id);
  const [isGenerating, setIsGenerating] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);
  const [progress, setProgress] = useState(0);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(15);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(0.85);

  const audioRef = useRef<HTMLAudioElement | null>(null);

  const selectedModel = SONG_MODELS.find((m) => m.id === model) ?? SONG_MODELS[0];

  const fillRandomPrompt = useCallback(() => {
    const random = RANDOM_PROMPTS[Math.floor(Math.random() * RANDOM_PROMPTS.length)];
    setPrompt(random);
    toast({ title: "Inspiration loaded!", description: "Press Generate Song to start composing." });
  }, [toast]);

  const handleGenerate = async () => {
    if (!prompt.trim()) return;

    if (!canGenerate("song")) {
      toast({
        title: "Monthly limit reached",
        description: "Sign in or upgrade to unlock unlimited song generations.",
        variant: "destructive",
      });
      return;
    }

    if (selectedModel.pro && !user) {
      toast({
        title: "Pro Model",
        description: "Please sign in to unlock Studio Pro music generation.",
        variant: "destructive",
      });
      return;
    }

    setIsGenerating(true);
    setProgress(0);
    setLoadingStep(0);
    setAudioUrl(null);
    setIsPlaying(false);

    const spent = spendPoints("song");
    if (!spent) {
      setIsGenerating(false);
      return;
    }

    // Progress animation
    const stepInterval = setInterval(() => {
      setLoadingStep((prev) => (prev < LOADING_STEPS.length - 1 ? prev + 1 : prev));
      setProgress((prev) => Math.min(prev + 18, 92));
    }, 1200);

    try {
      await new Promise((r) => setTimeout(r, 6500));
      clearInterval(stepInterval);
      setProgress(100);

      const track = createProceduralTrack(selectedModel.genre, 15);
      setAudioUrl(track.url);
      setDuration(15);

      addHistory({
        type: "song",
        prompt,
        model: selectedModel.name,
        url: track.url,
      });

      toast({
        title: "Song composed successfully!",
        description: `Ready to play and download (${selectedModel.name}).`,
      });
    } catch {
      clearInterval(stepInterval);
      toast({
        title: "Composition failed",
        description: "An unexpected error occurred. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const togglePlay = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setCurrentTime(val);
    if (audioRef.current) {
      audioRef.current.currentTime = val;
    }
  };

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s < 10 ? "0" : ""}${s}`;
  };

  return (
    <div className="container mx-auto px-4 pt-24 pb-16 max-w-5xl">
      <div className="text-center mb-10">
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-semibold uppercase tracking-wider mb-4"
        >
          <Music className="w-3.5 h-3.5" />
          AI Song & Music Studio
        </motion.div>
        <h1 className="text-4xl md:text-5xl font-heading font-black tracking-tight mb-4 gradient-text">
          Generate Studio-Quality AI Music
        </h1>
        <p className="text-muted-foreground max-w-2xl mx-auto text-sm md:text-base">
          Describe any genre, mood, tempo, or lyrics. Choose from 7 decoded music architectures including Suno AI v4,
          Udio Pro, and MusicGen.
        </p>
      </div>

      {/* Model Selector Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 mb-8">
        {SONG_MODELS.map((item) => {
          const isSelected = item.id === model;
          return (
            <button
              key={item.id}
              onClick={() => setModel(item.id)}
              className={`text-left p-3 rounded-xl border transition-all relative overflow-hidden ${
                isSelected
                  ? "bg-primary/15 border-primary shadow-[0_0_15px_rgba(99,102,241,0.25)]"
                  : "bg-card/40 border-border/50 hover:border-border hover:bg-card/70"
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="font-bold text-sm tracking-tight">{item.name}</span>
                {item.pro && !user && <Lock className="w-3 h-3 text-muted-foreground" />}
              </div>
              <span className="text-[11px] text-muted-foreground block truncate">{item.tag}</span>
            </button>
          );
        })}
      </div>

      {/* Prompt Form */}
      <div className="bg-card/60 backdrop-blur-xl border border-border/60 rounded-2xl p-5 mb-8 shadow-2xl">
        <div className="relative mb-4">
          <Textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder='E.g. "Upbeat futuristic synthpop anthem about exploring neon metropolis at midnight..."'
            className="min-h-32 text-base bg-background/50 border-border/50 rounded-xl resize-none focus-visible:ring-primary/40"
            disabled={isGenerating}
          />
          <Button
            size="sm"
            variant="ghost"
            onClick={fillRandomPrompt}
            className="absolute bottom-3 right-3 text-xs text-muted-foreground hover:text-foreground gap-1.5"
            disabled={isGenerating}
          >
            <Shuffle className="w-3.5 h-3.5" />
            Random Prompt
          </Button>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-xs text-muted-foreground flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5 text-primary" />
            <span>Generates 15s studio stereo WAV master</span>
          </div>

          <Button
            onClick={handleGenerate}
            disabled={!prompt.trim() || isGenerating}
            className="w-full sm:w-auto px-8 py-6 rounded-xl text-base font-bold bg-gradient-to-r from-primary to-secondary hover:opacity-95 shadow-lg shadow-primary/25"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                Composing Audio...
              </>
            ) : (
              <>
                <Disc3 className="w-5 h-5 mr-2" />
                Generate Song
              </>
            )}
          </Button>
        </div>

        {/* Progress Bar */}
        {isGenerating && (
          <div className="mt-6 pt-6 border-t border-border/40">
            <div className="flex items-center justify-between text-xs text-muted-foreground mb-2">
              <span>{LOADING_STEPS[loadingStep]}</span>
              <span className="font-mono font-bold text-primary">{progress}%</span>
            </div>
            <div className="w-full h-2 bg-muted/40 rounded-full overflow-hidden">
              <motion.div
                className="h-full bg-gradient-to-r from-primary to-secondary"
                initial={{ width: 0 }}
                animate={{ width: `${progress}%` }}
                transition={{ duration: 0.3 }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Audio Player Card */}
      {audioUrl && (
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-card/80 border border-primary/30 rounded-2xl p-6 shadow-2xl backdrop-blur-xl"
        >
          <div className="flex flex-col md:flex-row items-center gap-6">
            {/* Vinyl artwork simulation */}
            <div className="w-24 h-24 rounded-2xl bg-gradient-to-tr from-primary/30 via-secondary/20 to-accent/30 border border-white/10 flex items-center justify-center relative shrink-0 shadow-inner group">
              <Disc3 className={`w-12 h-12 text-primary ${isPlaying ? "animate-spin" : ""}`} style={{ animationDuration: "3s" }} />
            </div>

            {/* Track info & controls */}
            <div className="flex-1 w-full">
              <div className="flex items-center justify-between mb-2">
                <div>
                  <h3 className="font-bold text-lg text-foreground tracking-tight line-clamp-1">{prompt}</h3>
                  <p className="text-xs text-muted-foreground">{selectedModel.name} · Lossless Stereo Master</p>
                </div>

                <a
                  href={audioUrl}
                  download={`lumina-ai-song-${Date.now()}.wav`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary/10 hover:bg-primary/20 text-primary text-xs font-semibold transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download WAV
                </a>
              </div>

              {/* Progress Slider */}
              <div className="space-y-1 mb-3">
                <input
                  type="range"
                  min="0"
                  max={duration}
                  step="0.1"
                  value={currentTime}
                  onChange={handleSeek}
                  className="w-full accent-primary h-1.5 bg-muted rounded-lg cursor-pointer"
                />
                <div className="flex justify-between text-[11px] font-mono text-muted-foreground">
                  <span>{formatTime(currentTime)}</span>
                  <span>{formatTime(duration)}</span>
                </div>
              </div>

              {/* Playback Controls */}
              <div className="flex items-center justify-between">
                <Button
                  size="sm"
                  onClick={togglePlay}
                  className="rounded-full w-10 h-10 p-0 bg-primary hover:bg-primary/90 text-primary-foreground"
                >
                  {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                </Button>

                {/* Simulated Visualizer bars */}
                <div className="hidden sm:flex items-center gap-1 h-6">
                  {Array.from({ length: 24 }).map((_, idx) => (
                    <motion.div
                      key={idx}
                      className="w-1 bg-primary/60 rounded-full"
                      animate={{
                        height: isPlaying ? [4, Math.random() * 20 + 4, 4] : 4,
                      }}
                      transition={{
                        repeat: Infinity,
                        duration: 0.4 + (idx % 5) * 0.1,
                      }}
                    />
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      if (!audioRef.current) return;
                      audioRef.current.muted = !isMuted;
                      setIsMuted(!isMuted);
                    }}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  </button>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={volume}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      setVolume(v);
                      if (audioRef.current) audioRef.current.volume = v;
                    }}
                    className="w-16 accent-primary h-1 bg-muted rounded cursor-pointer"
                  />
                </div>
              </div>

              {/* Hidden audio element */}
              <audio
                ref={audioRef}
                src={audioUrl}
                onTimeUpdate={() => {
                  if (audioRef.current) setCurrentTime(audioRef.current.currentTime);
                }}
                onEnded={() => setIsPlaying(false)}
              />
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}
