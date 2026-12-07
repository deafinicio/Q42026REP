import RAPIER from "@dimforge/rapier3d-compat";
self.onmessage = async (e: MessageEvent<{ half: number; center: number }>) => {
  try {
    await RAPIER.init();
    const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(50, 0.1, 50).setTranslation(0, -1.6, 0),
    );
    const body = world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(0, Math.max(e.data.center, 1.5 + e.data.half), 0)
        .lockRotations(),
    );
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(0.25, e.data.half, 0.25),
      body,
    );
    for (let i = 0; i < 360; i++) world.step();
    const y = body.translation().y;
    world.free();
    self.postMessage({ y });
  } catch {
    self.postMessage({ error: true });
  }
};
