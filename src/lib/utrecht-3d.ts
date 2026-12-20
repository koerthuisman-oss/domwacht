import { cityLight } from "#lib/city-light";
import { TilesetMetadataPlugin } from "3d-tiles-renderer/three/plugins";
import { TilesRenderer } from "3d-tiles-renderer/three";
import { MercatorCoordinate } from "maplibre-gl";
import type { CustomLayerInterface, Map as MapLibre } from "maplibre-gl";
import {
  Camera,
  Color,
  DirectionalLight,
  HemisphereLight,
  Matrix4,
  PCFShadowMap,
  Scene,
  Vector3,
  WebGLRenderer,
} from "three";
import type { Mesh, Material, Object3D } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { KTX2Loader } from "three/addons/loaders/KTX2Loader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

function isMesh(object: Object3D): object is Mesh {
  return "isMesh" in object && object.isMesh === true;
}

// The lower-detail walls have no glass geometry. Their opaque facade
// textures still encode the window openings in the unused alpha channel.
function lightDistantWindows(material: Material, night: { value: number }) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uNight = night;
    shader.vertexShader = `attribute float _batchid;
      varying float vBuilding;
      ${shader.vertexShader}`.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      vBuilding = _batchid;`,
    );
    shader.fragmentShader = `uniform float uNight;
      varying float vBuilding;
      ${shader.fragmentShader}`.replace(
      "#include <emissivemap_fragment>",
      `#include <emissivemap_fragment>
      #ifdef USE_MAP
        // Each horizontal repeat is a bay. Keep the same rooms lit during camera motion.
        float room = floor(vMapUv.x) + 17.0 * floor(vMapUv.y * 6.0);
        float seed = fract(0.618034 * room + 0.414214 * vBuilding);
        float glass = 1.0 - sampledDiffuseColor.a;
        vec3 bulb = mix(vec3(1.0, 0.44, 0.14), vec3(1.0, 0.79, 0.53), fract(seed * 31.0));
        totalEmissiveRadiance += bulb * step(0.66, seed) * (0.28 + 0.65 * fract(seed * 73.0)) * glass * uNight;
      #endif`,
    );
  };
}

