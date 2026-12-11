// The geometry behind the visitor globe, kept apart from the drawing so it can be tested.
// The globe is a sphere of radius 1 at the origin; the viewer looks down the z axis from +z, y is up.

export type Vec3 = [number, number, number];

/** How far the viewer is from the globe's centre, in globe radii. Closer exaggerates the perspective. */
export const CAMERA_DISTANCE = 4;
/** How much of the canvas's shorter side the globe fills. */
export const FILL = 0.88;

const RADIANS = Math.PI / 180;

/** A place on the globe. Longitude 0 on the equator faces the viewer before any rotation. */
export function toUnitSphere(lat: number, lon: number): Vec3 {
  const cos = Math.cos(lat * RADIANS);
  return [cos * Math.sin(lon * RADIANS), Math.sin(lat * RADIANS), cos * Math.cos(lon * RADIANS)];
}

/** The turn (yaw) and tilt (pitch), in radians, that bring a place to the middle of the globe. */
export const focusAngles = (lat: number, lon: number): { yaw: number; pitch: number } => ({ yaw: -lon * RADIANS, pitch: lat * RADIANS });

/** The tilt applied after the turn, as a column-major 3x3 matrix for WebGL. */
export function rotationMatrix(yaw: number, pitch: number): Float32Array {
  const [sa, ca, sb, cb] = [Math.sin(yaw), Math.cos(yaw), Math.sin(pitch), Math.cos(pitch)];
  return new Float32Array([ca, sb * sa, -cb * sa, 0, cb, sb, sa, -sb * ca, cb * ca]);
}

export function rotate(matrix: Float32Array, [x, y, z]: Vec3): Vec3 {
  return [
    matrix[0] * x + matrix[3] * y + matrix[6] * z,
    matrix[1] * x + matrix[4] * y + matrix[7] * z,
    matrix[2] * x + matrix[5] * y + matrix[8] * z,
  ];
}

/** The smallest signed turn from one angle to another, so the globe never goes the long way round. */
export function shortestTurn(from: number, to: number): number {
  const turn = (to - from) % (2 * Math.PI);
  return turn > Math.PI ? turn - 2 * Math.PI : turn < -Math.PI ? turn + 2 * Math.PI : turn;
}

/**
 * Multiplies a point's x and y (after perspective) into clip space, for a canvas of any shape.
 * With perspective the globe's visible edge sits a little outside radius 1, which is divided out
 * here so that the edge lands exactly FILL of the way across the shorter side.
 */
export function projectionScale(width: number, height: number): [number, number] {
  const edge = CAMERA_DISTANCE / Math.sqrt(CAMERA_DISTANCE ** 2 - 1);
  const shorter = Math.min(width, height);
  return [((FILL / edge) * shorter) / width, ((FILL / edge) * shorter) / height];
}
