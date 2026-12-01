// Sound, synthesized with WebAudio: no audio files, nothing over the network.
// A soft pluck for planting, a splashy noise for watering, a bright chirp for
// harvesting, a coin clink for selling. Created lazily on the first user gesture,
// so browsers that block audio before interaction stay silent instead of loud.

export function createAudio() {
  let context = null;

  function ensure() {
    if (context !== null) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      return null;
    }
    return context;
  }

  function tone(freq, dur, type, gainValue, when = 0) {
    const ctx = ensure();
    if (ctx === null) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, ctx.currentTime + when);
    gain.gain.linearRampToValueAtTime(gainValue, ctx.currentTime + when + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + when + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime + when);
    osc.stop(ctx.currentTime + when + dur + 0.05);
  }

  function noise(dur, gainValue) {
    const ctx = ensure();
    if (ctx === null) return;
    const length = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 2400;
    const gain = ctx.createGain();
    gain.gain.value = gainValue;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start();
  }

  return {
    unlock() { ensure(); },
    plant() { tone(392, 0.12, 'triangle', 0.12); tone(523, 0.14, 'triangle', 0.1, 0.06); },
    water() { noise(0.28, 0.14); tone(220, 0.2, 'sine', 0.05, 0.05); },
    harvest() { tone(523, 0.1, 'triangle', 0.12); tone(659, 0.1, 'triangle', 0.12, 0.07); tone(784, 0.18, 'triangle', 0.12, 0.14); },
    coin() { tone(988, 0.1, 'square', 0.05); tone(1319, 0.22, 'square', 0.05, 0.08); },
    wither() { tone(196, 0.3, 'sawtooth', 0.05); },
    day() { tone(330, 0.15, 'triangle', 0.1); tone(440, 0.2, 'triangle', 0.1, 0.1); },
  };
}
