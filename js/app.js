import { WEB, DICH_VU } from './cau-hinh.js';
import { TraiDat } from './trai-dat.js';
import { XE, svgXe } from './xe.js';
import { kmThang, doiDu } from './nen.js';
import { MAU, NHIP, cacChang, tongKet, dungClip, veKhung, doanTai, oCuaClip, so, soKm, tenNuoc } from './clip.js';
import { xuatVideo, xuatAnh } from './xuat.js';

const $ = id => document.getElementById(id);
const el = (t, thuoc = {}, ...con) => { const e = document.createElement(t); for (const [k, v] of Object.entries(thuoc)) k.startsWith('on') ? e.addEventListener(k.slice(2), v) : k in e && k !== 'list' ? e[k] = v : e.setAttribute(k, v); e.append(...con.filter(x => x != null)); return e; };
const NAM = new Date().getFullYear(), KHOA = 'dau-chan-1';
const trongClaude = !!window.claude;

/* ---------- trạng thái ---------- */
const macDinh = () => ({ che: 'xa', xa: { nha: null, ds: [] }, gan: { nha: null, ds: [] }, chu1: String(NAM), chu2: 'mình đi đâu?', danh: '', nhip: 'vua', mau: 'cauvong', hienKm: true, hienNuoc: true, hienDanh: true });
const laNoi = n => n && typeof n.n === 'string' && /^[A-Z]{2}$/.test(n.c) && Math.abs(n.y) <= 85 && Math.abs(n.x) <= 180;
function sach(s) { // chỉ nhận dữ liệu đúng dạng (từ máy hoặc từ link)
  const r = macDinh(); if (!s || typeof s !== 'object') return r;
  if (s.che === 'gan') r.che = 'gan';
  const km = v => Number.isFinite(v) && v >= 0 && v < 1e6 ? v : null, noi = n => ({ n: n.n.slice(0, 80), c: n.c, y: +n.y, x: +n.x });
  for (const c of ['xa', 'gan']) {
    const p = s[c] || {}; if (laNoi(p.nha)) r[c].nha = noi(p.nha);
    r[c].ds = (Array.isArray(p.ds) ? p.ds : []).slice(0, 80).filter(t => Array.isArray(t?.di) && t.di.length && t.di.every(laNoi)).map(t => ({
      di: t.di.slice(0, 20).map(d => ({ ...noi(d), xe: XE[d.xe] ? d.xe : 'maybay', km: km(d.km) })), ve: t.ve !== false, xeVe: XE[t.xeVe] ? t.xeVe : null, kmVe: km(t.kmVe), lan: Math.min(365, Math.max(1, t.lan | 0)) }));
  }
  for (const [k, d] of [['chu1', 24], ['chu2', 28], ['danh', 36]]) if (typeof s[k] === 'string') r[k] = s[k].slice(0, d);
  if (NHIP[s.nhip]) r.nhip = s.nhip; if (MAU[s.mau]) r.mau = s.mau;
  for (const k of ['hienKm', 'hienNuoc', 'hienDanh']) if (typeof s[k] === 'boolean') r[k] = s[k];
  return r;
}
let st; try { st = sach(JSON.parse(localStorage.getItem(KHOA))); } catch { st = macDinh(); }
let khach = null, media = [];
const phan = () => st[st.che];
const luuLai = () => { try { localStorage.setItem(KHOA, JSON.stringify(st)); } catch { /* chế độ riêng tư */ } };

