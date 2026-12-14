import { useEffect, useRef } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { RectAreaLightUniformsLib } from "three/addons/lights/RectAreaLightUniformsLib.js";
import s from "../styles/drive.module.css";

const clamp = THREE.MathUtils.clamp;
const smoother = (x) => { x = clamp(x, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); };

function floatAttribute(attribute) {
  const array = new Float32Array(attribute.count * attribute.itemSize);
  for (let i = 0; i < attribute.count; i++) {
    array[i * attribute.itemSize] = attribute.getX(i);
    if (attribute.itemSize > 1) array[i * attribute.itemSize + 1] = attribute.getY(i);
    if (attribute.itemSize > 2) array[i * attribute.itemSize + 2] = attribute.getZ(i);
    if (attribute.itemSize > 3) array[i * attribute.itemSize + 3] = attribute.getW(i);
  }
  return new THREE.BufferAttribute(array, attribute.itemSize);
}

function finishMaterial(source) {
  const material = new THREE.MeshPhysicalMaterial();
  THREE.MeshStandardMaterial.prototype.copy.call(material, source);
  const name = source.name.toLowerCase();
  material.envMapIntensity = 1.1;
  material.roughness = Math.max(0.18, material.roughness);
  if (["body151", "white41", "zx1mtl", "livery"].some(part => name.includes(part))) {
    material.map = null;
    material.color.set("#657b90");
    material.metalness = 0.52;
    material.roughness = 0.295;
    material.clearcoat = 1;
    material.clearcoatRoughness = 0.175;
  } else if (name.includes("windows") || name.includes("headlight51")) {
    material.color.set("#18212b");
    material.metalness = 0;
    material.roughness = 0.065;
    material.clearcoat = 1;
    material.clearcoatRoughness = 0.025;
    material.transparent = true;
    material.opacity = name.includes("windows") ? 0.84 : 0.3;
    material.depthWrite = false;
    material.side = THREE.FrontSide;
  } else if (name.includes("chrome")) {
    material.color.set("#a7acb0"); material.metalness = 1; material.roughness = 0.2;
  } else if (name.includes("black161") || name.includes("pillars")) {
    material.metalness = 0.025; material.roughness = 0.68;
  } else if (name.includes("m8rim")) {
    material.metalness = 0.78; material.roughness = 0.3;
  } else if (name.includes("caliper")) {
    material.metalness = 0.45; material.roughness = 0.3;
  } else if (name.includes("piggrill")) {
    material.color.set("#737983"); material.metalness = 0.55; material.roughness = 0.34;
  } else if (name.includes("led111")) {
    material.emissive.set("#c7e3ff"); material.emissiveMap = material.map; material.emissiveIntensity = 10;
  } else if (name.includes("interior") || name.includes("engine")) {
    material.metalness = 0.08; material.roughness = Math.max(0.6, material.roughness);
  }
  return material;
}

