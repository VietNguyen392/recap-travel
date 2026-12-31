// Dựng dòng thời gian từ danh sách chuyến đi và vẽ khung hình tại giây t.
import { W, H, vec, dot, cross, norm, goc, slerp, latlon, phepChieu } from './trai-dat.js';
import { bienGioi, anhCo, oBanDo, layDuong, kmUocTinh } from './nen.js';
import { veXe } from './xe.js';
import { WEB, DICH_VU } from './cau-hinh.js';

export const MAU = {
  cauvong: ['Cầu vồng', ['#ff5d73', '#ffb03a', '#f8ec4f', '#45e08a', '#35c7ff', '#a77bff']],
  hong: ['Hồng', ['#ff9ad0', '#ff3f93']], vang: ['Vàng', ['#fff08a', '#ffab1f']],
  xanh: ['Xanh lá', ['#c5ff7a', '#1fd286']], trang: ['Trắng', ['#ffffff', '#cfe3fa']],
};
export const NHIP = { nhanh: ['Nhanh', .65], vua: ['Vừa', 1], cham: ['Chậm', 1.45] };
export const so = (n, le = 0) => n.toLocaleString('vi-VN', { maximumFractionDigits: le, minimumFractionDigits: le });
export const soKm = n => so(n, n < 10 ? 1 : 0);
const tenVung = new Intl.DisplayNames(['vi'], { type: 'region' });
export const tenNuoc = m => { try { return tenVung.of(m); } catch { return m; } };

const kep = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const em = t => t < .5 ? 4*t*t*t : 1 - (2-2*t)**3/2;
const ra = t => 1 - (1-t)**3;
const nay = t => { t = kep(t); return 1 + 2.2*(t-1)**3 + 1.2*(t-1)**2; };
const CHU = '"Be Vietnam Pro", system-ui, sans-serif';

export function danhHieu(k) {
  if (k.gan) return k.km > 800 ? 'Thổ địa chính hiệu' : k.km > 200 ? 'Chúa tể đường phố' : 'Dân chơi trong xóm';
  if (k.km > 80000) return 'Công dân toàn cầu';
  if (k.km > 40075) return 'Đi trọn một vòng Trái Đất';
  if (k.nuoc >= 5) return 'Hộ chiếu sắp hết trang';
  if (k.nuoc >= 2) return 'Đôi chân không biên giới';
  if (k.nuoc === 1) return 'Đã xuất ngoại';
  if (k.noi >= 10) return 'Bản đồ Việt Nam sống';
  if (k.km > 3000) return 'Cuồng chân thứ thiệt';
  return 'Đi ít nhưng chất';
}

const chang = (tr, i) => tr.di[i] || null;
// Các chặng của một chuyến: nhà -> nơi 1 -> ... -> (về nhà)
export function cacChang(nha, tr, xong = () => {}) {
  const ra = []; let a = nha;
  for (let i = 0; i <= tr.di.length; i++) {
    const ve = i === tr.di.length; if (ve && !tr.ve) break;
    const b = ve ? nha : chang(tr, i), xe = ve ? (tr.xeVe || tr.di.at(-1).xe) : b.xe, tay = ve ? tr.kmVe : b.km;
    const d = layDuong(a, b, xe, xong);
    ra.push({ a, b, xe, ve, duong: d, km: tay ?? d?.km ?? kmUocTinh(a, b, xe) }); a = b;
  }
  return ra;
}
export function tongKet(st, xong) {
  const ds = st.ds.map(t => { const c = cacChang(st.nha, t, xong); return { c, km: c.reduce((s, x) => s + x.km, 0) * t.lan, lan: t.lan, di: t.di }; });
  const noi = new Set(), nuoc = [];
  st.ds.forEach(t => t.di.forEach(d => { noi.add(d.n + d.c); if (d.c !== st.nha.c && !nuoc.includes(d.c)) nuoc.push(d.c); }));
  const k = { ds, km: ds.reduce((s, x) => s + x.km, 0), chuyen: ds.reduce((s, x) => s + x.lan, 0), noi: noi.size, nuoc: nuoc.length, maNuoc: nuoc, gan: st.gan };
  k.danh = st.danh.trim() || danhHieu(k);
  return k;
}

