import * as T from "three/webgpu";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { rooms as exhibitRooms } from "./exhibits";
import type { Theme } from "./i18n";
import outline from "./kharkiv-outline.json";

export type ExhibitHit = { room: number };
type Material = T.MeshStandardMaterial;
const spacing = 8.7;
export const roomX = (i: number) =>
  (i - (exhibitRooms.length - 1) / 2) * spacing;
const paint = (
  color: T.ColorRepresentation,
  roughness = 0.63,
  metalness = 0.12,
) => new T.MeshStandardMaterial({ color, roughness, metalness });
const lightMaterial = (color: string, strength = 0.8) =>
  new T.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: strength,
    roughness: 0.45,
  });
const air = "#0d151d";
const wall = paint("#202a35"),
  floor = paint("#26313a", 0.39, 0.27),
  graphite = paint("#293746"),
  black = paint("#111a20"),
  steel = paint("#586873", 0.34, 0.55);
const white = paint("#cdd8dc"),
  oak = paint("#876e59", 0.76, 0.03);
const blue = paint("#3c6177"),
  cloth = paint("#63898a", 0.9, 0.02),
  glass = paint("#526c9d", 0.16, 0.55);
const neutralGlow = lightMaterial("#96b2c4", 0.3),
  amber = lightMaterial("#d0a66d", 0.65);
