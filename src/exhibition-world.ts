import * as T from "three/webgpu";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { rooms as exhibitRooms, gallerySlots } from "./exhibits";
import outline from "./kharkiv-outline.json";
import type { Photo } from "./report";

export type ExhibitHit = { month: number } | { photo: number };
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
  oak = paint("#b89066", 0.76, 0.03),
  paper = paint("#ccd6cd", 0.82, 0.02);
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
function sign(i: number) {
  const ex = exhibitRooms[i];
  return art(560, 144, (c) => {
    c.fillStyle = "#15212a";
    c.fillRect(0, 0, 560, 144);
    c.fillStyle = ex.color;
    c.fillRect(20, 32, 4, 80);
    c.font = "600 51px Arial";
    if (ex.code) c.fillText(ex.code, 40, 89);
    c.fillStyle = "#edf6fa";
    c.font = "600 44px Arial";
    c.fillText(ex.title, ex.code ? 136 : 45, 65, ex.code ? 395 : 478);
    c.fillStyle = "#a3b3c0";
    c.font = "26px Arial";
    if (ex.theme !== ex.title)
      c.fillText(ex.theme, ex.code ? 138 : 45, 109, ex.code ? 392 : 478);
  });
}
function frameArt(color: string, index: number) {
  return art(544, 360, (c) => {
    c.fillStyle = "#16222c";
    c.fillRect(0, 0, 544, 360);
    c.strokeStyle = "#344857";
    c.lineWidth = 2;
    c.setLineDash([8, 9]);
    c.strokeRect(19, 19, 506, 322);
    c.setLineDash([]);
    c.strokeStyle = color;
    c.lineWidth = 2;
    c.strokeRect(250, 127, 44, 32);
    c.beginPath();
    c.moveTo(252, 154);
    c.lineTo(263, 144);
    c.lineTo(270, 150);
    c.lineTo(280, 138);
    c.lineTo(292, 153);
    c.stroke();
    c.textAlign = "center";
    c.fillStyle = "#e1e8ee";
    c.font = "600 25px Arial";
    c.fillText("Місце для фото", 272, 211);
    c.fillStyle = color;
    c.font = "17px monospace";
    c.fillText("0" + (index + 1), 272, 242);
  });
}
function safetyScreen() {
  return art(960, 530, (c) => {
    c.fillStyle = "#18282c";
    c.fillRect(0, 0, 960, 530);
    c.fillStyle = "#7bebc8";
    c.fillRect(52, 62, 40, 5);
    c.font = "600 28px Arial";
    c.fillText("ІНФОРМУВАННЯ ПРО МІННУ НЕБЕЗПЕКУ", 111, 75);
    c.fillStyle = "#eef8f6";
    c.font = "bold 80px Arial";
    c.fillText("Безпечна", 52, 186);
    c.fillText("поведінка", 52, 269);
    c.font = "35px Arial";
    ["Не наближайся", "Не торкайся", "Повідом 101"].forEach((s, i) => {
      c.fillStyle = "#7bebc8";
      c.fillRect(59, 329 + i * 55, 8, 8);
      c.fillStyle = "#d9e8e5";
      c.fillText(s, 84, 341 + i * 55);
    });
    c.strokeStyle = "#f4d48c";
    c.lineJoin = "round";
    c.lineWidth = 11;
    c.beginPath();
    c.moveTo(729, 168);
    c.lineTo(851, 383);
    c.lineTo(608, 383);
    c.closePath();
    c.stroke();
    c.fillStyle = "#f4d48c";
    c.font = "bold 131px Arial";
    c.textAlign = "center";
    c.fillText("!", 729, 358);
  });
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
function sheets(
  b: Build,
  x: number,
  y: number,
  z: number,
  m: Material,
  w = 0.25,
  d = 0.33,
) {
  for (let i = 0; i < 4; i++)
    b.box(
      x + 0.021 * i,
      y + i * 0.012,
      z - 0.018 * i,
      w,
      0.009,
      d,
      i === 3 ? m : paper,
      0.05 * i,
    );
}
function classroom(b: Build, accent: Material) {
  plinth(b, 5.9, 4.85, -6.35, accent);
  b.box(0.15, 2.55, -8.63, 4.55, 2.55, 0.14, black);
  panel(b.group, 0.15, 2.55, -8.545, 4.36, 2.4, safetyScreen());
  b.box(0.15, 1.32, -8.56, 4.46, 0.037, 0.05, accent);
  for (const x of [-1.35, 1.65]) b.box(x, 0.81, -8.67, 0.11, 1.18, 0.16, steel);
  for (const x of [-1.52, 1.45]) {
    table(b, x, 0.95, -6.19, 1.85, 0.73);
    sheets(b, x + 0.38, 1.006, -6.23, cloth);
    sheets(b, x - 0.4, 1.006, -6.23, paper);
    for (const t of [-0.43, 0.43]) chair(b, x + t, -5.45);
  }
  table(b, 0.1, 1.1, -7.63, 1.55, 0.56, black);
  b.box(0.28, 1.23, -7.63, 0.44, 0.15, 0.3, white);
  b.ball(0.28, 1.24, -7.8, 0.07, 0.065, 0.05, glass);
}
function outreach(b: Build, accent: Material) {
  plinth(b, 6.12, 4.95, -6.56, accent);
  const x = 2.1,
    d = 1.35,
    z = -7.28;
  for (const a of [-x, x])
    for (const s of [-d, d]) {
      b.box(a, 1.6, z + s, 0.075, 2.65, 0.075, steel);
      b.box(a, 0.265, z + s, 0.29, 0.055, 0.22, steel);
    }
  const canopy = new T.BufferGeometry(),
    vertices = [
      -x,
      2.92,
      z - d,
      x,
      2.92,
      z - d,
      x,
      2.92,
      z + d,
      -x,
      2.92,
      z + d,
      0,
      3.78,
      z,
    ];
  canopy.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  canopy.setAttribute(
    "uv",
    new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1, 0.5, 0.5], 2),
  );
  canopy.setIndex([0, 4, 1, 1, 4, 2, 2, 4, 3, 3, 4, 0]);
  canopy.computeVertexNormals();
  const textile = paint("#47779a", 0.91, 0.02);
  textile.side = T.DoubleSide;
  b.shape(canopy, textile, [0, 0, 0], [1, 1, 1]);
  for (const side of [-1, 1]) {
    b.box(0, 2.79, z + side * d, 4.25, 0.28, 0.058, blue);
    b.box(side * x, 2.79, z, 0.058, 0.28, 2.72, blue);
  }
  const banner = art(960, 115, (c) => {
    c.fillStyle = "#213c51";
    c.fillRect(0, 0, 960, 115);
    c.fillStyle = "#f1f6f8";
    c.font = "700 50px Arial";
    c.textAlign = "center";
    c.fillText("ІНФОРМАЦІЙНИЙ СТЕНД", 480, 75);
  });
  panel(b.group, 0, 2.79, z + d + 0.033, 4.15, 0.44, banner);
  table(b, 0.5, 1.12, -6.53, 2.28, 1.03);
  for (const x of [-0.27, 0.32, 0.9, 1.34])
    sheets(b, x, 1.175, -6.45, x > 0.5 ? blue : paper);
  b.box(-1.43, 1.35, -5.22, 0.75, 1.96, 0.085, black);
  const banner2 = art(256, 635, (c) => {
    c.fillStyle = "#1f3445";
    c.fillRect(0, 0, 256, 635);
    c.fillStyle = "#9bc6ff";
    c.fillRect(27, 39, 202, 6);
    c.fillStyle = "#f2f8fa";
    c.font = "bold 29px Arial";
    ["МІННА", "НЕБЕЗПЕКА"].forEach((s, i) => c.fillText(s, 29, 113 + i * 39));
    c.strokeStyle = "#f6d282";
    c.lineWidth = 10;
    c.beginPath();
    c.moveTo(128, 229);
    c.lineTo(202, 368);
    c.lineTo(54, 368);
    c.closePath();
    c.stroke();
    c.font = "bold 76px Arial";
    c.fillText("!", 116, 344);
    c.font = "20px Arial";
    ["Пам’ятка з", "безпечної поведінки"].forEach((s, i) =>
      c.fillText(s, 29, 478 + i * 36),
    );
  });
  panel(b.group, -1.43, 1.35, -5.173, 0.69, 1.86, banner2);
  for (const x of [-0.15, 1.25]) chair(b, x, -5.33, blue);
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
    c.fillStyle = "#f0dbac";
    c.font = "bold 34px Arial";
    c.fillText("ХАРКІВСЬКА ОБЛАСТЬ", 40, 70);
    c.fillStyle = "#98adb7";
    c.font = "22px Arial";
    c.fillText("Географічний контур", 40, 680);
  });
  panel(b.group, -0.15, 2.52, -8.56, 4.57, 3.1, board);
  const path = new T.Shape();
  outline.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
  path.closePath();
  b.shape(
    new T.ExtrudeGeometry(path, { depth: 0.18, bevelEnabled: false }),
    paint("#756749", 0.51, 0.25),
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
function publications(b: Build, accent: Material) {
  plinth(b, 6.18, 4.7, -6.45, accent);
  const tex = art(960, 530, (c) => {
    c.fillStyle = "#292139";
    c.fillRect(0, 0, 960, 530);
    c.fillStyle = "#d1b8ff";
    c.font = "bold 46px Arial";
    c.fillText("НАВЧАЛЬНІ КОМІКСИ", 62, 90);
    for (let i = 0; i < 3; i++) {
      const x = 62 + i * 290;
      c.fillStyle = ["#46556a", "#5e537b", "#64766b"][i];
      c.fillRect(x, 130, 250, 305);
      c.fillStyle = "#ddd9ea";
      c.fillRect(x + 24, 160, 202, 78);
      c.fillRect(x + 24, 252, 96, 153);
      c.fillRect(x + 130, 252, 97, 153);
      c.fillStyle = "#292139";
      c.font = "600 24px Arial";
      c.fillText(["Історії", "Діалоги", "Рішення"][i], x + 35, 205);
    }
  });
  b.box(0, 2.46, -8.38, 4.95, 2.84, 0.17, black);
  panel(b.group, 0, 2.46, -8.288, 4.8, 2.66, tex);
  table(b, 0, 1.16, -5.98, 3.36, 1.12);
  for (let i = 0; i < 6; i++)
    sheets(
      b,
      -1.17 + i * 0.48,
      1.215,
      -5.94,
      i % 2 === 0 ? blue : cloth,
      0.39,
      0.51,
    );
  for (const x of [-1.24, 0, 1.24]) chair(b, x, -4.98, blue);
}
function setup(b: Build, accent: Material) {
  plinth(b, 6.1, 5.2, -6.45, accent);
  table(b, 0.13, 1.19, -7.54, 2.95, 0.94);
  for (const [x, z, h] of [
    [-1.33, -5.19, 1.82],
    [1.42, -6.52, 2.15],
    [2.12, -5.1, 1.67],
  ]) {
    tripod(b, x, z, h);
    b.box(x, h, z, 0.42, 0.24, 0.35, black);
    b.ball(x, h, z + 0.18, 0.11, 0.11, 0.07, glass);
  }
  for (const [x, z] of [
    [-1.8, -6.08],
    [0.83, -5.36],
    [1.44, -5.86],
  ]) {
    b.box(x, 0.56, z, 0.72, 0.58, 0.51, blue);
    b.box(x, 0.8, z, 0.742, 0.073, 0.53, steel);
    b.box(x, 0.64, z + 0.26, 0.18, 0.07, 0.034, black);
  }
  b.box(0.1, 3, -8.51, 4.83, 1.21, 0.16, black);
  panel(
    b.group,
    0.1,
    3,
    -8.424,
    4.7,
    1.12,
    art(960, 228, (c) => {
      c.fillStyle = "#24352f";
      c.fillRect(0, 0, 960, 228);
      c.fillStyle = "#dcf2ad";
      c.font = "bold 66px Arial";
      c.textAlign = "center";
      c.font = "bold 47px Arial";
      c.fillText("ЦИФРОВИЙ ОСВІТНІЙ ПРОСТІР", 480, 136);
    }),
  );
}
function virtualReality(b: Build, accent: Material, scene: T.Scene) {
  plinth(b, 6.1, 5.16, -6.4, accent);
  b.box(0.14, 2.57, -8.5, 4.84, 2.86, 0.14, black);
  const placeholder = art(960, 540, (c) => {
    c.fillStyle = "#272536";
    c.fillRect(0, 0, 960, 540);
    c.fillStyle = "#ffd4c3";
    c.font = "bold 66px Arial";
    c.textAlign = "center";
    c.fillText("ВІРТУАЛЬНИЙ МАРШРУТ", 480, 265);
  });
  const screen = panel(b.group, 0.14, 2.57, -8.426, 4.69, 2.64, placeholder);
  new T.TextureLoader()
    .loadAsync("./assets/exhibition/vr-route.webp")
    .then((texture) => {
      if (screen.userData.disposed) {
        texture.dispose();
        return;
      }
      placeholder.dispose();
      texture.colorSpace = T.SRGBColorSpace;
      screen.material.map = texture;
      screen.material.needsUpdate = true;
      scene.userData.invalidate = true;
    })
    .catch(() => {});
  b.box(0, 0.87, -5.46, 1.85, 1.23, 1.16, graphite);
  b.box(0, 1.5, -5.46, 1.93, 0.09, 1.24, steel);
  b.ball(0, 1.85, -5.51, 0.73, 0.3, 0.43, white);
  b.ball(0, 1.85, -5.24, 0.68, 0.23, 0.29, black);
  b.ball(0, 1.85, -5.06, 0.58, 0.18, 0.11, glass);
  b.box(0, 1.92, -5.88, 1.08, 0.08, 0.72, black);
  for (const side of [-1, 1]) {
    b.joint(
      [side * 1.02, 1.54, -5.3],
      [side * 1.09, 1.91, -5.58],
      0.105,
      white,
    );
    b.ball(side * 1.1, 1.92, -5.59, 0.16, 0.1, 0.13, black);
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
    const plaque = panel(foyer.group, x, 3.98, 0.512, 3.56, 0.915, sign(i));
    const hit = new T.Mesh(
      new T.PlaneGeometry(6.92, 4.24),
      new T.MeshBasicMaterial({ visible: false, side: T.DoubleSide }),
    );
    hit.position.set(x, 2.15, 0.565);
    hit.userData.hit = { month: i };
    foyer.group.add(hit);
    hits.push(hit);
    plaque.userData.hit = { month: i };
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
    [
      classroom,
      outreach,
      classroom,
      publications,
      setup,
      geography,
      studio,
      virtualReality,
    ][i](b, accent, scene);
    shade(b.group, 0, 0.013, -6.48, 8.0, 6.8);
    shade(
      b.group,
      0,
      0.26,
      i === 0 ? -6.3 : i === 1 ? -6.5 : i === 2 ? -5.8 : -7.42,
      5.6,
      3.6,
    );
    if (i === 6) {
      shade(b.group, -1.12, 0.262, -4.78, 1.9, 1.42);
      shade(b.group, 1.9, 0.262, -5.3, 1.9, 1.42);
    }
    const frames = Array.from({ length: gallerySlots }, (_, n) => {
      const z = -1.29 - 1.55 * n;
      b.box(4.13, 2.35, z, 0.115, 1.18, 1.48, black);
      b.box(4.06, 2.96, z, 0.038, 0.026, 1.45, accent);
      const blank = frameArt(ex.color, n);
      const mesh = panel(
        b.group,
        4.064,
        2.35,
        z,
        1.38,
        1.06,
        blank,
        -Math.PI / 2,
      );
      mesh.userData.hit = { photo: n };
      return { mesh, blank, source: "", generation: 0 };
    });
    const group = b.finish();
    group.position.x = x;
    scene.add(group);
    return { group, frames };
  });
  scene.add(foyer.finish());
  let disposed = false;
  const setPhotos = (i: number, photos: Photo[]) => {
    for (const [n, frame] of rooms[i].frames.entries()) {
      const url = photos[n]?.src ?? "";
      if (frame.source === url) continue;
      frame.source = url;
      const generation = ++frame.generation;
      if (frame.mesh.material.map !== frame.blank)
        frame.mesh.material.map?.dispose();
      frame.mesh.material.map = frame.blank;
      if (!url) continue;
      const image = new Image();
      image.onload = () => {
        if (disposed || generation !== frame.generation) return;
        const map = art(768, 580, (c) => {
          const scale = Math.min(
            768 / image.naturalWidth,
            580 / image.naturalHeight,
          );
          c.fillStyle = "#111923";
          c.fillRect(0, 0, 768, 580);
          const w = image.naturalWidth * scale,
            h = image.naturalHeight * scale;
          c.drawImage(image, (768 - w) / 2, (580 - h) / 2, w, h);
        });
        frame.mesh.material.map = map;
        frame.mesh.material.needsUpdate = true;
        scene.userData.invalidate = true;
      };
      image.src = url;
    }
  };
  function dispose() {
    disposed = true;
    for (const { frames } of rooms) for (const f of frames) f.blank.dispose();
    shadow.dispose();
    scene.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.userData.disposed = true;
        o.geometry.dispose();
        if (o.material instanceof T.MeshBasicMaterial) {
          o.material.map?.dispose();
          o.material.dispose();
        }
      }
    });
  }
  return { scene, rooms, hits, setPhotos, dispose };
}