/* ---------- tìm nơi ---------- */
const boDau = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
let KHO = [];
const napKho = fetch('data/noi.json').then(r => r.json()).then(ds => { KHO = ds.map(([n, c, y, x, k], i) => ({ n, c, y, x, i, khoa: [n, ...(k ? k.split(',') : [])].map(boDau).filter(Boolean) })); });
function timMay(q, toiDa = 7) {
  q = boDau(q); if (!q) return [];
  return KHO.map(p => { let d = 0; p.khoa.forEach((k, j) => { const v = k === q ? 100 : k.startsWith(q) ? 60 : (' '+k).includes(' '+q) ? 40 : 0; d = Math.max(d, v && v - (j ? 5 : 0)); }); return [d && d + (p.c === 'VN' ? 8 : 0) - Math.min(20, p.i/200), p]; })
    .filter(x => x[0]).sort((a, b) => b[0]-a[0]).slice(0, toiDa).map(x => x[1]);
}
async function timMang(q, gan) {
  const u = new URL(DICH_VU.timKiem); u.searchParams.set('q', q); u.searchParams.set('limit', 7);
  if (gan) { u.searchParams.set('lat', gan.y); u.searchParams.set('lon', gan.x); }
  const r = await fetch(u, { signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error(r.status);
  return (await r.json()).features.map(f => { const p = f.properties; return { n: p.name || [p.housenumber, p.street].filter(Boolean).join(' ') || q, c: (p.countrycode || '').toUpperCase(), y: f.geometry.coordinates[1], x: f.geometry.coordinates[0], phu: [p.street !== p.name && p.street, p.district, p.city, p.state].filter(Boolean).slice(0, 3).join(', ') }; }).filter(laNoi);
}
const co = c => el('img', { className: 'co', src: `flags/${c}.svg`, alt: '' });
let demTim = 0;
function oTim({ goiY, nhanO, chon }) {
  const id = 'tim' + (++demTim), hop = el('div', { className: 'goiY', id, role: 'listbox', hidden: true });
  let ds = [], vt = -1, luot = 0, hen;
  const inp = el('input', { type: 'text', placeholder: goiY, autocomplete: 'off', role: 'combobox', 'aria-label': nhanO, 'aria-expanded': 'false', 'aria-controls': id, enterKeyHint: 'search' });
  const dong = () => { hop.hidden = true; inp.setAttribute('aria-expanded', 'false'); };
  const lay = p => { dong(); inp.value = ''; chon({ n: p.n, c: p.c, y: p.y, x: p.x }); };
  const hien = (kq, ghi) => {
    ds = kq; vt = kq.length ? 0 : -1;
    hop.replaceChildren(...kq.map((p, i) => el('button', { type: 'button', role: 'option', tabIndex: -1, className: i ? '' : 'on', onclick: () => lay(p) }, co(p.c), el('span', {}, el('b', {}, p.n), el('small', {}, p.phu || tenNuoc(p.c))))),
      ...(ghi ? [el('p', {}, ghi)] : []), ...(st.che === 'xa' && !trongClaude && inp.value.trim().length > 1 && !ghi ? [el('button', { type: 'button', className: 'them', tabIndex: -1, onclick: mang }, `Tìm “${inp.value.trim()}” trên bản đồ`)] : []));
    hop.hidden = false; inp.setAttribute('aria-expanded', 'true');
  };
  async function mang() {
    const q = inp.value.trim(), l = ++luot; if (q.length < 2) return;
    hien(st.che === 'gan' ? timMay(q, 3) : [], 'Đang tìm…');
    try { const kq = await timMang(q, phan().nha); if (l === luot) hien(kq, kq.length ? '' : 'Không thấy nơi này. Thử thêm tên phường, tỉnh.'); }
    catch { if (l === luot) hien(timMay(q), 'Không gọi được dịch vụ tìm bản đồ. Bạn thử lại sau, hoặc chọn thành phố có sẵn.'); }
  }
  inp.addEventListener('input', () => { clearTimeout(hen); luot++; if (!inp.value.trim()) return dong(); if (st.che === 'gan') { hien(timMay(inp.value, 3), 'Đang tìm…'); hen = setTimeout(mang, 500); } else { const kq = timMay(inp.value); hien(kq, trongClaude && !kq.length ? 'Không thấy nơi này trong bản xem thử.' : ''); } });
  inp.addEventListener('keydown', e => {
    if (e.isComposing) return;
    if (e.key === 'Escape') dong();
    if (e.key === 'Enter') { e.preventDefault(); if (hop.hidden) return; ds[vt] ? lay(ds[vt]) : trongClaude || mang(); }
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && ds.length) { e.preventDefault(); vt = (vt + (e.key === 'ArrowDown' ? 1 : -1) + ds.length) % ds.length; [...hop.children].forEach((b, i) => b.classList.toggle('on', i === vt)); hop.children[vt].scrollIntoView({ block: 'nearest' }); }
  });
  const o = el('div', { className: 'tim' }, inp, hop);
  o.addEventListener('focusout', e => { if (!o.contains(e.relatedTarget)) setTimeout(dong, 180); });
  return o;
}

/* ---------- danh sách chuyến ---------- */
const DAO = new Set(['Phú Quốc', 'Côn Đảo', 'Lý Sơn', 'Cát Bà', 'Cô Tô', 'Phú Quý']);
const xeHop = (a, b) => { const d = kmThang(a, b); if (st.che === 'gan') return d > 400 ? 'maybay' : 'xemay'; if (DAO.has(a.n) || DAO.has(b.n)) return d < 130 ? 'thuyen' : 'maybay'; return d < 400 && a.c === b.c ? 'xekhach' : 'maybay'; };
const noiMoi = (a, p) => ({ ...p, xe: xeHop(a, p), km: null });
let moXe = null, moNoi = null;
function doi() { khach = null; luuLai(); veDs(); lamMoi(); }
function veNha() {
  const n = phan().nha;
  $('nha').replaceChildren(n ? el('div', { className: 'nhaO' }, co(n.c), el('b', {}, n.n), el('button', { type: 'button', className: 'chu', onclick: () => { $('nha').replaceChildren(timNha()); $('nha').querySelector('input').focus(); } }, 'Đổi')) : timNha());
  $('phanDi').hidden = !n; $('hoiDi').textContent = st.che === 'gan' ? 'Bạn hay đi những đâu?' : 'Năm nay bạn đi đâu?';
  $('them').replaceChildren(oTim({ goiY: st.che === 'gan' ? 'Ví dụ: Hồ Gươm, Bến Thành, trường học' : 'Ví dụ: Đà Lạt, Bangkok, Tokyo', nhanO: 'Thêm nơi đã đi', chon: p => { phan().ds.push({ di: [noiMoi(phan().nha, p)], ve: true, xeVe: null, kmVe: null, lan: 1 }); doi(); $('them').querySelector('input').focus({ preventScroll: true }); } }));
  $('moDan').hidden = st.che === 'gan'; if (st.che === 'gan') $('dan').hidden = true;
}
const timNha = () => oTim({ goiY: st.che === 'gan' ? 'Ví dụ: Phường Bến Thành, Cầu Giấy' : 'Ví dụ: Sài Gòn, Hà Nội, Cần Thơ', nhanO: 'Nơi bạn ở', chon: p => { phan().nha = p; phan().ds.forEach(t => { t.di[0].km = null; t.kmVe = null; }); veNha(); doi(); } });
function veDs() {
  const { nha, ds } = phan(); if (!nha) return $('ds').replaceChildren();
  $('ds').replaceChildren(...ds.map((t, i) => {
    const cs = cacChang(nha, t, khiCoDuong);
    const hang = cs.map((c, j) => {
      const khoa = i + '-' + j, dat = (o, v) => c.ve ? (t[o + 'Ve'] = v) : (t.di[j][o] = v), ten = c.ve ? `Về ${c.b.n}` : c.b.n;
      const km = el('input', { className: 'km', inputMode: 'decimal', value: soKm(c.km), 'aria-label': `Số km tới ${c.b.n}`, 'data-km': khoa, onfocus: e => e.target.select(), onkeydown: e => e.key === 'Enter' && e.target.blur(), onchange: e => { const v = parseFloat(e.target.value.replace(/\./g, '').replace(',', '.')); dat('km', v >= 0 && v < 1e6 ? v : null); doi(); } });
      return [el('div', { className: 'dong' + (c.ve ? ' ve' : '') },
        el('button', { type: 'button', className: 'nutXe', innerHTML: svgXe(c.xe), 'aria-label': `${XE[c.xe].ten}, đổi phương tiện tới ${c.b.n}`, 'aria-expanded': String(moXe === khoa), onclick: () => { moXe = moXe === khoa ? null : khoa; veDs(); } }),
        c.ve ? null : co(c.b.c), el('span', { className: 'ten', title: ten }, ten), km, el('span', {}, 'km'),
        !c.ve && t.di.length > 1 ? el('button', { type: 'button', className: 'boNoi', 'aria-label': `Bỏ ${c.b.n}`, onclick: () => { t.di.splice(j, 1); if (t.di[j]) t.di[j].km = null; t.kmVe = null; doi(); } }, '×') : null),
      moXe === khoa ? el('div', { className: 'bangXe' }, ...Object.entries(XE).map(([k, x]) => el('button', { type: 'button', className: k === c.xe ? 'on' : '', 'aria-pressed': String(k === c.xe), onclick: () => { dat('xe', k); dat('km', null); moXe = null; doi(); } }, el('span', { innerHTML: svgXe(k) }), x.ten))) : null];
    }).flat().filter(Boolean);
    const cuoi = t.di.at(-1);
    return el('li', { className: 'the' }, ...hang, el('div', { className: 'chan' },
      el('div', { className: 'dem' }, el('button', { type: 'button', disabled: t.lan <= 1, 'aria-label': 'Bớt một lần', onclick: () => { t.lan--; doi(); } }, '−'), el('span', {}, `${t.lan} lần`), el('button', { type: 'button', disabled: t.lan >= 365, 'aria-label': 'Thêm một lần', onclick: () => { t.lan++; doi(); } }, '+')),
      el('label', { className: 'gat' }, el('input', { type: 'checkbox', checked: t.ve, onchange: e => { t.ve = e.target.checked; doi(); } }), 'Có về nhà'),
      moNoi === i ? null : el('button', { type: 'button', className: 'chu', onclick: () => { moNoi = i; veDs(); $('ds').children[i].querySelector('.noiTiep input').focus(); } }, '+ Đi tiếp'),
      el('button', { type: 'button', className: 'xoa', onclick: () => { ds.splice(i, 1); moXe = moNoi = null; doi(); } }, 'Xoá'),
      moNoi === i ? el('div', { className: 'noiTiep' }, oTim({ goiY: `Từ ${cuoi.n} đi tiếp tới đâu?`, nhanO: 'Nơi đi tiếp', chon: p => { t.di.push(noiMoi(cuoi, p)); t.kmVe = null; moNoi = null; doi(); } })) : null));
  }));
}
// Có đường đi thật: cập nhật km tại chỗ, không dựng lại ô người dùng đang gõ
let henDuong; function khiCoDuong() {
  clearTimeout(henDuong); henDuong = setTimeout(() => {
    if (phan().nha) phan().ds.forEach((t, i) => cacChang(phan().nha, t).forEach((c, j) => { const o = document.querySelector(`[data-km="${i}-${j}"]`); if (o && o !== document.activeElement) o.value = soKm(c.km); }));
    lamMoi(true);
  }, 250);
}
$('moDan').onclick = () => { $('dan').hidden = !$('dan').hidden; $('moDan').setAttribute('aria-expanded', String(!$('dan').hidden)); if (!$('dan').hidden) $('danO').focus(); };
$('danThem').onclick = async () => {
  await napKho; const hong = []; let duoc = 0;
  for (let d of $('danO').value.split('\n').map(x => x.trim()).filter(Boolean)) {
    const goc = d; let lan = 1; d = d.replace(/\s*(?:[x×*]\s*(\d+)|(\d+)\s*(?:lần|lan|x))\s*$/i, (_, a, b) => { lan = +(a || b); return ''; });
    const ns = d.split(/\s*(?:>|→|->)\s*/).filter(Boolean).map(x => timMay(x, 1)[0]);
    if (!ns.length || ns.some(x => !x)) { hong.push(goc); continue; }
    let a = phan().nha; const di = ns.map(({ n, c, y, x }) => { const p = noiMoi(a, { n, c, y, x }); a = p; return p; });
    phan().ds.push({ di, ve: true, xeVe: null, kmVe: null, lan: Math.min(365, Math.max(1, lan)) }); duoc++;
  }
  $('danO').value = hong.join('\n'); $('danLoi').textContent = hong.length ? `Đã thêm ${duoc}. Chưa nhận ra ${hong.length} dòng còn lại, bạn sửa tên hoặc tìm ở ô phía trên.` : '';
  if (!hong.length) { $('dan').hidden = true; $('moDan').setAttribute('aria-expanded', 'false'); } if (duoc) doi();
};

/* ---------- tuỳ chỉnh ---------- */
function veTuyChinh() {
  document.querySelectorAll('[data-che]').forEach(b => { b.classList.toggle('on', b.dataset.che === st.che); b.setAttribute('aria-pressed', String(b.dataset.che === st.che)); });
  $('nhip').replaceChildren(...Object.entries(NHIP).map(([k, [t]]) => el('button', { type: 'button', className: st.nhip === k ? 'on' : '', 'aria-pressed': String(st.nhip === k), onclick: () => { st.nhip = k; doiKieu(); } }, t)));
  $('mau').replaceChildren(...Object.entries(MAU).map(([k, [t, m]]) => { const i = el('i'); i.style.background = `linear-gradient(90deg,${m.join()})`; return el('button', { type: 'button', className: st.mau === k ? 'on' : '', 'aria-pressed': String(st.mau === k), onclick: () => { st.mau = k; doiKieu(); } }, i, t); }));
  for (const k of ['chu1', 'chu2', 'danh']) $(k).value = st[k];
  for (const k of ['hienKm', 'hienNuoc', 'hienDanh']) $(k).checked = st[k];
}
function doiKieu() { luuLai(); veTuyChinh(); lamMoi(true); }
document.querySelectorAll('[data-che]').forEach(b => b.onclick = () => { st.che = b.dataset.che; moXe = moNoi = null; veTuyChinh(); veNha(); doi(); });
for (const k of ['chu1', 'chu2', 'danh']) $(k).oninput = e => { st[k] = e.target.value; luuLai(); lamMoi(true); };
for (const k of ['hienKm', 'hienNuoc', 'hienDanh']) $(k).onchange = e => { st[k] = e.target.checked; luuLai(); lamMoi(true); };
function veMedia() {
  $('media').replaceChildren(...media.map((m, i) => { const x = el(m.loai === 'video' ? 'video' : 'img', { src: m.src, muted: true, playsInline: true }); return el('div', { className: 'manh' }, x, el('button', { type: 'button', 'aria-label': 'Bỏ đoạn này', onclick: () => { URL.revokeObjectURL(m.src); media.splice(i, 1); veMedia(); lamMoi(); } }, '×')); }),
    ...(media.length < 3 ? [el('label', { className: 'themM' }, 'Chọn ảnh hoặc video', el('input', { type: 'file', accept: 'image/*,video/*', multiple: true, onchange: e => themMedia([...e.target.files]) }))] : []));
}
async function themMedia(fs) {
  $('mediaLoi').textContent = '';
  for (const f of fs.slice(0, 3-media.length)) {
    const loai = f.type.startsWith('video') ? 'video' : 'anh', src = URL.createObjectURL(f);
    try {
      const x = document.createElement(loai === 'video' ? 'video' : 'img');
      if (loai === 'video') { x.muted = true; x.playsInline = true; x.preload = 'auto'; }
      await new Promise((ok, hong) => { x[loai === 'video' ? 'onloadeddata' : 'onload'] = ok; x.onerror = hong; setTimeout(hong, 15000); x.src = src; if (loai === 'video') x.load(); });
      media.push({ loai, src, el: x, dai: Number.isFinite(x.duration) ? x.duration : 4 });
    } catch { URL.revokeObjectURL(src); $('mediaLoi').textContent = `Không mở được “${f.name}”.`; }
  }
  veMedia(); t = 0; lamMoi();
}

/* ---------- xem trước ---------- */
const N = (n, c, y, x, xe) => ({ n, c, y, x, xe, km: null }), SG = { n: 'TP. Hồ Chí Minh', c: 'VN', y: 10.777, x: 106.7 };
const MAU_XA = { nha: SG, ds: [
  { di: [N('Đà Lạt', 'VN', 11.94, 108.44, 'xekhach')], ve: true, lan: 1 }, { di: [N('Hà Nội', 'VN', 21.028, 105.854, 'maybay')], ve: true, lan: 3 },
  { di: [N('Bangkok', 'TH', 13.75, 100.5, 'maybay')], ve: true, lan: 1 }, { di: [N('Tokyo', 'JP', 35.682, 139.76, 'maybay'), N('Osaka', 'JP', 34.694, 135.502, 'tau')], ve: true, lan: 1 }] };
const MAU_GAN = { nha: { n: 'Chợ Bến Thành', c: 'VN', y: 10.7725, x: 106.698 }, ds: [
  { di: [N('Hồ Con Rùa', 'VN', 10.7827, 106.6959, 'xemay')], ve: true, lan: 4 }, { di: [N('Landmark 81', 'VN', 10.795, 106.7218, 'xemay')], ve: true, lan: 1 }] };
let trai, clip, t = 0, chay = true, cuoi = 0, ban = false, laMau = true, sanSang = false;
const ctx = $('man').getContext('2d', { alpha: false });
const nguon = () => khach || st;
function lamMoi(giu) {
  const s = nguon(), p = s[s.che], du = !!(p.nha && p.ds.length); laMau = !du;
  const d = du ? p : s.che === 'gan' ? MAU_GAN : MAU_XA;
  const cuDoan = clip && doanTai(clip, t), cuT = clip && t - clip.doan[cuDoan].t0;
  clip = dungClip({ ...s, nha: d.nha, ds: d.ds, gan: s.che === 'gan' }, khach ? [] : media, khiCoDuong);
  if (sanSang) oCuaClip(clip);
  if (giu && cuDoan < clip.doan.length) t = Math.min(clip.dai, clip.doan[cuDoan].t0 + cuT); else if (!giu) t = 0;
  $('keo').max = clip.dai; $('laMau').hidden = !laMau; $('danh').placeholder = `Tự đặt: ${tongKet({ ...clip.st, danh: '' }).danh}`;
  $('tao').disabled = laMau || !sanSang; $('xem').textContent = laMau ? 'Xem mẫu' : 'Xem và tạo video';
  $('tong').textContent = laMau ? '' : `${soKm(clip.k.km)} km`; $('tong2').textContent = laMau ? 'Thêm chuyến đi để tạo clip' : `${so(clip.k.chuyen)} chuyến, clip dài ${Math.round(clip.dai)} giây`;
  can = true;
}
let can = true;
const thay = () => getComputedStyle($('xemTruoc')).display !== 'none';
function nhipVe(now) {
  requestAnimationFrame(nhipVe); const dt = Math.min(.1, (now-cuoi)/1000); cuoi = now;
  if (ban || !sanSang || !clip || document.hidden || !thay()) return;
  if (chay) { t += dt; if (t >= clip.dai) t = 0; can = true; $('keo').value = t; }
  const d = clip.doan[doanTai(clip, t)];
  for (const m of media) if (m.loai === 'video') { const x = t-d.t0; if (d.m !== m) { if (!m.el.paused) m.el.pause(); } else if (chay) { if (Math.abs(m.el.currentTime-x) > .3) m.el.currentTime = x; if (m.el.paused) m.el.play().catch(() => {}); } else { m.el.pause(); m.el.currentTime = x; } }
  if (can || Math.random() < .1) { can = false; veKhung(ctx, 540, trai, clip, t); }
}
const datChay = v => { chay = v; $('chay').classList.toggle('dung', !v); $('chay').setAttribute('aria-label', v ? 'Tạm dừng' : 'Phát'); };
$('chay').onclick = () => datChay(!chay);
$('keo').oninput = e => { datChay(false); t = +e.target.value; can = true; };
const moXem = v => { document.body.classList.toggle('mo', v); if (v) { t = 0; datChay(true); $('dong').focus({ preventScroll: true }); } };
$('xem').onclick = () => moXem(true); $('dong').onclick = () => { if (ban) dungLai = true; veLai(); moXem(false); };

/* ---------- xuất ---------- */
let dungLai = false, blob, url;
const veLai = () => { for (const i of ['kq', 'xong', 'hong', 'dangVe']) $(i).hidden = true; $('kq').pause(); $('dieuKhien').hidden = false; };
$('tao').onclick = $('thuLai').onclick = async () => {
  if (ban || laMau) return; ban = true; dungLai = false; veLai(); $('dieuKhien').hidden = true; $('dangVe').hidden = false; $('pt').textContent = '0%'; $('thanh').style.width = 0;
  let khoa; try { khoa = await navigator.wakeLock?.request('screen'); } catch { /* không bắt buộc */ }
  const c = clip;
  try {
    blob = await xuatVideo(c, trai, { dung: () => dungLai, tien: p => { const s = Math.round(p*100) + '%'; $('pt').textContent = s; $('thanh').style.width = s; } });
    if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(blob); $('dangVe').hidden = true; $('kq').src = url; $('kq').hidden = false; $('kq').play().catch(() => {});
    $('nang').textContent = `${so(blob.size/1048576, 1)} MB`; $('cap').value = caption(c.k); $('xong').hidden = false; $('luu').focus({ preventScroll: true });
  } catch (e) { veLai(); if (e.name !== 'AbortError') { console.error(e); $('lyDo').textContent = e.message || String(e); $('hong').hidden = false; $('dieuKhien').hidden = true; } }
  finally { ban = false; can = true; khoa?.release?.(); }
};
$('huy').onclick = () => { dungLai = true; }; $('veSua').onclick = veLai; $('lamLai').onclick = () => { veLai(); moXem(false); };
const caption = k => [`${nguon().chu1} ${nguon().chu2}`, `${soKm(k.km)} km, ${so(k.chuyen)} chuyến${k.nuoc ? `, ${k.nuoc} quốc gia` : ''}.`, `Danh hiệu: ${k.danh}`, 'Còn bạn thì sao?', k.gan ? '#noithanh #bandocuatoi #xuhuong' : '#dulich #travelmap #xuhuong'].join('\n');
let henBao; const bao = s => { $('bao').textContent = s; $('bao').hidden = false; clearTimeout(henBao); henBao = setTimeout(() => { $('bao').hidden = true; }, 3200); };
async function luuTep(b, ten) {
  if (trongClaude) { try { const d = await window.claude.use('downloads'); if (!d) throw 0; await d.save({ filename: ten, data: b }); } catch { bao('Chưa lưu được trong khung xem này.'); } return; }
  const f = new File([b], ten, { type: b.type }), dt = /iPhone|iPad|Android/i.test(navigator.userAgent);
  if (dt && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = el('a', { href: URL.createObjectURL(b), download: ten }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
$('luu').onclick = () => luuTep(blob, `dau-chan-${NAM}.${blob.type.includes('webm') ? 'webm' : 'mp4'}`);
$('luuAnh').onclick = async () => { ban = true; let b; try { b = await xuatAnh(clip, trai); } finally { ban = false; can = true; } luuTep(b, `dau-chan-${NAM}.png`); };
const chep = async (s, ok) => { try { await navigator.clipboard.writeText(s); bao(ok); } catch { bao('Trình duyệt chặn chép tự động. Bạn bôi đen rồi chép nhé.'); } };
$('chepCap').onclick = () => chep($('cap').value, 'Đã chép caption');
$('chepWeb').onclick = () => chep(location.href, 'Đã chép link');
$('ru').hidden = trongClaude;
$('ru').onclick = () => { const s = nguon(), g = { ...s, xa: s.che === 'xa' ? s.xa : undefined, gan: s.che === 'gan' ? s.gan : undefined }; const b = btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(g)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); chep(`${location.origin}${location.pathname}#d=${b}`, 'Đã chép link hành trình của bạn'); };
function docLink() {
  const m = location.hash.match(/^#d=([\w-]+)$/); if (!m) return;
  try { const s = sach(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))))), p = s[s.che]; if (!p.nha || !p.ds.length) return;
    $('khach').hidden = false; $('khach').querySelector('p').textContent = `Bạn của bạn gửi clip ${p.ds.reduce((n, x) => n+x.lan, 0)} chuyến đi.`;
    $('xemKhach').onclick = () => { khach = s; lamMoi(); moXem(true); }; $('boKhach').onclick = () => { khach = null; $('khach').hidden = true; history.replaceState(null, '', location.pathname); lamMoi(); };
  } catch { /* link hỏng */ }
}

