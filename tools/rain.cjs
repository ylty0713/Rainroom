'use strict';
// Render non-musical room ambience and mux it with the silent H.264 masters.
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const base = path.resolve(process.env.RAINROOM_OUT || path.join(__dirname, '../output'));
const work = path.resolve(process.env.RAINROOM_TEMP || path.join(base, 'intermediate'));
const output = path.join(base, '视频');
const rate = 48000;
fs.mkdirSync(output, { recursive: true });

function makeRain(duration) {
  let seed = 346531 + duration;
  const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  const n = duration * rate, stereo = new Float32Array(n * 2);
  // Diffuse rainfall, with a shared low-frequency room component.
  let room = 0, pane = 0;
  for (let i = 0; i < n; i++) {
    const noise = random() * 2 - 1;
    room += .003 * (noise - room);
    pane += .054 * (noise - pane);
    stereo[i * 2] = stereo[i * 2 + 1] = room * .59 + pane * .051;
  }
  for (let ear = 0; ear < 2; ear++) {
    let lo = 0, mid = 0, air = 0;
    for (let i = 0; i < n; i++) {
      const white = random() * 2 - 1;
      lo += .017 * (white - lo);
      mid += .176 * (white - mid);
      air += .45 * (white - air);
      stereo[2 * i + ear] += lo * .51 + mid * .079 + air * .033;
    }
  }
  // Seeded droplets on glass, each with its own position, width and decay.
  for (let drop = 0; drop < duration * 180; drop++) {
    const start = Math.floor(random() * n), pan = random() * Math.PI / 2;
    const length = Math.floor((.007 + random() * .066) * rate);
    const peak = .089 * random() ** 2.3, cutoff = .22 + random() * .49;
    const a = Math.cos(pan), b = Math.sin(pan);
    let sample = 0;
    for (let i = 0; i < length; i++) {
      sample += (random() * 2 - 1 - sample) * cutoff;
      const amp = sample * peak * (1 - i / length) ** 3;
      const p = (start + i) % n;
      stereo[2 * p] += amp * a;
      stereo[2 * p + 1] += amp * b;
    }
  }
  const ease = x => (x = Math.min(1, Math.max(0, x)), x * x * (3 - 2 * x));
  const preview = duration === 20;
  for (let i = 0; i < n; i++) {
    const t = i / rate, phase = 2 * Math.PI * t / duration;
    const damp = preview ? 1 - .27 * ease((t - 7.54) / 1.66) * (1 - ease((t - 10.43) / 1.54)) : 1;
    const edge = preview ? Math.min(1, t * 6, (duration - t) * 1.8) : Math.min(1, t * 100, (duration - t) * 100);
    const gain = damp * edge * (.87 + .08 * Math.sin(phase * 2) + .055 * Math.cos(phase * 5));
    stereo[i * 2] *= gain;
    stereo[i * 2 + 1] *= gain;
  }
  return Buffer.from(stereo.buffer);
}

const files = [];
for (const [mode, orientation] of [['p', '竖屏'], ['d', '横屏']]) {
  for (const [actor, label] of [['both', '晚读与D.Va'], ['reader', '晚读'], ['dva', 'D.Va']]) {
    const src = path.join(work, mode + '-' + actor + '.mp4');
    if (!fs.existsSync(src)) continue;
    const duration = actor === 'both' ? 20 : 40;
    const name = [label, orientation, duration + 's'].join('-') + '.mp4';
    const result = spawnSync(process.env.FFMPEG || 'ffmpeg', [
      '-v', 'error', '-y', '-i', src, '-f', 'f32le', '-ar', String(rate), '-ac', '2', '-i', 'pipe:0',
      '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k',
      '-t', String(duration), '-movflags', '+faststart', path.join(output, name)
    ], { input: makeRain(duration), windowsHide: true });
    if (result.error) throw result.error;
    if (result.status !== 0) throw Error(result.stderr.toString());
    files.push(name);
    console.log(name);
  }
}
if (!files.length) throw Error('Run tools/render.cjs first.');
