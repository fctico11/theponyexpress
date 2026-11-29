"use strict";

const byId = (id) => document.getElementById(id);
const playButtons = [...document.querySelectorAll(".lab-play")];
const controls = Object.fromEntries(
  ["cutoff", "resonance", "attack", "decay", "accent", "sub-level", "tempo", "bass-on", "volume", "length", "swing"]
    .map((key) => [key, byId(key)])
);
const noteNames = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
const noteName = (pitch) => noteNames[pitch % 12] + (Math.floor(pitch / 12) - 1);
const pitchToHz = (pitch) => 440 * 2 ** ((pitch - 69) / 12);
const minPitch = 24;
const maxPitch = 59;
const straightSwing = 50;

const demo = {
  pitches: [36, 36, 43, 36, 48, 43, 39, 36, 36, 48, 43, 36, 46, 43, 39, 36],
  rests: [3, 7, 11, 14], accents: [0, 4, 9, 12], slides: [1, 4, 8, 12],
  cutoff: 36, resonance: 82, attack: 8, envelopeAmount: 72, decay: 38, accent: 67, "sub-level": 0, length: 16,
};
const presets = {
  filter: { ...demo, cutoff: 35, resonance: 15, envelopeAmount: 30 },
  repeat: { ...demo, length: 4, rests: [] },
  rhythm: { ...demo, pitches: Array(16).fill(36), rests: [1, 4, 7, 8, 10, 13], slides: [], drums: { kick: [0, 4, 8, 12] } },
  bassline: { ...demo, pitches: Array(16).fill(36), slides: [], length: 8 },
};

const steps = [];
const drumLabels = { kick: "Kick", snare: "Snare", clap: "Clap", "closed-hat": "Closed hi-hat", "open-hat": "Open hi-hat" };
const drumNames = Object.keys(drumLabels);
const drums = {};
let selected = 0;
let wave = "sawtooth";
let subWave = "sine";
let envelopeAmount = demo.envelopeAmount;
let context;
let output;
let run;
let starting = false;

const editor = { on: byId("step-on"), pitch: byId("step-pitch"), accent: byId("step-accent"), slide: byId("step-slide") };
for (let pitch = minPitch; pitch <= maxPitch; pitch++) {
  editor.pitch.add(new Option(noteName(pitch), pitch));
}

const stepButtons = Array.from({ length: 16 }, (_, index) => {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "lab-step";
  const number = document.createElement("span");
  number.className = "lab-step__number";
  number.textContent = String(index + 1).padStart(2, "0");
  const value = document.createElement("strong");
  const flags = document.createElement("span");
  flags.className = "lab-step__flags";
  button.append(number, value, flags);
  button.addEventListener("click", () => {
    selected = index;
    renderSteps();
  });
  let drag;
  button.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0 || button.disabled) return;
    drag = { id: event.pointerId, y: event.clientY, pitch: steps[index].pitch, moved: false };
    button.setPointerCapture(event.pointerId);
  });
  button.addEventListener("pointermove", (event) => {
    if (drag?.id !== event.pointerId) return;
    const semitones = Math.trunc((drag.y - event.clientY) / 10);
    if (!semitones && !drag.moved) return;
    drag.moved = true;
    const step = steps[index];
    const pitch = Math.max(minPitch, Math.min(maxPitch, drag.pitch + semitones));
    if (index === selected && step.on && step.pitch === pitch) return;
    selected = index;
    step.pitch = pitch;
    step.on = true;
    renderSteps();
  });
  button.addEventListener("lostpointercapture", () => { drag = undefined; });
  byId("steps").append(button);
  return { button, value, flags };
});

