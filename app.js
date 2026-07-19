"use strict";

(() => {
  const canvas = document.querySelector("#product-canvas");
  const loader = document.querySelector("#materialize");
  const loaderFill = document.querySelector("#materialize-fill");
  const loaderValue = document.querySelector("#materialize-value");
  const progressFill = document.querySelector("#progress-fill");
  const modeReadout = document.querySelector("#mode-readout");
  const viewControl = document.querySelector("#view-control");
  const zoomIn = document.querySelector("#zoom-in");
  const zoomOut = document.querySelector("#zoom-out");
  const zoomValue = document.querySelector("#zoom-value");
  const status = document.querySelector("#interaction-status");
  const scenes = [...document.querySelectorAll("[data-scene]")];
  const sequenceLinks = [...document.querySelectorAll("[data-sequence]")];
  const finishButtons = [...document.querySelectorAll("[data-finish]")];
  const hotspots = [...document.querySelectorAll("[data-hotspot]")];
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const coarsePointer = matchMedia("(pointer: coarse)");

  const finishes = {
    carbon: { shell: 0x171918, metal: 0x3f4240, accent: 0xf04a24, roughness: .24 },
    bone: { shell: 0xd7d1c5, metal: 0x9e9a91, accent: 0x332f2a, roughness: .42 },
    signal: { shell: 0xf04a24, metal: 0x76200f, accent: 0xffc7a9, roughness: .3 },
    cobalt: { shell: 0x315de0, metal: 0x192f78, accent: 0xb8c8ff, roughness: .26 }
  };

  let activeScene = 0;
  let targetProgress = 0;
  let smoothProgress = 0;
  let zoom = 1;
  let freeView = false;

  const updateScroll = () => {
    const range = document.documentElement.scrollHeight - innerHeight;
    targetProgress = range > 0 ? Math.min(1, Math.max(0, scrollY / range)) : 0;
    progressFill.style.transform = `scaleX(${targetProgress})`;
  };

  const setScene = (index) => {
    activeScene = index;
    scenes.forEach((scene, sceneIndex) => scene.classList.toggle("is-active", sceneIndex === index));
    sequenceLinks.forEach((link, linkIndex) => {
      link.classList.toggle("is-active", linkIndex === index);
      if (linkIndex === index) link.setAttribute("aria-current", "step");
      else link.removeAttribute("aria-current");
    });
    modeReadout.textContent = scenes[index]?.dataset.mode || "Unified object";
    document.body.classList.toggle("is-dark", index === 3);
    document.body.classList.toggle("show-hotspots", index === 2 || index === 3);
  };

  const observer = new IntersectionObserver((entries) => {
    const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
    if (visible) setScene(Number(visible.target.dataset.scene));
  }, { rootMargin: "-28% 0px -28%", threshold: [0.15, .45, .72] });
  scenes.forEach((scene) => observer.observe(scene));
  addEventListener("scroll", updateScroll, { passive: true });
  updateScroll();
  setScene(0);

  viewControl.addEventListener("click", () => {
    freeView = !freeView;
    viewControl.setAttribute("aria-pressed", String(freeView));
    viewControl.querySelector("span").textContent = freeView ? "View unlocked" : "Free view";
    status.textContent = freeView ? "Free view enabled. Drag the product to rotate it." : "Camera returned to the guided sequence.";
  });

  const changeZoom = (delta) => {
    zoom = Math.min(1.25, Math.max(.78, zoom + delta));
    zoomValue.textContent = String(Math.round(zoom * 100));
  };
  zoomIn.addEventListener("click", () => changeZoom(.08));
  zoomOut.addEventListener("click", () => changeZoom(-.08));
  hotspots.forEach((hotspot) => hotspot.addEventListener("click", () => {
    const expanded = hotspot.getAttribute("aria-expanded") === "true";
    hotspots.forEach((item) => item.setAttribute("aria-expanded", "false"));
    hotspot.setAttribute("aria-expanded", String(!expanded));
    status.textContent = expanded ? "Hotspot closed." : hotspot.querySelector("b").textContent;
  }));

  if (!window.THREE || !canvas) {
    loader.querySelector("p").firstChild.textContent = "WebGL unavailable — narrative mode ";
    setTimeout(() => {
      loader.classList.add("is-complete");
      document.body.classList.add("is-ready");
    }, 600);
    return;
  }

  const THREE = window.THREE;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !coarsePointer.matches, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, coarsePointer.matches ? 1.2 : 1.55));
  renderer.setSize(innerWidth, innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = !coarsePointer.matches;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xe9e4da);
  scene.fog = new THREE.FogExp2(0xe9e4da, .038);
  const camera = new THREE.PerspectiveCamera(37, innerWidth / innerHeight, .1, 60);
  camera.position.set(0, .15, 11.5);

  const rig = new THREE.Group();
  const product = new THREE.Group();
  rig.add(product);
  scene.add(rig);

  const shellMaterial = new THREE.MeshPhysicalMaterial({ color: finishes.carbon.shell, metalness: .76, roughness: finishes.carbon.roughness, clearcoat: .78, clearcoatRoughness: .16, transparent: true });
  const metalMaterial = new THREE.MeshStandardMaterial({ color: finishes.carbon.metal, metalness: .94, roughness: .18 });
  const cushionMaterial = new THREE.MeshPhysicalMaterial({ color: 0x080909, roughness: .9, sheen: .92, sheenColor: 0x7a756c });
  const accentMaterial = new THREE.MeshStandardMaterial({ color: finishes.carbon.accent, emissive: finishes.carbon.accent, emissiveIntensity: .32, metalness: .3, roughness: .34 });
  const membraneMaterial = new THREE.MeshPhysicalMaterial({ color: 0xb9c1be, metalness: .66, roughness: .18, transmission: .12, transparent: true, opacity: .88 });
  const coreMaterial = new THREE.MeshStandardMaterial({ color: 0x151515, emissive: 0xf04a24, emissiveIntensity: .55, metalness: .7, roughness: .24 });
  const wireMaterial = new THREE.MeshBasicMaterial({ color: 0xf04a24, wireframe: true, transparent: true, opacity: 0 });
  const acousticMeshMaterial = new THREE.MeshPhysicalMaterial({ color: 0x101213, roughness: .94, sheen: .72, sheenColor: 0x595d5b, transparent: true, opacity: .94 });

  const pieces = [];
  const register = (mesh, base, explode, type = "shell") => {
    mesh.position.copy(base);
    mesh.userData.base = base.clone();
    mesh.userData.explode = explode.clone();
    mesh.userData.type = type;
    mesh.traverse((child) => {
      if (!child.isMesh) return;
      child.castShadow = true;
      child.receiveShadow = true;
    });
    product.add(mesh);
    pieces.push(mesh);
    return mesh;
  };

  const roundedPath = (target, width, height, radius) => {
    const x = -width / 2;
    const y = -height / 2;
    target.moveTo(x + radius, y);
    target.lineTo(x + width - radius, y);
    target.quadraticCurveTo(x + width, y, x + width, y + radius);
    target.lineTo(x + width, y + height - radius);
    target.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    target.lineTo(x + radius, y + height);
    target.quadraticCurveTo(x, y + height, x, y + height - radius);
    target.lineTo(x, y + radius);
    target.quadraticCurveTo(x, y, x + radius, y);
  };

  const roundedGeometry = (width, height, depth, radius = .28) => {
    const shape = new THREE.Shape();
    roundedPath(shape, width, height, radius);
    const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSegments: 4, steps: 1, bevelSize: .04, bevelThickness: .04, curveSegments: 10 });
    geometry.center();
    return geometry;
  };

  const roundedRingGeometry = (width, height, thickness, depth, radius = .3) => {
    const shape = new THREE.Shape();
    roundedPath(shape, width, height, radius);
    const hole = new THREE.Path();
    roundedPath(hole, width - thickness * 2, height - thickness * 2, Math.max(.08, radius - thickness));
    shape.holes.push(hole);
    const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSegments: 3, steps: 1, bevelSize: .035, bevelThickness: .035, curveSegments: 9 });
    geometry.center();
    return geometry;
  };

  const bandCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.02, .55, 0), new THREE.Vector3(-1.98, 1.72, 0),
    new THREE.Vector3(-1.28, 2.62, 0), new THREE.Vector3(0, 2.96, 0),
    new THREE.Vector3(1.28, 2.62, 0), new THREE.Vector3(1.98, 1.72, 0), new THREE.Vector3(2.02, .55, 0)
  ]);
  const band = register(new THREE.Mesh(new THREE.TubeGeometry(bandCurve, 96, .13, 14, false), shellMaterial), new THREE.Vector3(0, 0, -.12), new THREE.Vector3(0, 1.25, -.8), "band");
  const bandRail = register(new THREE.Mesh(new THREE.TubeGeometry(bandCurve, 96, .055, 10, false), metalMaterial), new THREE.Vector3(0, 0, .1), new THREE.Vector3(0, 1.48, -.35), "metal");
  const canopyCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.48, 2.24, 0), new THREE.Vector3(-.78, 2.68, 0),
    new THREE.Vector3(0, 2.8, 0), new THREE.Vector3(.78, 2.68, 0), new THREE.Vector3(1.48, 2.24, 0)
  ]);
  const canopy = register(new THREE.Mesh(new THREE.TubeGeometry(canopyCurve, 72, .19, 14, false), cushionMaterial), new THREE.Vector3(0, 0, .06), new THREE.Vector3(0, 1.78, .4), "cushion");

  const hotspotTargets = { band: canopy, driver: null, core: null };
  [-1, 1].forEach((side) => {
    const x = side * 1.86;
    const shell = register(new THREE.Mesh(roundedGeometry(1.48, 1.82, .38, .36), shellMaterial), new THREE.Vector3(x, -.46, -.22), new THREE.Vector3(side * 1.12, 0, -1.05), "shell");

    const shellDetail = register(new THREE.Mesh(roundedRingGeometry(1.31, 1.65, .1, .08, .3), accentMaterial), new THREE.Vector3(x, -.46, .015), new THREE.Vector3(side * 1.38, 0, -.48), "accent");

    const driver = new THREE.Mesh(new THREE.CylinderGeometry(.55, .55, .15, 56), membraneMaterial);
    driver.rotation.x = Math.PI / 2;
    register(driver, new THREE.Vector3(x, -.46, .13), new THREE.Vector3(side * 1.72, 0, .42), "internal");

    const diaphragm = new THREE.Mesh(new THREE.CylinderGeometry(.39, .48, .07, 56), accentMaterial);
    diaphragm.rotation.x = Math.PI / 2;
    register(diaphragm, new THREE.Vector3(x, -.46, .23), new THREE.Vector3(side * 2.04, 0, .82), "internal");

    const core = new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, .2, 32), coreMaterial);
    core.rotation.x = Math.PI / 2;
    register(core, new THREE.Vector3(x, -.46, .29), new THREE.Vector3(side * 2.38, 0, .18), "core");

    const grille = new THREE.Mesh(new THREE.CircleGeometry(.53, 48), wireMaterial.clone());
    register(grille, new THREE.Vector3(x, -.46, .345), new THREE.Vector3(side * 1.86, 0, 1.24), "wire");

    const acousticMesh = new THREE.Mesh(new THREE.CircleGeometry(.54, 56), acousticMeshMaterial.clone());
    register(acousticMesh, new THREE.Vector3(x, -.46, .455), new THREE.Vector3(side * 1.72, 0, 1.42), "cover");

    const cushion = register(new THREE.Mesh(roundedRingGeometry(1.42, 1.74, .24, .26, .38), cushionMaterial), new THREE.Vector3(x, -.46, .49), new THREE.Vector3(side * 1.42, 0, 1.58), "cushion");

    const sensor = new THREE.Mesh(new THREE.CircleGeometry(.065, 20), coreMaterial);
    register(sensor, new THREE.Vector3(x + side * .38, -.05, .64), new THREE.Vector3(side * 1.55, .3, 1.82), "core");

    if (side === 1) {
      hotspotTargets.driver = driver;
      hotspotTargets.core = core;
    }
  });

  const yokeMaterial = new THREE.MeshStandardMaterial({ color: 0x858986, metalness: .97, roughness: .14 });
  [-1, 1].forEach((side) => {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, 1.12, 18), yokeMaterial);
    register(arm, new THREE.Vector3(side * 2.02, .86, -.02), new THREE.Vector3(side * .8, .62, -.35), "metal");
    const yokeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 2.02, .34, 0),
      new THREE.Vector3(side * 2.28, .1, 0),
      new THREE.Vector3(side * 2.34, -.48, 0),
      new THREE.Vector3(side * 2.12, -.84, 0)
    ]);
    const yoke = new THREE.Mesh(new THREE.TubeGeometry(yokeCurve, 42, .065, 10, false), yokeMaterial);
    register(yoke, new THREE.Vector3(0, 0, 0), new THREE.Vector3(side * 1.05, .34, -.2), "metal");
  });

  const crown = new THREE.Mesh(new THREE.CylinderGeometry(.17, .17, .22, 28), yokeMaterial);
  crown.position.set(2.38, .12, -.03);
  crown.rotation.z = Math.PI / 2;
  register(crown, crown.position.clone(), new THREE.Vector3(1.3, .55, -.35), "metal");
  const modeButton = new THREE.Mesh(roundedGeometry(.13, .34, .1, .055), yokeMaterial);
  register(modeButton, new THREE.Vector3(-2.49, .08, -.02), new THREE.Vector3(-1.28, .42, -.22), "metal");

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(28, 28), new THREE.ShadowMaterial({ color: 0x2a2825, transparent: true, opacity: .13 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -3.15;
  floor.receiveShadow = true;
  scene.add(floor);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.55, .008, 8, 180), new THREE.MeshBasicMaterial({ color: 0xf04a24, transparent: true, opacity: .34 }));
  ring.rotation.x = 1.22;
  scene.add(ring);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x796d62, 2.2));
  const keyLight = new THREE.SpotLight(0xffffff, 110, 28, .52, .72, 1.2);
  keyLight.position.set(6, 8, 10);
  keyLight.castShadow = !coarsePointer.matches;
  scene.add(keyLight);
  const signalLight = new THREE.PointLight(0xf04a24, 44, 16, 2);
  signalLight.position.set(-5, 1, 4);
  scene.add(signalLight);
  const coolLight = new THREE.PointLight(0x6b8cff, 22, 14, 2);
  coolLight.position.set(5, -3, 2);
  scene.add(coolLight);

  finishButtons.forEach((button) => button.addEventListener("click", () => {
    const name = button.dataset.finish;
    const finish = finishes[name];
    if (!finish) return;
    finishButtons.forEach((item) => {
      const active = item === button;
      item.classList.toggle("is-active", active);
      item.setAttribute("aria-pressed", String(active));
    });
    shellMaterial.color.setHex(finish.shell);
    shellMaterial.roughness = finish.roughness;
    metalMaterial.color.setHex(finish.metal);
    accentMaterial.color.setHex(finish.accent);
    accentMaterial.emissive.setHex(finish.accent);
    coreMaterial.emissive.setHex(finish.accent);
    signalLight.color.setHex(finish.accent);
    status.textContent = `${button.textContent.trim()} finish applied.`;
  }));

  const pointer = new THREE.Vector2();
  const pointerSmooth = new THREE.Vector2();
  let dragging = false;
  let dragStart = new THREE.Vector2();
  let dragRotation = new THREE.Vector2();
  let dragTarget = new THREE.Vector2();

  addEventListener("pointermove", (event) => {
    pointer.x = event.clientX / innerWidth - .5;
    pointer.y = event.clientY / innerHeight - .5;
    document.documentElement.style.setProperty("--light-x", `${event.clientX / innerWidth * 100}%`);
    document.documentElement.style.setProperty("--light-y", `${event.clientY / innerHeight * 100}%`);
    if (dragging && freeView) {
      dragTarget.x = dragRotation.x + (event.clientX - dragStart.x) * .005;
      dragTarget.y = dragRotation.y + (event.clientY - dragStart.y) * .005;
    }
  }, { passive: true });
  canvas.addEventListener("pointerdown", (event) => {
    if (!freeView) return;
    dragging = true;
    dragStart.set(event.clientX, event.clientY);
    dragRotation.copy(dragTarget);
    canvas.setPointerCapture?.(event.pointerId);
  });
  canvas.addEventListener("pointerup", () => { dragging = false; });

  const clamp01 = (value) => Math.min(1, Math.max(0, value));
  const smoothstep = (start, end, value) => {
    const x = clamp01((value - start) / (end - start));
    return x * x * (3 - 2 * x);
  };
  const worldPosition = new THREE.Vector3();

  const updateHotspots = () => {
    hotspots.forEach((hotspot) => {
      const target = hotspotTargets[hotspot.dataset.hotspot];
      if (!target) return;
      target.getWorldPosition(worldPosition);
      const projected = worldPosition.clone().project(camera);
      const x = (projected.x * .5 + .5) * innerWidth;
      const y = (-projected.y * .5 + .5) * innerHeight;
      hotspot.style.transform = `translate3d(${x}px, ${y}px, 0) translate(16px, -50%)`;
      hotspot.style.visibility = projected.z > 1 ? "hidden" : "visible";
    });
  };

  let visible = true;
  document.addEventListener("visibilitychange", () => { visible = !document.hidden; });
  const clock = new THREE.Clock();
  const render = (time = 0) => {
    requestAnimationFrame(render);
    if (!visible) return;
    const delta = Math.min(clock.getDelta(), .05);
    smoothProgress += (targetProgress - smoothProgress) * (reducedMotion.matches ? 1 : Math.min(1, delta * 4.2));
    pointerSmooth.lerp(pointer, .035);
    const explodeIn = smoothstep(.22, .5, smoothProgress);
    const explodeOut = smoothstep(.7, .9, smoothProgress);
    const explode = explodeIn * (1 - explodeOut);
    const xray = smoothstep(.47, .58, smoothProgress) * (1 - smoothstep(.68, .79, smoothProgress));
    const dark = smoothstep(.47, .56, smoothProgress) * (1 - smoothstep(.67, .78, smoothProgress));

    pieces.forEach((piece, index) => {
      const base = piece.userData.base;
      const offset = piece.userData.explode;
      const target = base.clone().addScaledVector(offset, explode);
      target.y += Math.sin(time * .0007 + index * .8) * .025 * explode;
      piece.position.lerp(target, .075);
      if (piece.userData.type === "wire") piece.material.opacity = .08 + xray * .72;
      if (piece.userData.type === "cover") piece.material.opacity = .94 - explode * .42 - xray * .48;
    });
    shellMaterial.opacity = 1 - xray * .76;
    shellMaterial.depthWrite = xray < .45;
    accentMaterial.emissiveIntensity = .25 + xray * .85 + Math.sin(time * .0015) * .06;
    coreMaterial.emissiveIntensity = .45 + xray * 1.45;

    const warm = new THREE.Color(0xe9e4da);
    const night = new THREE.Color(0x17191d);
    scene.background.copy(warm).lerp(night, dark);
    scene.fog.color.copy(scene.background);
    floor.material.opacity = .13 * (1 - dark);

    const stageRotation = smoothProgress * Math.PI * .82;
    rig.position.x += (((innerWidth < 760 ? 0 : 1.35) * (1 - explode * .42)) - rig.position.x) * .035;
    rig.position.y += ((innerWidth < 760 ? 1.15 : -.05) - rig.position.y) * .035;
    const guidedY = -.28 + stageRotation + pointerSmooth.x * .22;
    const guidedX = -.05 + Math.sin(smoothProgress * Math.PI * 2) * .11 + pointerSmooth.y * .12;
    product.rotation.y += (((freeView ? dragTarget.x : guidedY)) - product.rotation.y) * .045;
    product.rotation.x += (((freeView ? dragTarget.y : guidedX)) - product.rotation.x) * .045;
    product.rotation.z = Math.sin(time * .00034) * .012;
    product.scale.lerp(new THREE.Vector3(zoom, zoom, zoom), .06);
    ring.rotation.z += .00045;
    ring.material.opacity = .18 + explode * .38;
    keyLight.position.x = 4 + pointerSmooth.x * 9;
    keyLight.position.y = 6 - pointerSmooth.y * 8;
    signalLight.position.x = -4 + pointerSmooth.x * 7;

    camera.position.z += ((innerWidth < 760 ? 12.8 : 11.5) - camera.position.z) * .035;
    camera.lookAt(innerWidth < 760 ? 0 : 1.05, innerWidth < 760 ? 1 : 0, 0);
    updateHotspots();
    renderer.render(scene, camera);
  };

  const resize = () => {
    camera.aspect = innerWidth / innerHeight;
    camera.fov = innerWidth < 760 ? 46 : 37;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio, coarsePointer.matches ? 1.2 : 1.55));
    renderer.setSize(innerWidth, innerHeight);
  };
  addEventListener("resize", resize, { passive: true });

  const materializeStarted = performance.now();
  const advanceMaterialize = (now) => {
    const loadProgress = Math.min(1, (now - materializeStarted) / 1050);
    loaderValue.textContent = String(Math.floor(loadProgress * 100)).padStart(2, "0");
    loaderFill.style.transform = `scaleX(${loadProgress})`;
    if (loadProgress < 1) requestAnimationFrame(advanceMaterialize);
    else {
      loader.classList.add("is-complete");
      document.body.classList.add("is-ready");
    }
  };
  requestAnimationFrame(advanceMaterialize);

  render();
})();