// Cung lớn trên mặt cầu, phồng sang một bên k lần chiều dài
function cung(a, b, k) {
  const g = goc(a, b), n = norm(cross(a, b)), p = [];
  if (g < 1e-9) return [a, b];
  for (let i = 0; i <= 56; i++) { const t = i/56, v = slerp(a, b, t), h = k*g*Math.sin(Math.PI*t); p.push(norm([v[0]+n[0]*h, v[1]+n[1]*h, v[2]+n[2]*h])); }
  return p;
}
function tuyen(p) { const d = [0]; for (let i = 1; i < p.length; i++) d.push(d[i-1] + goc(p[i-1], p[i])); return { p, d, L: d.at(-1) || 1e-9 }; }

function khungNhin(vs, gan) {
  let v = norm(vs.reduce((s, x) => [s[0]+x[0], s[1]+x[1], s[2]+x[2]], [0, 0, 0]));
  const f = phepChieu({ v, R: 1, cy: 0 });
  let x = 1e-9, y = 1e-9; vs.forEach(q => { const [a, b] = f(q); x = Math.max(x, Math.abs(a - W/2)); y = Math.max(y, Math.abs(b)); });
  return { v, R: kep(Math.min(345/x, 480/y), 560, gan ? 4e6 : 21000), cy: 1040 };
}

const mucO = (R, lat) => kep(Math.round(Math.log2(R*2*Math.PI*Math.cos(lat*Math.PI/180)/420)), 2, 17);
function luoiO(cam, z) {
  const [la, lo] = latlon(cam.v), n = 2**z, r = Math.PI/180, tx = (lo+180)/360*n, ty = (1 - Math.asinh(Math.tan(la*r))/Math.PI)/2*n;
  const px = cam.R*2*Math.PI*Math.cos(la*r)/n, ds = [];
  if (px < 60) return ds;
  for (let y = Math.floor(ty - cam.cy/px); y <= ty + (H-cam.cy)/px; y++) for (let x = Math.floor(tx - W/2/px); x <= tx + W/2/px; x++)
    if (y >= 0 && y < n) ds.push([z, ((x%n)+n)%n, y, W/2 + (x-tx)*px, cam.cy + (y-ty)*px, px]);
  return ds;
}

export function dungClip(st, media = [], xong = () => {}) {
  const k = tongKet(st, xong), nhip = NHIP[st.nhip][1], doan = [], nhaV = vec(st.nha.y, st.nha.x);
  const xoay = (lat, lon) => vec(lat, lon);
  const quaDiaCau = { v: xoay(kep(st.nha.y, -30, 30)*.8 + 4, st.nha.x - 22), R: 470, cy: 1030 };
  let t = 0; const them = (d, o) => { doan.push({ t0: t, d, ...o }); t += d; };
  media.forEach(m => them(m.loai === 'video' ? Math.min(4, m.dai || 4) : 1.5, { kieu: 'media', m, cam: quaDiaCau }));
  them(media.length ? 1.1 : 2.1, { kieu: 'mo', cam: quaDiaCau });

  const vong = []; let mau = 0;
  k.ds.forEach((tr, i) => {
    const vs = [...new Set(tr.c.flatMap(c => [c.a, c.b]))].map(p => vec(p.y, p.x));
    const chungKhung = khungNhin(vs, st.gan), xaNhau = tr.c.length > 2;
    tr.c.forEach((c, j) => {
      const a = vec(c.a.y, c.a.x), b = vec(c.b.y, c.b.x);
      c.tuyen = tuyen(c.duong ? c.duong.p : cung(a, b, c.xe === 'maybay' ? .16 : .07)); c.mau = mau++;
      const cam = xaNhau && !c.ve ? khungNhin(c.duong ? [a, b, ...c.duong.p.filter((_, q) => q % 20 === 0)] : [a, b], st.gan) : chungKhung;
      vong.push({ kieu: 'chang', c, tr, i, j, cam, dau: j === 0, d: (c.ve ? .95 : 1.75) * nhip });
    });
    if (tr.lan > 1) {
      const quat = [], n = Math.min(48, (tr.lan-1)*tr.c.length);
      for (let q = 0; q < n; q++) {
        const c = tr.c[q % tr.c.length], w = Math.floor(q/tr.c.length) + 1;
        quat.push({ xe: c.xe, mau: mau++, tuyen: c.duong ? c.tuyen : tuyen(cung(vec(c.a.y, c.a.x), vec(c.b.y, c.b.x), .16 + .055*w*(w%2 ? 1 : -.8))) });
      }
      vong.push({ kieu: 'quat', quat, tr, i, cam: chungKhung, d: (.8 + Math.min(1.5, n*.13)) * nhip });
    }
  });
  const tongD = vong.reduce((s, x) => s + x.d, 0), nen = Math.min(1, 46/tongD);
  if (vong.length) them(1.15, { kieu: 'lao', cam: { ...vong[0].cam, v: nhaV, R: Math.min(vong[0].cam.R*.8, st.gan ? 1e6 : 6000) } });
  vong.forEach(v => them(v.d*nen, v));
  const cuoi = { v: vec(kep(st.nha.y, -25, 25)*.7, st.nha.x - 8), R: 430, cy: 960 };
  them(4.6, { kieu: 'ket', cam: cuoi });
  const ma = [...new Set([st.nha.c, ...k.maNuoc])];
  return { st, k, doan, dai: t, ma, anhBia: t - .4 };
}