const unitBox = new T.BoxGeometry(1, 1, 1);
const unitSphere = new T.SphereGeometry(1, 14, 8);
const tube = new T.CylinderGeometry(1, 1, 1, 10);
type Shape = {
  geometry: T.BufferGeometry;
  material: Material;
  matrix: T.Matrix4;
};
class Build {
  shapes: Shape[] = [];
  readonly group = new T.Group();
  shape(
    geometry: T.BufferGeometry,
    material: Material,
    xyz: number[],
    scale: number[],
    rotation: number[] = [0, 0, 0],
  ) {
    const q = new T.Quaternion().setFromEuler(
      new T.Euler(rotation[0], rotation[1], rotation[2]),
    );
    const matrix = new T.Matrix4().compose(
      new T.Vector3(...xyz),
      q,
      new T.Vector3(...scale),
    );
    this.shapes.push({ geometry, material, matrix });
  }
  box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    m: Material,
    angle = 0,
  ) {
    this.shape(unitBox, m, [x, y, z], [w, h, d], [0, angle, 0]);
  }
  joint(a: number[], b: number[], r: number, m: Material) {
    const va = new T.Vector3(...a),
      vb = new T.Vector3(...b),
      diff = vb.clone().sub(va);
    this.shapes.push({
      geometry: tube,
      material: m,
      matrix: new T.Matrix4().compose(
        va.addScaledVector(diff, 0.5),
        new T.Quaternion().setFromUnitVectors(
          new T.Vector3(0, 1, 0),
          diff.clone().normalize(),
        ),
        new T.Vector3(r, diff.length(), r),
      ),
    });
  }
  ball(
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    rz: number,
    m: Material,
  ) {
    this.shape(unitSphere, m, [x, y, z], [rx, ry, rz]);
  }
  finish() {
    const buckets = new Map<Material, T.BufferGeometry[]>();
    for (const { geometry, material, matrix } of this.shapes) {
      if (!buckets.has(material)) buckets.set(material, []);
      buckets.get(material)!.push(geometry.clone().applyMatrix4(matrix));
    }
    for (const [material, parts] of buckets) {
      const geometry = mergeGeometries(parts)!;
      geometry.computeBoundingSphere();
      const mesh = new T.Mesh(geometry, material);
      this.group.add(mesh);
      parts.forEach((p) => p.dispose());
    }
    for (const { geometry } of this.shapes)
      if (geometry !== unitBox && geometry !== unitSphere && geometry !== tube)
        geometry.dispose();
    this.shapes.length = 0;
    return this.group;
  }
}
function art(
  w: number,
  h: number,
  draw: (c: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d")!);
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
function panel(
  parent: T.Object3D,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  map: T.Texture,
  yaw = 0,
) {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map, side: T.FrontSide, toneMapped: false }),
  );
  mesh.position.set(x, y, z);
  mesh.rotation.y = yaw;
  parent.add(mesh);
  return mesh;
}
function floorDetail(
  b: Build,
  w: number,
  z: number,
  depth: number,
  accent: Material,
) {
  b.box(0, -0.12, z, w, 0.24, depth, floor);
  const first = z - depth / 2,
    last = z + depth / 2;
  for (let x = -Math.floor(w / 2); x < w / 2; x += 1)
    b.box(x, 0.002, z, 0.011, 0.004, depth, black);
  for (let d = Math.ceil(first); d < last; d += 1)
    b.box(0, 0.003, d, w, 0.004, 0.011, black);
  for (const s of [-1, 1])
    b.box(s * (w / 2 - 0.23), 0.011, z, 0.024, 0.014, depth - 0.1, accent);
}
function plinth(b: Build, w: number, d: number, z: number, accent: Material) {
  b.box(0, 0.12, z, w, 0.24, d, graphite);
  b.box(0, 0.021, z, w + 0.06, 0.045, d + 0.06, black);
  b.box(0, 0.102, z + d / 2 + 0.008, w - 0.19, 0.022, 0.018, accent);
  b.box(0, 0.241, z, w - 0.075, 0.035, d - 0.075, steel);
}
function table(
  b: Build,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  top: Material = oak,
) {
  b.box(x, y, z, w, 0.1, d, top);
  for (const a of [-1, 1])
    for (const c of [-1, 1])
      b.box(
        x + a * (w / 2 - 0.16),
        y * 0.5,
        z + c * (d / 2 - 0.135),
        0.057,
        y,
        0.057,
        steel,
      );
}
function chair(b: Build, x: number, z: number, color: Material = cloth) {
  for (const i of [-1, 1])
    for (const j of [-1, 1])
      b.box(x + i * 0.22, 0.43, z + j * 0.21, 0.041, 0.38, 0.041, steel);
  b.box(x, 0.63, z, 0.55, 0.105, 0.53, color);
  b.box(x, 0.96, z + 0.22, 0.55, 0.34, 0.09, color);
  for (const i of [-1, 1])
    b.box(x + i * 0.2, 0.78, z + 0.22, 0.036, 0.32, 0.036, steel);
}
function analytics(b: Build, accent: Material) {
  const z = -8.6;
  const surround = paint("#23352e", 0.58, 0.33);
  const behind = paint("#162821");
  const plexi = paint("#53756a", 0.27, 0.4);
  plinth(b, 6.4, 4.95, -6.42, accent);
  b.box(0.45, 2.7, z, 5.3, 3.5, 0.22, surround);
  b.box(0.45, 2.7, z + 0.125, 4.94, 3.18, 0.085, behind);
  for (let row = 0; row < 4; row++) {
    const y = 1.61 + row * 0.7;
    b.box(0.46, y - 0.31, z + 0.18, 4.54, 0.014, 0.021, plexi);
    for (let col = 0; col < 5; col++) {
      const x = -1.28 + col * 0.87;
      b.box(x, y, z + 0.25, 0.69, 0.46, 0.14, plexi);
      b.box(x - 0.22, y + 0.1, z + 0.33, 0.08, 0.026, 0.017, accent);
      b.box(x + 0.07, y - 0.12, z + 0.329, 0.34, 0.016, 0.018, surround);
    }
  }
  b.box(0.6, 0.58, -5.86, 3.56, 0.64, 1.28, surround);
  b.box(0.6, 0.935, -5.86, 3.7, 0.09, 1.38, steel);
  for (let i = 0; i < 3; i++) {
    const x = -0.64 + i * 1.23;
    b.box(x, 1.025, -5.86, 0.83, 0.105, 0.85, black);
    b.box(x, 1.082, -5.91, 0.72, 0.018, 0.66, plexi);
    b.box(x, 1.102, -5.56, 0.57, 0.011, 0.027, accent);
  }
}
function camp(b: Build, accent: Material) {
  const foliage = [paint("#294034", 0.94, 0.02), paint("#425b46", 0.94, 0.02)];
  const earth = paint("#525743", 0.9, 0.02);
  const fabric = paint("#a59a60", 0.92, 0.01);
  fabric.side = T.DoubleSide;
  const seam = paint("#c7c09b", 0.93, 0.02);
  plinth(b, 6.84, 5.98, -6.7, accent);
  b.box(0, 0.27, -6.7, 6.62, 0.16, 5.76, earth);
  for (const [x, z, size] of [
    [-2.85, -8.81, 1.05],
    [-2.24, -9.02, 0.83],
    [2.7, -9.2, 1.19],
    [2.94, -7.37, 0.88],
    [1.83, -9.26, 0.7],
    [-2.85, -6.76, 0.68],
  ]) {
    b.joint([x, 0.33, z], [x, 2.9 * size + 0.33, z], 0.09 * size, oak);
    for (let j = 0; j < 3; j++) {
      const width = size * (0.84 - j * 0.16);
      b.shape(
        new T.ConeGeometry(1, 1, 8),
        foliage[j % 2],
        [x, 0.55 + size * (1.06 + j * 0.66), z],
        [width, 1.16 * size, width],
      );
    }
  }
  const rear = -8.22,
    front = -5.78,
    tentX = 0.31,
    base = 0.38,
    peak = 2.62,
    w = 1.57;
  b.box(tentX, base, (front + rear) / 2, 3.18, 0.085, 2.5, graphite);
  b.shape(
    new T.BoxGeometry(1, 1, 1),
    fabric,
    [tentX - w / 2, (base + peak) / 2, (rear + front) / 2],
    [Math.hypot(w, peak - base), 0.057, front - rear],
    [0, 0, Math.atan2(peak - base, w)],
  );
  b.shape(
    new T.BoxGeometry(1, 1, 1),
    fabric,
    [tentX + w / 2, (base + peak) / 2, (rear + front) / 2],
    [Math.hypot(w, peak - base), 0.057, front - rear],
    [0, 0, -Math.atan2(peak - base, w)],
  );
  const backFabric = new T.Shape();
  backFabric.moveTo(-w, base);
  backFabric.lineTo(0, peak);
  backFabric.lineTo(w, base);
  backFabric.closePath();
  b.shape(
    new T.ShapeGeometry(backFabric),
    paint("#777347", 0.88),
    [tentX, 0, rear],
    [1, 1, 1],
  );
  b.joint([tentX, peak, rear], [tentX, peak, front + 0.02], 0.032, seam);
  for (const side of [-1, 1]) {
    b.joint([tentX, peak, front], [tentX + side * w, base, front], 0.036, seam);
    b.joint(
      [tentX + side * w * 0.74, 0.96, front],
      [tentX + side * 2.08, base, front + 0.61],
      0.012,
      seam,
    );
    b.box(tentX + side * 2.08, 0.4, front + 0.61, 0.046, 0.19, 0.046, steel);
  }
  b.box(tentX, 0.445, -6.97, 1.2, 0.055, 1.46, black);
  b.box(tentX + 0.15, 0.49, -7.13, 0.71, 0.095, 1.18, cloth);
  b.box(tentX + 0.15, 0.56, -7.48, 0.57, 0.115, 0.34, seam, -0.06);
  for (const [x, z] of [
    [-1.65, -4.94],
    [1.9, -4.73],
  ]) {
    b.joint([x - 0.52, 0.58, z], [x + 0.52, 0.58, z], 0.21, oak);
    b.joint([x - 0.53, 0.58, z], [x - 0.495, 0.58, z], 0.164, seam);
  }
  b.joint([0.43, 0.36, -4.32], [0.43, 0.68, -4.32], 0.13, steel);
  b.joint([0.43, 0.58, -4.32], [0.43, 0.74, -4.32], 0.075, amber);
}
function geography(b: Build, accent: Material) {
  plinth(b, 6.18, 4.7, -6.45, accent);
  b.box(-0.15, 2.52, -8.63, 4.75, 3.32, 0.12, black);
  const board = art(1040, 710, (c) => {
    c.fillStyle = "#17252d";
    c.fillRect(0, 0, 1040, 710);
    c.strokeStyle = "#3a4b53";
    c.lineWidth = 1;
    for (let x = 24; x < 1030; x += 29) {
      c.beginPath();
      c.moveTo(x, 105);
      c.lineTo(x, 650);
      c.stroke();
    }
    for (let y = 105; y < 670; y += 29) {
      c.beginPath();
      c.moveTo(24, y);
      c.lineTo(1015, y);
      c.stroke();
    }
  });
  panel(b.group, -0.15, 2.52, -8.56, 4.57, 3.1, board);
  const path = new T.Shape();
  outline.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
  path.closePath();
  b.shape(
    new T.ExtrudeGeometry(path, { depth: 0.18, bevelEnabled: false }),
    paint("#436c72", 0.44, 0.37),
    [-0.13, 2.33, -8.46],
    [1.1, 0.73, 1],
  );
  for (let i = 0; i < outline.length; i++) {
    const point = ([x, y]: number[]) => [
      -0.13 + x * 1.1,
      2.33 + y * 0.73,
      -8.272,
    ];
    b.joint(
      point(outline[i]),
      point(outline[(i + 1) % outline.length]),
      0.007,
      accent,
    );
  }
  b.box(0, 0.83, -5.78, 3.55, 1.11, 1.27, graphite);
  b.box(0, 1.4, -5.78, 3.7, 0.11, 1.42, steel);
  b.box(0, 1.47, -5.8, 3.42, 0.042, 1.16, black);
  for (let i = 0; i < 17; i++)
    b.box(-1.5 + i * 0.19, 1.493, -5.77, 0.006, 0.006, 1.03, neutralGlow);
  for (let i = 0; i < 6; i++)
    b.box(0, 1.493, -6.27 + i * 0.18, 3.05, 0.006, 0.006, neutralGlow);
  for (const x of [-1.01, 1.01]) {
    b.box(x, 1.77, -6.12, 1.42, 0.67, 0.105, black, x * -0.12);
    for (let i = 0; i < 5; i++) {
      const height = [0.13, 0.3, 0.22, 0.42, 0.34][i];
      b.box(
        x - 0.45 + i * 0.225,
        1.53 + height / 2,
        -6.01,
        0.105,
        height,
        0.04,
        accent,
      );
    }
  }
  b.box(0, 0.94, -5.132, 3.22, 0.018, 0.016, accent);
}
function tripod(
  b: Build,
  x: number,
  z: number,
  top: number,
  m: Material = steel,
) {
  b.joint([x, 0.28, z], [x, top, z], 0.026, m);
  for (let i = 0; i < 3; i++) {
    const theta = 0.5 + (i * 2 * Math.PI) / 3;
    b.joint(
      [x, top - 0.33, z],
      [x + Math.sin(theta) * 0.43, 0.3, z + Math.cos(theta) * 0.43],
      0.027,
      m,
    );
  }
}
function studio(b: Build, accent: Material) {
  plinth(b, 6.1, 5.2, -6.45, accent);
  b.box(0, 2.17, -8.71, 4.66, 3.51, 0.08, black);
  for (let i = 0; i < 27; i++)
    b.box(
      -2.2 + i * 0.169,
      2.17,
      -8.61,
      0.077,
      3.34,
      0.18,
      i % 5 === 0 ? blue : graphite,
    );
  b.box(0, 3.62, -8.505, 4.34, 0.025, 0.044, accent);
  table(b, 0.13, 1.19, -7.54, 2.95, 0.94);
  for (const x of [-0.73, 1.0]) {
    chair(b, x, -8.18, blue);
    b.joint([x + 0.37, 1.24, -7.52], [x + 0.35, 1.79, -7.5], 0.025, black);
    b.joint([x + 0.35, 1.79, -7.5], [x - 0.2, 1.66, -7.59], 0.023, steel);
    b.joint([x - 0.23, 1.66, -7.6], [x - 0.5, 1.65, -7.64], 0.068, black);
  }
  for (const x of [-2.18, 2.23]) {
    tripod(b, x, -6.42, 2.87);
    b.box(x, 2.81, -6.43, 0.7, 0.8, 0.2, black, x < 0 ? 0.48 : -0.48);
    b.box(
      x + (x < 0 ? 0.067 : -0.067),
      2.82,
      -6.31,
      0.59,
      0.68,
      0.035,
      neutralGlow,
      x < 0 ? 0.48 : -0.48,
    );
    b.joint([x, 2.68, -6.4], [x, 2.79, -6.23], 0.045, steel);
  }
  b.box(0.08, 1.273, -7.46, 0.55, 0.11, 0.34, black);
  for (const row of [0, 1])
    for (let column = 0; column < 4; column++) {
      b.box(
        -0.074 + 0.1 * column,
        1.334,
        -7.49 + 0.082 * row,
        0.059,
        0.017,
        0.052,
        row ? accent : blue,
      );
    }
  for (const x of [-2.68, 2.68]) {
    b.box(x, 2.21, -8.54, 0.37, 2.38, 0.09, cloth);
    b.box(x - 0.12, 2.21, -8.485, 0.023, 2.25, 0.035, accent);
  }
  for (const [x, z, h] of [
    [-1.13, -4.77, 1.85],
    [1.9, -5.2, 1.69],
  ]) {
    tripod(b, x, z, h);
    b.box(x, h, z, 0.39, 0.28, 0.36, black);
    b.box(x - 0.01, h + 0.18, z, 0.19, 0.075, 0.23, graphite);
    b.joint([x, h, z - 0.43], [x, h, z - 0.12], 0.144, black);
    b.ball(x, h, z - 0.439, 0.1, 0.1, 0.025, glass);
    b.box(x, h + 0.009, z + 0.183, 0.25, 0.15, 0.018, accent);
  }
}
function virtualReality(b: Build, accent: Material) {
  plinth(b, 6.16, 5.6, -6.64, accent);
  const violet = paint("#322d4c", 0.51, 0.31);
  const violetGlow = lightMaterial("#a9a4fa", 0.72);
  const z = -8.8;
  b.box(0, 2.64, z, 5.28, 3.03, 0.18, black);
  const screen = art(960, 540, (c) => {
    const sky = c.createLinearGradient(0, 30, 0, 325);
    sky.addColorStop(0, "#16172e");
    sky.addColorStop(1, "#485686");
    c.fillStyle = sky;
    c.fillRect(0, 0, 960, 540);
    c.fillStyle = "#a2b0ff";
    c.beginPath();
    c.arc(710, 154, 57, 0, Math.PI * 2);
    c.fill();
    const polygon = (color: string, points: number[][]) => {
      c.fillStyle = color;
      c.beginPath();
      points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.closePath();
      c.fill();
    };
    polygon("#3c486d", [
      [0, 250],
      [155, 176],
      [295, 302],
      [504, 190],
      [644, 269],
      [819, 215],
      [960, 276],
      [960, 540],
      [0, 540],
    ]);
    polygon("#212f44", [
      [0, 306],
      [207, 234],
      [372, 311],
      [541, 262],
      [713, 315],
      [898, 259],
      [960, 303],
      [960, 540],
      [0, 540],
    ]);
    polygon("#526383", [
      [273, 540],
      [533, 345],
      [601, 314],
      [617, 314],
      [583, 353],
      [544, 540],
    ]);
    c.strokeStyle = "#8eb8ee";
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(273, 540);
    c.lineTo(533, 345);
    c.lineTo(601, 314);
    c.moveTo(544, 540);
    c.lineTo(583, 353);
    c.lineTo(617, 314);
    c.stroke();
    for (const [x, y, size] of [
      [116, 481, 119],
      [206, 400, 83],
      [352, 353, 48],
      [386, 389, 61],
      [909, 502, 134],
      [775, 421, 88],
      [708, 355, 43],
      [671, 362, 53],
    ]) {
      polygon("#121e32", [
        [x - 4, y],
        [x - 4, y - size * 0.47],
        [x + 4, y - size * 0.47],
        [x + 4, y],
      ]);
      for (let j = 0; j < 3; j++) {
        const py = y - size * (0.29 + j * 0.23);
        const width = size * (0.33 - j * 0.06);
        polygon(j % 2 ? "#3c5572" : "#304664", [
          [x - width, py],
          [x, py - size * 0.53],
          [x + width, py],
        ]);
      }
    }
  });
  panel(b.group, 0, 2.64, z + 0.105, 5.08, 2.84, screen);
  for (const x of [-3.34, 3.34]) {
    b.box(x, 2.68, z + 0.2, 0.36, 2.97, 0.26, violet);
    b.box(x, 2.68, z + 0.335, 0.038, 2.56, 0.042, violetGlow);
  }
  for (let i = 0; i < 6; i++) {
    const d = 0.49 * i;
    b.box(0, 0.273, -7.8 + d, 4.86, 0.012, 0.014, violet);
    b.box(-2.45 + d, 0.273, -6.58, 0.014, 0.012, 2.45, violet);
    b.box(2.45 - d, 0.273, -6.58, 0.014, 0.012, 2.45, violet);
  }
  b.box(0, 0.8, -5.42, 2.28, 1.08, 1.21, graphite);
  b.box(0, 1.38, -5.42, 2.37, 0.1, 1.32, steel);
  b.box(0, 1.18, -4.8, 1.87, 0.032, 0.028, accent);
  b.ball(0, 1.79, -5.51, 0.68, 0.27, 0.43, white);
  b.ball(0, 1.79, -5.22, 0.65, 0.23, 0.29, black);
  b.ball(0, 1.79, -5.04, 0.58, 0.19, 0.11, glass);
  b.shape(
    new T.TorusGeometry(1, 0.09, 12, 30),
    black,
    [0, 1.79, -5.71],
    [0.62, 0.46, 0.61],
    [Math.PI / 2, 0, 0],
  );
  for (const side of [-1, 1]) {
    b.joint(
      [side * 0.91, 1.47, -5.23],
      [side * 0.98, 1.71, -5.51],
      0.09,
      white,
    );
    b.shape(
      new T.TorusGeometry(1, 0.16, 10, 22),
      white,
      [side * 0.97, 1.75, -5.52],
      [0.17, 0.19, 0.17],
      [0.72, side * -0.12, 0],
    );
    b.ball(side * 0.97, 1.7, -5.46, 0.09, 0.047, 0.1, black);
  }
}
function safetyClassroom(b: Build, accent: Material) {
  plinth(b, 6.3, 5.2, -6.45, accent);
  const board = paint("#355477", 0.58, 0.18);
  b.box(0.15, 2.7, -8.71, 4.8, 2.45, 0.16, graphite);
  b.box(0.15, 2.7, -8.61, 4.55, 2.19, 0.052, board);
  b.box(0.15, 1.46, -8.58, 4.8, 0.045, 0.18, steel);
  // An equipment classroom, with unlabeled teaching aids and storage.
  for (const x of [-1.53, 1.5]) {
    table(b, x, 1.05, -6.65, 1.85, 0.88, white);
    for (const side of [-0.45, 0.45]) chair(b, x + side, -5.72, blue);
    b.box(x + 0.38, 1.12, -6.67, 0.38, 0.05, 0.5, blue);
    b.box(x - 0.44, 1.13, -6.68, 0.25, 0.08, 0.3, cloth);
  }
  table(b, 0.1, 1.12, -7.8, 1.45, 0.55, white);
  b.box(0.1, 1.25, -7.8, 0.46, 0.16, 0.3, graphite);
  b.ball(0.1, 1.25, -7.625, 0.065, 0.065, 0.025, glass);
  b.box(2.76, 1.24, -7.9, 0.56, 1.92, 1.2, graphite);
  for (let i = 0; i < 3; i++) {
    b.box(2.76, 0.47 + i * 0.53, -7.9, 0.58, 0.06, 1.22, white);
    b.box(2.76, 0.7 + i * 0.53, -7.9, 0.45, 0.35, 0.75, i % 2 ? cloth : blue);
  }
}
export function makeWorld() {
  const scene = new T.Scene();
  scene.background = new T.Color(air);
  scene.fog = new T.FogExp2(air, 0.014);
  const ambient = new T.HemisphereLight("#dceaff", "#435057", 1.67);
  const key = new T.DirectionalLight("#d0ebff", 1.65);
  key.position.set(-7, 13, 10);
  const back = new T.DirectionalLight("#c6d4f2", 0.83);
  back.position.set(9, 8, -14);
  scene.add(ambient, key, back);
  const foyer = new Build();
  const width = exhibitRooms.length * spacing + 1.3;
  floorDetail(foyer, width, 36, 72, neutralGlow);
  foyer.box(0, 5.07, 12.4, width, 0.23, 26, wall);
  for (const side of [-1, 1])
    foyer.box((side * width) / 2, 2.5, 13, 0.48, 5, 27, wall);
  foyer.box(0, 4.59, 0.08, width, 0.9, 0.56, wall);
  for (let i = 0; i <= exhibitRooms.length; i++)
    foyer.box(
      (i - exhibitRooms.length / 2) * spacing,
      2.41,
      0.06,
      1.15,
      4.85,
      0.72,
      wall,
    );
  for (let i = 0; i < 10; i++)
    foyer.box(0, 4.93, 2.25 + i * 2.25, width, 0.1, 0.075, graphite);
  foyer.box(0, 4.85, 3.4, width - 1.5, 0.04, 0.052, neutralGlow);
  foyer.box(0, 0.012, 3.1, width - 1.5, 0.015, 0.046, neutralGlow);
  const shadow = art(128, 128, (c) => {
    const glow = c.createRadialGradient(64, 64, 6, 64, 64, 63);
    glow.addColorStop(0, "#05090cc8");
    glow.addColorStop(0.26, "#05090ca3");
    glow.addColorStop(0.7, "#05090c40");
    glow.addColorStop(1, "#05090c00");
    c.fillStyle = glow;
    c.fillRect(0, 0, 128, 128);
  });
  const shade = (
    g: T.Object3D,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
  ) => {
    const mesh = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({
        map: shadow,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    );
    mesh.rotateX(-Math.PI / 2);
    mesh.position.set(x, y, z);
    g.add(mesh);
  };
  const hits: T.Mesh[] = [];
  const rooms = exhibitRooms.map((ex, i) => {
    const x = roomX(i),
      accent = lightMaterial(ex.color, 0.77);
    for (const a of [-3.5, 3.5]) {
      foyer.box(x + a, 1.94, 0.16, 0.36, 3.88, 0.68, graphite);
      foyer.box(x + a, 1.94, 0.532, 0.037, 3.8, 0.035, accent);
      foyer.box(x + a, 1.94, 0.548, 0.071, 0.62, 0.025, accent);
    }
    foyer.box(x, 3.94, 0.16, 7.37, 0.64, 0.68, graphite);
    foyer.box(x, 3.626, 0.54, 6.95, 0.034, 0.035, accent);
    foyer.box(x, 0.042, 0.68, 7.05, 0.079, 1.18, black);
    foyer.box(x, 0.085, 1.27, 6.82, 0.017, 0.031, accent);
    const hit = new T.Mesh(
      new T.PlaneGeometry(6.92, 4.24),
      new T.MeshBasicMaterial({ visible: false, side: T.DoubleSide }),
    );
    hit.position.set(x, 2.15, 0.565);
    hit.userData.hit = { room: i };
    foyer.group.add(hit);
    hits.push(hit);
    const b = new Build();
    floorDetail(b, 8.58, -5.38, 10.79, accent);
    b.box(0, 2.52, -10.81, 8.64, 5.05, 0.33, wall);
    b.box(-4.27, 2.55, -5.46, 0.18, 5.15, 10.99, wall);
    b.box(4.27, 2.55, -5.46, 0.18, 5.15, 10.99, wall);
    b.box(0, 5.06, -5.43, 8.72, 0.17, 10.88, wall);
    for (const side of [-1, 1]) {
      b.box(side * 4.15, 4.44, -5.39, 0.052, 0.046, 10.74, accent);
      b.box(side * 3.16, 4.92, -5.39, 0.074, 0.06, 10.75, neutralGlow);
      b.box(side * 4.16, 0.2, -5.38, 0.035, 0.039, 10.68, neutralGlow);
    }
    for (let j = 0; j < 10; j++) {
      b.box(-4.168, 2.54, -0.35 - j * 1.04, 0.075, 5.06, 0.055, graphite);
      b.box(4.168, 2.54, -0.35 - j * 1.04, 0.075, 5.06, 0.055, graphite);
    }
    b.box(0, 4.48, -10.58, 7.94, 0.034, 0.043, accent);
    const interiors = {
      results: analytics,
      camp,
      map: geography,
      safety: safetyClassroom,
      studio,
      vr: virtualReality,
    };
    interiors[ex.id](b, accent);
    shade(b.group, 0, 0.013, -6.48, 8.0, 6.8);
    shade(b.group, 0, 0.26, -6.75, 5.6, 4.3);
    if (ex.id !== "map") {
      b.box(4.11, 2.45, -3.02, 0.105, 2.82, 5.95, black);
      b.box(4.04, 2.45, -3.02, 0.04, 2.59, 5.71, graphite);
      for (const y of [1.11, 3.78])
        b.box(3.995, y, -3.02, 0.041, 0.029, 5.76, accent);
    }
    const group = b.finish();
    group.position.x = x;
    scene.add(group);
    return { group, accent };
  });
  scene.add(foyer.finish());
  function dispose() {
    for (const { accent } of rooms) accent.dispose();
    shadow.dispose();
    scene.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.geometry.dispose();
        if (o.material instanceof T.MeshBasicMaterial) {
          o.material.map?.dispose();
          o.material.dispose();
        }
      }
    });
  }
  const originalColors = new Map<Material, T.Color>();
  scene.traverse((object) => {
    if (
      object instanceof T.Mesh &&
      object.material instanceof T.MeshStandardMaterial
    )
      originalColors.set(object.material, object.material.color.clone());
  });
  const lightColors = new Map<Material, string>([
    [wall, "#f0f5fa"],
    [floor, "#dce6ef"],
    [graphite, "#9fb5ca"],
    [steel, "#738da7"],
    [black, "#253b55"],
    [white, "#f8fbff"],
    [oak, "#bec5cc"],
    [blue, "#3e83b8"],
    [cloth, "#83acba"],
  ]);
  const darkColors = new Map<Material, string>([
    [wall, "#202a35"],
    [floor, "#26313a"],
    [graphite, "#293746"],
    [steel, "#586873"],
    [black, "#111a20"],
    [white, "#cdd8dc"],
    [oak, "#876e59"],
    [blue, "#3c6177"],
    [cloth, "#63898a"],
  ]);
  function setTheme(theme: Theme) {
    const light = theme === "light";
    scene.background = new T.Color(light ? "#f6f9fc" : air);
    scene.fog = new T.FogExp2(light ? "#f6f9fc" : air, light ? 0.009 : 0.014);
    for (const [material, color] of originalColors) {
      material.color.copy(color);
      if (darkColors.has(material))
        material.color.set(darkColors.get(material)!);
      if (lightColors.has(material) && light)
        material.color.set(lightColors.get(material)!);
    }
    rooms.forEach(({ accent }, i) => {
      const color = light
        ? ["#1482a4", "#ac7623", "#168ca8", "#477dd6", "#8160c5", "#c66687"][i]
        : exhibitRooms[i].color;
      accent.color.set(color);
      accent.emissive.set(color);
      accent.emissiveIntensity = light ? 0.23 : 0.77;
    });
    ambient.intensity = light ? 2.15 : 1.67;
    scene.userData.invalidate = true;
  }
  return { scene, rooms, hits, dispose, setTheme };
}
