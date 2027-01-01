// Ground warnings and spell areas: glowing rims, a honeycomb shimmer and a fill that sweeps across
// as the hit comes closer. Pictures only; the rules decide who is actually hit.
'use strict';

function createTelegraphs(THREE, scene) {
  const KINDS = { circle: 0, donut: 1, line: 2, wedges: 3, stings: 4, puddle: 5, cone: 6 };
  const TAU = Math.PI * 2;

  const vertexShader = `
    varying vec2 vWorld;
    void main() {
      vec4 world = modelMatrix * vec4(position, 1.0);
      vWorld = world.xz;
      gl_Position = projectionMatrix * viewMatrix * world;
    }`;

  // d is the distance to the edge of the shape (negative inside); u is how far along the fill sweeps.
  const fragmentShader = `
    uniform int kind;
    uniform vec2 centre;
    uniform float radius, inner, angle, len, width, gaps, turn, gap, lanes, fill, time, flash, strength;
    uniform vec3 color, hot;
    varying vec2 vWorld;
    const float TAU = 6.28318530718;

    float grain(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1, 0), vec2(127.1, 311.7)), dot(i + vec2(0, 1), vec2(127.1, 311.7)), dot(i + vec2(1, 1), vec2(127.1, 311.7)))) * 43758.5453);
      return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y);
    }
    // slow curling wisps
    float wisps(vec2 p, float t) {
      vec2 q = p + vec2(grain(p * 0.8 + t * 0.35), grain(p * 0.8 - t * 0.3)) * 1.6;
      float n = grain(q * 1.5 + t * 0.2) * 0.65 + grain(q * 3.3 - t * 0.35) * 0.35;
      return smoothstep(0.42, 0.72, n) * (1.0 - smoothstep(0.72, 0.95, n) * 0.5);
    }
    float wrap(float a) { return mod(a + TAU * 1.5, TAU) - TAU * 0.5; }

    void main() {
      vec2 p = vWorld - centre;
      float r = length(p), a = atan(p.y, p.x), d = 1.0, u = 0.0;
      if (kind == 0) { d = r - radius; u = r / radius; }
      else if (kind == 1) { d = max(inner - r, r - radius); u = 1.0 - (r - inner) / (radius - inner); }
      else if (kind == 2) {
        vec2 q = vec2(dot(p, vec2(cos(angle), sin(angle))), dot(p, vec2(-sin(angle), cos(angle))));
        d = max(max(-q.x, q.x - len), abs(q.y) - width * 0.5); u = q.x / len;
      } else if (kind == 3) {
        float near = TAU;
        for (int i = 0; i < 6; i++) if (float(i) < gaps) near = min(near, abs(wrap(a - turn - float(i) * TAU / gaps)));
        d = max(r - radius, (gap * 0.5 - near) * r); u = r / radius;
      } else if (kind == 4) {
        float step_ = TAU / lanes, off = mod(a - turn + step_ * 0.5, step_) - step_ * 0.5;
        d = max(abs(r * sin(off)) - width * 0.5, r - len); u = r / len;
      } else if (kind == 6) {
        d = max(r - radius, (abs(wrap(a - angle)) - gap) * r); u = r / radius;
      } else {
        float wobble = sin(a * 5.0 + time * 1.7) * 0.12 + sin(a * 9.0 - time * 2.3) * 0.07;
        d = r - radius * (0.93 + wobble * 0.5); u = r / radius;
      }
      if (d > 0.45) discard;

      float inside = smoothstep(0.05, -0.05, d);
      float rim = smoothstep(0.16, 0.03, abs(d + 0.08));
      float second = smoothstep(0.07, 0.02, abs(d + 0.42));
      float halo = exp(-abs(d) * 7.0);
      float edgeLight = exp(min(d, 0.0) * 1.5);
      float hex = wisps(vWorld * 0.9, time);
      float dash = 0.35 + 0.65 * grain(vWorld * 2.6 + vec2(time * 1.8, -time * 1.3));   // light flickering along the edge
      float beat = 1.0 + 0.3 * fill * sin(time * (7.0 + 14.0 * fill));
      vec3 col; float alpha;

      if (kind == 5) {   // a pool: thick, glossy and slowly churning
        float swirl = sin(p.x * 2.3 + time) * sin(p.y * 2.7 - time * 0.8);
        float bubble = smoothstep(0.82, 0.97, sin(p.x * 3.7 + time * 1.3) * sin(p.y * 4.1 - time * 1.9));
        col = mix(color * 0.75, color, 0.5 + 0.5 * swirl);
        col = mix(col, hot, rim * 0.9 + bubble * 0.8 + smoothstep(0.55, 1.0, swirl) * 0.3);
        alpha = inside * 0.82 + rim * 0.15 + halo * 0.15;
      } else {
        float swept = inside * step(u, fill);
        float front = inside * exp(-abs(u - fill) * 22.0) * step(0.02, fill) * step(fill, 0.995);
        alpha = inside * (0.09 + 0.32 * edgeLight + 0.2 * hex) + swept * 0.22;
        alpha = alpha * beat + front * 0.65 + rim * (0.65 + 0.35 * dash) + second * dash * 0.35 + halo * (0.25 + 0.25 * dash);
        // a ring closing in on the middle counts down to the hit, and ticks turn round the rim
        float closing = 0.0, ticks = 0.0;
        if (kind == 0) {
          closing = inside * smoothstep(0.16, 0.02, abs(r - radius * (1.0 - fill))) * step(0.04, fill) * step(fill, 0.99);
          ticks = inside * smoothstep(0.34, 0.26, abs(d + 0.3)) * step(0.72, fract(a / TAU * floor(radius * 5.0 + 6.0) + time * 0.45));
          alpha += closing * 0.75 + ticks * 0.45;
        }
        col = mix(color * 0.8, color, clamp(edgeLight + swept, 0.0, 1.0));
        col = mix(col, hot, clamp(rim * 0.85 + front + closing + ticks * 0.8 + second * 0.5 + hex * swept * 0.35, 0.0, 1.0));
      }
      // the moment it lands: a white-hot wash that fades
      col = mix(col, vec3(1.0, 0.97, 0.85), flash * 0.75);
      alpha = max(alpha, inside * flash * 0.8);
      gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.95) * strength);
      #include <colorspace_fragment>
    }`;

  // options: shape, x, z and the sizes that shape uses; color and hot (its bright edge)
  function make({ shape, x, z, r = 1, inner = 0, angle = 0, length = 1, width = 1, gaps = 0, turn = 0, gap = 0, lanes = 1,
    color = 0xff2f1f, hot = 0xffd98a, strength = 1, height = 0.15 }) {
    const material = new THREE.ShaderMaterial({
      vertexShader, fragmentShader, transparent: true, depthWrite: false,
      uniforms: {
        kind: { value: KINDS[shape] }, centre: { value: new THREE.Vector2(x, z) }, radius: { value: r }, inner: { value: inner },
        angle: { value: angle }, len: { value: length }, width: { value: width }, gaps: { value: gaps }, turn: { value: turn },
        gap: { value: gap }, lanes: { value: lanes }, fill: { value: 0 }, time: { value: 0 }, flash: { value: 0 },
        strength: { value: strength }, color: { value: new THREE.Color(color) }, hot: { value: new THREE.Color(hot) },
      },
    });
    const reach = (shape === 'line' || shape === 'stings' ? length : r) + 1;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(reach * 2, reach * 2).rotateX(-Math.PI / 2), material);
    mesh.position.set(x, height, z);
    mesh.renderOrder = 1;
    mesh.raycast = () => {};
    scene.add(mesh);
    const u = material.uniforms;
    mesh.userData.tele = {
      set(fill, time) { u.fill.value = fill; u.time.value = time; },
      move(nx, nz) { u.centre.value.set(nx, nz); mesh.position.x = nx; mesh.position.z = nz; },
      aim(a) { u.angle.value = a; },
      // fades out after the hit: k runs from 0 to 1
      fade(k) { u.fill.value = 1; u.flash.value = Math.max(0, 1 - k * 2.2); u.strength.value = strength * (1 - k * k); u.time.value += 0.016; },
    };
    return mesh;
  }

  // Random places inside a shape, for things that erupt from it when it lands.
  function inside(c, count) {
    const out = [];
    for (let tries = 0; out.length < count && tries < count * 8; tries++) {
      const a = Math.random() * TAU;
      let x, z;
      if (c.shape === 'line') {
        const along = Math.random() * c.length, side = (Math.random() - 0.5) * c.width;
        x = c.x + Math.cos(c.angle) * along - Math.sin(c.angle) * side;
        z = c.z + Math.sin(c.angle) * along + Math.cos(c.angle) * side;
      } else if (c.shape === 'stings') {
        const lane = c.turn + Math.floor(Math.random() * c.lanes) * TAU / c.lanes, along = Math.random() * Math.min(c.length, 13);
        x = c.x + Math.cos(lane) * along; z = c.z + Math.sin(lane) * along;
      } else {
        const lo = c.inner || 0, hi = Math.min(c.r, 13), d = Math.sqrt(lo * lo + Math.random() * (hi * hi - lo * lo));
        if (c.shape === 'rings' && Array.from({ length: c.gaps }, (_, i) => c.turn + i * TAU / c.gaps)
          .some(g => Math.abs(((a - g) % TAU + TAU * 1.5) % TAU - Math.PI) < c.gap / 2)) continue;
        x = c.x + Math.cos(a) * d; z = c.z + Math.sin(a) * d;
      }
      out.push({ x, z });
    }
    return out;
  }

  return { make, inside };
}
