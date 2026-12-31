// Quả địa cầu: WebGL2, phép chiếu trực giao. Toạ độ thiết kế luôn là 1080 x 1920.
export const W = 1080, H = 1920;
const rad = Math.PI / 180;
export const vec = (lat, lon) => [Math.cos(lat*rad)*Math.cos(lon*rad), Math.cos(lat*rad)*Math.sin(lon*rad), Math.sin(lat*rad)];
export const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
export const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
export const norm = a => { const l = Math.hypot(...a) || 1; return [a[0]/l, a[1]/l, a[2]/l]; };
export const goc = (a, b) => Math.atan2(Math.hypot(...cross(a, b)), dot(a, b));
export const latlon = v => [Math.asin(Math.max(-1, Math.min(1, v[2])))/rad, Math.atan2(v[1], v[0])/rad];
export function slerp(a, b, t) {
  const g = goc(a, b);
  if (g < 1e-7) return norm(a.map((x, i) => x + (b[i]-x)*t));
  const s = Math.sin(g), p = Math.sin((1-t)*g)/s, q = Math.sin(t*g)/s;
  return norm([a[0]*p+b[0]*q, a[1]*p+b[1]*q, a[2]*p+b[2]*q]);
}

// Máy quay: v = điểm giữa khung, R = bán kính Trái Đất (px), cy = vị trí dọc của tâm
export function phepChieu(cam) {
  const ez = cam.v, ex = norm([-ez[1], ez[0], 0]), ey = cross(ez, ex), { R, cy } = cam;
  const f = v => [W/2 + R*dot(v, ex), cy - R*dot(v, ey), dot(v, ez)];
  f.ex = ex; f.ey = ey; f.ez = ez; f.cam = cam;
  return f;
}

const VS = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a,0.,1.); }`;
const FS = `#version 300 es
precision highp float;
uniform vec2 tam; uniform float R; uniform vec3 ex, ey, ez; uniform sampler2D nen, chau; uniform float coChau;
out vec4 o;
const float PI = 3.14159265358979;
void main(){
  vec2 p = (gl_FragCoord.xy - tam) / R;
  float r2 = dot(p, p), r = sqrt(r2);
  float xa = 1. - smoothstep(1400., 5000., R / max(tam.x, 1.) * 540.);
  // vầng khí quyển
  vec3 quang = vec3(.28,.58,1.) * (exp(-max(r-1.,0.)*26.)*.75 + exp(-max(r-1.,0.)*90.)*.5);
  float mep = fwidth(r);
  vec2 q = p; if (r2 > .99999) q = p / r * .99999;
  float z = sqrt(max(0., 1. - dot(q, q)));
  vec3 v = q.x*ex + q.y*ey + z*ez;
  float lon = atan(v.y, v.x), lat = asin(clamp(v.z, -1., 1.));
  vec2 uv = vec2(lon/(2.*PI) + .5, .5 - lat/PI);
  vec2 dx = dFdx(uv), dy = dFdy(uv);
  dx.x -= floor(dx.x + .5); dy.x -= floor(dy.x + .5);
  vec3 c = textureGrad(nen, uv, dx, dy).rgb;
  // ô chi tiết Đông Á: kinh 92..146, vĩ -9..45
  vec2 k = vec2((lon*180./PI - 92.) / 54., (45. - lat*180./PI) / 54.);
  vec2 g = min(k, 1. - k);
  float m = smoothstep(0., .03, min(g.x, g.y)) * coChau;
  if (m > 0.) c = mix(c, textureGrad(chau, k, dx*vec2(360./54.,1.), dy*vec2(360./54.,1.)*vec2(1.,1.)).rgb, m);
  float toi = mix(1., .42 + .58*pow(z, .45), xa);
  c = c * toi + vec3(.2,.45,.9) * pow(1.-z, 3.5) * .85 * xa;
  float trong = 1. - smoothstep(1. - mep, 1. + mep, r);
  o = vec4(mix(quang, c, trong), 1.);
}`;

const anh = src => new Promise((ok, hong) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => hong(new Error('Không tải được ' + src)); i.src = src; });

export class TraiDat {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.mat = true; });
    this.canvas.addEventListener('webglcontextrestored', () => { this.mat = false; this.khoiTao(); this.nap(); });
    this.khoiTao();
  }
  khoiTao() {
    const gl = this.gl = this.canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true });
    if (!gl) throw new Error('Trình duyệt này không hỗ trợ WebGL2. Hãy cập nhật trình duyệt hoặc dùng máy khác.');
    const pr = gl.createProgram();
    for (const [loai, ma] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
      const s = gl.createShader(loai); gl.shaderSource(s, ma); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(pr, s);
    }
    gl.linkProgram(pr); gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    this.u = Object.fromEntries(['tam','R','ex','ey','ez','nen','chau','coChau'].map(n => [n, gl.getUniformLocation(pr, n)]));
    gl.uniform1i(this.u.nen, 0); gl.uniform1i(this.u.chau, 1);
    for (const i of [0, 1]) { // màu tạm trong lúc chờ ảnh
      gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([14, 52, 104]));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    }
  }
  dan(i, im, lap) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, lap ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const e = gl.getExtension('EXT_texture_filter_anisotropic');
    if (e) gl.texParameterf(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  }
  async nap() {
    const to = this.gl.getParameter(this.gl.MAX_TEXTURE_SIZE) >= 8192 && !(navigator.deviceMemory < 4);
    const [n, c] = await Promise.all([anh(`data/earth-${to ? 8 : 4}k.webp`), anh('data/asia.webp')]);
    this.dan(0, n, true); this.dan(1, c, false); this.chau = 1;
  }
  ve(p, w, h) {
    const { gl, u, canvas } = this, { cam } = p, s = w / W;
    if (this.mat) return canvas;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
    gl.uniform2f(u.tam, w/2, h - cam.cy*s); gl.uniform1f(u.R, cam.R*s);
    gl.uniform3fv(u.ex, p.ex); gl.uniform3fv(u.ey, p.ey); gl.uniform3fv(u.ez, p.ez);
    gl.uniform1f(u.coChau, this.chau || 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return canvas;
  }
}