const drumLanes = Object.fromEntries(drumNames.map((name) => {
  const label = drumLabels[name];
  const lane = document.createElement("div");
  lane.className = `lab-drum lab-drum--${name}`;
  const toggle = document.createElement("label");
  toggle.className = "lab-drum__toggle";
  const mute = document.createElement("input");
  mute.type = "checkbox";
  mute.setAttribute("aria-label", `${label} on`);
  mute.addEventListener("change", () => {
    drums[name].on = mute.checked;
    renderDrums();
  });
  toggle.append(mute, label);
  const grid = document.createElement("div");
  grid.className = "lab-steps";
  grid.setAttribute("role", "group");
  grid.setAttribute("aria-label", `${label} steps`);
  const buttons = Array.from({ length: 16 }, (_, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "lab-step lab-drum__step";
    button.textContent = String(index + 1).padStart(2, "0");
    button.setAttribute("aria-label", `${label} step ${index + 1}`);
    button.addEventListener("click", () => {
      drums[name].hits[index] = !drums[name].hits[index];
      renderDrums();
    });
    grid.append(button);
    return button;
  });
  lane.append(toggle, grid);
  byId("drum-lanes").append(lane);
  return [name, { lane, mute, buttons }];
}));

function renderDrums() {
  const length = Number(controls.length.value);
  drumNames.forEach((name) => {
    const { lane, mute, buttons } = drumLanes[name];
    const drum = drums[name];
    mute.checked = drum.on;
    lane.classList.toggle("is-muted", !drum.on);
    buttons.forEach((button, index) => {
      button.disabled = index >= length;
      button.setAttribute("aria-pressed", String(drum.hits[index]));
    });
  });
}

function setDrumHits(lanes) {
  drumNames.forEach((name) => {
    const hits = lanes[name] || [];
    drums[name] = { on: true, hits: Array.from({ length: 16 }, (_, index) => hits.includes(index)) };
  });
  renderDrums();
}

function setSwing(value) {
  controls.swing.value = value;
  byId("swing-value").value = `${controls.swing.value}%`;
}

controls.swing.addEventListener("input", () => setSwing(controls.swing.value));
byId("starter-beat").addEventListener("click", () => {
  setDrumHits({
    kick: [0, 4, 8, 12], snare: [4, 12], clap: [4, 12, 15],
    "closed-hat": [1, 3, 5, 7, 9, 11, 13, 15], "open-hat": [2, 6, 10, 14],
  });
  setSwing(56);
});

function renderSteps() {
  const length = Number(controls.length.value);
  stepButtons.forEach(({ button, value, flags }, index) => {
    const step = steps[index];
    const pitch = noteName(step.pitch);
    button.disabled = index >= length;
    button.classList.toggle("is-rest", !step.on);
    button.setAttribute("aria-pressed", String(index === selected));
    const details = step.on
      ? [pitch, step.accent ? "accent" : "", step.slide ? "slide" : ""].filter(Boolean).join(", ")
      : "rest";
    button.setAttribute("aria-label", `Step ${index + 1}, ${details}`);
    value.textContent = step.on ? pitch : "—";
    flags.textContent = step.on ? [step.accent ? "A" : "", step.slide ? "↗" : ""].filter(Boolean).join(" ") : "";
  });
  const step = steps[selected];
  byId("edit-title").textContent = `Step ${selected + 1}`;
  editor.on.checked = step.on;
  editor.pitch.value = step.pitch;
  editor.accent.checked = step.accent;
  editor.slide.checked = step.slide;
  editor.pitch.disabled = editor.accent.disabled = editor.slide.disabled = !step.on;
}

Object.entries(editor).forEach(([key, input]) => {
  input.addEventListener("change", () => {
    steps[selected][key] = key === "pitch" ? Number(input.value) : input.checked;
    renderSteps();
  });
});
controls.length.addEventListener("change", () => {
  selected = Math.min(selected, Number(controls.length.value) - 1);
  renderSteps();
  renderDrums();
});

const wavePaths = {
  sawtooth: "M1 28 27 8v20L54 8v20L81 8v20l27-20v20l27-20v20",
  square: "M1 28H22V8h23v20h23V8h23v20h23V8h22v20",
  triangle: "M1 28 18 8 35 28 52 8 69 28 86 8 103 28 120 8 137 28",
};

function chooseWave(shape) {
  wave = shape;
  byId("wave-path").setAttribute("d", wavePaths[shape]);
}

