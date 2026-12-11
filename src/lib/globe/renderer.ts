import { CAMERA_DISTANCE, focusAngles, FILL, projectionScale, rotationMatrix, shortestTurn, toUnitSphere, type Vec3 } from "./math";

// The visitor globe: the world's land as a few thousand dots on a sphere, drawn with WebGL directly.
// There is no 3D library behind it; one small shader pair draws every dot in a single call, which is
// what keeps it smooth on phones. Countries with visitors glow in the accent colour and carry a
// pulsing marker. It turns slowly on its own, can be dragged, and pauses whenever it is off screen.

/** What scripts/build-globe-data.mjs writes. Coordinates are tenths of a degree. */
export type GlobeData = {
  /** code -> [lat, lon]: where the country's marker goes. */
  labels: Record<string, number[]>;
  /** code -> [lat, lon, lat, lon, ...]: the country's dots. "_" is land without a country code. */
  dots: Record<string, number[]>;
};

/** Colours as red, green and blue from 0 to 1. */
export type Rgb = [number, number, number];
export type GlobeColors = { dot: Rgb; accent: Rgb };

export type GlobeOptions = {
  data: GlobeData;
  colors: GlobeColors;
  /** The country under the pointer (or null), and where the pointer is inside the canvas in CSS pixels. */
  onHover?: (code: string | null, x: number, y: number) => void;
};

export type Globe = {
  /** code -> visitors. Countries not listed have none. */
  setVisitors: (visitors: Record<string, number>) => void;
  setColors: (colors: GlobeColors) => void;
  /** Turns the globe to face a country and lights it up; null lets it drift again. */
  focus: (code: string | null) => void;
  destroy: () => void;
};

const VERTEX = `
attribute vec3 aPosition;
attribute float aHeat;    // 0 for no visitors, otherwise 0.35 to 1
attribute float aSeed;    // a random number per dot, so they don't all move together
attribute float aCountry;
uniform mat3 uRotation;
uniform vec2 uScale;      // unit sphere to clip space
uniform float uPointSize; // a plain dot, in device pixels
uniform float uTime;
uniform float uAppear;    // 0 to 1 while the globe fades in
uniform mediump float uMarkers; // 1 while drawing the markers instead of the dots (shared with the fragment shader, so the same precision)
uniform float uLit;       // the country to light up, or -1
uniform vec3 uDot;
uniform vec3 uAccent;
varying vec4 vColor;
varying float vPhase;     // where a marker's ring is in its pulse, 0 to 1

const float DISTANCE = ${CAMERA_DISTANCE.toFixed(1)};

void main() {
  vec3 p = uRotation * aPosition;
  float perspective = DISTANCE / (DISTANCE - p.z);
  gl_Position = vec4(p.xy * perspective * uScale, 0.0, 1.0);

  // How far the dot is in front of the globe's edge. Behind it, the dot shows faintly through.
  float facing = p.z - 1.0 / DISTANCE;
  float front = smoothstep(-0.02, 0.22, facing);
  float lit = 1.0 - step(0.5, abs(aCountry - uLit));
  float hot = step(0.01, aHeat);
  // Light from the upper left, so the sphere reads as round.
  float light = 0.62 + 0.38 * clamp(dot(p, normalize(vec3(-0.45, 0.55, 0.7))), 0.0, 1.0);
  float appear = smoothstep(aSeed * 0.6, aSeed * 0.6 + 0.4, uAppear);
  vPhase = fract(uTime * 0.4 + aSeed);

  if (uMarkers > 0.5) {
    gl_PointSize = uPointSize * (7.0 + 12.0 * aHeat) * perspective * appear;
    vColor = vec4(uAccent, front * step(0.0, facing));
    return;
  }

  float twinkle = 1.0 + hot * 0.16 * sin(uTime * 1.7 + aSeed * 6.283);
  gl_PointSize = uPointSize * perspective * appear * twinkle * (1.0 + 0.25 * hot + 0.5 * lit);
  vec3 color = mix(uDot, uAccent, max(hot, lit));
  float alpha = mix(0.42, 0.55 + 0.45 * aHeat, hot);
  alpha = mix(0.1 + 0.08 * hot, alpha * light, front);
  vColor = vec4(color, max(alpha, lit * front));
}
`;

