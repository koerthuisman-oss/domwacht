import { TilesetMetadataPlugin } from "3d-tiles-renderer/three/plugins";
import { TilesRenderer } from "3d-tiles-renderer/three";
import { MercatorCoordinate } from "maplibre-gl";
import type { CustomLayerInterface, Map as MapLibre } from "maplibre-gl";
import { Camera, DirectionalLight, HemisphereLight, Matrix4, Scene, WebGLRenderer } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { KTX2Loader } from "three/addons/loaders/KTX2Loader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

export type ModelStatus = "loading" | "ready" | "outside" | "error";

export function buildings(
  map: MapLibre,
  report: (status: ModelStatus) => void,
): CustomLayerInterface {
  const scene = new Scene();
  const camera = new Camera();
  camera.matrixWorldAutoUpdate = false;
  const sun = new DirectionalLight(0xff_ff_ff, 1.8);
  sun.position.set(-1, -2, 3);
  const sky = new HemisphereLight(0xff_ff_ff, 0xc0_c8_d0, 1.9);
  sky.position.set(0, 0, 1);
  scene.add(sun, sky);

  // The tileset applies its own glTF Y-up to RD Z-up rotation and RD
  // translation. Recenter before rendering to preserve local precision.
  const tiles = new TilesRenderer("/utrecht-model/3dtiles/tileset_q2.json");
  tiles.group.position.set(-136_858, -455_907, 0);
  tiles.group.updateMatrixWorld(true);
  scene.add(tiles.group);
  tiles.setCamera(camera);
  // Loading all siblings and ancestors fills the cache before downtown can render.
  tiles.loadAncestors = false;
  tiles.loadSiblings = false;
  tiles.registerPlugin(new TilesetMetadataPlugin());
  tiles.errorTarget = 1.5;
  tiles.lruCache.minBytesSize = 96 * 1024 * 1024;
  tiles.lruCache.maxBytesSize = 512 * 1024 * 1024;
  let status: ModelStatus = "loading";
  let failed = false;
  tiles.addEventListener("load-error", () => {
    failed = true;
    map.triggerRepaint();
  });
  const repaint = () => map.triggerRepaint();
  tiles.addEventListener("needs-update", repaint);

  const origin = MercatorCoordinate.fromLngLat([5.12248127376, 52.09112362284], -2);
  const unit = origin.meterInMercatorCoordinateUnits();
  const model = new Matrix4()
    .makeTranslation(origin.x, origin.y, origin.z)
    .multiply(new Matrix4().makeScale(unit, -unit, unit))
    .multiply(new Matrix4().makeRotationZ(0.00365));
  const textures = new KTX2Loader().setWorkerLimit(2);
  let renderer: WebGLRenderer;
  return {
    id: "utrecht-3d",
    type: "custom",
    renderingMode: "2d",
    onAdd(_, gl) {
      renderer = new WebGLRenderer({ canvas: map.getCanvas(), context: gl });
      renderer.autoClear = false;
      textures.detectSupport(renderer);
      const loader = new GLTFLoader(tiles.manager)
        .setMeshoptDecoder(MeshoptDecoder)
        .setKTX2Loader(textures);
      tiles.manager.addHandler(/\.gl(?:tf|b)$/, loader);
    },
    render(gl, args) {
      // Separate projection from view so tile selection uses the real
      // camera position and field of view, including dashboard padding.
      camera.projectionMatrix.fromArray(args.projectionMatrix);
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      camera.matrixWorldInverse
        .fromArray(args.defaultProjectionData.mainMatrix)
        .multiply(model)
        .premultiply(camera.projectionMatrixInverse);
      camera.matrixWorld.copy(camera.matrixWorldInverse).invert();
      tiles.setResolution(camera, gl.drawingBufferWidth, gl.drawingBufferHeight);
      tiles.update();
      const next =
        tiles.visibleTiles.size > 0
          ? "ready"
          : failed
            ? "error"
            : tiles.root && tiles.loadProgress === 1
              ? "outside"
              : "loading";
      if (next !== status && (next === "ready" || !map.isMoving())) {
        status = next;
        report(next);
      }
      // MapLibre assigns a single depth to a 2D layer. Use the full
      // range within the model so buildings occlude more distant tiles.
      renderer.resetState();
      gl.depthRange(0, 1);
      renderer.clearDepth();
      renderer.render(scene, camera);

      // Live layers are drawn afterwards, including markers at ground level.
      renderer.clearDepth();
    },
    onRemove() {
      tiles.removeEventListener("needs-update", repaint);
      tiles.dispose();
      textures.dispose();
      renderer.dispose();
    },
  };
}