const waveInputs = [...document.querySelectorAll("[name='waveform']")];
waveInputs.forEach((input) => input.addEventListener("change", () => chooseWave(input.value)));
const subWaveInputs = [...document.querySelectorAll("[name='sub-waveform']")];
subWaveInputs.forEach((input) => input.addEventListener("change", () => { subWave = input.value; }));

function setOscillators(mainShape = "sawtooth", subShape = "sine") {
  chooseWave(mainShape);
  subWave = subShape;
  waveInputs.forEach((input) => { input.checked = input.value === wave; });
  subWaveInputs.forEach((input) => { input.checked = input.value === subWave; });
}

const toneKeys = ["cutoff", "resonance", "attack", "decay", "accent", "sub-level"];
function renderTone() {
  toneKeys.forEach((key) => {
    document.querySelector(`output[for="${key}"]`).value = controls[key].value;
  });
  const cutoff = 23 + Number(controls.cutoff.value) * 0.93;
  const resonance = 17 - Number(controls.resonance.value) * 0.14;
  const rise = 10 + Number(controls.attack.value) * 0.31;
  const peak = 27 - envelopeAmount * 0.19;
  const tail = rise + 12 + Number(controls.decay.value) * 0.8;
  byId("filter-curve").setAttribute("d", `M1 17 H${cutoff - 20} Q${cutoff - 11} 17 ${cutoff - 6} ${resonance} T${cutoff + 3} 19 Q${cutoff + 12} 34 139 34`);
  byId("envelope-curve").setAttribute("d", `M1 28 H8 L${rise} ${peak} Q${rise + 5} 28 ${tail} 28 H139`);
}
toneKeys.forEach((key) => controls[key].addEventListener("input", renderTone));

function readPattern() {
  const tone = Object.fromEntries(toneKeys.map((key) => [key, Number(controls[key].value)]));
  tone.wave = wave;
  tone.subWave = subWave;
  tone.envelopeAmount = envelopeAmount;
  return { steps, drums, tone, length: Number(controls.length.value), bass: controls["bass-on"].checked, swing: Number(controls.swing.value) };
}

function loadPattern(pattern) {
  steps.splice(0, steps.length, ...structuredClone(pattern.steps));
  drumNames.forEach((name) => { drums[name] = structuredClone(pattern.drums[name]); });
  toneKeys.forEach((key) => { controls[key].value = pattern.tone[key] ?? demo[key]; });
  envelopeAmount = pattern.tone.envelopeAmount ?? pattern.tone.envelope ?? demo.envelopeAmount;
  setSwing(pattern.swing ?? straightSwing);
  controls.length.value = pattern.length;
  controls["bass-on"].checked = pattern.bass;
  setOscillators(pattern.tone.wave, pattern.tone.subWave);
  selected = 0;
  renderTone();
  renderSteps();
  renderDrums();
}

function applyPreset(preset) {
  steps.splice(0, steps.length, ...preset.pitches.map((pitch, index) => ({
    pitch,
    on: !preset.rests.includes(index),
    accent: preset.accents.includes(index),
    slide: preset.slides.includes(index),
  })));
  toneKeys.forEach((key) => { controls[key].value = preset[key]; });
  envelopeAmount = preset.envelopeAmount;
  setSwing(straightSwing);
  controls.length.value = preset.length;
  controls["bass-on"].checked = true;
  controls.tempo.value = 138;
  setOscillators();
  selected = 0;
  renderTone();
  renderSteps();
  setDrumHits(preset.drums || {});
}

function initAudio() {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) throw new Error("Web Audio unavailable");
  context = new AudioContext();
  const compressor = context.createDynamicsCompressor();
  compressor.threshold.value = -14;
  compressor.ratio.value = 5;
  output = context.createGain();
  output.gain.value = Number(controls.volume.value) / 100 * 0.72;
  compressor.connect(output).connect(context.destination);
  return compressor;
}

