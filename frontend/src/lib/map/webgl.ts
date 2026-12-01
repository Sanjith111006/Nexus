/**
 * WebGL capability check for the 3D toggle (PRD NFR-CMP-02). Lives outside `map3d` so pages can
 * disable the toggle without downloading Three.js.
 */
export function isWebGLAvailable(): boolean {
  if (typeof document === "undefined") {
    return false;
  }
  try {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
    return context !== null;
  } catch {
    return false;
  }
}
