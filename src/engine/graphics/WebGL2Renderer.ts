import {
  CIRCLE_INSTANCE_STRIDE,
  type GraphicsRenderContext,
  type GraphicsRenderer,
} from "./GraphicsBackend";

export interface WebGL2RendererOptions {
  readonly clearColor?: string;
  readonly maxPixelRatio?: number;
}

interface ParsedColor {
  readonly red: number;
  readonly green: number;
  readonly blue: number;
  readonly alpha: number;
}

const DEFAULT_CLEAR_COLOR = "#05060a";
const DEFAULT_MAX_PIXEL_RATIO = 2;
const CIRCLE_SEGMENTS = 32;
const INITIAL_INSTANCE_CAPACITY = 1024;
const INSTANCE_STRIDE_BYTES =
  CIRCLE_INSTANCE_STRIDE * Float32Array.BYTES_PER_ELEMENT;

const VERTEX_SHADER_SOURCE = `#version 300 es
in vec2 a_position;
in vec3 a_instance;
in vec4 a_instanceColor;

uniform vec2 u_resolution;
uniform vec2 u_offset;
uniform vec2 u_scale;
uniform bool u_instanced;

out vec4 v_color;

void main() {
  vec2 position;

  if (u_instanced) {
    position = a_position * a_instance.z + a_instance.xy;
    v_color = a_instanceColor;
  } else {
    position = a_position * u_scale + u_offset;
    v_color = vec4(1.0);
  }

  vec2 clipPosition = (position / u_resolution) * 2.0 - 1.0;

  gl_Position = vec4(clipPosition.x, -clipPosition.y, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER_SOURCE = `#version 300 es
precision highp float;

uniform vec4 u_color;
uniform bool u_instanced;

in vec4 v_color;

out vec4 fragmentColor;