let mix;
let noiseBuffer;
controls.volume.addEventListener("input", () => {
  if (output) output.gain.setTargetAtTime(Number(controls.volume.value) / 100 * 0.72, context.currentTime, 0.025);
});

function createRun(track) {
  const oscillator = context.createOscillator();
  const subOscillator = context.createOscillator();
  const subGain = context.createGain();
  const filter = context.createBiquadFilter();
  const lowpass = context.createBiquadFilter();
  lowpass.Q.value = -3;
  const vca = context.createGain();
  const analyser = context.createAnalyser();
  const drumAnalyser = context.createAnalyser();
  analyser.fftSize = drumAnalyser.fftSize = 1024;
  const bus = context.createGain();
  vca.gain.value = 0;
  const tone = track?.[0].pattern.tone;
  oscillator.type = tone?.wave ?? wave;
  subOscillator.type = track ? (tone?.subWave ?? "sine") : subWave;
  subGain.gain.value = 0;
  oscillator.connect(filter).connect(lowpass).connect(vca).connect(analyser).connect(bus).connect(mix);
  subOscillator.connect(subGain).connect(filter);
  drumAnalyser.connect(bus);
  oscillator.start();
  subOscillator.start();
  return {
    oscillator, subOscillator, subGain, filter, lowpass, vca, analyser, drumAnalyser, bus, visual: [], track,
    nextTime: context.currentTime + 0.045, index: 0, part: 0, repeats: 0,
    held: false, lastPitch: 36,
    scope: new Uint8Array(analyser.fftSize), drumScope: new Uint8Array(drumAnalyser.fftSize),
  };
}

function kickAt(bus, time) {
  const osc = context.createOscillator();
  const gain = context.createGain();
  osc.frequency.setValueAtTime(175, time);
  osc.frequency.exponentialRampToValueAtTime(56, time + 0.045);
  osc.frequency.exponentialRampToValueAtTime(42, time + 0.17);
  gain.gain.setValueAtTime(0, time);
  gain.gain.linearRampToValueAtTime(0.46, time + 0.002);
  gain.gain.exponentialRampToValueAtTime(0.22, time + 0.055);
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.22);
  osc.connect(gain).connect(bus);
  osc.start(time);
  osc.stop(time + 0.24);
  drumNoiseAt(bus, time, 2500, 0.019, 0.13, [0]);
}

function snareAt(bus, time) {
  drumNoiseAt(bus, time, 1900, 0.15, 0.36, [0]);
  const body = context.createOscillator();
  const gain = context.createGain();
  body.type = "triangle";
  body.frequency.setValueAtTime(210, time);
  body.frequency.exponentialRampToValueAtTime(105, time + 0.08);
  gain.gain.setValueAtTime(0, time);
  gain.gain.linearRampToValueAtTime(0.12, time + 0.002);
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.10);
  body.connect(gain).connect(bus);
  body.start(time);
  body.stop(time + 0.11);
}

function drumNoiseAt(bus, time, frequency, length, level, bursts) {
  if (!noiseBuffer) {
    noiseBuffer = context.createBuffer(1, Math.ceil(context.sampleRate * 0.25), context.sampleRate);
    const samples = noiseBuffer.getChannelData(0);
    for (let index = 0; index < samples.length; index++) samples[index] = Math.random() * 2 - 1;
  }
  const noise = context.createBufferSource();
  noise.buffer = noiseBuffer;
  const band = context.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = frequency;
  band.Q.value = 0.8;
  const gain = context.createGain();
  gain.gain.value = 0;
  bursts.forEach((offset, index) => {
    gain.gain.setValueAtTime(0.001, time + offset);
    gain.gain.linearRampToValueAtTime(level, time + offset + 0.002);
    const end = bursts[index + 1] ?? length;
    gain.gain.exponentialRampToValueAtTime(0.001, time + end);
  });
  noise.connect(band).connect(gain).connect(bus);
  noise.start(time);
  noise.stop(time + length + 0.005);
}

