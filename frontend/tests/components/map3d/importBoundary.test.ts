import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const SRC = path.resolve(import.meta.dirname, "../../../src");
const THREE_IMPORT = /from\s+["'](three|three\/[^"']+|@react-three\/[^"']+)["']/;
const MAP3D_STATIC_IMPORT = /^import\s[^;]*from\s+["'][^"']*map3d\/BuildingScene["']/m;

function filesUnder(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = path.join(dir, entry);
    return statSync(full).isDirectory() ? filesUnder(full) : /\.tsx?$/.test(entry) ? [full] : [];
  });
}

/** ARCHITECTURE.md §3.2: nothing on the 2D path imports Three.js; map3d loads lazily. */
describe("map import boundaries", () => {
  it("keeps Three.js out of everything except map3d/BuildingScene", () => {
    const offenders = filesUnder(SRC).filter(
      (file) =>
        !file.endsWith(path.join("map3d", "BuildingScene.tsx")) &&
        THREE_IMPORT.test(readFileSync(file, "utf8")),
    );
    expect(offenders).toEqual([]);
  });

  it("only imports BuildingScene's types statically", () => {
    const offenders = filesUnder(SRC).filter((file) => {
      const source = readFileSync(file, "utf8");
      return MAP3D_STATIC_IMPORT.test(source.replace(/^import type .*$/gm, ""));
    });
    expect(offenders).toEqual([]);
  });

  it("never calls the API from map or algorithm components", () => {
    const dirs = ["components/map2d", "components/map3d", "components/algorithms", "lib/map"];
    const offenders = dirs
      .flatMap((dir) => filesUnder(path.join(SRC, dir)))
      .filter((file) => /lib\/api|fetch\(/.test(readFileSync(file, "utf8")));
    expect(offenders).toEqual([]);
  });
});
