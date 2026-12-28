// Films the film. While it plays, every second picture is copied with its titles onto a canvas of its own size, and the browser turns that and the
// sound into a video file. The sound is taken before the master volume: a film saved with the volume down is not a silent one.
//
//   if (canRecord()) { const rec = new Recorder(app, titles);  rec.start();  rec.frame(dt) after every picture;  const blob = await rec.stop(); }
const LONG = 1280,
  RATE = 30,
  VIDEO = 8e6,
  SOUND = 160e3;
const FADE = 1.1; // seconds in which the sound dies away at the end
const TYPES = [
  'video/mp4;codecs=avc1.640028,mp4a.40.2',
  'video/mp4;codecs=avc1.4D4028,mp4a.40.2',
  'video/mp4;codecs=avc1.42E028,mp4a.40.2',
  'video/mp4',
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm',
];
const kind = () => (typeof MediaRecorder === 'undefined' ? null : TYPES.find(t => MediaRecorder.isTypeSupported(t)) || null);
export const canRecord = () => !!kind() && typeof HTMLCanvasElement.prototype.captureStream === 'function';

export class Recorder {
  constructor({ stage, audio }, titles) {
    this.stage = stage;
    this.audio = audio;
    this.titles = titles;
    const k = LONG / Math.max(stage.pw, stage.ph),
      even = v => Math.round((v * k) / 2) * 2;
    this.canvas = document.createElement('canvas');
    this.canvas.width = even(stage.pw);
    this.canvas.height = even(stage.ph);
    this.x = this.canvas.getContext('2d', { alpha: false });
    this.chunks = [];
    this.due = 0;
    this.count = 0; // pictures handed over
    this.rec = null;
    this.hidden = () => {
      if (this.rec?.state === 'recording' && document.hidden) this.rec.pause();
      else if (this.rec?.state === 'paused' && !document.hidden) this.rec.resume();
    };
  }

  start() {
    const { canvas, audio } = this;
    this.draw();
    let stream = canvas.captureStream(0);
    this.track = stream.getVideoTracks()[0];
    if (!this.track.requestFrame) {
      this.track.stop();
      stream = canvas.captureStream(RATE);
      this.track = stream.getVideoTracks()[0];
    }
    this.listen(stream);
    this.rec = new MediaRecorder(stream, { mimeType: kind(), videoBitsPerSecond: VIDEO, audioBitsPerSecond: SOUND });
    this.rec.ondataavailable = e => {
      if (e.data.size) this.chunks.push(e.data);
    };
    this.rec.onerror = e => {
      console.warn('[film] recording', e.error || e);
      this.cancel();
    };
    this.rec.start(1000);
    this.track.requestFrame?.();
    document.addEventListener('visibilitychange', this.hidden);
    this.audio?.ctx?.resume?.();
  }
  /** Everything that is heard, tapped where the mixer has finished with it and the volume knob has not yet touched it. */
  listen(stream) {
    const { ctx, mixer } = this.audio || {};
    if (!ctx || !mixer?.ceiling) return;
    this.tap = ctx.createGain();
    this.out = ctx.createMediaStreamDestination();
    mixer.ceiling.connect(this.tap).connect(this.out);
    for (const t of this.out.stream.getAudioTracks()) stream.addTrack(t);
  }

  /** After every picture. dt: seconds since the last one. */
  frame(dt) {
    if (this.rec?.state !== 'recording') return;
    this.due += dt;
    if (this.due < 1 / RATE - 0.004) return;
    this.due = Math.min(1 / RATE, Math.max(0, this.due - 1 / RATE));
    this.draw();
    this.track.requestFrame?.();
    this.count++;
  }
  /** Picture and titles. If the phone has been turned, the picture stands in the middle of what was agreed at the start. */
  draw() {
    const { x, canvas, stage } = this,
      w = canvas.width,
      h = canvas.height,
      k = Math.min(w / stage.pw, h / stage.ph),
      same = Math.abs(stage.pw * k - w) < 3 && Math.abs(stage.ph * k - h) < 3;
    const W = same ? w : stage.pw * k,
      H = same ? h : stage.ph * k,
      left = (w - W) / 2,
      top = (h - H) / 2;
    if (!same) {
      x.fillStyle = '#17153B';
      x.fillRect(0, 0, w, h);
    }
    x.drawImage(stage.canvas, left, top, W, H);
    this.titles.copy(x, left, top, W, H);
  }

  /** The film is nearly over: let the music go. */
  fade(seconds = FADE) {
    if (!this.tap || this.fading) return;
    this.fading = true;
    const { gain } = this.tap,
      now = this.audio.ctx.currentTime;
    gain.setValueAtTime(1, now);
    gain.linearRampToValueAtTime(0, now + seconds);
  }
  /** Resolves with the file, or null if there is none. */
  stop() {
    const { rec } = this;
    if (!rec || rec.state === 'inactive') return Promise.resolve(null);
    return new Promise(done => {
      rec.onstop = () => {
        const file = this.chunks.length ? new Blob(this.chunks, { type: rec.mimeType || kind() }) : null;
        this.free();
        done(file);
      };
      rec.stop();
    });
  }
  /** Nobody wants it. */
  cancel() {
    const { rec } = this;
    if (rec && rec.state !== 'inactive') {
      rec.ondataavailable = rec.onstop = null;
      rec.stop();
    }
    this.free();
  }
  free() {
    document.removeEventListener('visibilitychange', this.hidden);
    this.track?.stop();
    if (this.tap) {
      try {
        this.audio.mixer.ceiling.disconnect(this.tap);
      } catch {
        /* it was never connected */
      }
      this.tap.disconnect();
    }
    this.tap = this.out = this.rec = null;
    this.chunks = [];
    this.canvas.width = this.canvas.height = 1;
  }
}