/* ---------- khởi động ---------- */
$('nam').textContent = NAM; if (WEB.tacGia) { $('tacGia').textContent = WEB.tacGia; $('tacGia').hidden = false; }
$('kenh').append(...WEB.kenh.map(([n, u]) => el('a', { href: u, target: '_blank', rel: 'noopener' }, n)));
$('trongApp').hidden = !/FBAN|FBAV|Instagram|Zalo|TikTok|musical_ly|BytedanceWebview/i.test(navigator.userAgent);
if (matchMedia('(prefers-reduced-motion: reduce)').matches) datChay(false);
if (trongClaude) { // bản xem thử trên claude.ai không gọi được dịch vụ bản đồ ngoài
  st.che = 'xa'; $('che').hidden = true;
}
veTuyChinh(); veNha(); veDs(); veMedia(); docLink(); lamMoi();
(async () => {
  try {
    trai = new TraiDat();
    await Promise.all([trai.nap(), document.fonts.load('800 40px "Be Vietnam Pro"', 'ađ'), document.fonts.load('600 40px "Be Vietnam Pro"', 'ađ')]);
    doiDu(clip.ma, []); sanSang = true; $('choTai').hidden = true; lamMoi(); requestAnimationFrame(nhipVe);
  } catch (e) { console.error(e); $('choTai').textContent = e.message || 'Không tải được bản đồ. Bạn tải lại trang nhé.'; }
})();
napKho.catch(() => bao('Không tải được danh sách địa danh. Bạn tải lại trang nhé.'));
