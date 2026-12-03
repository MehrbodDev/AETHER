import { describe, expect, it, vi } from "vitest";

import { WebGL2Renderer } from "../../engine/graphics/WebGL2Renderer";
import { CIRCLE_INSTANCE_STRIDE } from "../../engine/graphics/GraphicsBackend";

function createWebGL2Mock(options: {
  contextAvailable?: boolean;
  shaderCompilation?: boolean;
  programLinking?: boolean;
} = {}) {
  const gl = {
    VERTEX_SHADER: 1,
    FRAGMENT_SHADER: 2,
    COMPILE_STATUS: 3,
    LINK_STATUS: 4,
    ARRAY_BUFFER: 5,
    STATIC_DRAW: 6,
    DYNAMIC_DRAW: 7,
    FLOAT: 8,
    TRIANGLE_FAN: 9,
    TRIANGLES: 10,
    BLEND: 11,
    SRC_ALPHA: 12,
    ONE_MINUS_SRC_ALPHA: 13,
    DEPTH_TEST: 14,
    COLOR_BUFFER_BIT: 15,

    createShader: vi.fn((type: number) => ({ type }) as unknown as WebGLShader),
    shaderSource: vi.fn(),
    compileShader: vi.fn(),
    getShaderParameter: vi.fn(() => options.shaderCompilation ?? true),
    getShaderInfoLog: vi.fn(() => "Shader compilation failed"),
    deleteShader: vi.fn(),

    createProgram: vi.fn(() => ({ id: "program" }) as unknown as WebGLProgram),
    attachShader: vi.fn(),
    linkProgram: vi.fn(),
    getProgramParameter: vi.fn(() => options.programLinking ?? true),
    getProgramInfoLog: vi.fn(() => "Program linking failed"),
    deleteProgram: vi.fn(),

    getAttribLocation: vi.fn(
      (_program: WebGLProgram, name: string) => {
        if (name === "a_position") return 0;
        if (name === "a_instance") return 1;
        if (name === "a_instanceColor") return 2;
        return -1;
      },
    ),
    getUniformLocation: vi.fn((_program: WebGLProgram, name: string) => ({
      name,
    }) as unknown as WebGLUniformLocation),

    createBuffer: vi.fn(() => ({ id: "buffer" }) as unknown as WebGLBuffer),
    bindBuffer: vi.fn(),
    bufferData: vi.fn(),
    bufferSubData: vi.fn(),
    deleteBuffer: vi.fn(),

    enableVertexAttribArray: vi.fn(),
    vertexAttribPointer: vi.fn(),
    vertexAttribDivisor: vi.fn(),

    enable: vi.fn(),
    disable: vi.fn(),
    blendFunc: vi.fn(),
    clearColor: vi.fn(),
    clear: vi.fn(),
    viewport: vi.fn(),
    useProgram: vi.fn(),
    uniform1i: vi.fn(),
    uniform2f: vi.fn(),
    uniform4f: vi.fn(),
    drawArrays: vi.fn(),
    drawArraysInstanced: vi.fn(),
  } as unknown as WebGL2RenderingContext;

  const canvas = {
    width: 800,
    height: 600,
    getContext: vi.fn(() =>
      options.contextAvailable === false ? null : gl,
    ),
  } as unknown as HTMLCanvasElement;

  return { gl, canvas };
}

function createInstances(count: number): Float32Array {
  const data = new Float32Array(count * CIRCLE_INSTANCE_STRIDE);

  for (let index = 0; index < count; index += 1) {
    const offset = index * CIRCLE_INSTANCE_STRIDE;

    data[offset] = 100 + index;
    data[offset + 1] = 120 + index;
    data[offset + 2] = 5;
    data[offset + 3] = 0.5;
    data[offset + 4] = 0.6;
    data[offset + 5] = 0.9;
    data[offset + 6] = 0.8;
  }

  return data;
}

