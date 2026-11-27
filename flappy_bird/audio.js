(() => {
  "use strict";

  const sampleVolumes = { wing: 0.24, hit: 0.38, die: 0.3, point: 0.3, swoosh: 0.25 };
  const voices = new Map();
  const stepMs = 60000 / 108 / 2;

  // Eight bars in D major. Each cell is an eighth note, with zero for a rest.
  const tune = [
    [74, 0, 78, 0, 81, 0, 78, 76],
    [73, 0, 76, 0, 81, 0, 0, 0],
    [71, 0, 74, 78, 0, 76, 74, 0],
    [71, 0, 0, 0, 69, 0, 0, 0],
    [74, 0, 78, 0, 81, 0, 83, 81],
    [78, 0, 76, 74, 0, 0, 0, 0],
    [71, 0, 74, 0, 76, 0, 73, 0],
    [74, 0, 0, 0, 0, 0, 69, 73],
  ];
  const bass = [50, 45, 47, 43, 50, 47, 43, 45];
  let context;
  let musicGain;
  let timer;
  let step = 0;
  let nextBeat = 0;
  let musicRequested = false;
  let muted = false;

  function sample(name, volume, rate = 1, backing = false) {
    if (!Object.prototype.hasOwnProperty.call(sampleVolumes, name)) return;
    const key = backing ? "music-" + name : name;
    if (!voices.has(key)) voices.set(key, []);
    const pool = voices.get(key);
    let voice = pool.find(player => player.paused || player.ended);
    if (!voice && pool.length < 4) {
      voice = new Audio("assets/Sound Efects/" + name + ".wav");
      voice.preload = "auto";
      pool.push(voice);
    }
    if (!voice) {
      voice = pool.shift();
      pool.push(voice);
    }
    voice.volume = volume;
    voice.preservesPitch = false;
    voice.playbackRate = rate;
    voice.currentTime = 0;
    const playback = voice.play();
    if (playback) playback.catch(() => {});
  }

  function note(pitch, wave, length, gain) {
    const osc = context.createOscillator();
    const envelope = context.createGain();
    const now = context.currentTime;
    osc.type = wave;
    osc.frequency.value = 440 * 2 ** ((pitch - 69) / 12);
    envelope.gain.setValueAtTime(0.0001, now);
    envelope.gain.exponentialRampToValueAtTime(gain, now + 0.012);
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + length);
    osc.connect(envelope);
    envelope.connect(musicGain);
    osc.onended = () => {
      osc.disconnect();
      envelope.disconnect();
    };
    osc.start(now);
    osc.stop(now + length + 0.015);
  }

  function beat() {
    const bar = Math.floor(step / 8);
    const position = step % 8;
    const pitch = tune[bar][position];
    if (musicGain && context.state === "running") {
      if (pitch) note(pitch, "triangle", 0.28, 0.082);
      if (position === 0 || position === 4) {
        note(bass[bar] + (position === 4 ? 7 : 0), "sine", 0.45, 0.094);
      }
    } else if (pitch && position % 2 === 0) {
      // A local, pitched sample keeps the melody available without Web Audio.
      sample("point", 0.055, 2 ** ((pitch - 74) / 12), true);
    }
    if (position === 2 || position === 6) {
      sample("wing", 0.047, position === 2 ? 1.45 : 1.8, true);
    }
    step = (step + 1) % (tune.length * 8);
    nextBeat = Math.max(nextBeat + stepMs, performance.now() + 12);
    timer = window.setTimeout(beat, nextBeat - performance.now());
  }

  function startLoop() {
    if (muted || !musicRequested || timer !== undefined) return;
    const Context = window.AudioContext || window.webkitAudioContext;
    if (Context) {
      try {
        if (!context) context = new Context();
        if (context.state === "suspended") context.resume().catch(() => {});
        musicGain = context.createGain();
        musicGain.connect(context.destination);
      } catch {
        musicGain = null;
      }
    }
    step = 0;
    nextBeat = performance.now();
    beat();
  }

  function silenceLoop() {
    window.clearTimeout(timer);
    timer = undefined;
    if (musicGain) {
      musicGain.disconnect();
      musicGain = null;
    }
    for (const [key, pool] of voices) {
      if (key.startsWith("music-")) pool.forEach(voice => voice.pause());
    }
  }

  window.FlightAudio = {
    playMusic() {
      musicRequested = true;
      startLoop();
    },
    stopMusic() {
      musicRequested = false;
      silenceLoop();
    },
    sound(name) {
      if (!muted) sample(name, sampleVolumes[name]);
    },
    setMuted(value) {
      muted = Boolean(value);
      if (muted) {
        silenceLoop();
        for (const pool of voices.values()) pool.forEach(voice => voice.pause());
      } else {
        startLoop();
      }
    },
  };
})();
