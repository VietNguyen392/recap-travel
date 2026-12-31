// Dữ liệu tải theo nhu cầu: biên giới, cờ, ô bản đồ, đường đi.
import { DICH_VU } from './cau-hinh.js';
import { vec, goc } from './trai-dat.js';

const nuoc = new Map(), co = new Map(), o = new Map(), duong = new Map();
export function bienGioi(ma) {
  if (!nuoc.has(ma)) {
    nuoc.set(ma, null);
    fetch(`data/nuoc/${ma}.json`).then(r => r.ok ? r.json() : []).catch(() => []).then(ds => nuoc.set(ma, ds.map(v => {
      const r = []; for (let i = 0; i < v.length; i += 2) r.push(vec(v[i+1]/1000, v[i]/1000)); return r;
    })));
  }
  return nuoc.get(ma);
}
export function anhCo(ma) {
  if (!co.has(ma)) { const i = new Image(); i.xong = new Promise(r => { i.onload = i.onerror = r; }); i.src = `flags/${ma}.svg`; co.set(ma, i); }
  const i = co.get(ma); return i.complete && i.naturalWidth ? i : null;
}
export function oBanDo(z, x, y, goi) {
  const k = `${z}/${x}/${y}`;
  if (!o.has(k)) {
    if (!goi) return null;
    const i = new Image(); i.crossOrigin = 'anonymous';
    i.xong = new Promise(r => { i.onload = () => r(); i.onerror = () => r(); });
    i.src = DICH_VU.oBanDo.replace('{z}', z).replace('{x}', x).replace('{y}', y); o.set(k, i);
  }
  return o.get(k);
}
// Đợi mọi thứ clip cần, tối đa `ms`
export async function doiDu(maNuoc, dsO, ms = 9000) {
  const han = new Promise(r => setTimeout(r, ms));
  maNuoc.forEach(m => { bienGioi(m); anhCo(m); });
  const bien = (async () => { const het = Date.now() + ms; while (Date.now() < het && maNuoc.some(m => !nuoc.get(m))) await new Promise(r => setTimeout(r, 50)); })();
  await Promise.race([han, Promise.all([bien, ...maNuoc.map(m => co.get(m).xong), ...dsO.map(i => i?.xong)])]);
}

export const kmThang = (a, b) => goc(vec(a.y, a.x), vec(b.y, b.x)) * 6371;
const duongBo = { xekhach: 1, oto: 1, xemay: 1 };
let hang = Promise.resolve();
// Trả về đường đã có, hoặc xếp hàng đi lấy rồi gọi `xong`
export function layDuong(a, b, xe, xong) {
  if (!duongBo[xe] || kmThang(a, b) > 1500 || kmThang(a, b) < .05) return null;
  const k = [a.x, a.y, b.x, b.y].map(n => n.toFixed(4)).join();
  if (duong.has(k)) return duong.get(k);
  duong.set(k, null);
  hang = hang.then(async () => {
    try {
      const r = await fetch(`${DICH_VU.duongDi}${a.x},${a.y};${b.x},${b.y}?overview=${kmThang(a, b) > 60 ? 'simplified' : 'full'}&geometries=geojson`, { signal: AbortSignal.timeout(8000) });
      const d = (await r.json()).routes?.[0];
      if (!d) return;
      const p = d.geometry.coordinates, buoc = Math.max(1, Math.ceil(p.length / 400));
      const gon = p.filter((_, i) => i % buoc === 0 || i === p.length - 1);
      // đường bộ không tới nơi (đảo...) thì bỏ, vẽ cung cong thay thế
      const lech = kmThang({ y: p.at(-1)[1], x: p.at(-1)[0] }, b);
      if (lech > 8) return;
      duong.set(k, { km: d.distance/1000, p: gon.map(q => vec(q[1], q[0])) });
      xong();
    } catch { /* không có mạng: dùng cung cong và km ước tính */ }
  });
  return null;
}
export const kmUocTinh = (a, b, xe) => kmThang(a, b) * (duongBo[xe] ? 1.32 : xe === 'tau' ? 1.25 : 1);
