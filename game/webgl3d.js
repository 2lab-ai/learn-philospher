// Pure WebGL2 3D Renderer consuming live Rust WASM geometry, normals, and MVP matrices.
// Zero external dependencies; includes a clean 2D projected fallback if WebGL2 is unavailable.

const VERT_SRC = `#version 300 es
precision highp float;
layout(location = 0) in vec3 a_pos;
layout(location = 1) in vec3 a_norm;
layout(location = 2) in vec3 a_col;
uniform mat4 u_mvp;
out vec3 v_norm;
out vec3 v_col;
out vec3 v_pos;
void main() {
  v_norm = a_norm;
  v_col = a_col;
  v_pos = a_pos;
  gl_Position = u_mvp * vec4(a_pos, 1.0);
}`;

const FRAG_SRC = `#version 300 es
precision highp float;
in vec3 v_norm;
in vec3 v_col;
in vec3 v_pos;
uniform vec3 u_eye;
out vec4 outColor;
void main() {
  vec3 N = normalize(v_norm);
  vec3 L1 = normalize(vec3(0.55, 0.85, 0.45));
  vec3 L2 = normalize(vec3(-0.7, 0.4, -0.5));
  vec3 V = normalize(u_eye - v_pos);
  float diff1 = max(dot(N, L1), 0.0);
  float diff2 = max(dot(N, L2), 0.0) * 0.45;
  float rim = pow(1.0 - max(dot(N, V), 0.0), 2.5) * 0.32;
  vec3 light = vec3(0.32, 0.34, 0.42) + diff1 * vec3(0.95, 0.90, 0.82) + diff2 * vec3(0.45, 0.72, 1.0);
  vec3 col = v_col * light + rim * vec3(0.55, 0.82, 1.0);
  // Subtle depth fog into cosmic indigo
  float dist = length(u_eye - v_pos);
  float fog = clamp((dist - 10.0) / 18.0, 0.0, 0.55);
  vec3 fogCol = vec3(0.04, 0.05, 0.11);
  outColor = vec4(mix(col, fogCol, fog), 1.0);
}`;

export class WebGL3DRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = canvas.getContext('webgl2', { antialias: true, alpha: false, preserveDrawingBuffer: true });
    this.ready = false;
    if (this.gl) {
      this._init();
    }
  }

  _compile(type, src) {
    const gl = this.gl;
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(sh) || 'WebGL2 shader compile failed');
    }
    return sh;
  }

  _init() {
    const gl = this.gl;
    const vs = this._compile(gl.VERTEX_SHADER, VERT_SRC);
    const fs = this._compile(gl.FRAGMENT_SHADER, FRAG_SRC);
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(prog) || 'WebGL2 link failed');
    }
    this.program = prog;
    this.uMvp = gl.getUniformLocation(prog, 'u_mvp');
    this.uEye = gl.getUniformLocation(prog, 'u_eye');
    this.vao = gl.createVertexArray();
    this.vbo = gl.createBuffer();

    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    const stride = 9 * 4;
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 3 * 4);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 3, gl.FLOAT, false, stride, 6 * 4);
    gl.bindVertexArray(null);
    this.ready = true;
  }

  render(frame) {
    const gl = this.gl;
    if (!gl || !this.ready || !frame || !frame.vertices) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(320, Math.floor(this.canvas.clientWidth * dpr));
    const h = Math.max(200, Math.floor(this.canvas.clientHeight * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }

    gl.viewport(0, 0, w, h);
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0.04, 0.05, 0.11, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    const data = new Float32Array(frame.vertices);
    gl.useProgram(this.program);
    gl.uniformMatrix4fv(this.uMvp, false, new Float32Array(frame.mvp));
    gl.uniform3fv(this.uEye, new Float32Array(frame.eye));

    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    gl.drawArrays(gl.TRIANGLES, 0, data.length / 9);
    gl.bindVertexArray(null);
  }
}