const drumVoices = {
  kick: kickAt,
  snare: snareAt,
  clap: (bus, time) => drumNoiseAt(bus, time, 1550, 0.17, 0.32, [0, 0.012, 0.024, 0.038]),
  "closed-hat": (bus, time) => drumNoiseAt(bus, time, 9200, 0.044, 0.22, [0]),
  "open-hat": (bus, time) => drumNoiseAt(bus, time, 7600, 0.215, 0.19, [0]),
};
const rest = { on: false };

function scheduleNote(voice, time, duration, step, next, tone) {
  const gain = voice.vca.gain;
  const frequency = voice.oscillator.frequency;
  const subFrequency = voice.subOscillator.frequency;
  const cutoff = voice.filter.frequency;
  const glide = voice.held && step.on;
  const holdNext = step.on && step.slide && next.on;
  voice.held = holdNext;
  if (!step.on) {
    gain.setTargetAtTime(0, time, 0.007);
    return;
  }

  const mainShape = tone.wave ?? "sawtooth";
  if (voice.oscillator.type !== mainShape) voice.oscillator.type = mainShape;
  const subShape = tone.subWave ?? "sine";
  if (voice.subOscillator.type !== subShape) voice.subOscillator.type = subShape;
  voice.subGain.gain.setTargetAtTime((tone["sub-level"] ?? 0) / 100 * 0.65, time, 0.007);
  const base = 105 * 2 ** (tone.cutoff / 100 * 5.35);
  const env = (tone.envelopeAmount ?? tone.envelope ?? demo.envelopeAmount) / 100;
  const accent = step.accent ? tone.accent / 100 : 0;
  const attack = 0.002 + ((tone.attack ?? demo.attack) / 100) ** 1.45 * 0.046;
  const decay = 0.027 + (tone.decay / 100) ** 1.6 * 0.34;
  const peak = Math.min(11000, base * 2 ** (env * 3.9));

  voice.filter.Q.setValueAtTime(1 + tone.resonance / 100 * 17, time);
  voice.lowpass.frequency.setTargetAtTime(Math.min(14000, peak * 2.2), time, 0.013);
  const startingHz = pitchToHz(glide ? voice.lastPitch : step.pitch);
  frequency.setValueAtTime(startingHz, time);
  subFrequency.setValueAtTime(startingHz / 2, time);
  if (glide) {
    const targetHz = pitchToHz(step.pitch);
    const end = time + Math.min(0.065, duration * 0.54);
    frequency.exponentialRampToValueAtTime(targetHz, end);
    subFrequency.exponentialRampToValueAtTime(targetHz / 2, end);
  }

  if (!glide) {
    const peakTime = time + attack;
    cutoff.setValueAtTime(base, time);
    cutoff.exponentialRampToValueAtTime(peak, peakTime);
    cutoff.setTargetAtTime(base, peakTime, decay);
  }
  gain.setTargetAtTime(0.19 + accent * 0.12, time, 0.004);
  if (!holdNext) gain.setTargetAtTime(0, time + duration * 0.73, 0.009);
  voice.lastPitch = step.pitch;
}

function schedule(voice) {
  if (voice.paused) return;
  const now = context.currentTime;
  if (voice.endTime) {
    if (now >= voice.endTime) {
      stop();
      byId("track-feedback").textContent = "Track finished.";
    }
    return;
  }
  if (voice.nextTime < now) {
    voice.nextTime = now + 0.015;
    voice.held = false;
  }
  const bpm = voice.bpm || Math.min(180, Math.max(70, Number(controls.tempo.value) || 138));
  const straightStep = 60 / bpm / 4;
  while (voice.nextTime < now + 0.09) {
    const section = voice.track?.[voice.part];
    const pattern = section ? section.pattern : readPattern();
    const index = voice.index % pattern.length;
    const swing = (pattern.swing ?? straightSwing) / 100;
    const duration = straightStep * 2 * (index % 2 === 0 ? swing : 1 - swing);
    const next = (index + 1) % pattern.length;
    const lastRepeat = section && next === 0 && voice.repeats + 1 === section.repeats;
    const nextStep = lastRepeat ? rest : pattern.steps[next];
    const time = voice.nextTime;
    scheduleNote(voice, time, duration, pattern.bass ? pattern.steps[index] : rest, pattern.bass ? nextStep : rest, pattern.tone);
    drumNames.forEach((name) => {
      const drum = pattern.drums[name];
      if (drum.on && drum.hits[index]) drumVoices[name](voice.drumAnalyser, time);
    });
    voice.visual.push({ index, time, section });
    voice.index = next;
    voice.nextTime += duration;
    if (section && next === 0) voice.repeats++;
    if (lastRepeat) {
      voice.repeats = 0;
      voice.part++;
      if (voice.part === voice.track.length) {
        voice.endTime = voice.nextTime + 0.24;
        break;
      }
    }
  }
}