void main() {
  fragmentColor = u_instanced ? v_color : u_color;
}
`;

function parseHexColor(value: string): ParsedColor {
  const match = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(
    value.trim(),
  );

  if (!match) {
    throw new RangeError(
      "WebGL renderer requires a valid hexadecimal color.",
    );
  }

  let hex = match[1];

  if (hex.length === 3 || hex.length === 4) {
    hex = [...hex].map((character) => character + character).join("");
  }

  const hasAlpha = hex.length === 8;

  return {
    red: parseInt(hex.slice(0, 2), 16) / 255,
    green: parseInt(hex.slice(2, 4), 16) / 255,
    blue: parseInt(hex.slice(4, 6), 16) / 255,
    alpha: hasAlpha ? parseInt(hex.slice(6, 8), 16) / 255 : 1,
  };
}

function createCircleVertices(): Float32Array {
  const vertices = new Float32Array((CIRCLE_SEGMENTS + 2) * 2);

  vertices[0] = 0;
  vertices[1] = 0;

  for (let index = 0; index <= CIRCLE_SEGMENTS; index += 1) {
    const angle = (index / CIRCLE_SEGMENTS) * Math.PI * 2;
    const offset = (index + 1) * 2;

    vertices[offset] = Math.cos(angle);
    vertices[offset + 1] = Math.sin(angle);
  }

  return vertices;
}

export class WebGL2Renderer implements GraphicsRenderer {
  readonly backend = "webgl2" as const;

  private canvas: HTMLCanvasElement | null = null;
  private gl: WebGL2RenderingContext | null = null;

  private program: WebGLProgram | null = null;
  private circleBuffer: WebGLBuffer | null = null;
  private lineBuffer: WebGLBuffer | null = null;
  private instanceBuffer: WebGLBuffer | null = null;

  private attributeLocation = -1;
  private instanceLocation = -1;
  private instanceColorLocation = -1;

  private resolutionLocation: WebGLUniformLocation | null = null;
  private offsetLocation: WebGLUniformLocation | null = null;
  private scaleLocation: WebGLUniformLocation | null = null;
  private colorLocation: WebGLUniformLocation | null = null;
  private instancedLocation: WebGLUniformLocation | null = null;

  private instanceCapacity = INITIAL_INSTANCE_CAPACITY;

  private logicalWidth = 0;
  private logicalHeight = 0;

  private disposed = false;

  private readonly clearColor: ParsedColor;
  private readonly maxPixelRatio: number;

  constructor(options: WebGL2RendererOptions = {}) {
    this.clearColor = parseHexColor(
      options.clearColor ?? DEFAULT_CLEAR_COLOR,
    );

    const maxPixelRatio =
      options.maxPixelRatio ?? DEFAULT_MAX_PIXEL_RATIO;

    if (!Number.isFinite(maxPixelRatio) || maxPixelRatio <= 0) {
      throw new RangeError(
        "Maximum pixel ratio must be a positive finite number.",
      );
    }

    this.maxPixelRatio = maxPixelRatio;
  }

  get isInitialized(): boolean {
    return (
      this.gl !== null &&
      this.program !== null &&
      this.circleBuffer !== null &&
      this.lineBuffer !== null &&
      this.instanceBuffer !== null
    );
  }

  get width(): number {
    return this.logicalWidth;
  }

  get height(): number {
    return this.logicalHeight;
  }

  getRenderContext(): GraphicsRenderContext {
    this.assertNotDisposed();
    this.assertInitialized();

    return this;
  }

  initialize(canvas: HTMLCanvasElement): void {
    this.assertNotDisposed();

    if (this.isInitialized) {
      throw new Error("WebGL2 renderer is already initialized.");
    }

    let gl: WebGL2RenderingContext | null;

    try {
      gl = canvas.getContext("webgl2", {
        alpha: false,
        antialias: true,
      });
    } catch {
      throw new Error("Failed to create a WebGL2 rendering context.");
    }

    if (!gl) {
      throw new Error("WebGL2 is not supported by this environment.");
    }

    let vertexShader: WebGLShader | null = null;
    let fragmentShader: WebGLShader | null = null;
    let program: WebGLProgram | null = null;
    let circleBuffer: WebGLBuffer | null = null;
    let lineBuffer: WebGLBuffer | null = null;
    let instanceBuffer: WebGLBuffer | null = null;

    try {
      vertexShader = this.compileShader(
        gl,
        gl.VERTEX_SHADER,
        VERTEX_SHADER_SOURCE,
      );

      fragmentShader = this.compileShader(
        gl,
        gl.FRAGMENT_SHADER,
        FRAGMENT_SHADER_SOURCE,
      );

      program = gl.createProgram();

      if (!program) {
        throw new Error("Failed to create the WebGL2 shader program.");
      }

      gl.attachShader(program, vertexShader);
      gl.attachShader(program, fragmentShader);
      gl.linkProgram(program);

      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw new Error(
          gl.getProgramInfoLog(program) ||
            "Failed to link the WebGL2 shader program.",
        );
      }

      gl.deleteShader(vertexShader);
      vertexShader = null;

      gl.deleteShader(fragmentShader);
      fragmentShader = null;

      const attributeLocation = gl.getAttribLocation(
        program,
        "a_position",
      );

      const instanceLocation = gl.getAttribLocation(
        program,
        "a_instance",
      );

      const instanceColorLocation = gl.getAttribLocation(
        program,
        "a_instanceColor",
      );

      const resolutionLocation = gl.getUniformLocation(
        program,
        "u_resolution",
      );

      const offsetLocation = gl.getUniformLocation(
        program,
        "u_offset",
      );

      const scaleLocation = gl.getUniformLocation(
        program,
        "u_scale",
      );

      const colorLocation = gl.getUniformLocation(
        program,
        "u_color",
      );

      const instancedLocation = gl.getUniformLocation(
        program,
        "u_instanced",
      );

      if (
        attributeLocation < 0 ||
        instanceLocation < 0 ||
        instanceColorLocation < 0 ||
        resolutionLocation === null ||
        offsetLocation === null ||
        scaleLocation === null ||
        colorLocation === null ||
        instancedLocation === null
      ) {
        throw new Error("Failed to resolve WebGL2 shader variables.");
      }

      circleBuffer = gl.createBuffer();
      lineBuffer = gl.createBuffer();
      instanceBuffer = gl.createBuffer();

      if (!circleBuffer || !lineBuffer || !instanceBuffer) {
        throw new Error("Failed to allocate WebGL2 geometry buffers.");
      }

      gl.useProgram(program);

      gl.bindBuffer(gl.ARRAY_BUFFER, circleBuffer);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        createCircleVertices(),
        gl.STATIC_DRAW,
      );

      gl.enableVertexAttribArray(attributeLocation);

      gl.vertexAttribPointer(
        attributeLocation,
        2,
        gl.FLOAT,
        false,
        0,
        0,
      );

      gl.bindBuffer(gl.ARRAY_BUFFER, instanceBuffer);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        INITIAL_INSTANCE_CAPACITY * INSTANCE_STRIDE_BYTES,
        gl.DYNAMIC_DRAW,
      );

      gl.enableVertexAttribArray(instanceLocation);
      gl.vertexAttribPointer(
        instanceLocation,
        3,
        gl.FLOAT,
        false,
        INSTANCE_STRIDE_BYTES,
        0,
      );
      gl.vertexAttribDivisor(instanceLocation, 1);

      gl.enableVertexAttribArray(instanceColorLocation);
      gl.vertexAttribPointer(
        instanceColorLocation,
        4,
        gl.FLOAT,
        false,
        INSTANCE_STRIDE_BYTES,
        3 * Float32Array.BYTES_PER_ELEMENT,
      );
      gl.vertexAttribDivisor(instanceColorLocation, 1);

      gl.uniform1i(instancedLocation, 0);

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.disable(gl.DEPTH_TEST);

      gl.clearColor(
        this.clearColor.red,
        this.clearColor.green,
        this.clearColor.blue,
        1,
      );

      this.canvas = canvas;
      this.gl = gl;
      this.program = program;
      this.circleBuffer = circleBuffer;
      this.lineBuffer = lineBuffer;
      this.instanceBuffer = instanceBuffer;

      this.attributeLocation = attributeLocation;
      this.instanceLocation = instanceLocation;
      this.instanceColorLocation = instanceColorLocation;

      this.resolutionLocation = resolutionLocation;
      this.offsetLocation = offsetLocation;
      this.scaleLocation = scaleLocation;
      this.colorLocation = colorLocation;
      this.instancedLocation = instancedLocation;

      this.instanceCapacity = INITIAL_INSTANCE_CAPACITY;

      this.resize(canvas.width, canvas.height, 1);
    } catch (error) {
      if (vertexShader) {
        gl.deleteShader(vertexShader);
      }

      if (fragmentShader) {
        gl.deleteShader(fragmentShader);
      }

      if (circleBuffer) {
        gl.deleteBuffer(circleBuffer);
      }

      if (lineBuffer) {
        gl.deleteBuffer(lineBuffer);
      }

      if (instanceBuffer) {
        gl.deleteBuffer(instanceBuffer);
      }

      if (program) {
        gl.deleteProgram(program);
      }

      this.gl = null;
      this.canvas = null;
      this.program = null;
      this.circleBuffer = null;
      this.lineBuffer = null;
      this.instanceBuffer = null;

      throw error;
    }
  }

  resize(width: number, height: number, pixelRatio = 1): void {
    this.assertNotDisposed();
    this.assertInitialized();

    if (
      !Number.isFinite(width) ||
      !Number.isFinite(height) ||
      width < 0 ||
      height < 0
    ) {
      throw new RangeError(
        "Canvas dimensions must be finite non-negative numbers.",
      );
    }

    if (!Number.isFinite(pixelRatio) || pixelRatio <= 0) {
      throw new RangeError(
        "Pixel ratio must be a positive finite number.",
      );
    }

    const effectivePixelRatio = Math.min(
      pixelRatio,
      this.maxPixelRatio,
    );

    const canvas = this.canvas as HTMLCanvasElement;
    const gl = this.gl as WebGL2RenderingContext;
    const program = this.program as WebGLProgram;

    this.logicalWidth = width;
    this.logicalHeight = height;

    canvas.width = Math.round(width * effectivePixelRatio);
    canvas.height = Math.round(height * effectivePixelRatio);

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(program);

    gl.uniform2f(
      this.resolutionLocation,
      Math.max(width, 1),
      Math.max(height, 1),
    );
  }

  clear(): void {
    this.assertNotDisposed();
    this.assertInitialized();

    const gl = this.gl as WebGL2RenderingContext;

    gl.clear(gl.COLOR_BUFFER_BIT);
  }

  drawCircle(
    x: number,
    y: number,
    radius: number,
    color: string,
    alpha = 1,
  ): void {
    this.assertNotDisposed();
    this.assertInitialized();

    if (
      !Number.isFinite(x) ||
      !Number.isFinite(y) ||
      !Number.isFinite(radius) ||
      radius < 0
    ) {
      throw new RangeError(
        "Circle coordinates and radius must be valid.",
      );
    }

    this.validateAlpha(alpha);

    if (radius === 0 || alpha === 0) {
      return;
    }

    const gl = this.gl as WebGL2RenderingContext;
    const colorValue = parseHexColor(color);

    gl.useProgram(this.program);
    gl.uniform1i(this.instancedLocation, 0);

    gl.uniform2f(this.offsetLocation, x, y);
    gl.uniform2f(this.scaleLocation, radius, radius);

    gl.uniform4f(
      this.colorLocation,
      colorValue.red,
      colorValue.green,
      colorValue.blue,
      alpha * colorValue.alpha,
    );

    gl.bindBuffer(gl.ARRAY_BUFFER, this.circleBuffer);

    gl.vertexAttribPointer(
      this.attributeLocation,
      2,
      gl.FLOAT,
      false,
      0,
      0,
    );

    gl.drawArrays(
      gl.TRIANGLE_FAN,
      0,
      CIRCLE_SEGMENTS + 2,
    );
  }

  drawCircles(instances: Float32Array, count: number): void {
    this.assertNotDisposed();
    this.assertInitialized();

    if (
      !(instances instanceof Float32Array) ||
      !Number.isInteger(count) ||
      count < 0 ||
      instances.length < count * CIRCLE_INSTANCE_STRIDE
    ) {
      throw new RangeError("Circle instance data or count is invalid.");
    }

    if (count === 0) {
      return;
    }

    const requiredLength = count * CIRCLE_INSTANCE_STRIDE;

    for (let index = 0; index < count; index += 1) {
      const offset = index * CIRCLE_INSTANCE_STRIDE;

      const x = instances[offset];
      const y = instances[offset + 1];
      const radius = instances[offset + 2];
      const red = instances[offset + 3];
      const green = instances[offset + 4];
      const blue = instances[offset + 5];
      const alpha = instances[offset + 6];

      if (
        !Number.isFinite(x) ||
        !Number.isFinite(y) ||
        !Number.isFinite(radius) ||
        radius < 0 ||
        !Number.isFinite(red) ||
        !Number.isFinite(green) ||
        !Number.isFinite(blue) ||
        !Number.isFinite(alpha) ||
        red < 0 || red > 1 ||
        green < 0 || green > 1 ||
        blue < 0 || blue > 1 ||
        alpha < 0 || alpha > 1
      ) {
        throw new RangeError("Circle instance values are invalid.");
      }
    }

    const gl = this.gl as WebGL2RenderingContext;

    if (count > this.instanceCapacity) {
      let nextCapacity = this.instanceCapacity;

      while (nextCapacity < count) {
        nextCapacity *= 2;
      }

      this.instanceCapacity = nextCapacity;

      gl.bindBuffer(gl.ARRAY_BUFFER, this.instanceBuffer);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        this.instanceCapacity * INSTANCE_STRIDE_BYTES,
        gl.DYNAMIC_DRAW,
      );
    } else {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.instanceBuffer);
    }

    gl.bufferSubData(
      gl.ARRAY_BUFFER,
      0,
      instances,
      0,
      requiredLength,
    );

    gl.useProgram(this.program);
    gl.uniform1i(this.instancedLocation, 1);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.circleBuffer);
    gl.vertexAttribPointer(
      this.attributeLocation,
      2,
      gl.FLOAT,
      false,
      0,
      0,
    );

    gl.bindBuffer(gl.ARRAY_BUFFER, this.instanceBuffer);

    gl.vertexAttribPointer(
      this.instanceLocation,
      3,
      gl.FLOAT,
      false,
      INSTANCE_STRIDE_BYTES,
      0,
    );

    gl.vertexAttribDivisor(this.instanceLocation, 1);

    gl.vertexAttribPointer(
      this.instanceColorLocation,
      4,
      gl.FLOAT,
      false,
      INSTANCE_STRIDE_BYTES,
      3 * Float32Array.BYTES_PER_ELEMENT,
    );

    gl.vertexAttribDivisor(this.instanceColorLocation, 1);

    gl.drawArraysInstanced(
      gl.TRIANGLE_FAN,
      0,
      CIRCLE_SEGMENTS + 2,
      count,
    );
  }

  drawLine(
    startX: number,
    startY: number,
    endX: number,
    endY: number,
    color: string,
    lineWidth = 1,
    alpha = 1,
  ): void {
    this.assertNotDisposed();
    this.assertInitialized();

    if (
      !Number.isFinite(startX) ||
      !Number.isFinite(startY) ||
      !Number.isFinite(endX) ||
      !Number.isFinite(endY) ||
      !Number.isFinite(lineWidth) ||
      lineWidth <= 0
    ) {
      throw new RangeError(
        "Line coordinates and width must be valid.",
      );
    }

    this.validateAlpha(alpha);

    if (alpha === 0) {
      return;
    }

    const deltaX = endX - startX;
    const deltaY = endY - startY;
    const length = Math.hypot(deltaX, deltaY);

    if (length === 0) {
      return;
    }

    const halfWidth = lineWidth / 2;
    const normalX = (-deltaY / length) * halfWidth;
    const normalY = (deltaX / length) * halfWidth;

    const vertices = new Float32Array([
      startX + normalX,
      startY + normalY,
      startX - normalX,
      startY - normalY,
      endX + normalX,
      endY + normalY,

      endX + normalX,
      endY + normalY,
      startX - normalX,
      startY - normalY,
      endX - normalX,
      endY - normalY,
    ]);

    const gl = this.gl as WebGL2RenderingContext;
    const colorValue = parseHexColor(color);

    gl.useProgram(this.program);
    gl.uniform1i(this.instancedLocation, 0);

    gl.uniform2f(this.offsetLocation, 0, 0);
    gl.uniform2f(this.scaleLocation, 1, 1);

    gl.uniform4f(
      this.colorLocation,
      colorValue.red,
      colorValue.green,
      colorValue.blue,
      alpha * colorValue.alpha,
    );

    gl.bindBuffer(gl.ARRAY_BUFFER, this.lineBuffer);

    gl.bufferData(
      gl.ARRAY_BUFFER,
      vertices,
      gl.DYNAMIC_DRAW,
    );

    gl.vertexAttribPointer(
      this.attributeLocation,
      2,
      gl.FLOAT,
      false,
      0,
      0,
    );

    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }

  dispose(): void {
    if (this.disposed) {
      return;
    }

    if (this.gl) {
      if (this.circleBuffer) {
        this.gl.deleteBuffer(this.circleBuffer);
      }

      if (this.lineBuffer) {
        this.gl.deleteBuffer(this.lineBuffer);
      }

      if (this.instanceBuffer) {
        this.gl.deleteBuffer(this.instanceBuffer);
      }

      if (this.program) {
        this.gl.deleteProgram(this.program);
      }
    }

    this.canvas = null;
    this.gl = null;
    this.program = null;
    this.circleBuffer = null;
    this.lineBuffer = null;
    this.instanceBuffer = null;

    this.logicalWidth = 0;
    this.logicalHeight = 0;

    this.disposed = true;
  }

  private compileShader(
    gl: WebGL2RenderingContext,
    type: number,
    source: string,
  ): WebGLShader {
    const shader = gl.createShader(type);

    if (!shader) {
      throw new Error("Failed to create a WebGL2 shader.");
    }

    gl.shaderSource(shader, source);
    gl.compileShader(shader);

    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const message =
        gl.getShaderInfoLog(shader) ||
        "Failed to compile a WebGL2 shader.";

      gl.deleteShader(shader);

      throw new Error(message);
    }

    return shader;
  }

  private validateAlpha(alpha: number): void {
    if (!Number.isFinite(alpha) || alpha < 0 || alpha > 1) {
      throw new RangeError("Alpha must be between 0 and 1.");
    }
  }

  private assertInitialized(): void {
    if (!this.isInitialized) {
      throw new Error(
        "WebGL2 renderer has not been initialized.",
      );
    }
  }

  private assertNotDisposed(): void {
    if (this.disposed) {
      throw new Error("WebGL2 renderer has been disposed.");
    }
  }
}