describe("WebGL2Renderer", () => {
  it("initializes and creates its GPU resources", () => {
    const { gl, canvas } = createWebGL2Mock();
    const renderer = new WebGL2Renderer();

    renderer.initialize(canvas);

    expect(renderer.isInitialized).toBe(true);
    expect(renderer.backend).toBe("webgl2");
    expect(gl.createShader).toHaveBeenCalledTimes(2);
    expect(gl.createProgram).toHaveBeenCalledOnce();
    expect(gl.createBuffer).toHaveBeenCalledTimes(3);
    expect(gl.linkProgram).toHaveBeenCalledOnce();
    expect(gl.enable).toHaveBeenCalledWith(gl.BLEND);
    expect(gl.vertexAttribDivisor).toHaveBeenCalledWith(1, 1);
    expect(gl.vertexAttribDivisor).toHaveBeenCalledWith(2, 1);
  });

  it("rejects initialization when WebGL2 is unavailable", () => {
    const { canvas } = createWebGL2Mock({
      contextAvailable: false,
    });
    const renderer = new WebGL2Renderer();

    expect(() => renderer.initialize(canvas)).toThrow(
      "WebGL2 is not supported",
    );
    expect(renderer.isInitialized).toBe(false);
  });

  it("rejects shader compilation failure and releases created resources", () => {
    const { gl, canvas } = createWebGL2Mock({
      shaderCompilation: false,
    });
    const renderer = new WebGL2Renderer();

    expect(() => renderer.initialize(canvas)).toThrow(
      "Shader compilation failed",
    );
    expect(gl.deleteShader).toHaveBeenCalledOnce();
    expect(renderer.isInitialized).toBe(false);
  });

  it("rejects program linking failure and cleans up resources", () => {
    const { gl, canvas } = createWebGL2Mock({
      programLinking: false,
    });
    const renderer = new WebGL2Renderer();

    expect(() => renderer.initialize(canvas)).toThrow(
      "Program linking failed",
    );
    expect(gl.deleteProgram).toHaveBeenCalledOnce();
    expect(gl.deleteBuffer).not.toHaveBeenCalled();
    expect(renderer.isInitialized).toBe(false);
  });

  it("clears the color buffer", () => {
    const { gl, canvas } = createWebGL2Mock();
    const renderer = new WebGL2Renderer();

    renderer.initialize(canvas);
    renderer.clear();

    expect(gl.clear).toHaveBeenCalledWith(gl.COLOR_BUFFER_BIT);
  });

  it("draws circles using triangle fan geometry", () => {
    const { gl, canvas } = createWebGL2Mock();
    const renderer = new WebGL2Renderer();

    renderer.initialize(canvas);
    renderer.drawCircle(100, 120, 20, "#ff8800", 0.5);

    expect(gl.uniform2f).toHaveBeenCalledWith(
      expect.objectContaining({ name: "u_offset" }),
      100,
      120,
    );
    expect(gl.uniform1i).toHaveBeenLastCalledWith(
      expect.objectContaining({ name: "u_instanced" }),
      0,
    );
    expect(gl.drawArrays).toHaveBeenCalledWith(
      gl.TRIANGLE_FAN,
      0,
      34,
    );
  });

  it("draws multiple circles in one instanced draw call", () => {
    const { gl, canvas } = createWebGL2Mock();
    const renderer = new WebGL2Renderer();
    const instances = createInstances(3);

    renderer.initialize(canvas);
    renderer.drawCircles(instances, 3);

    expect(gl.bufferSubData).toHaveBeenCalledWith(
      gl.ARRAY_BUFFER,
      0,
      instances,
      0,
      3 * CIRCLE_INSTANCE_STRIDE,
    );

    expect(gl.uniform1i).toHaveBeenLastCalledWith(
      expect.objectContaining({ name: "u_instanced" }),
      1,
    );

    expect(gl.drawArraysInstanced).toHaveBeenCalledWith(
      gl.TRIANGLE_FAN,
      0,
      34,
      3,
    );

    expect(gl.drawArrays).not.toHaveBeenCalled();
  });

  it("grows the instance buffer when capacity is exceeded", () => {
    const { gl, canvas } = createWebGL2Mock();
    const renderer = new WebGL2Renderer();

    renderer.initialize(canvas);

    const instances = createInstances(1100);
    renderer.drawCircles(instances, 1100);

    expect(gl.bufferData).toHaveBeenCalledWith(
      gl.ARRAY_BUFFER,
      2048 * CIRCLE_INSTANCE_STRIDE * Float32Array.BYTES_PER_ELEMENT,
      gl.DYNAMIC_DRAW,
    );

    expect(gl.drawArraysInstanced).toHaveBeenCalledWith(
      gl.TRIANGLE_FAN,
      0,
      34,
      1100,
    );
  });

  it("does not issue a draw call for an empty batch", () => {
    const { gl, canvas } = createWebGL2Mock();
    const renderer = new WebGL2Renderer();

    renderer.initialize(canvas);
    renderer.drawCircles(new Float32Array(0), 0);

    expect(gl.drawArraysInstanced).not.toHaveBeenCalled();
    expect(gl.bufferSubData).not.toHaveBeenCalled();
  });

  it("rejects invalid batch data", () => {
    const { canvas } = createWebGL2Mock();
    const renderer = new WebGL2Renderer();

    renderer.initialize(canvas);

    expect(() =>
      renderer.drawCircles(new Float32Array(7), -1),
    ).toThrow("Circle instance data or count is invalid.");

    expect(() =>
      renderer.drawCircles(new Float32Array(6), 1),
    ).toThrow("Circle instance data or count is invalid.");

    const invalid = createInstances(1);
    invalid[3] = 2;

    expect(() => renderer.drawCircles(invalid, 1)).toThrow(
      "Circle instance values are invalid.",
    );
  });

  it("draws lines using dynamic triangle geometry", () => {
    const { gl, canvas } = createWebGL2Mock();
    const renderer = new WebGL2Renderer();

    renderer.initialize(canvas);
    renderer.drawLine(10, 20, 100, 120, "#ffffff", 2, 0.8);

    expect(gl.bufferData).toHaveBeenCalledWith(
      gl.ARRAY_BUFFER,
      expect.any(Float32Array),
      gl.DYNAMIC_DRAW,
    );
    expect(gl.drawArrays).toHaveBeenCalledWith(
      gl.TRIANGLES,
      0,
      6,
    );
  });

  it("resizes the drawing buffer with the configured pixel ratio limit", () => {
    const { gl, canvas } = createWebGL2Mock();
    const renderer = new WebGL2Renderer({
      maxPixelRatio: 2,
    });

    renderer.initialize(canvas);
    renderer.resize(400, 200, 3);

    expect(canvas.width).toBe(800);
    expect(canvas.height).toBe(400);
    expect(gl.viewport).toHaveBeenLastCalledWith(0, 0, 800, 400);
    expect(renderer.width).toBe(400);
    expect(renderer.height).toBe(200);
  });

  it("returns itself as the render context", () => {
    const { canvas } = createWebGL2Mock();
    const renderer = new WebGL2Renderer();

    renderer.initialize(canvas);

    expect(renderer.getRenderContext()).toBe(renderer);
  });

  it("rejects invalid colors and drawing parameters", () => {
    const { canvas } = createWebGL2Mock();
    const renderer = new WebGL2Renderer();

    renderer.initialize(canvas);

    expect(() =>
      renderer.drawCircle(10, 10, 5, "red"),
    ).toThrow("valid hexadecimal color");

    expect(() =>
      renderer.drawCircle(10, 10, -1, "#ffffff"),
    ).toThrow("must be valid");

    expect(() =>
      renderer.drawCircle(10, 10, 5, "#ffffff", 2),
    ).toThrow("Alpha must be between");

    expect(() =>
      renderer.drawLine(0, 0, 10, 10, "#ffffff", 0),
    ).toThrow("must be valid");
  });

  it("releases all GPU resources and supports repeated disposal", () => {
    const { gl, canvas } = createWebGL2Mock();
    const renderer = new WebGL2Renderer();

    renderer.initialize(canvas);
    renderer.dispose();
    renderer.dispose();

    expect(gl.deleteBuffer).toHaveBeenCalledTimes(3);
    expect(gl.deleteProgram).toHaveBeenCalledOnce();
    expect(renderer.isInitialized).toBe(false);
  });

  it("rejects rendering after disposal", () => {
    const { canvas } = createWebGL2Mock();
    const renderer = new WebGL2Renderer();

    renderer.initialize(canvas);
    renderer.dispose();

    expect(() => renderer.clear()).toThrow(
      "has been disposed",
    );
  });
});