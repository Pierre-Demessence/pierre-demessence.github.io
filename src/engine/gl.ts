export type UniformValue = number | readonly number[] | WebGLTexture;

export interface Target {
  fbo: WebGLFramebuffer;
  tex: WebGLTexture[];
  w: number;
  h: number;
}

export interface TextureSpec {
  internal: number;
  format: number;
  type: number;
  filter: number;
  wrap?: number;
  mips?: boolean;
}

interface Uniform {
  location: WebGLUniformLocation;
  type: number;
}

function compile(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('Could not create a shader');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return shader;
}

export class Program {
  private readonly gl: WebGL2RenderingContext;
  private readonly handle: WebGLProgram;
  private readonly uniforms = new Map<string, Uniform>();
  private readonly shaders: WebGLShader[];
  private readonly parallel: { COMPLETION_STATUS_KHR: number } | null;

  constructor(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
    this.gl = gl;
    this.parallel = gl.getExtension('KHR_parallel_shader_compile');
    this.handle = gl.createProgram();
    this.shaders = [compile(gl, gl.VERTEX_SHADER, vertex), compile(gl, gl.FRAGMENT_SHADER, fragment)];
    for (const shader of this.shaders) gl.attachShader(this.handle, shader);
    gl.linkProgram(this.handle);
  }

  /** False while the driver is still compiling, when it can tell. */
  get compiled(): boolean {
    return !this.parallel || this.gl.getProgramParameter(this.handle, this.parallel.COMPLETION_STATUS_KHR) === true;
  }

  /** Reads the link status. Called once all programs exist, so that the driver can compile them in parallel. */
  finish(): void {
    const { gl } = this;
    if (!gl.getProgramParameter(this.handle, gl.LINK_STATUS)) {
      const logs = this.shaders.map(shader => gl.getShaderInfoLog(shader)).join('\n');
      throw new Error(`Shader failed: ${gl.getProgramInfoLog(this.handle)}\n${logs}`);
    }
    const count = gl.getProgramParameter(this.handle, gl.ACTIVE_UNIFORMS) as number;
    for (let i = 0; i < count; i++) {
      const info = gl.getActiveUniform(this.handle, i);
      const location = info && gl.getUniformLocation(this.handle, info.name);
      if (info && location) this.uniforms.set(info.name, { location, type: info.type });
    }
    for (const shader of this.shaders) gl.deleteShader(shader);
  }

  use(values: Record<string, UniformValue>): void {
    const { gl } = this;
    gl.useProgram(this.handle);
    let unit = 0;
    for (const [name, value] of Object.entries(values)) {
      const uniform = this.uniforms.get(name);
      if (!uniform) continue;
      const { location, type } = uniform;
      switch (type) {
        case gl.FLOAT: gl.uniform1f(location, value as number); break;
        case gl.FLOAT_VEC2: gl.uniform2fv(location, value as number[]); break;
        case gl.FLOAT_VEC3: gl.uniform3fv(location, value as number[]); break;
        case gl.FLOAT_VEC4: gl.uniform4fv(location, value as number[]); break;
        case gl.INT_VEC2: gl.uniform2iv(location, value as number[]); break;
        case gl.INT:
        case gl.BOOL: gl.uniform1i(location, value as number); break;
        case gl.SAMPLER_2D:
          gl.activeTexture(gl.TEXTURE0 + unit);
          gl.bindTexture(gl.TEXTURE_2D, value as WebGLTexture);
          gl.uniform1i(location, unit++);
          break;
      }
    }
  }
}

export function createTexture(
  gl: WebGL2RenderingContext,
  w: number,
  h: number,
  spec: TextureSpec,
  data: ArrayBufferView | null = null,
): WebGLTexture {
  const texture = gl.createTexture();
  const wrap = spec.wrap ?? gl.CLAMP_TO_EDGE;
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, spec.internal, w, h, 0, spec.format, spec.type, data);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, spec.mips ? gl.LINEAR_MIPMAP_LINEAR : spec.filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, spec.filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  if (spec.mips) gl.generateMipmap(gl.TEXTURE_2D);
  return texture;
}

export function createTarget(gl: WebGL2RenderingContext, w: number, h: number, specs: TextureSpec[]): Target {
  const fbo = gl.createFramebuffer();
  const tex = specs.map(spec => createTexture(gl, w, h, spec));
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  tex.forEach((texture, i) => {
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, texture, 0);
  });
  gl.drawBuffers(tex.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
    throw new Error('This GPU cannot render to float textures');
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  return { fbo, tex, w, h };
}

export function deleteTarget(gl: WebGL2RenderingContext, target: Target | undefined): void {
  if (!target) return;
  gl.deleteFramebuffer(target.fbo);
  for (const texture of target.tex) gl.deleteTexture(texture);
}

export function bindTarget(gl: WebGL2RenderingContext, target: Target): void {
  gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
  gl.viewport(0, 0, target.w, target.h);
}