function updateTransport() {
  const loop = run && !run.track;
  if (loop && !run.paused) {
    playButtons[0].textContent = "Ⅱ Pause the loop";
    playButtons[1].textContent = "Ⅱ Pause loop";
  } else {
    playButtons[0].textContent = loop ? "▶ Resume the loop" : "▶ Play the acid loop";
    playButtons[1].textContent = loop ? "▶ Resume loop" : "▶ Play loop";
  }
  playButtons.forEach((button) => { button.disabled = starting; });
  trackButton.textContent = run?.track ? (run.paused ? "▶ Resume track" : "Ⅱ Pause track") : "▶ Play track";
  trackButton.disabled = starting || (!run?.track && sections.length === 0);
  byId("scope-status").textContent = run?.paused ? "Paused" : run?.track ? "Track playing" : run ? "Playing" : "Stopped";
}

function setAudioSession(type) {
  try {
    if (navigator.audioSession) navigator.audioSession.type = type;
  } catch {
    // The synth still works with the browser's default audio session.
  }
}

async function start(track) {
  if (starting || run) return;
  starting = true;
  updateTransport();
  try {
    // A tap on Play is intentional media playback, including on an iPhone in Silent Mode.
    setAudioSession("playback");
    if (!context) mix = initAudio();
    if (context.state !== "running") await context.resume();
    if (context.state !== "running") throw new Error("Audio context did not start");
    const voice = createRun(track);
    if (track) voice.bpm = Math.min(180, Math.max(70, Number(controls.tempo.value) || 138));
    schedule(voice);
    run = voice;
    voice.timer = setInterval(() => schedule(voice), 25);
    voice.frame = requestAnimationFrame(() => animateScope(voice));
    byId("audio-feedback").textContent = "";
    byId("track-feedback").textContent = track ? "Starting track…" : "";
  } catch {
    setAudioSession("auto");
    byId(track ? "track-feedback" : "audio-feedback").textContent = "Audio couldn’t start. Try Play again in a browser that supports Web Audio.";
  } finally {
    starting = false;
    updateTransport();
  }
}

function togglePause(voice) {
  const paused = !voice.paused;
  voice.paused = paused;
  updateTransport();
  const change = paused ? context.suspend() : context.resume();
  change.catch(() => {
    if (run !== voice || voice.paused !== paused) return;
    voice.paused = !paused;
    updateTransport();
    byId(voice.track ? "track-feedback" : "audio-feedback").textContent = paused
      ? "Audio couldn’t pause. Try again."
      : "Audio couldn’t resume. Try Play again.";
  });
}

function stop() {
  if (!run) return;
  clearInterval(run.timer);
  cancelAnimationFrame(run.frame);
  const now = context.currentTime;
  run.bus.gain.setTargetAtTime(0, now, 0.008);
  run.oscillator.stop(now + 0.04);
  run.subOscillator.stop(now + 0.04);
  const stoppedBus = run.bus;
  setTimeout(() => stoppedBus.disconnect(), 260);
  run = null;
  setAudioSession("auto");
  stepButtons.forEach(({ button }) => button.classList.remove("is-playing"));
  Object.values(drumLanes).forEach(({ buttons }) => buttons.forEach((button) => button.classList.remove("is-playing")));
  highlightSection(null);
  drawScope();
  updateTransport();
}

