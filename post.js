// A soft glow round bright things, laid over the finished picture. The picture itself is left as it
// was drawn: it is copied, its bright parts are blurred small, and that blur is added back on top.
'use strict';

function createBloom(THREE, renderer) {
  const size = new THREE.Vector2(), corner = new THREE.Vector2();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  const scene = new THREE.Scene();
  scene.add(quad);
  const pass = (fragmentShader, uniforms, extra = {}) => new THREE.ShaderMaterial({
    uniforms, fragmentShader, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', ...extra,
  });
  const source = () => ({ value: null });
  const bright = pass(`uniform sampler2D map; varying vec2 vUv;
    void main() {
      vec3 c = texture2D(map, vUv).rgb;
      float light = dot(c, vec3(0.3, 0.55, 0.15));
      gl_FragColor = vec4(c * smoothstep(0.96, 1.1, light), 1.0);
    }`, { map: source() });
  const blur = pass(`uniform sampler2D map; uniform vec2 step; varying vec2 vUv;
    void main() {
      vec3 c = texture2D(map, vUv).rgb * 0.227;
      c += (texture2D(map, vUv + step * 1.385).rgb + texture2D(map, vUv - step * 1.385).rgb) * 0.316;
      c += (texture2D(map, vUv + step * 3.231).rgb + texture2D(map, vUv - step * 3.231).rgb) * 0.07;
      gl_FragColor = vec4(c, 1.0);
    }`, { map: source(), step: { value: new THREE.Vector2() } });
  const add = pass(`uniform sampler2D near; uniform sampler2D far; varying vec2 vUv;
    void main() { gl_FragColor = vec4(texture2D(near, vUv).rgb * 0.15 + texture2D(far, vUv).rgb * 0.15, 1.0); }`,
    { near: source(), far: source() }, { blending: THREE.AdditiveBlending, transparent: true });

  let frame = null, targets = null;
  function fit() {
    renderer.getDrawingBufferSize(size);
    if (frame && frame.image.width === size.x && frame.image.height === size.y) return;
    frame?.dispose();
    targets?.forEach(t => t.dispose());
    frame = new THREE.FramebufferTexture(size.x, size.y);
    frame.minFilter = frame.magFilter = THREE.LinearFilter;
    targets = [4, 4, 10, 10].map(by => new THREE.WebGLRenderTarget(Math.max(1, size.x / by | 0), Math.max(1, size.y / by | 0), { depthBuffer: false }));
  }
  const draw = (material, target) => { quad.material = material; renderer.setRenderTarget(target); renderer.render(scene, camera); };
  const soften = (from, via, to) => {
    blur.uniforms.map.value = from.texture; blur.uniforms.step.value.set(1 / via.width, 0); draw(blur, via);
    blur.uniforms.map.value = via.texture; blur.uniforms.step.value.set(0, 1 / via.height); draw(blur, to);
  };

  // call right after the scene has been drawn to the screen
  return function glow() {
    fit();
    renderer.copyFramebufferToTexture(corner, frame);
    const [near, spare, far, other] = targets;
    bright.uniforms.map.value = frame; draw(bright, near);
    soften(near, spare, near);
    soften(near, other, far);
    add.uniforms.near.value = near.texture; add.uniforms.far.value = far.texture;
    renderer.autoClear = false;
    draw(add, null);
    renderer.autoClear = true;
  };
}