function prepareCar(gltf) {
  const oriented = new THREE.Group();
  oriented.add(gltf.scene);
  oriented.updateMatrixWorld(true);
  let box = new THREE.Box3().setFromObject(oriented);
  const size = box.getSize(new THREE.Vector3());
  if (size.x > size.z) oriented.rotation.y = Math.PI / 2;
  oriented.scale.setScalar(4.8 / Math.max(size.x, size.z));
  oriented.updateMatrixWorld(true);
  box = new THREE.Box3().setFromObject(oriented);
  const centre = box.getCenter(new THREE.Vector3());
  oriented.position.set(-centre.x, -box.min.y, -centre.z);
  oriented.updateMatrixWorld(true);

  const car = new THREE.Group();
  const wheels = [0, 1, 2, 3].map(() => new THREE.Group());
  const wheelBounds = wheels.map(() => new THREE.Box3());
  const wheelParts = [];
  const materials = new Map();
  const point = new THREE.Vector3();
  oriented.traverse((object) => {
    if (!object.isMesh || !object.geometry?.attributes.position) return;
    const original = Array.isArray(object.material) ? object.material[0] : object.material;
    if (!original) return;
    if (!materials.has(original)) materials.set(original, finishMaterial(original));
    const material = materials.get(original);
    const geometry = object.geometry.clone();
    for (const name of ["position", "normal", "tangent"]) {
      if (geometry.attributes[name]) geometry.setAttribute(name, floatAttribute(geometry.attributes[name]));
    }
    geometry.applyMatrix4(object.matrixWorld);
    let parent = object.parent;
    let inWheels = false;
    while (parent) { if (/wheelsandrims/i.test(parent.name)) inWheels = true; parent = parent.parent; }
    if (inWheels && !original.name.toLowerCase().includes("caliper")) {
      const positions = geometry.attributes.position;
      const sourceIndex = geometry.index;
      const indices = [[], [], [], []];
      const count = sourceIndex ? sourceIndex.count : positions.count;
      for (let i = 0; i < count; i += 3) {
        const a = sourceIndex ? sourceIndex.getX(i) : i;
        const b = sourceIndex ? sourceIndex.getX(i + 1) : i + 1;
        const c = sourceIndex ? sourceIndex.getX(i + 2) : i + 2;
        const x = (positions.getX(a) + positions.getX(b) + positions.getX(c)) / 3;
        const z = (positions.getZ(a) + positions.getZ(b) + positions.getZ(c)) / 3;
        const quadrant = (x > 0 ? 1 : 0) + (z > 0 ? 2 : 0);
        indices[quadrant].push(a, b, c);
        for (const index of [a, b, c]) wheelBounds[quadrant].expandByPoint(point.fromBufferAttribute(positions, index));
      }
      indices.forEach((list, i) => {
        if (!list.length) return;
        const part = new THREE.BufferGeometry();
        for (const [key, attribute] of Object.entries(geometry.attributes)) part.setAttribute(key, attribute);
        part.setIndex(list);
        const mesh = new THREE.Mesh(part, material);
        mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
        wheelParts.push({ mesh, quadrant: i });
      });
    } else {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = !material.transparent;
      mesh.receiveShadow = true;
      car.add(mesh);
    }
  });
  wheels.forEach((group, index) => {
    if (!wheelBounds[index].isEmpty()) group.position.copy(wheelBounds[index].getCenter(new THREE.Vector3()));
    car.add(group);
  });
  wheelParts.forEach(({ mesh, quadrant }) => { mesh.position.copy(wheels[quadrant].position).negate(); wheels[quadrant].add(mesh); });
  box = new THREE.Box3().setFromObject(car);
  // Small bloom on the actual projector lenses. Depth testing hides it behind the body.
  const lights = [];
  const glow = document.createElement("canvas");
  glow.width = glow.height = 128;
  const ctx = glow.getContext("2d");
  const gradient = ctx.createRadialGradient(64,64,0,64,64,64);
  for (const [stop,alpha] of [[0,1],[.055,.98],[.095,.55],[.17,.23],[.45,.052],[1,0]]) {
    gradient.addColorStop(stop, `rgba(183,220,255,${alpha})`);
  }
  ctx.fillStyle = gradient; ctx.fillRect(0,0,128,128);
  const map = new THREE.CanvasTexture(glow);
  map.colorSpace = THREE.SRGBColorSpace;
  for (const sign of [-1, 1]) {
    for (const [x,y,z] of [[.59,.679,2.222],[.747,.697,2.115]]) {
      const flare = new THREE.Sprite(new THREE.SpriteMaterial({
        map, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
      }));
      flare.position.set(x*sign,y,z);
      flare.scale.set(.66,.51,1);
      flare.renderOrder = 3; car.add(flare); lights.push(flare);
    }
  }
  return { car, wheels, box, lights };
}