const scope = byId("acid-scope");
const pen = scope.getContext("2d");
function drawScope(bassBuffer, drumBuffer) {
  if (!pen) return;
  pen.clearRect(0, 0, scope.width, scope.height);
  drawTrace(bassBuffer, 0.26, "#c6ff1f");
  drawTrace(drumBuffer, 0.74, "#ff84bb");
}

function drawTrace(buffer, center, color) {
  const { width, height } = scope;
  pen.beginPath();
  for (let x = 0; x <= width; x += 3) {
    const sample = buffer ? (buffer[Math.floor(x / width * 750)] - 128) / 128 : 0;
    const displacement = Math.min(0.21, Math.max(-0.21, sample * 0.52));
    const y = height * (center + displacement);
    if (x === 0) pen.moveTo(x, y);
    else pen.lineTo(x, y);
  }
  pen.lineJoin = "round";
  pen.lineWidth = 4;
  pen.strokeStyle = color;
  pen.shadowColor = color;
  pen.shadowBlur = buffer ? 13 : 0;
  pen.stroke();
}

function animateScope(voice) {
  voice.frame = requestAnimationFrame(() => animateScope(voice));
  if (voice.paused) return;
  while (voice.visual.length && voice.visual[0].time <= context.currentTime) {
    const { index, section } = voice.visual.shift();
    if (section) {
      if (voice.activeSection !== section.id) {
        voice.activeSection = section.id;
        highlightSection(section.id);
        byId("track-feedback").textContent = `Playing ${section.name}`;
      }
    } else {
      stepButtons.forEach(({ button }, i) => button.classList.toggle("is-playing", i === index));
      Object.values(drumLanes).forEach(({ buttons }) =>
        buttons.forEach((button, i) => button.classList.toggle("is-playing", i === index))
      );
    }
  }
  voice.analyser.getByteTimeDomainData(voice.scope);
  voice.drumAnalyser.getByteTimeDomainData(voice.drumScope);
  drawScope(voice.scope, voice.drumScope);
}

function toggleLoop() {
  if (run && !run.track) togglePause(run);
  else {
    stop();
    start();
  }
}

playButtons.forEach((button) => button.addEventListener("click", toggleLoop));
document.addEventListener("keydown", (event) => {
  if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const target = event.target;
  if (event.key === "Enter" && target.matches?.('input[type="checkbox"]')) {
    event.preventDefault();
    if (!event.repeat) target.click();
    return;
  }
  if (event.code !== "Space" || target.isContentEditable
      || target.matches?.("textarea, input:not([type]), input:is([type='text'], [type='search'], [type='email'], [type='url'], [type='tel'], [type='password'], [type='number'])")) return;
  event.preventDefault();
  if (event.repeat) return;
  if (run) togglePause(run);
  else start();
});
document.querySelectorAll("[data-preset]").forEach((button) => {
  button.addEventListener("click", () => {
    stop();
    applyPreset(presets[button.dataset.preset]);
    start();
    byId("instrument-title").focus({ preventScroll: true });
    byId("instrument").scrollIntoView({ block: "start" });
  });
});
byId("reset").addEventListener("click", () => {
  const wasLoop = run && !run.track;
  const wasPlaying = wasLoop && !run.paused;
  if (wasLoop) stop();
  applyPreset(demo);
  if (wasPlaying) start();
});

const storageKey = "zebra-express-acid-lab-sections-v1";
const sectionsList = byId("sections");
const trackButton = byId("play-track");
const sectionName = byId("section-name");
const repeatsOptions = [1, 2, 4, 8, 16];
let sections = [];
try {
  const saved = JSON.parse(localStorage.getItem(storageKey) || "[]");
  if (Array.isArray(saved)) sections = saved.filter(({ pattern, name, id, repeats } = {}) =>
    typeof name === "string" && typeof id === "string" && repeatsOptions.includes(repeats)
    && [4, 8, 16].includes(pattern?.length) && pattern.steps?.length === 16
    && pattern.tone && ["kick", "snare", "clap"].every((key) => pattern.drums?.[key]?.hits?.length === 16)
  ).map((section) => {
    for (const name of drumNames) {
      if (section.pattern.drums[name]?.hits?.length !== 16) {
        section.pattern.drums[name] = { on: true, hits: Array(16).fill(false) };
      }
    }
    return section;
  });
} catch {
  // A missing, inaccessible, or older save should still leave a playable editor.
}

