// A tiny WebAudio synth: every sound is an oscillator or a filtered noise burst shaped by
// an envelope, so the game ships no audio files. The context is created lazily on the
// first user gesture, as browsers require; before that, and in screenshot scenes, every
// call is a no-op.

export function createAudio() {
  let context = null;
  let master = null;

  const ensure = () => {
    if (context) {
      if (context.state === 'suspended') context.resume();
      return true;
    }
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return false;
    context = new Ctor();
    master = context.createGain();
    master.gain.value = 0.16;
    master.connect(context.destination);
    return true;
  };

  const tone = (frequency, seconds, type, slideTo, delay = 0) => {
    if (!ensure()) return;
    const start = context.currentTime + delay;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
    gain.gain.setValueAtTime(1, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    osc.connect(gain).connect(master);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  };

  const noise = (seconds, cutoff, delay = 0) => {
    if (!ensure()) return;
    const start = context.currentTime + delay;
    const length = Math.max(1, Math.floor(context.sampleRate * seconds));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = context.createGain();
    gain.gain.value = 0.9;
    source.connect(filter).connect(gain).connect(master);
    source.start(start);
  };

  return {
    unlock: ensure,
    drill() { noise(0.09, 900); tone(140, 0.08, 'square', 70); },
    crystal() { tone(880, 0.09, 'sine', 1320); tone(1320, 0.12, 'sine', 1760, 0.05); },
    graze() { tone(520, 0.05, 'triangle', 760); },
    crash() { noise(0.28, 420); tone(90, 0.3, 'sawtooth', 40); },
    repair() { tone(520, 0.1, 'sine', 660); tone(660, 0.1, 'sine', 880, 0.08); },
    wave() { tone(392, 0.1, 'square'); tone(523, 0.1, 'square', null, 0.09); tone(659, 0.16, 'square', null, 0.18); },
    over() { tone(392, 0.18, 'triangle', 380); tone(330, 0.18, 'triangle', 320, 0.16); tone(262, 0.34, 'triangle', 196, 0.32); },
  };
}