export default function DriveWebGLScene({ targetProgress, motion, onProgress, onStatus }) {
  const container = useRef(null);
  const callbacks = useRef({ onProgress, onStatus });
  callbacks.current = { onProgress, onStatus };
  useEffect(() => {
    const host = container.current;
    let disposed = false, frame = 0, visible = true, ready = false, lastTime = 0, current = 0;
    let warmed = false, presented = false;
    let renderer, background, hdri, environment, car, wheels = [], lights = [];
    let yaw = 0, targetYaw = 0, dragging = null, progressSpeed = 0, introTime = 0, position = 0;
    const lightMode = host.clientWidth < 761 || navigator.hardwareConcurrency <= 4;
    let lastMetricTime = 0;
    const intervals = [];
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, 1, 0.05, 240);
    const mirrorCamera = new THREE.PerspectiveCamera();
    const reflection = new THREE.WebGLRenderTarget(640, 360, { depthBuffer: true });
    const mirrorFocus = new THREE.Vector3();
    const offset = new THREE.Vector3(), focus = new THREE.Vector3();
    let mobile = false, portrait = false;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
      renderer.setClearColor(0x0f172a);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 0.89;
      renderer.shadowMap.enabled = !lightMode;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      renderer.domElement.setAttribute("aria-label", "Трёхмерная BMW M4. Проведите влево или вправо, чтобы повернуть автомобиль.");
      renderer.domElement.setAttribute("role", "img");
      host.appendChild(renderer.domElement);
      renderer.domElement.addEventListener("webglcontextlost", () => {
        if (disposed) return;
        ready = false;
        cancelAnimationFrame(frame);
        host.dataset.ready = "false";
        callbacks.current.onStatus?.("error");
      });
    } catch { callbacks.current.onStatus?.("error"); return undefined; }
    RectAreaLightUniformsLib.init();
    const fill = new THREE.RectAreaLight(0xe5f0ff, 2.5, 8, 2);
    fill.position.set(-5, 7, 4); fill.lookAt(0, 0.8, 0); scene.add(fill);
    const side = new THREE.RectAreaLight(0xc5e1ff, 3.5, 5, 1);
    side.position.set(5, 3.5, -1); side.lookAt(0, 0.8, 0); scene.add(side);
    const edge = new THREE.RectAreaLight(0xa9d5ff, 5, 8, 1.25);
    edge.position.set(-2, 4, -4); edge.lookAt(0, 1, 0); scene.add(edge);
    const key = new THREE.DirectionalLight(0xeaf1ff, 1.35);
    key.position.set(-4, 8, 5); key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024); key.shadow.camera.left = -6; key.shadow.camera.right = 6;
    key.shadow.camera.top = 8; key.shadow.camera.bottom = -8; key.shadow.camera.near = 0.5; key.shadow.camera.far = 24;
    key.shadow.normalBias = 0.018; key.shadow.bias = -0.00015; key.shadow.radius = 3;
    scene.add(key, key.target, new THREE.HemisphereLight(0xd5e5ff, 0x263044, 0.38));
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(50, 50), new THREE.ShadowMaterial({ opacity: 0.24 }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = 0.002; ground.receiveShadow = true; scene.add(ground);
    const footprint = new THREE.Mesh(new THREE.PlaneGeometry(14, 16), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, toneMapped: false,
      uniforms: { mirrored: { value: reflection.texture }, viewport: { value: new THREE.Vector2() },
        hubs: { value: Array.from({length:4}, () => new THREE.Vector2()) } },
      vertexShader: `
        varying vec2 local;
        void main(){ local = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }
      `,
      fragmentShader: `
        uniform sampler2D mirrored;
        uniform vec2 viewport;
        uniform vec2 hubs[4];
        varying vec2 local;
        float rand(vec2 p){ return fract(52.982*fract(dot(p,vec2(.06711,.005838)))); }
        void main(){
          vec2 uv = gl_FragCoord.xy/viewport;
          uv.y = 1.-uv.y;
          float grain = rand(gl_FragCoord.xy);
          float jitter = rand(floor(gl_FragCoord.xy*vec2(.32,1.)));
          float noise = (grain + jitter - 1.);
          vec4 refl = vec4(0.);
          for (int i=0; i<7; i++) {
            vec2 shift = vec2(noise*.009, (float(i)-3.)*.006 + noise*.028);
            refl += texture2D(mirrored,uv+shift) / 7.;
          }
          vec2 edge = max(abs(local)-vec2(.69,1.93),0.);
          float contact = .93*exp(-dot(edge,edge)*6.6);
          float tire = 0.;
          for(int i=0;i<4;i++){
            vec2 d=(local-hubs[i])*vec2(4.4,3.4);
            tire = max(tire,exp(-dot(d,d)));
          }
          float shadow = max(contact, min(1.,tire*1.9));
          float spec = (.19+.10*grain)*refl.a*(1.-smoothstep(1.8,6.,length(local)));
          float alpha = mix(spec,1.,shadow);
          gl_FragColor = vec4(mix(vec3(.00065,.001,.002),refl.rgb,spec*(1.-shadow)/max(alpha,.0001)),alpha);
          #include <colorspace_fragment>
        }`,
    }));
    footprint.renderOrder = 1; footprint.rotation.x = -Math.PI / 2; footprint.position.y = .004; scene.add(footprint);

    function resize() {
      const width = Math.max(1, host.clientWidth), height = Math.max(1, host.clientHeight);
      mobile = width < 761;
      portrait = !mobile && width/height < 1.13;
      renderer.setPixelRatio(Math.min(Math.max(lightMode ? 1 : 1.35, window.devicePixelRatio || 1), mobile ? 1.75 : 1.5, Math.sqrt(3150000/(width*height))));
      renderer.setSize(width, height, false);
      reflection.setSize(Math.round(width*.47),Math.round(height*.47));
      renderer.getDrawingBufferSize(footprint.material.uniforms.viewport.value);
      camera.aspect = width / height;
      camera.fov = THREE.MathUtils.radToDeg(2*Math.atan((mobile ? .34 : portrait ? .306/camera.aspect : Math.max(.245,.465/camera.aspect))));
      camera.setViewOffset(width, height, mobile ? 0 : -width * 0.21, -height * (mobile ? 0.158 : portrait ? .16 : .057), width, height);
      camera.updateProjectionMatrix();
      if (ready) wake();
    }
    const resizeObserver = new ResizeObserver(resize); resizeObserver.observe(host); resize();

    function render(now) {
      frame = 0;
      if (disposed || !visible || document.hidden) { lastTime = 0; return; }
      const rawDelta = lastTime ? (now - lastTime) / 1000 : 1 / 60;
      const dt = Math.min(rawDelta, 1); lastTime = now;
      // Exact critically damped response. Each new wheel tick preserves current velocity.
      const still = motion.current.paused || motion.current.reduced;
      if (still) { current = position; progressSpeed = 0; introTime = 1; }
      else {
        const gap = current - targetProgress.current;
        const k = 12;
        const v = progressSpeed + gap * k;
        const decay = Math.exp(-k * dt);
        current = targetProgress.current + (gap + v * dt) * decay;
        progressSpeed = (progressSpeed - v * k * dt) * decay;
        introTime = Math.min(1, introTime + dt / 1.65);
      }
      if (Math.abs(current - targetProgress.current) < 0.00005 && Math.abs(progressSpeed)<.001) {
        current = targetProgress.current; progressSpeed = 0;
      }
      yaw = still ? targetYaw : THREE.MathUtils.damp(yaw, targetYaw, 15, dt);
      const approach = 1 - smoother(introTime);
      if (!still) position = current;
      const phase = position * .45 + smoother(position) * .55;
      const angle = .79 - 1.36 * phase - .22*approach;
      const relative = angle - yaw;
      const sideView = Math.abs(Math.sin(relative));
      const front = Math.exp(-6.5*sideView*sideView);
      const radius = (8.82 - .46*phase - 2.28*front + 1.25*sideView**4 + 2.8*approach) *
        (mobile ? Math.max(1, .815 / camera.aspect) : 1);
      const balance = Math.sin(2*relative) * (.045 + front*.037);
      const center = mobile ? .5 : portrait ? .545 : .69 - .007*phase + .02*approach;
      camera.view.offsetX = camera.view.fullWidth * (.5 - center - balance * (mobile ? .82 : portrait ? 1.32 : .95));
      camera.updateProjectionMatrix();
      offset.set(Math.sin(angle)*radius,1.32 - .28*Math.sin(phase*Math.PI),Math.cos(angle)*radius);
      const distance = -2.5 * (1 - smoother(position / 0.7)) - 3.1*approach;
      lights.forEach(lamp => {
        lamp.material.opacity = smoother((Math.cos(relative) - .775) / .225) * (.38 + .22*front);
      });
      if (car) {
        car.position.z = distance;
        car.rotation.y = yaw;
        wheels.forEach(wheel => { wheel.rotation.x = distance / wheel.position.y; });
      }
      focus.set(0, 0.72, distance);
      camera.position.copy(offset); camera.position.z += distance; camera.lookAt(focus);
      const plateRatio = background.image.width / background.image.height;
      const scale = 1.05 + .055*Math.sin(phase*Math.PI) - .05*approach;
      const w = Math.min(1,camera.aspect/plateRatio)/scale;
      const h = Math.min(1,plateRatio/camera.aspect)/scale;
      background.repeat.set(w,h);
      background.offset.set((1-w)*(.73-.13*phase), (1-h)*.48);
      footprint.position.z = distance; footprint.rotation.order = "YXZ"; footprint.rotation.y = yaw;
      mirrorCamera.copy(camera);
      mirrorCamera.position.y *= -1;
      mirrorFocus.copy(focus); mirrorFocus.y *= -1; mirrorCamera.lookAt(mirrorFocus);
      mirrorCamera.projectionMatrix.elements[9] *= -1;
      mirrorCamera.projectionMatrixInverse.copy(mirrorCamera.projectionMatrix).invert();
      scene.background = null; ground.visible = footprint.visible = false;
      renderer.setClearColor(0x000000,0); renderer.setRenderTarget(reflection);
      renderer.shadowMap.autoUpdate = false;
      if (!lightMode) renderer.render(scene, mirrorCamera);
      else renderer.clear();
      renderer.shadowMap.autoUpdate = true;
      renderer.setRenderTarget(null);
      scene.background = background; ground.visible = footprint.visible = true;
      renderer.render(scene, camera);
      // CompileAsync does not pay for all texture, shadow and mirror passes.
      // Keep the first draw hidden and start the entry clock on the next frame.
      if (!warmed) {
        warmed = true;
        lastTime = 0;
        frame = requestAnimationFrame(render);
        return;
      }
      if (!presented) {
        presented = true;
        host.dataset.ready = "true";
        callbacks.current.onStatus?.("ready");
      }
      callbacks.current.onProgress?.(still ? targetProgress.current : current);
      if (ready && rawDelta > 0) intervals.push(rawDelta * 1000);
      if (intervals.length > 180) intervals.shift();
      const moving = !still && (introTime < 1 || current !== targetProgress.current || Math.abs(yaw - targetYaw) > .00005);
      if (!moving || now - lastMetricTime > 500) {
        host.dataset.settled = String(!moving);
        const sorted = [...intervals].sort((a, b) => a - b);
        host.dataset.frameP95Ms = (sorted[Math.floor(sorted.length * 0.95)] || 0).toFixed(1);
        host.dataset.frameMaxMs = (sorted[sorted.length - 1] || 0).toFixed(1);
        host.dataset.drawCalls = String(renderer.info.render.calls);
        host.dataset.triangles = String(renderer.info.render.triangles);
        host.dataset.progress = current.toFixed(4);
        lastMetricTime = now;
      }
      if (moving) frame = requestAnimationFrame(render);
    }
    function wake() { if (!disposed && ready && visible && !document.hidden && !frame) { lastTime = 0; frame = requestAnimationFrame(render); } }
    const observer = new IntersectionObserver(entries => { visible = entries[0].isIntersecting; if (visible) wake(); else { cancelAnimationFrame(frame); frame = 0; lastTime = 0; } });
    observer.observe(host);
    document.addEventListener("visibilitychange", wake);
    motion.current.wake = wake;
    function pointerDown(e) { if (!ready || e.button > 0) return; dragging = { id: e.pointerId, x: e.clientX, startYaw: targetYaw }; host.setPointerCapture?.(e.pointerId); }
    function pointerMove(e) { if (!dragging || e.pointerId !== dragging.id) return; targetYaw = dragging.startYaw + (e.clientX - dragging.x) * 0.006; wake(); }
    function pointerUp() { dragging = null; }
    host.addEventListener("pointerdown", pointerDown); host.addEventListener("pointermove", pointerMove);
    host.addEventListener("pointerup", pointerUp); host.addEventListener("pointercancel", pointerUp);
    function keyDown(e) { if (e.key === "ArrowLeft" || e.key === "ArrowRight") { targetYaw += e.key === "ArrowLeft" ? -0.18 : 0.18; wake(); e.preventDefault(); } }
    host.addEventListener("keydown", keyDown);

    async function load() {
      callbacks.current.onStatus?.("loading");
      const gltfLoader = new GLTFLoader(); gltfLoader.setMeshoptDecoder(MeshoptDecoder);
      const [gltf, texture, lightMap] = await Promise.all([
        gltfLoader.loadAsync("/drive/3d/bmw-m4.optimized.glb"),
        new THREE.TextureLoader().loadAsync("/drive/3d/bund-terrace.webp"),
        new HDRLoader().loadAsync("/drive/3d/shanghai_bund_1k.hdr"),
      ]);
      if (disposed) { texture.dispose(); lightMap.dispose(); return; }
      background = texture; hdri = lightMap;
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      scene.background = texture;
      lightMap.mapping = THREE.EquirectangularReflectionMapping;
      const pmrem = new THREE.PMREMGenerator(renderer); environment = pmrem.fromEquirectangular(lightMap); pmrem.dispose();
      scene.environment = environment.texture; scene.environmentRotation.y = -2.4; scene.environmentIntensity = 0.48;
      const prepared = prepareCar(gltf); car = prepared.car; wheels = prepared.wheels; lights = prepared.lights; scene.add(car);
      wheels.forEach((wheel,i) => footprint.material.uniforms.hubs.value[i].set(wheel.position.x,-wheel.position.z));
      host.dataset.modelDimensions = prepared.box.getSize(new THREE.Vector3()).toArray().map(n => n.toFixed(2)).join(" × ");
      await renderer.compileAsync(scene, camera);
      if (disposed) return;
      ready = true;
      position = current = targetProgress.current;
      introTime = current > .01 ? 1 : 0;
      wake();
    }
    load().catch(error => {
      if (disposed) return;
      host.dataset.error = error?.message || "scene-load";
      callbacks.current.onStatus?.("error");
    });
    return () => {
      disposed = true; cancelAnimationFrame(frame); observer.disconnect(); resizeObserver.disconnect();
      document.removeEventListener("visibilitychange", wake);
      host.removeEventListener("pointerdown", pointerDown); host.removeEventListener("pointermove", pointerMove);
      host.removeEventListener("pointerup", pointerUp); host.removeEventListener("pointercancel", pointerUp); host.removeEventListener("keydown", keyDown);
      const geometries = new Set(), materials = new Set(), textures = new Set();
      scene.traverse(object => {
        if (object.geometry) geometries.add(object.geometry);
        for (const material of Array.isArray(object.material) ? object.material : object.material ? [object.material] : []) {
          materials.add(material); for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
        }
      });
      geometries.forEach(g => g.dispose()); materials.forEach(m => m.dispose()); textures.forEach(t => t.dispose());
      motion.current.wake = null; reflection.dispose(); background?.dispose(); hdri?.dispose(); environment?.dispose(); renderer.dispose(); renderer.domElement.remove();
    };
  }, []);
  return <div className={s.webgl} ref={container} tabIndex={0} aria-label="Осмотр трёхмерной BMW M4" data-ready="false" />;
}