function lightWindows(material: Material, night: { value: number }) {
  if (material.name !== "window_glass") {
    return;
  }

  // Robau stores a constant UV.y per pane. Use it to keep occupancy and
  // color stable as the camera moves and tiles unload and reload.
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uNight = night;
    shader.vertexShader = `varying vec3 vWindowLight;
      ${shader.vertexShader}`.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      float seed = uv.y;
      vec3 bulb = mix(vec3(1.0, 0.44, 0.14), vec3(1.0, 0.79, 0.53), fract(seed * 31.0));
      vWindowLight = bulb * step(0.66, seed) * (0.28 + 0.65 * fract(seed * 73.0));`,
    );
    shader.fragmentShader = `uniform float uNight;
      varying vec3 vWindowLight;
      ${shader.fragmentShader}`.replace(
      "#include <emissivemap_fragment>",
      `#include <emissivemap_fragment>
      totalEmissiveRadiance += vWindowLight * uNight;`,
    );
  };
}

export function buildings(map: MapLibre): CustomLayerInterface {
  const night = { value: 0 };
  const scene = new Scene();
  const camera = new Camera();
  camera.matrixWorldAutoUpdate = false;
  const sun = new DirectionalLight();
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {
    left: -600,
    right: 600,
    bottom: -600,
    top: 600,
    near: 10,
    far: 2400,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.45;
  sun.shadow.bias = -0.00008;
  sun.shadow.radius = 2;
  sun.shadow.autoUpdate = false;
  const sunlight = new Vector3();
  const focus = new Vector3();
  const sky = new HemisphereLight();
  sky.position.set(0, 0, 1);
  scene.add(sun, sun.target, sky);

  // The tileset applies its own glTF Y-up to RD Z-up rotation and RD
  // translation. Recenter before rendering to preserve local precision.
  const tiles = new TilesRenderer("/utrecht-model/3dtiles/tileset_q2.json");
  tiles.group.position.set(-136_858, -455_907, 0);
  tiles.group.updateMatrixWorld(true);
  scene.add(tiles.group);
  tiles.setCamera(camera);
  tiles.addEventListener("load-model", ({ scene: tile }) => {
    tile.traverse((object): void => {
      if (isMesh(object)) {
        const { material } = object;
        for (const surface of Array.isArray(material) ? material : [material]) {
          if (
            object.name.endsWith("__far") &&
            surface.name.startsWith("facade_layout_") &&
            object.geometry.hasAttribute("_batchid")
          ) {
            lightDistantWindows(surface, night);
          } else {
            lightWindows(surface, night);
          }
        }
        object.castShadow = true;
        object.receiveShadow = true;
      }
    });
  });
  tiles.addEventListener("tile-visibility-change", () => {
    sun.shadow.needsUpdate = true;
  });
  // Loading all siblings and ancestors fills the cache before downtown can render.
  tiles.loadAncestors = false;
  tiles.loadSiblings = false;
  tiles.registerPlugin(new TilesetMetadataPlugin());
  tiles.errorTarget = 1.5;
  tiles.lruCache.minBytesSize = 96 * 1024 * 1024;
  tiles.lruCache.maxBytesSize = 512 * 1024 * 1024;
  const repaint = () => map.triggerRepaint();
  tiles.addEventListener("needs-update", repaint);

  const origin = MercatorCoordinate.fromLngLat([5.12248127376, 52.09112362284], -2);
  const unit = origin.meterInMercatorCoordinateUnits();
  const model = new Matrix4()
    .makeTranslation(origin.x, origin.y, origin.z)
    .multiply(new Matrix4().makeScale(unit, -unit, unit))
    .multiply(new Matrix4().makeRotationZ(0.00365));
  const inverseModel = model.clone().invert();
  const textures = new KTX2Loader().setWorkerLimit(2);
  let renderer: WebGLRenderer;
  let lightTimer: number;
  function updateLighting() {
    const { direction, direct, daylight, highSun, aerialShade } = cityLight(new Date());
    night.value = 1 - daylight;
    map.setPaintProperty("luchtfoto-shade", "background-opacity", aerialShade);
    sunlight.copy(direction).multiplyScalar(1250);
    sun.position.copy(sun.target.position).add(sunlight);
    sun.color.setHex(0xff_99_52).lerp(new Color(0xff_eb_cf), highSun);
    sun.intensity = direct;
    sun.castShadow = direct > 0;
    sun.shadow.needsUpdate = sun.castShadow;

    // Retain cool sky fill and warm reflected light after sunset.
    sky.color.setHex(0x91_b6_ff).lerp(new Color(0xd3_e6_ff), daylight);
    sky.groundColor.setHex(0xcf_92_67).lerp(new Color(0xcf_bc_a9), daylight);
    sky.intensity = 0.72 + daylight * 0.63;
    map.triggerRepaint();
  }
  return {
    id: "utrecht-3d",
    type: "custom",
    renderingMode: "2d",
    onAdd(_, gl) {
      renderer = new WebGLRenderer({ canvas: map.getCanvas(), context: gl });
      renderer.autoClear = false;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = PCFShadowMap;
      updateLighting();
      lightTimer = window.setInterval(updateLighting, 60_000);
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

      // Keep the shadow camera fixed between short pans to avoid shimmering
      // and reuse the depth map while live markers animate.
      const center = MercatorCoordinate.fromLngLat(map.getCenter());
      focus.set(center.x, center.y, 0).applyMatrix4(inverseModel);
      if (
        sun.castShadow &&
        (!sun.shadow.map || focus.distanceToSquared(sun.target.position) > 100 ** 2)
      ) {
        sun.target.position.copy(focus);
        sun.position.copy(focus).add(sunlight);
        sun.shadow.needsUpdate = true;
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
      window.clearInterval(lightTimer);
      tiles.removeEventListener("needs-update", repaint);
      tiles.dispose();
      textures.dispose();
      sun.shadow.dispose();
      renderer.dispose();
    },
  };
}
