/* 音阶练习 · 电脑发声（给没有声音的 MIDI 键盘用，默认关）。
   和教室、课程用同一套钢琴采样 audio_pn：Salamander Grand Piano，Alexander Holm，CC BY 3.0。 */
(() => {
  'use strict';
  const FILES = {};
  for (let octave = 2; octave <= 6; octave++) for (const [name, step] of Object.entries({C: 0, Ds: 3, Fs: 6, A: 9}))
    if (octave < 6 || name === 'C') FILES[12 * (octave + 1) + step] = name + octave;
  const buffers = {}, on = new Map(), held = new Set();
  let ctx = null, out = null, pedal = false;
  async function load(audio) {
    if (ctx) return;
    ctx = audio; out = ctx.createDynamicsCompressor(); out.connect(ctx.destination);
    await Promise.all(Object.entries(FILES).map(async ([midi, file]) => {
      try {
        const reply = await fetch(`../../audio_pn/${file}.mp3`);
        if (reply.ok) buffers[midi] = await ctx.decodeAudioData(await reply.arrayBuffer());
      } catch { /* 缺一个采样时用旁边的代替 */ }
    }));
  }
  function release(midi) {
    const voice = on.get(midi);
    if (!voice) return;
    on.delete(midi); voice.gain.gain.setTargetAtTime(0, ctx.currentTime, .06); voice.source.stop(ctx.currentTime + .5);
  }
  function press(midi, velocity) {
    const near = Object.keys(buffers).sort((a, b) => Math.abs(a - midi) - Math.abs(b - midi))[0];
    if (!near) return;
    release(midi); held.delete(midi);
    const source = ctx.createBufferSource(), gain = ctx.createGain();
    source.buffer = buffers[near]; source.playbackRate.value = 2 ** ((midi - near) / 12);
    gain.gain.value = .9 * (velocity / 127) ** 1.6;
    source.connect(gain).connect(out); source.start(); on.set(midi, {source, gain});
  }
  // 直接收 MIDI：按键、松键、延音踏板
  function play([status, a, b]) {
    const kind = status & 0xf0;
    if (!ctx) return;
    if (kind === 0x90 && b > 0) press(a, b);
    else if (kind === 0x80 || kind === 0x90) { if (pedal) held.add(a); else release(a); }
    else if (kind === 0xb0 && a === 64) { pedal = b >= 64; if (!pedal) { held.forEach(release); held.clear(); } }
  }
  const silence = () => { pedal = false; held.clear(); [...on.keys()].forEach(release); };
  window.PianoSound = {load, play, silence, playing: () => on.size};
})();
