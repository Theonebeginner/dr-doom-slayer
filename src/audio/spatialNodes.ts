export interface MasterAudioChain {
  dryGain: GainNode;
  reverbSend: GainNode;
  reverbGain: GainNode;
  compressor: DynamicsCompressorNode;
  masterGain: GainNode;
}

export interface PositionalSampleArgs {
  ctx: AudioContext;
  compressor: DynamicsCompressorNode;
  irBuffer: AudioBuffer | null;
  buf: AudioBuffer;
  volume?: number;
  rate?: number;
  x?: number;
  y?: number;
  distance?: number;
  reverbSend?: number;
}

export interface CenteredSampleArgs {
  ctx: AudioContext;
  sfxGain: GainNode;
  compressor: DynamicsCompressorNode;
  irBuffer: AudioBuffer | null;
  buf: AudioBuffer;
  volume?: number;
  rate?: number;
  reverbSend?: number;
}

export function createMasterAudioChain(ctx: AudioContext): MasterAudioChain {
  const dryGain = ctx.createGain();
  const reverbSend = ctx.createGain();
  const reverbGain = ctx.createGain();
  const compressor = ctx.createDynamicsCompressor();
  const masterGain = ctx.createGain();

  compressor.threshold.setValueAtTime(-16, ctx.currentTime);
  compressor.knee.setValueAtTime(12, ctx.currentTime);
  compressor.ratio.setValueAtTime(6, ctx.currentTime);
  compressor.attack.setValueAtTime(0.002, ctx.currentTime);
  compressor.release.setValueAtTime(0.12, ctx.currentTime);
  masterGain.gain.setValueAtTime(0.95, ctx.currentTime);

  dryGain.connect(compressor);
  reverbSend.connect(reverbGain);
  reverbGain.connect(compressor);
  compressor.connect(masterGain);
  masterGain.connect(ctx.destination);
  return { dryGain, reverbSend, reverbGain, compressor, masterGain };
}

export function generateArenaImpulseResponse(ctx: AudioContext): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const duration = 2.2;
  const len = Math.floor(sampleRate * duration);
  const buf = ctx.createBuffer(2, len, sampleRate);

  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch);
    const decay = 0.42;
    for (let i = 0; i < len; i++) {
      const t = i / sampleRate;
      const early = Math.exp(-t * 4.5) * (Math.sin(i * 0.013 + ch) * 0.6);
      const late = Math.exp(-t * 2.1) * (Math.random() * 2 - 1) * 0.35;
      data[i] = (early + late) * decay;
    }
    let peak = 0;
    for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(data[i]));
    if (peak > 0) {
      for (let i = 0; i < len; i++) data[i] /= peak;
    }
  }
  return buf;
}

export function createReverbNodeChain(
  ctx: AudioContext,
  irBuffer: AudioBuffer | null,
  compressor: DynamicsCompressorNode
): { reverb: ConvolverNode; gain: GainNode } {
  const convolver = ctx.createConvolver();
  if (irBuffer) convolver.buffer = irBuffer;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.18, ctx.currentTime);
  convolver.connect(gain);
  gain.connect(compressor);
  return { reverb: convolver, gain };
}

export function playPositionalSample({
  ctx, compressor, irBuffer, buf,
  volume = 0.7, rate = 1, x = 0.5, y = 0.5, distance = 0.4, reverbSend = 0.2,
}: PositionalSampleArgs): void {
  const now = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.playbackRate.setValueAtTime(rate, now);

  const panner = ctx.createPanner();
  panner.panningModel = 'HRTF';
  panner.distanceModel = 'inverse';
  panner.refDistance = 0.8;
  panner.maxDistance = 12;
  panner.rolloffFactor = 1.8;
  panner.coneInnerAngle = 360;
  panner.coneOuterAngle = 360;
  panner.coneOuterGain = 1.0;

  panner.positionX.setValueAtTime((x - 0.5) * 6, now);
  panner.positionY.setValueAtTime(0, now);
  panner.positionZ.setValueAtTime((y - 0.5) * -4, now);

  const dist = Math.max(0.1, distance);
  const attVol = volume * Math.pow(0.7, dist);
  const dryG = ctx.createGain();
  dryG.gain.setValueAtTime(attVol, now);

  const { reverb, gain: revGain } = createReverbNodeChain(ctx, irBuffer, compressor);
  src.connect(panner);
  panner.connect(dryG);
  src.connect(reverb);
  dryG.connect(compressor);
  revGain.gain.setValueAtTime(reverbSend * 0.5, now);
  reverb.connect(revGain);

  src.start(now);
  const dur = buf.duration / rate + 0.5;
  setTimeout(() => {
    try { src.stop(); } catch {}
    panner.disconnect();
    dryG.disconnect();
    reverb.disconnect();
    revGain.disconnect();
  }, dur * 1000);
}

export function playCenteredSample({
  ctx, sfxGain, compressor, irBuffer, buf,
  volume = 0.7, rate = 1, reverbSend = 0.2,
}: CenteredSampleArgs): void {
  const now = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.playbackRate.setValueAtTime(rate, now);

  const g = ctx.createGain();
  g.gain.setValueAtTime(volume, now);
  src.connect(g);
  g.connect(sfxGain);

  let reverbNodes: { reverb: ConvolverNode; gain: GainNode } | null = null;
  if (reverbSend > 0) {
    reverbNodes = createReverbNodeChain(ctx, irBuffer, compressor);
    src.connect(reverbNodes.reverb);
    reverbNodes.gain.gain.setValueAtTime(reverbSend * 0.5, now);
    reverbNodes.reverb.connect(reverbNodes.gain);
  }

  src.start(now);
  const dur = buf.duration / rate + 0.5;
  setTimeout(() => {
    try { src.stop(); g.disconnect(); } catch {}
    if (reverbNodes) {
      try { reverbNodes.reverb.disconnect(); reverbNodes.gain.disconnect(); } catch {}
    }
  }, dur * 1000);
}