function saveSections(message) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(sections));
  } catch {
    message += " This browser could only keep the changes until you leave the page.";
  }
  byId("track-feedback").textContent = message;
}

function highlightSection(id) {
  for (const row of sectionsList.children) {
    const current = row.dataset.id === id;
    row.classList.toggle("is-current", current);
    if (current) row.setAttribute("aria-current", "step");
    else row.removeAttribute("aria-current");
  }
}

function renderSections(focusId) {
  sectionsList.replaceChildren();
  sections.forEach((section, index) => {
    const row = document.createElement("li");
    row.dataset.id = section.id;
    const title = document.createElement("strong");
    title.className = "lab-section-name";
    title.textContent = section.name;
    title.tabIndex = -1;
    const actions = document.createElement("div");
    actions.className = "lab-section-actions";
    const label = document.createElement("label");
    const repeats = document.createElement("select");
    repeats.setAttribute("aria-label", `Repeats for ${section.name}`);
    repeatsOptions.forEach((count) => repeats.add(new Option(count + "×", count)));
    repeats.value = section.repeats;
    repeats.addEventListener("change", () => {
      section.repeats = Number(repeats.value);
      saveSections(`${section.name} repeats ${section.repeats} times.`);
    });
    label.append("Repeats ", repeats);
    actions.append(label);

    function addAction(text, labelText, action, disabled = false) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "lab-btn";
      button.textContent = text;
      button.setAttribute("aria-label", labelText);
      button.disabled = disabled;
      button.addEventListener("click", action);
      actions.append(button);
    }
    function move(offset) {
      const [moved] = sections.splice(index, 1);
      sections.splice(index + offset, 0, moved);
      renderSections(section.id);
      saveSections(`${section.name} moved to position ${index + offset + 1}.`);
    }
    addAction("Load", `Load ${section.name}`, () => {
      loadPattern(section.pattern);
      sectionName.value = section.name;
      byId("instrument-title").focus({ preventScroll: true });
      byId("instrument").scrollIntoView({ block: "start" });
      byId("audio-feedback").textContent = `Loaded ${section.name} into the editor.`;
    });
    addAction("Update", `Update ${section.name}`, () => {
      section.pattern = structuredClone(readPattern());
      saveSections(`Updated ${section.name} from the editor.`);
    });
    addAction("↑", `Move ${section.name} earlier`, () => move(-1), index === 0);
    addAction("↓", `Move ${section.name} later`, () => move(1), index === sections.length - 1);
    addAction("Remove", `Remove ${section.name}`, () => {
      sections.splice(index, 1);
      const next = sections[Math.min(index, sections.length - 1)];
      renderSections(next?.id);
      if (!next) sectionName.focus();
      saveSections(`Removed ${section.name}.`);
    });
    row.append(title, actions);
    sectionsList.append(row);
    if (section.id === focusId) title.focus();
  });
  byId("empty-track").hidden = sections.length > 0;
  highlightSection(run?.activeSection ?? null);
  updateTransport();
}

byId("save-section").addEventListener("submit", (event) => {
  event.preventDefault();
  const name = sectionName.value.trim() || `Section ${sections.length + 1}`;
  sections.push({ id: crypto.randomUUID(), name, repeats: 4, pattern: structuredClone(readPattern()) });
  sectionName.value = "";
  renderSections();
  saveSections(`Saved ${name}.`);
});

trackButton.addEventListener("click", () => {
  if (run?.track) togglePause(run);
  else if (sections.length) {
    stop();
    start(structuredClone(sections));
  }
});

window.addEventListener("pagehide", stop);
applyPreset(demo);
renderSections();
drawScope();
