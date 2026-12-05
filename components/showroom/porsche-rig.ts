import {
  Box3, Color, Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, Raycaster, Texture, Vector3,
  type BufferGeometry, type Material, type Object3D,
} from "three";

type Part = { pivot: Group; offset: Vector3; rest: Vector3; yaw: number };

// The GLB faces +X. In the studio, +Z is forward, +Y is up and +X is the car's right.
const localOffset = (x: number, y: number, z: number) => new Vector3(z, y, -x);

function makePart(root: Object3D, items: Object3D[], offset: Vector3, yaw = 0, hinge?: Vector3): Part | undefined {
  if (!items.length) return;
  const bounds = new Box3();
  for (const item of items) bounds.expandByObject(item);
  const pivot = new Group();
  pivot.position.copy(root.worldToLocal(hinge ?? bounds.getCenter(new Vector3())));
  root.add(pivot);
  for (const item of items) pivot.attach(item);
  return { pivot, offset, rest: pivot.position.clone(), yaw };
}

function surfaceAnchor(owner: Object3D, outward: Vector3, offset = new Vector3()) {
  const box = new Box3().setFromObject(owner, true);
  const center = box.getCenter(new Vector3());
  const size = box.getSize(new Vector3());
  center.add(offset.multiply(size));
  const distance = size.length() + 1;
  const ray = new Raycaster(center.clone().addScaledVector(outward, distance), outward.clone().negate());
  const surface = ray.intersectObject(owner, true)[0]?.point ?? center;
  return { owner, local: owner.worldToLocal(surface) };
}

export function rigPorsche(model: Group) {
  const named: Object3D[] = [];
  model.traverse((item) => named.push(item));
  const group = (pattern: RegExp) => named.filter((item) => pattern.test(item.name));
  const doorLeft = model.getObjectByName("door_1")!;
  const doorRight = model.getObjectByName("door_2")!;
  // The FBX posed door 2 at 45°. Door 1 retains the shared closed basis.
  doorRight.position.copy(doorLeft.position);
  doorRight.quaternion.copy(doorLeft.quaternion);
  model.updateMatrixWorld(true);

  const bounds = new Box3().setFromObject(model);
  const center = bounds.getCenter(new Vector3());
  const parts: Part[] = [];
  const add = (part?: Part) => { if (part) parts.push(part); return part; };
  const hoodMeshes = group(/^rig_hood_/);
  add(makePart(model, hoodMeshes, localOffset(0, 0.13, 0.31)));
  add(makePart(model, group(/^rig_bumper_/), localOffset(0, 0.05, 0.35)));
  add(makePart(model, group(/^rig_spoiler_/), localOffset(0, 0.09, -0.29)));
  add(makePart(model, group(/^rig_diffuser_/), localOffset(0, 0.04, -0.28)));
  for (const [side, sign] of [["left", 1], ["right", -1]] as const) {
    for (const end of ["front", "rear"]) {
      add(makePart(model, group(new RegExp(`^rig_wheel-${end}-${side}_`)), localOffset(-sign * 0.22, 0, 0)));
      add(makePart(model, group(new RegExp(`^rig_brake-${end}-${side}_`)), localOffset(-sign * 0.22, 0, 0)));
    }
  }

  for (const [door, sign] of [[doorLeft, 1], [doorRight, -1]] as const) {
    add(makePart(model, [door], localOffset(-sign * 0.19, 0, 0), sign * Math.PI / 15,
      new Vector3(-1.626, 0.41, sign * 0.83)));
  }

  const points = [
    surfaceAnchor(hoodMeshes[0], new Vector3(0, 1, 0)),
    surfaceAnchor(group(/^rig_fixed_body_all_body_main/)[0], new Vector3(0, 0, 1), new Vector3(-0.27, 0.12, 0)),
    surfaceAnchor(group(/^rig_wheel-front-left_wheel_rim_rim_chrome/)[0], new Vector3(0, 0, 1)),
    surfaceAnchor(group(/^rig_fixed_body__door_1_body_main/)[0], new Vector3(0, 0, 1)),
  ];

  const head = new Color("#cfe4ff");
  const tail = new Color("#ff221b");
  const glow: { material: MeshStandardMaterial; original: Color; intensity: number; opacity: number; color: Color }[] = [];
  const retiredTextures = new Set<Texture>();
  const finished = new Set<MeshStandardMaterial>();
  named.forEach((object) => {
    if (!(object instanceof Mesh)) return;
    const lampColor = /^headlights_flash/.test(object.name) ? head : /^red_light_back/.test(object.name) ? tail : null;
    if (lampColor && object.material instanceof MeshStandardMaterial) {
      // The front lens and LEDs share a material in the source.
      const material = lampColor === head ? object.material = object.material.clone() : object.material;
      glow.push({
        material, original: material.emissive.clone(), intensity: material.emissiveIntensity,
        opacity: material.opacity, color: lampColor,
      });
    }
    const material = object.material;
    if (!(material instanceof MeshStandardMaterial) || finished.has(material)) return;
    finished.add(material);
    if (material instanceof MeshPhysicalMaterial && material.name === "body_main") {
      material.color.set("#B8BDC4");
      material.clearcoat = 1;
      material.clearcoatRoughness = 0.04;
      material.metalness = 0.82;
      material.roughness = 0.16;
      for (const map of [material.metalnessMap, material.roughnessMap]) if (map) retiredTextures.add(map);
      material.metalnessMap = material.roughnessMap = null;
    } else if (material.name === "windows") {
      material.color.set("#111317");
      material.roughness = 0.08;
      material.metalness = 0.1;
      material.opacity = 0.49;
    } else if (material.name === "tires") {
      material.color.set("#18181B");
      material.roughness = 0.85;
      material.metalness = 0.05;
    } else if (material.name === "belts") {
      material.color.set("#1C1C20");
    } else if (/^(leather_|pl_leather_int|upholstery)/.test(material.name)) {
      material.color.set("#1C1C20");
      material.roughness = 0.78;
    }
  });

  const assembly = new Group();
  model.position.set(-center.x, -bounds.min.y, -center.z);
  assembly.add(model);
  assembly.rotation.y = -Math.PI / 2;
  return { assembly, parts, points, glow, retiredTextures };
}

export function disposePorsche(object: Object3D, retiredTextures?: Set<Texture>) {
  const geometries = new Set<BufferGeometry>();
  const materials = new Set<Material>();
  const textures = new Set(retiredTextures);
  const bitmaps = new Set<ImageBitmap>();
  object.traverse((item) => {
    if (!(item instanceof Mesh)) return;
    geometries.add(item.geometry);
    for (const material of [item.material].flat() as Material[]) materials.add(material);
  });
  materials.forEach((material) => {
    for (const value of Object.values(material)) if (value instanceof Texture) textures.add(value);
    material.dispose();
  });
  textures.forEach((texture) => {
    if (typeof ImageBitmap !== "undefined" && texture.image instanceof ImageBitmap) bitmaps.add(texture.image);
    texture.dispose();
  });
  bitmaps.forEach((bitmap) => bitmap.close());
  geometries.forEach((geometry) => geometry.dispose());
}