const FRAGMENT = `
precision mediump float;
uniform float uMarkers;
varying vec4 vColor;
varying float vPhase;

void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float alpha;
  if (uMarkers > 0.5) {
    // A ring that grows and fades, over and over, around a soft core.
    float t = vPhase;
    float ring = smoothstep(0.1, 0.0, abs(d - (0.25 + 0.7 * t))) * (1.0 - t);
    float core = (1.0 - smoothstep(0.0, 0.34, d)) * 0.5;
    alpha = (ring * 0.9 + core) * vColor.a;
  } else {
    alpha = (1.0 - smoothstep(0.62, 1.0, d)) * vColor.a;
  }
  if (alpha < 0.004) discard;
  gl_FragColor = vec4(vColor.rgb * alpha, alpha);
}
`;

const AUTO_SPIN = 0.1; // radians a second
const REST_PITCH = 0.32; // tilted towards the north, where most of the land is
const MAX_PITCH = 1.15;
const IDLE_BEFORE_SPIN_MS = 2200;
const APPEAR_SECONDS = 1.4;
const HOVER_REACH = 12; // CSS pixels around the pointer in which a dot counts as under it
const FLOATS_PER_DOT = 6;

function compile(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
}

/** Null when the browser has no WebGL; the page then shows the list on its own. */
export function createGlobe(canvas: HTMLCanvasElement, options: GlobeOptions): Globe | null {
  const gl = canvas.getContext("webgl", { alpha: true, antialias: true, powerPreference: "low-power" });
  if (!gl) return null;

  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
  const program = gl.createProgram();
  if (!vertex || !fragment || !program) return null;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  // Every dot once, in a fixed order: where it is, which country it belongs to, and its random seed.
  const codes = Object.keys(options.data.dots);
  const indexOf = new Map(codes.map((code, index) => [code, index]));
  const points: Vec3[] = [];
  const pointCountry: number[] = [];
  codes.forEach((code, index) => {
    const flat = options.data.dots[code];
    for (let i = 0; i < flat.length; i += 2) {
      points.push(toUnitSphere(flat[i] / 10, flat[i + 1] / 10));
      pointCountry.push(index);
    }
  });

  const dots = new Float32Array(points.length * FLOATS_PER_DOT);
  points.forEach((point, i) => {
    // A cheap repeatable "random" number, so the globe looks the same on every visit.
    const seed = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
    dots.set([point[0], point[1], point[2], 0, seed, pointCountry[i]], i * FLOATS_PER_DOT);
  });
  let markers = new Float32Array(0);

  const dotBuffer = gl.createBuffer();
  const markerBuffer = gl.createBuffer();
  const attribute = (name: string) => gl.getAttribLocation(program, name);
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const attributes = [attribute("aPosition"), attribute("aHeat"), attribute("aSeed"), attribute("aCountry")];
  const sizes = [3, 1, 1, 1];
  attributes.forEach((location) => gl.enableVertexAttribArray(location));

  const draw = (buffer: WebGLBuffer | null, count: number, asMarkers: boolean) => {
    if (count === 0) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    let offset = 0;
    attributes.forEach((location, i) => {
      gl.vertexAttribPointer(location, sizes[i], gl.FLOAT, false, FLOATS_PER_DOT * 4, offset * 4);
      offset += sizes[i];
    });
    gl.uniform1f(uniform("uMarkers"), asMarkers ? 1 : 0);
    gl.drawArrays(gl.POINTS, 0, count);
  };

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);

  let colors = options.colors;
  let width = 1; // CSS pixels
  let height = 1;
  let ratio = 1;
  let yaw = 0;
  let pitch = REST_PITCH;
  let spinX = 0; // leftover speed from a drag, radians a second
  let spinY = 0;
  let target: { yaw: number; pitch: number } | null = null;
  let lit = -1;
  let oriented = false;
  let hovered: string | null = null;
  let dragging: { x: number; y: number; id: number; moved: number } | null = null;
  let lastTouched = -Infinity;
  let pointerInside = false;
  let frame = 0;
  let lastFrame = 0;
  let started = 0;
  let onScreen = false;
  let destroyed = false;

  const radius = () => (Math.min(width, height) / 2) * FILL; // the globe's edge, in CSS pixels

  function resize() {
    const box = canvas.getBoundingClientRect();
    width = Math.max(1, box.width);
    height = Math.max(1, box.height);
    // Beyond 2x the extra pixels cost a phone more than they show.
    ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    gl!.viewport(0, 0, canvas.width, canvas.height);
  }

  function render(now: number) {
    frame = 0;
    if (destroyed) return;
    const seconds = Math.min((now - lastFrame) / 1000, 0.05);
    lastFrame = now;
    started ||= now;

    if (target) {
      // Ease towards the country asked for.
      const ease = 1 - Math.exp(-seconds * 5);
      yaw += shortestTurn(yaw, target.yaw) * ease;
      pitch += (target.pitch - pitch) * ease;
    } else if (!dragging) {
      yaw += spinX * seconds;
      pitch += spinY * seconds;
      const friction = Math.exp(-seconds * 3);
      spinX *= friction;
      spinY *= friction;
      // Left alone for a moment, it drifts east and settles back to its resting tilt.
      if (!pointerInside && now - lastTouched > IDLE_BEFORE_SPIN_MS) {
        yaw += AUTO_SPIN * seconds;
        pitch += (REST_PITCH - pitch) * (1 - Math.exp(-seconds * 0.8));
      }
    }
    pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, pitch));

    const scale = projectionScale(width, height);
    gl!.clear(gl!.COLOR_BUFFER_BIT);
    gl!.uniformMatrix3fv(uniform("uRotation"), false, rotationMatrix(yaw, pitch));
    gl!.uniform2f(uniform("uScale"), scale[0], scale[1]);
    gl!.uniform1f(uniform("uPointSize"), Math.max(1.7, Math.min(3.4, radius() * 0.0155)) * ratio);
    gl!.uniform1f(uniform("uTime"), (now - started) / 1000);
    gl!.uniform1f(uniform("uAppear"), Math.min(1, (now - started) / 1000 / APPEAR_SECONDS));
    gl!.uniform1f(uniform("uLit"), lit);
    gl!.uniform3fv(uniform("uDot"), colors.dot);
    gl!.uniform3fv(uniform("uAccent"), colors.accent);
    draw(dotBuffer, points.length, false);
    draw(markerBuffer, markers.length / FLOATS_PER_DOT, true);

    schedule();
  }

  // Draws only while the globe is on screen and the tab is showing.
  function schedule() {
    if (frame || destroyed || !onScreen || document.hidden) return;
    frame = requestAnimationFrame(render);
  }

  function resume() {
    lastFrame = performance.now();
    schedule();
  }

  /** The country whose dot is nearest the pointer, within reach, on the near side of the globe. */
  function countryAt(x: number, y: number, reach: number): string | null {
    const m = rotationMatrix(yaw, pitch);
    const [scaleX, scaleY] = projectionScale(width, height);
    let best = reach * reach;
    let found = -1;
    for (let i = 0; i < points.length; i++) {
      const [px, py, pz] = points[i];
      const z = m[2] * px + m[5] * py + m[8] * pz;
      if (z < 1 / CAMERA_DISTANCE + 0.03) continue;
      const perspective = CAMERA_DISTANCE / (CAMERA_DISTANCE - z);
      const sx = (1 + (m[0] * px + m[3] * py + m[6] * pz) * perspective * scaleX) * (width / 2);
      const sy = (1 - (m[1] * px + m[4] * py + m[7] * pz) * perspective * scaleY) * (height / 2);
      const distance = (sx - x) ** 2 + (sy - y) ** 2;
      if (distance < best) {
        best = distance;
        found = pointCountry[i];
      }
    }
    const code = found < 0 ? null : codes[found];
    return code === "_" ? null : code;
  }

  function hover(code: string | null, x: number, y: number) {
    if (code !== hovered) {
      hovered = code;
      if (!target) lit = code ? (indexOf.get(code) ?? -1) : -1;
    }
    options.onHover?.(code, x, y);
  }

  const position = (event: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };

  function onPointerDown(event: PointerEvent) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    dragging = { x: event.clientX, y: event.clientY, id: event.pointerId, moved: 0 };
    target = null;
    spinX = spinY = 0;
    canvas.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: PointerEvent) {
    pointerInside = event.pointerType === "mouse";
    lastTouched = performance.now();
    const { x, y } = position(event);
    if (dragging?.id === event.pointerId) {
      const dx = event.clientX - dragging.x;
      const dy = event.clientY - dragging.y;
      dragging = { ...dragging, x: event.clientX, y: event.clientY, moved: dragging.moved + Math.abs(dx) + Math.abs(dy) };
      yaw += dx / radius();
      pitch += dy / radius();
      // Remembered as a speed, so the globe keeps turning a little after it is let go.
      spinX = (dx / radius()) * 60;
      spinY = (dy / radius()) * 60;
      if (dragging.moved > 4) return hover(null, x, y);
    }
    if (event.pointerType === "mouse") hover(countryAt(x, y, HOVER_REACH), x, y);
  }

  function onPointerUp(event: PointerEvent) {
    if (dragging?.id !== event.pointerId) return;
    const tapped = dragging.moved <= 4;
    dragging = null;
    lastTouched = performance.now();
    // On a touch screen there is no hovering, so a tap names the country instead.
    if (tapped && event.pointerType !== "mouse") {
      const { x, y } = position(event);
      hover(countryAt(x, y, HOVER_REACH * 2), x, y);
    }
  }

  function onPointerLeave(event: PointerEvent) {
    pointerInside = false;
    if (event.pointerType === "mouse" && !dragging) hover(null, 0, 0);
  }

  // A lost context (the browser reclaiming graphics memory) just leaves the canvas blank until it's back.
  const onContextLost = (event: Event) => event.preventDefault();

  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerUp);
  canvas.addEventListener("pointerleave", onPointerLeave);
  canvas.addEventListener("webglcontextlost", onContextLost);
  document.addEventListener("visibilitychange", resume);

  const resizeObserver = new ResizeObserver(() => {
    resize();
    resume();
  });
  resizeObserver.observe(canvas);
  const visibilityObserver = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    resume();
  });
  visibilityObserver.observe(canvas);

  resize();
  gl.bindBuffer(gl.ARRAY_BUFFER, dotBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, dots, gl.DYNAMIC_DRAW);

  return {
    setVisitors(visitors) {
      const most = Math.max(1, ...Object.values(visitors));
      // The square root keeps a country with a handful of visitors visible next to one with hundreds.
      const heatOf = (code: string) => (visitors[code] > 0 ? 0.35 + 0.65 * Math.sqrt(visitors[code] / most) : 0);

      for (let i = 0; i < points.length; i++) dots[i * FLOATS_PER_DOT + 3] = heatOf(codes[pointCountry[i]]);
      gl.bindBuffer(gl.ARRAY_BUFFER, dotBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, dots, gl.DYNAMIC_DRAW);

      // The first time there are visitors, start with the busiest country just left of centre,
      // about to drift into the middle, instead of wherever longitude 0 happens to be.
      const busiest = Object.keys(visitors).find((code) => visitors[code] === most && options.data.labels[code]);
      if (!oriented && busiest) {
        oriented = true;
        yaw = focusAngles(options.data.labels[busiest][0] / 10, options.data.labels[busiest][1] / 10).yaw - 0.35;
      }

      const marked = Object.keys(visitors).filter((code) => visitors[code] > 0 && options.data.labels[code]);
      markers = new Float32Array(marked.length * FLOATS_PER_DOT);
      marked.forEach((code, i) => {
        const [lat, lon] = options.data.labels[code];
        const [x, y, z] = toUnitSphere(lat / 10, lon / 10);
        markers.set([x, y, z, heatOf(code), (i * 0.618) % 1, indexOf.get(code) ?? -1], i * FLOATS_PER_DOT);
      });
      gl.bindBuffer(gl.ARRAY_BUFFER, markerBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, markers, gl.DYNAMIC_DRAW);
    },
    setColors(next) {
      colors = next;
    },
    focus(code) {
      const label = code ? options.data.labels[code] : undefined;
      if (!label) {
        target = null;
        lit = hovered ? (indexOf.get(hovered) ?? -1) : -1;
        lastTouched = performance.now();
        return;
      }
      const angles = focusAngles(label[0] / 10, label[1] / 10);
      target = { yaw: angles.yaw, pitch: Math.max(-MAX_PITCH, Math.min(MAX_PITCH, angles.pitch)) };
      lit = indexOf.get(code!) ?? -1;
      spinX = spinY = 0;
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      visibilityObserver.disconnect();
      document.removeEventListener("visibilitychange", resume);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerUp);
      canvas.removeEventListener("pointerleave", onPointerLeave);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      gl.deleteBuffer(dotBuffer);
      gl.deleteBuffer(markerBuffer);
      gl.deleteProgram(program);
    },
  };
}
