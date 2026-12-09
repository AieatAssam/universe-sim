// Post-processing: the scenes render into a floating-point buffer, and bright things then bleed light
// into their surroundings the way they do in an eye or a camera (bloom), with a faint vignette and a
// dither that removes banding from the dark gradients. Purely photographic: no physics lives here.
//
// If the browser cannot render to a float buffer the whole pass is skipped and the scenes draw
// straight to the screen, exactly as before.

const VS = /* glsl */`
varying vec2 vUv;
void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

// Bright pass + 2x downsample (13-tap, Jimenez 2014, "Next Generation Post Processing in Call of Duty").
const DOWN = /* glsl */`
precision highp float;
uniform sampler2D tSrc;
uniform vec2 uTexel;
uniform float uThreshold;
varying vec2 vUv;
vec3 pick(vec2 o) {
  vec3 c = texture2D(tSrc, vUv + o * uTexel).rgb;
  if (uThreshold > 0.0) {
    c = min(c, vec3(4.0));
    float l = max(c.r, max(c.g, c.b));
    c *= smoothstep(uThreshold - 0.25, uThreshold + 0.35, l);
  }
  return c;
}
void main() {
  vec3 a = pick(vec2(-2.0, 2.0)), b = pick(vec2(0.0, 2.0)), c = pick(vec2(2.0, 2.0));
  vec3 d = pick(vec2(-2.0, 0.0)), e = pick(vec2(0.0, 0.0)), f = pick(vec2(2.0, 0.0));
  vec3 g = pick(vec2(-2.0, -2.0)), h = pick(vec2(0.0, -2.0)), i = pick(vec2(2.0, -2.0));
  vec3 j = pick(vec2(-1.0, 1.0)), k = pick(vec2(1.0, 1.0)), l = pick(vec2(-1.0, -1.0)), m = pick(vec2(1.0, -1.0));
  vec3 s = e * 0.125 + (a + c + g + i) * 0.03125 + (b + d + f + h) * 0.0625 + (j + k + l + m) * 0.125;
  gl_FragColor = vec4(s, 1.0);
}
`;

// Tent upsample, added to the next level up.
const UP = /* glsl */`
precision highp float;
uniform sampler2D tSrc;
uniform vec2 uTexel;
varying vec2 vUv;
void main() {
  vec2 t = uTexel;
  vec3 s = texture2D(tSrc, vUv).rgb * 4.0;
  s += (texture2D(tSrc, vUv + vec2(t.x, 0.0)).rgb + texture2D(tSrc, vUv - vec2(t.x, 0.0)).rgb
      + texture2D(tSrc, vUv + vec2(0.0, t.y)).rgb + texture2D(tSrc, vUv - vec2(0.0, t.y)).rgb) * 2.0;
  s += texture2D(tSrc, vUv + t).rgb + texture2D(tSrc, vUv - t).rgb
     + texture2D(tSrc, vUv + vec2(t.x, -t.y)).rgb + texture2D(tSrc, vUv + vec2(-t.x, t.y)).rgb;
  gl_FragColor = vec4(s / 16.0, 1.0);
}
`;

const FINAL = /* glsl */`
precision highp float;
uniform sampler2D tScene;
uniform sampler2D tBloom;
uniform float uStrength;
uniform float uVignette;
uniform float uTime;
varying vec2 vUv;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void main() {
  vec3 c = texture2D(tScene, vUv).rgb;
  vec3 b = texture2D(tBloom, vUv).rgb;
  // screen blend: glow fills the dark around a bright thing but never washes out what is already lit
  b = 1.0 - exp(-b * uStrength);
  c = clamp(c, 0.0, 1.0);
  c = c + b * (1.0 - c) * (1.0 - 0.6 * max(c.r, max(c.g, c.b)));
  vec2 q = vUv - 0.5;
  c *= 1.0 - uVignette * smoothstep(0.35, 0.95, length(q) * 1.25);
  c += (hash(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) / 255.0;
  gl_FragColor = vec4(c, 1.0);
}
`;

export class PostFX {
  constructor(THREE, renderer, { levels = 5 } = {}) {
    this.THREE = THREE;
    this.renderer = renderer;
    this.enabled = false;
    this.levels = levels;
    const gl = renderer.getContext();
    const gl2 = typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;
    if (!gl2 || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return;
    gl.getExtension('OES_texture_float_linear');

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.cam = new THREE.Camera();
    this.quad = new THREE.Mesh(geo);
    this.quad.frustumCulled = false;
    this.scene = new THREE.Scene();
    this.scene.add(this.quad);
    const mat = (fs, uniforms) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false });
    this.mDown = mat(DOWN, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uThreshold: { value: 0 } });
    this.mUp = mat(UP, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() } });
    this.mUp.blending = THREE.AdditiveBlending;
    this.mUp.transparent = true;
    this.mFinal = mat(FINAL, { tScene: { value: null }, tBloom: { value: null }, uStrength: { value: 0.6 }, uVignette: { value: 0.22 }, uTime: { value: 0 } });
    this.sceneRT = null;
    this.chain = [];
    this.w = 0; this.h = 0;
    this.enabled = true;
  }

  _target(w, h, opts) {
    const T = this.THREE;
    const rt = new T.WebGLRenderTarget(w, h, Object.assign({
      type: T.HalfFloatType, format: T.RGBAFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter,
      depthBuffer: false, stencilBuffer: false,
    }, opts));
    // Built-in three materials encode for this colour space; the raw shaders write display values already.
    rt.texture.colorSpace = T.SRGBColorSpace;
    rt.texture.generateMipmaps = false;
    return rt;
  }

  setSize(w, h, samples) {
    if (!this.enabled || (w === this.w && h === this.h)) return;
    this.w = w; this.h = h;
    this.disposeTargets();
    this.sceneRT = this._target(w, h, { depthBuffer: true, samples: samples || 0 });
    let cw = w, ch = h;
    for (let i = 0; i < this.levels; i++) {
      cw = Math.max(2, cw >> 1); ch = Math.max(2, ch >> 1);
      this.chain.push(this._target(cw, ch));
    }
  }

  // Call before drawing the scenes.
  begin() {
    if (!this.enabled || !this.sceneRT) return false;
    this.renderer.setRenderTarget(this.sceneRT);
    return true;
  }

  _pass(material, target) {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.scene, this.cam);
  }

  // Call after the scenes are drawn: blooms and presents to the screen.
  end(time, strength) {
    if (!this.enabled || !this.sceneRT) return;
    const r = this.renderer;
    const d = this.mDown.uniforms, u = this.mUp.uniforms;
    let src = this.sceneRT;
    for (let i = 0; i < this.chain.length; i++) {
      d.tSrc.value = src.texture;
      d.uTexel.value.set(1 / src.width, 1 / src.height);
      d.uThreshold.value = i === 0 ? 0.82 : 0;
      this._pass(this.mDown, this.chain[i]);
      src = this.chain[i];
    }
    for (let i = this.chain.length - 1; i > 0; i--) {
      u.tSrc.value = this.chain[i].texture;
      u.uTexel.value.set(1 / this.chain[i].width, 1 / this.chain[i].height);
      this._pass(this.mUp, this.chain[i - 1]);
    }
    const f = this.mFinal.uniforms;
    f.tScene.value = this.sceneRT.texture;
    f.tBloom.value = this.chain[0].texture;
    f.uStrength.value = strength;
    f.uTime.value = time % 1000;
    this._pass(this.mFinal, null);
  }

  disposeTargets() {
    if (this.sceneRT) this.sceneRT.dispose();
    for (const t of this.chain) t.dispose();
    this.sceneRT = null;
    this.chain.length = 0;
  }

  dispose() {
    this.disposeTargets();
    this.w = this.h = 0;
    if (!this.enabled) return;
    this.mDown.dispose(); this.mUp.dispose(); this.mFinal.dispose(); this.quad.geometry.dispose();
  }
}
