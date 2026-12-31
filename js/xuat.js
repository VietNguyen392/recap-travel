// Xuất MP4 bằng WebCodecs; trình duyệt không có thì quay trực tiếp bằng MediaRecorder.
import { Muxer, ArrayBufferTarget } from '../lib/mp4-muxer.mjs';
import { veKhung, doanTai, oCuaClip } from './clip.js';
import { doiDu } from './nen.js';

const FPS = 30, nghi = ms => new Promise(r => setTimeout(r, ms));
async function chonMa() {
  if (!window.VideoEncoder) return null;
  for (const w of [1080, 720]) for (const [codec, ten] of [['avc1.640028', 'avc'], ['avc1.4d0028', 'avc'], ['avc1.42e028', 'avc'], ['vp09.00.40.08', 'vp9']]) {
    const c = { codec, width: w, height: w*16/9, bitrate: w === 1080 ? 10e6 : 5e6, framerate: FPS, ...(ten === 'avc' ? { avc: { format: 'avc' } } : {}) };
    try { if ((await VideoEncoder.isConfigSupported(c)).supported) return { c, ten }; } catch { /* thử mã tiếp theo */ }
  }
  return null;
}
async function tua(clip, t) { // video mở đầu: chờ đúng khung hình
  const d = clip.doan[doanTai(clip, t)]; if (d.kieu !== 'media' || d.m.loai !== 'video') return;
  const v = d.m.el, x = Math.min(t-d.t0, Math.max(0, v.duration-.05)); if (Math.abs(v.currentTime-x) < .01) return;
  await new Promise(r => { const xong = () => { v.removeEventListener('seeked', xong); r(); }; v.addEventListener('seeked', xong); v.currentTime = x; setTimeout(xong, 1500); });
}
export async function xuatVideo(clip, trai, { tien, dung }) {
  await document.fonts.load('800 40px "Be Vietnam Pro"', 'Đi đâu rồi');
  clip.doan.forEach(d => d.m?.loai === 'video' && d.m.el.pause());
  await doiDu(clip.ma, oCuaClip(clip));
  const ma = await chonMa(), cv = document.createElement('canvas'), w = ma ? ma.c.width : 720;
  cv.width = w; cv.height = w*16/9;
  const c = cv.getContext('2d', { alpha: false }), n = Math.ceil(clip.dai*FPS), huy = () => { if (dung()) throw new DOMException('Đã dừng', 'AbortError'); };
  if (!ma) return quayTrucTiep(cv, c, clip, trai, { tien, huy });
  const kho = new ArrayBufferTarget(), mux = new Muxer({ target: kho, video: { codec: ma.ten, width: cv.width, height: cv.height, frameRate: FPS }, fastStart: 'in-memory' });
  let loi; const enc = new VideoEncoder({ output: (a, b) => mux.addVideoChunk(a, b), error: e => { loi = e; } });
  enc.configure(ma.c);
  try {
    for (let i = 0; i < n; i++) {
      huy(); if (loi) throw loi;
      await tua(clip, i/FPS); veKhung(c, w, trai, clip, i/FPS);
      const f = new VideoFrame(cv, { timestamp: Math.round(i*1e6/FPS), duration: Math.round(1e6/FPS) });
      enc.encode(f, { keyFrame: i % 60 === 0 }); f.close();
      while (enc.encodeQueueSize > 4) { if (loi) throw loi; await nghi(2); }
      if (i % 4 === 0) { tien(i/n); await nghi(0); }
    }
    await enc.flush(); if (loi) throw loi; mux.finalize();
  } finally { if (enc.state !== 'closed') enc.close(); }
  return new Blob([kho.buffer], { type: 'video/mp4' });
}
async function quayTrucTiep(cv, c, clip, trai, { tien, huy }) {
  if (!window.MediaRecorder || !cv.captureStream) throw new Error('Trình duyệt này không tạo được video. Hãy thử Chrome hoặc Safari bản mới.');
  const loai = ['video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t));
  veKhung(c, cv.width, trai, clip, 0);
  const luong = cv.captureStream(FPS), r = new MediaRecorder(luong, { mimeType: loai, videoBitsPerSecond: 7e6 }), ds = [];
  r.ondataavailable = e => e.data.size && ds.push(e.data); const xong = new Promise(k => { r.onstop = k; }); r.start(500);
  try {
    const t0 = performance.now(); let t = 0;
    while (t < clip.dai) { huy(); t = (performance.now()-t0)/1000; await tua(clip, Math.min(t, clip.dai)); veKhung(c, cv.width, trai, clip, t); tien(Math.min(1, t/clip.dai)); await new Promise(requestAnimationFrame); }
  } finally { r.stop(); luong.getTracks().forEach(x => x.stop()); }
  await xong; return new Blob(ds, { type: loai.split(';')[0] });
}
export async function xuatAnh(clip, trai) {
  await doiDu(clip.ma, []);
  const cv = document.createElement('canvas'); cv.width = 1080; cv.height = 1920; veKhung(cv.getContext('2d'), 1080, trai, clip, clip.anhBia);
  return new Promise(r => cv.toBlob(r, 'image/png'));
}
