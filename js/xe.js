// Hình phương tiện nhìn từ trên xuống, mũi hướng lên, khung 100 x 100.
export const XE = {
  maybay: { ten: 'Máy bay', lop: [
    ['#dfe6ee', 'M46 40 6 62v8l40-12zM54 40l40 22v8L54 58zM47 76 30 88v6l20-5 20 5v-6L53 76z'],
    ['#ffffff', 'M50 4c5 0 8 9 8 20v42c0 12-4 26-8 28-4-2-8-16-8-28V24C42 13 45 4 50 4z'],
    ['#23405f', 'M44.500 19c1-5 3-8 5.500-8s4.500 3 5.500 8c-3-2-8-2-11 0z']] },
  xekhach: { ten: 'Xe khách', lop: [
    ['#ff7a3d', 'M36 6h28q8 0 8 8v72q0 8-8 8H36q-8 0-8-8V14q0-8 8-8z'],
    ['#23303f', 'M34 12h32q2 0 2 3l-2 9H34l-2-9q0-3 2-3z'],
    ['#fff1e8', 'M35 30h30v22H35zM35 58h30v22H35z']] },
  oto: { ten: 'Ô tô', lop: [
    ['#ffd23f', 'M38 8h24q10 2 10 16v56q0 12-10 12H38q-10 0-10-12V24Q28 10 38 8z'],
    ['#23303f', 'M34 32q16-8 32 0l-4 12H38zM38 74h24l4 9H34z'],
    ['#ffe68a', 'M38 47h24v24H38z']] },
  xemay: { ten: 'Xe máy', lop: [
    ['#23303f', 'M45 4h10v24H45zM45 72h10v24H45zM24 25h52v7H24z'],
    ['#ff4f5e', 'M42 24h16l4 26-5 32H43l-5-32z'],
    ['#ffffff', 'M50 38a13 13 0 1 1 0 26 13 13 0 0 1 0-26z']] },
  tau: { ten: 'Tàu hoả', lop: [
    ['#1fae7a', 'M50 2q18 6 18 24v70H32V26Q32 8 50 2z'],
    ['#23303f', 'M50 9q10 4 11 15H39Q40 13 50 9z'],
    ['#d8fff0', 'M40 32h20v18H40zM40 55h20v18H40zM40 78h20v13H40z']] },
  thuyen: { ten: 'Tàu thuỷ', lop: [
    ['#ffffff', 'M50 2q22 22 22 48v36q0 10-10 10H38q-10 0-10-10V50Q28 24 50 2z'],
    ['#c98a4b', 'M50 14q14 17 14 37v36H36V51q0-20 14-37z'],
    ['#eaf3fb', 'M40 46h20v32H40z']] },
};
const kho = new Map();
export function veXe(c, loai, x, y, huong, co) {
  c.save(); c.translate(x, y); c.rotate(huong); c.scale(co/100, co/100); c.translate(-50, -50);
  c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 14; c.shadowOffsetY = 8;
  XE[loai].lop.forEach(([mau, d], i) => {
    if (!kho.has(d)) kho.set(d, new Path2D(d));
    c.fillStyle = mau; c.fill(kho.get(d)); if (!i) c.shadowColor = 'transparent';
  });
  c.restore();
}
export const svgXe = loai => `<svg viewBox="0 0 100 100" aria-hidden="true">${XE[loai].lop.map(([m, d]) => `<path fill="${m}" d="${d}"/>`).join('')}</svg>`;