const pha = (a, b, u) => {
  const g = goc(a.v, b.v), l = Math.log(a.R) + (Math.log(b.R)-Math.log(a.R))*u, day = Math.log(kep(620/Math.max(g, 1e-9), 480, Math.min(a.R, b.R)));
  const giua = (Math.log(a.R)+Math.log(b.R))/2;
  return { v: slerp(a.v, b.v, u), R: Math.exp(l + Math.min(0, day-giua)*4*u*(1-u)*(Math.min(a.R,b.R) > 2000 ? 1 : 0)), cy: a.cy + (b.cy-a.cy)*u };
};
const cuoiDoan = d => ({ ...d.cam, R: d.cam.R * (d.kieu === 'chang' || d.kieu === 'quat' ? 1.03 : 1) });
function quay(clip, i, t) {
  const d = clip.doan[i], u = kep((t-d.t0)/d.d), tr = i ? clip.doan[i-1] : null;
  let cam = { ...d.cam };
  if (d.kieu === 'mo' || d.kieu === 'media') { const [la, lo] = latlon(cam.v); cam.v = vec(la, lo - 14 + 14*t/(clip.doan.find(x => x.kieu !== 'mo' && x.kieu !== 'media')?.t0 || 2)); return cam; }
  if (d.kieu === 'chang' || d.kieu === 'quat') cam.R *= 1 + .03*u;
  if (!tr) return cam;
  const cung = goc(tr.cam.v, d.cam.v) < 1e-9 && tr.cam.R === d.cam.R;
  const dt = d.kieu === 'lao' ? d.d : d.kieu === 'ket' ? 1.3 : Math.min(.8, d.d*.42);
  const w = kep((t-d.t0)/dt);
  if (cung || w >= 1) return cung ? { ...d.cam, R: d.cam.R*(1.03) } : cam;
  return pha(cuoiDoan(tr), cam, em(w));
}
// Ô bản đồ nội thành mà clip cần
export function oCuaClip(clip, goi = true) {
  if (!clip.st.gan) return [];
  const ra = new Map();
  for (const d of clip.doan) if (d.kieu === 'chang' || d.kieu === 'quat' || d.kieu === 'lao') {
    const z = mucO(d.cam.R, latlon(d.cam.v)[0]);
    for (const zz of (d.kieu === 'lao' ? [z-6, z-4, z-2, z] : [z-2, z]).filter(x => x > 1)) for (const [a, b, c] of luoiO({ ...d.cam, R: d.cam.R/2**Math.max(0, z-zz-2) }, zz)) ra.set([a, b, c].join(), oBanDo(a, b, c, goi));
  }
  return [...ra.values()];
}

const SAO = Array.from({ length: 130 }, (_, i) => { const r = n => { const x = Math.sin(i*127.1 + n*311.7)*43758.5453; return x - Math.floor(x); }; return [r(1)*W, r(2)*H, .6 + r(3)*1.7, .25 + r(4)*.6]; });

function chu(c, s, x, y, co, o = {}) {
  c.font = `${o.dam || 800} ${co}px ${CHU}`; c.textAlign = o.can || 'center'; c.textBaseline = 'middle';
  if (o.max) { const w = c.measureText(s).width; if (w > o.max) { co *= o.max/w; c.font = `${o.dam || 800} ${co}px ${CHU}`; } }
  if (o.vien !== 0) { c.lineJoin = 'round'; c.lineWidth = o.vien ?? co*.2; c.strokeStyle = 'rgba(5,10,18,.9)'; c.strokeText(s, x, y); }
  c.fillStyle = o.mau || '#fff'; c.fillText(s, x, y);
}
function hop(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }

function duongVe(c, p, tu, u, mau, moi, day, mo) {
  const { p: ds, d, L } = tu, het = L*u, tr = []; let i = 0;
  for (; i < ds.length && d[i] <= het; i++) tr.push(p(ds[i]));
  if (i < ds.length && i > 0) tr.push(p(slerp(ds[i-1], ds[i], (het-d[i-1])/(d[i]-d[i-1] || 1))));
  if (tr.length < 2) return;
  c.beginPath(); let but = false;
  for (const q of tr) { if (q[2] < .02) { but = false; continue; } but ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); but = true; }
  const a = p(ds[0]), b = p(ds.at(-1)), g = c.createLinearGradient(a[0], a[1], b[0], b[1]);
  if (mau.length > 2) { const m = i => mau[(moi+i) % mau.length]; g.addColorStop(0, m(0)); g.addColorStop(.5, m(1)); g.addColorStop(1, m(2)); }
  else { g.addColorStop(0, mau[0]); g.addColorStop(1, mau[1]); }
  c.lineCap = c.lineJoin = 'round'; c.globalAlpha = mo;
  c.strokeStyle = 'rgba(4,14,30,.55)'; c.lineWidth = day + 7; c.stroke();
  c.strokeStyle = g; c.lineWidth = day; c.stroke(); c.globalAlpha = 1;
}
function viTri(p, tu, u) {
  const { p: ds, d, L } = tu, tai = x => { x = kep(x)*L; let i = 1; while (i < d.length-1 && d[i] < x) i++; return p(slerp(ds[i-1], ds[i], kep((x-d[i-1])/(d[i]-d[i-1] || 1)))); };
  const e = .012, a = tai(u-e), b = tai(u+e), m = tai(u); return [m[0], m[1], Math.atan2(b[0]-a[0], a[1]-b[1]), m[2]];
}
function vungNuoc(c, p, ma, mo) {
  const ds = bienGioi(ma); if (!ds || mo <= 0) return;
  c.beginPath();
  for (const r of ds) {
    let thay = false; const q = r.map(v => { const s = p(v); if (s[2] <= 0) { const h = Math.hypot(s[0]-W/2, s[1]-p.cam.cy) || 1; s[0] = W/2+(s[0]-W/2)/h*p.cam.R; s[1] = p.cam.cy+(s[1]-p.cam.cy)/h*p.cam.R; } else thay = true; return s; });
    if (!thay) continue;
    q.forEach((s, i) => i ? c.lineTo(s[0], s[1]) : c.moveTo(s[0], s[1])); c.closePath();
  }
  c.globalAlpha = mo; c.fillStyle = 'rgba(190,235,225,.26)'; c.fill(); c.strokeStyle = 'rgba(190,240,255,.85)'; c.lineWidth = 3; c.lineJoin = 'round'; c.stroke(); c.globalAlpha = 1;
}
function nhan(c, p, noi, tren, hien, coCo, daDat = []) {
  const q = p(vec(noi.y, noi.x)); if (q[2] < .02 || hien <= 0) return;
  c.font = `800 34px ${CHU}`; let ten = noi.n; if (ten.length > 26) ten = ten.slice(0, 25).trim() + '…';
  const co = coCo && anhCo(noi.c), w = c.measureText(ten).width + 40 + (co ? 54 : 0), h = 62;
  const x = kep(q[0]-w/2, 24, W-w-24), cho = [tren ? q[1]-h-34 : q[1]+34, tren ? q[1]+34 : q[1]-h-34];
  const de = y => daDat.some(o => x < o[0]+o[2]+8 && o[0] < x+w+8 && y < o[1]+h+8 && o[1] < y+h+8);
  let y = cho.find(y => !de(y)); if (y == null) for (y = cho[0]; de(y); ) y += tren ? -h-10 : h+10; // tránh nhãn đè nhau
  daDat.push([x, y, w]);
  c.save(); c.globalAlpha = kep(hien*1.6);
  c.beginPath(); c.arc(q[0], q[1], 9, 0, 7); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 5; c.strokeStyle = '#0d2440'; c.stroke();
  const s = nay(hien); c.translate(q[0], y+h/2); c.scale(s, s); c.translate(-q[0], -y-h/2);
  hop(c, x, y, w, h, 14); c.fillStyle = 'rgba(10,28,52,.88)'; c.fill();
  if (co) { c.save(); hop(c, x+18, y+17, 40, 29, 4); c.clip(); c.drawImage(co, x+18, y+16, 40, 30); c.restore(); }
  c.fillStyle = '#fff'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(ten, x+20+(co ? 54 : 0), y+h/2+2); c.restore();
}
function bienDong(c, p) {
  const R = p.cam.R, mo = kep((R-1300)/500)*kep((16000-R)/3000); if (!mo) return;
  c.save(); c.globalAlpha = mo*.9; c.textAlign = 'center'; c.textBaseline = 'middle';
  const [x, y, z] = p(vec(13.3, 112.2));
  if (z > 0) { c.font = `600 ${kep(R/170, 18, 34)}px ${CHU}`; c.fillStyle = '#cfe4ff'; c.fillText('BIỂN ĐÔNG', x, y); }
  for (const [t, la, lo] of [['QĐ. Hoàng Sa', 16.5, 112], ['QĐ. Trường Sa', 9.6, 114.2]]) {
    const q = p(vec(la, lo)); if (q[2] < 0) continue;
    c.fillStyle = '#fff'; for (const [i, j] of [[-9,-4],[4,-10],[11,3],[-2,6]]) { c.beginPath(); c.arc(q[0]+i, q[1]+j, 2.4, 0, 7); c.fill(); }
    c.font = `600 23px ${CHU}`; c.lineWidth = 5; c.strokeStyle = 'rgba(6,24,54,.8)';
    for (const [s, d] of [[t, 28], ['(Việt Nam)', 54]]) { c.strokeText(s, q[0], q[1]+d); c.fillText(s, q[0], q[1]+d); }
  }
  c.restore();
}
function kyTen(c, y) { chu(c, [WEB.ten, WEB.tacGia].filter(Boolean).join(' · '), W/2, y, 28, { dam: 600, mau: 'rgba(255,255,255,.88)', vien: 5 }); }
function phuKin(c, im, w, h, z) { if (!w) return; const s = Math.max(W/w, H/h)*z; c.drawImage(im, (W-w*s)/2, (H-h*s)/2, w*s, h*s); }

