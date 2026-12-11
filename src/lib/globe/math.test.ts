import { describe, expect, it } from "vitest";
import { CAMERA_DISTANCE, FILL, focusAngles, projectionScale, rotate, rotationMatrix, shortestTurn, toUnitSphere } from "./math";

const close = (actual: number[], expected: number[]) => actual.forEach((value, index) => expect(value).toBeCloseTo(expected[index], 5));

describe("the globe's geometry", () => {
  it("puts longitude 0 on the equator in front, north up and east to the right", () => {
    close(toUnitSphere(0, 0), [0, 0, 1]);
    close(toUnitSphere(90, 0), [0, 1, 0]);
    close(toUnitSphere(0, 90), [1, 0, 0]);
  });

  it.each([
    ["Pune", 18.5, 73.9],
    ["Reykjavik", 64.1, -21.9],
    ["Sydney", -33.9, 151.2],
    ["Honolulu", 21.3, -157.9],
  ])("turns to face %s", (_name, lat, lon) => {
    const { yaw, pitch } = focusAngles(lat, lon);
    close(rotate(rotationMatrix(yaw, pitch), toUnitSphere(lat, lon)), [0, 0, 1]);
  });

  it("moves the surface the way it is dragged", () => {
    const front = toUnitSphere(0, 0);
    // More yaw carries the front of the globe to the right; more pitch carries it down.
    expect(rotate(rotationMatrix(0.2, 0), front)[0]).toBeGreaterThan(0);
    expect(rotate(rotationMatrix(0, 0.2), front)[1]).toBeLessThan(0);
  });

  it("turns the short way round", () => {
    expect(shortestTurn(0, 0.5)).toBeCloseTo(0.5);
    expect(shortestTurn(3, -3)).toBeCloseTo(2 * Math.PI - 6);
    expect(shortestTurn(-3, 3)).toBeCloseTo(6 - 2 * Math.PI);
    expect(shortestTurn(20 * Math.PI + 0.1, 0)).toBeCloseTo(-0.1);
  });

  it("fits the globe's edge inside any canvas", () => {
    // A point on the visible edge: it is 1/distance in front of the centre.
    const z = 1 / CAMERA_DISTANCE;
    const edge = (Math.sqrt(1 - z * z) * CAMERA_DISTANCE) / (CAMERA_DISTANCE - z);
    const [wide] = projectionScale(800, 400);
    const [, tall] = projectionScale(300, 600);
    expect(edge * projectionScale(500, 500)[0]).toBeCloseTo(FILL);
    expect(edge * wide * 800).toBeCloseTo(FILL * 400);
    expect(edge * tall * 600).toBeCloseTo(FILL * 300);
  });
});