export function doanTai(clip, t) { let i = clip.doan.length-1; while (i && clip.doan[i].t0 > t) i--; return i; }

// Vẽ khung hình tại giây t lên ctx (canvas rộng w px, tỉ lệ 9:16)
export function veKhung(c, w, trai, clip, t) {
  t = kep(t, 0, clip.dai - 1e-4);
  const i = doanTai(clip, t), d = clip.doan[i], u = (t-d.t0)/d.d, { st, k } = clip, mau = MAU[st.mau][1], s = w/W, h = Math.round(w*16/9);
  c.setTransform(s, 0, 0, s, 0, 0); c.globalAlpha = 1;
  if (d.kieu === 'media') {
    c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
    const m = d.m.el; phuKin(c, m, m.videoWidth || m.naturalWidth, m.videoHeight || m.naturalHeight, 1.02 + .07*u);
    const g = c.createLinearGradient(0, 0, 0, 800); g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, 800);
    tieuDe(c, st, t); return;
  }
  const cam = quay(clip, i, t), p = phepChieu(cam);
  c.drawImage(trai.ve(p, w, h), 0, 0, W, H);
  if (cam.R < 1200) { c.fillStyle = '#fff'; for (const [x, y, r, a] of SAO) if (Math.hypot(x-W/2, y-cam.cy) > cam.R*1.12) { c.globalAlpha = a; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); } c.globalAlpha = 1; }
  if (st.gan && cam.R > 50000) {
    const la = latlon(cam.v)[0], z = mucO(cam.R, la), hien = kep((cam.R-50000)/90000);
    c.globalAlpha = hien; c.fillStyle = '#e9e5dc'; c.fillRect(0, 0, W, H);
    for (let zz = Math.max(2, z-5); zz <= z; zz++) for (const [a, b, e, x, y, px] of luoiO(cam, zz)) { const im = oBanDo(a, b, e, false); if (im?.complete && im.naturalWidth) c.drawImage(im, x, y, px+.6, px+.6); }
    c.globalAlpha = hien; chu(c, DICH_VU.ghiCong, W-22, H-30, 22, { can: 'right', dam: 600, vien: 5 }); c.globalAlpha = 1;
  }

  if (d.kieu === 'mo') { tieuDe(c, st, t); return; }
  if (d.kieu === 'lao') {
    c.globalAlpha = kep(1-u*3); tieuDe(c, st, 9); c.globalAlpha = 1;
    if (cam.R > 1500 && !st.gan) vungNuoc(c, p, st.nha.c, kep(u*2-.8));
    nhan(c, p, st.nha, false, kep(u*2.4-1.3), !st.gan); return;
  }
  const xaMo = kep((cam.R-900)/900);
  if (d.kieu !== 'ket') {
    const n0 = clip.doan[i-1].i === d.i ? 1 : kep(u*4), ds = [...new Set([st.nha.c, ...d.tr.di.map(x => x.c)])];
    if (!st.gan) { ds.forEach((m, q) => vungNuoc(c, p, m, xaMo*(q ? n0 : 1))); bienDong(c, p); }
  } else if (!st.gan) bienDong(c, p);

  // dấu vết các chặng đã đi
  for (let q = 0; q < i; q++) {
    const e = clip.doan[q], cu = e.i !== d.i, mo = d.kieu === 'ket' ? .9 : cu ? .32 : 1, day = d.kieu === 'ket' ? 5 : cu ? 5 : 9;
    if (e.kieu === 'chang') duongVe(c, p, e.c.tuyen, 1, mau, e.c.mau, day, mo);
    if (e.kieu === 'quat') for (const x of e.quat) duongVe(c, p, x.tuyen, 1, mau, x.mau, day*.7, mo*.9);
  }
  if (d.kieu === 'ket') { ket(c, clip, t-d.t0, mau, cam); return; }

  const cungKhung = goc(clip.doan[i-1].cam.v, d.cam.v) < 1e-9, bd = cungKhung ? .04 : .26, v = em(kep((u-bd)/(.86-bd)));
  let kmTruoc = 0;
  for (let q = 0; q < i; q++) { const e = clip.doan[q]; if (e.i === d.i && e.kieu === 'chang') kmTruoc += e.c.km; }
  let xe, kmNay, noiHien = [[st.nha, 1]];
  const chieu = (n) => { const o = d.tr.c.flatMap(x => [x.a, x.b]).filter(x => x !== n); return n.y >= o.reduce((s, x) => s+x.y, 0)/o.length; };
  if (d.kieu === 'chang') {
    duongVe(c, p, d.c.tuyen, v, mau, d.c.mau, 10, 1);
    xe = [d.c.xe, ...viTri(p, d.c.tuyen, v)]; kmNay = kmTruoc + d.c.km*v;
    d.tr.c.forEach((x, q) => { if (!x.ve && q <= d.j) noiHien.push([x.b, q < d.j ? 1 : kep((v-.55)*4)]); });
  } else {
    const n = d.quat.length, f = v*n;
    d.quat.forEach((x, q) => duongVe(c, p, x.tuyen, kep(f-q), mau, x.mau, 7, .95));
    const q = Math.min(n-1, Math.floor(f)); xe = [d.quat[q].xe, ...viTri(p, d.quat[q].tuyen, f >= n ? 1 : f-q)];
    kmNay = kmTruoc + (d.tr.km-kmTruoc)*v; d.tr.di.forEach(x => noiHien.push([x, 1]));
  }
  const daCo = new Set(), daDat = []; for (const [n, a] of noiHien) if (!daCo.has(n.n)) { daCo.add(n.n); nhan(c, p, n, chieu(n), a, !st.gan, daDat); }
  if (xe[4] > 0) { const co = 128 * (d.dau ? .4 + .6*nay(kep(u*5)) : 1); veXe(c, xe[0], xe[1], xe[2], xe[3], xe[0] === 'maybay' ? co*1.12 : co*.72); }

  if (st.hienKm) { c.save(); c.translate(W/2, 230); if (d.dau) { const z = nay(kep(u*4)); c.scale(z, z); } chu(c, `+${soKm(kmNay)} km`, 0, 0, 78, { mau: '#ffd84a' }); c.restore(); }
  kyTen(c, st.hienKm ? 308 : 230);
  if (d.kieu === 'quat') { const n = Math.min(d.tr.lan, 1 + Math.ceil(v*(d.tr.lan-1))); chu(c, `${n} lần`, W/2, 395, 56, {}); }
  else if (st.hienNuoc && !st.gan) {
    const den = d.c.b, a = den.c !== st.nha.c && den.c !== d.c.a.c ? kep((v-.5)*4) : 0;
    if (a > 0) { c.globalAlpha = a; chu(c, tenNuoc(den.c), W/2, 400, 64, { max: 900 }); c.globalAlpha = 1; }
  }
}
function tieuDe(c, st, t) {
  const v = ra(kep(t/.5 + .35)), y = 250 - (1-v)*60; const a = c.globalAlpha; c.globalAlpha = a*kep(v*1.2);
  chu(c, st.chu1, W/2, y, 124, { max: 960 }); chu(c, st.chu2, W/2, y+122, 92, { max: 960 }); c.globalAlpha = a;
}
function ket(c, clip, t, mau, cam) {
  const { k, st } = clip, v = ra(kep((t-1.1)/2)), hien = kep((t-1)*3.5), donVi = st.gan ? 1.75 : 40075, vong = k.km/donVi;
  // quỹ đạo quanh Trái Đất
  const goc0 = Math.PI*.96, q = Math.min(vong, st.gan ? .92 : 3)*Math.PI*2*v, R = cam.R*1.1, diem = a => [W/2 + Math.cos(a)*R, cam.cy + 40 + Math.sin(a)*R*.3, Math.sin(a)];
  const buoc = Math.max(2, Math.ceil(q/.05)); c.lineCap = 'round';
  let xe = diem(goc0), huong = 0;
  for (let i = 1; i <= buoc && q > 0; i++) {
    const a = goc0 - q*(i-1)/buoc, b = goc0 - q*i/buoc, x = diem(a), y = diem(b), khuat = y[2] < 0 && Math.hypot(y[0]-W/2, y[1]-cam.cy) < cam.R;
    if (!khuat) { c.beginPath(); c.moveTo(x[0], x[1]); c.lineTo(y[0], y[1]); c.strokeStyle = mau[Math.floor(i/buoc*(mau.length-1e-3)) % mau.length]; c.globalAlpha = hien; c.lineWidth = 13; c.stroke(); }
    if (i === buoc) { xe = y; huong = Math.atan2(y[0]-x[0], x[1]-y[1]); xe.khuat = khuat; }
  }
  c.globalAlpha = hien;
  if (!xe.khuat) veXe(c, st.gan ? 'xemay' : 'maybay', xe[0], xe[1], huong, 130);
  chu(c, `${soKm(k.km*v)} km`, W/2, 215, 132, { max: 980 });
  const v2 = kep((t-1.3)*3); c.globalAlpha = v2;
  chu(c, `${so(k.chuyen)} chuyến  •  ${k.nuoc ? k.nuoc + ' quốc gia' : k.noi + ' nơi'}`, W/2, 330, 46, { vien: 8 });
  if (k.nuoc) { const ds = k.maNuoc.slice(0, 12), rong = 64, x0 = W/2 - (ds.length*(rong+14)-14)/2; ds.forEach((m, i) => { const im = anhCo(m); if (im) { c.save(); hop(c, x0+i*(rong+14), 380, rong, 46, 6); c.clip(); c.drawImage(im, x0+i*(rong+14), 379, rong, 48); c.restore(); } }); }
  c.globalAlpha = hien; const le = vong >= 100 ? 0 : vong >= 10 ? 1 : 2;
  chu(c, so(vong*v, le), W/2, 1510, 200, { mau: '#ffd23f', max: 940 });
  chu(c, st.gan ? 'vòng Hồ Gươm' : 'vòng Trái Đất', W/2, 1640, 58);
  if (st.hienDanh) {
    const z = nay(kep((t-2.6)*2.6)); if (t > 2.6) { c.save(); c.globalAlpha = kep((t-2.6)*6); c.translate(W/2, 1745); c.rotate(-.035); c.scale(z, z); c.font = `800 46px ${CHU}`;
      let r = c.measureText(k.danh).width + 72; const f = Math.min(1, 960/r); c.scale(f, f); hop(c, -r/2, -46, r, 92, 18); c.fillStyle = '#ffd23f'; c.fill(); c.fillStyle = '#12233a'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(k.danh, 0, 3); c.restore(); }
  }
  c.globalAlpha = v2; kyTen(c, 1850); c.globalAlpha = 1;
}
