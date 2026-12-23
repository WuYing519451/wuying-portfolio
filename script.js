(() => {
  const body = document.body;
  const menuButton = document.querySelector(".menu-button");
  const nav = document.querySelector(".site-nav");
  const header = document.querySelector(".site-header");
  const toast = document.querySelector(".toast");
  const copyButtons = [...document.querySelectorAll("[data-copy]")];
  const menuLabel = menuButton?.querySelector(".sr-only");
  const orbHero = document.querySelector(".orb-hero");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const i18n = window.PORTFOLIO_I18N || { text: {}, attributes: {}, pages: {} };
  const navShell = document.querySelector(".nav-shell");
  const originalTitle = document.title;
  const originalDescription = document.querySelector('meta[name="description"]')?.getAttribute("content") || "";

  let languageSwitch = null;
  if (navShell) {
    languageSwitch = document.createElement("div");
    languageSwitch.className = "language-switch";
    languageSwitch.setAttribute("role", "group");
    languageSwitch.setAttribute("aria-label", "Language / 语言");
    languageSwitch.innerHTML = `
      <button class="language-btn is-active" type="button" data-set-lang="zh" aria-pressed="true">中</button>
      <span aria-hidden="true">/</span>
      <button class="language-btn" type="button" data-set-lang="en" aria-pressed="false">EN</button>
    `;
    navShell.appendChild(languageSwitch);
  }

  const pagePath = window.location.pathname;
  const pageFile = pagePath.split("/").pop() || "index.html";
  const pageKey = pagePath.includes("/cases/") ? `cases/${pageFile}` : pageFile;
  const originalTextNodes = new Map();
  const originalAttributes = new Map();

  const textWalker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      if (!node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
      if (node.parentElement?.closest("script, style, noscript")) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    }
  });
  while (textWalker.nextNode()) {
    originalTextNodes.set(textWalker.currentNode, textWalker.currentNode.nodeValue);
  }
  document.querySelectorAll("[aria-label]").forEach((element) => {
    originalAttributes.set(element, element.getAttribute("aria-label"));
  });

  const normalizeText = (value) => value.trim().replace(/\s+/g, " ");

  function setMenuState(isOpen, restoreFocus = false) {
    const english = body.dataset.lang === "en";
    const label = english
      ? (isOpen ? "Close navigation" : "Open navigation")
      : (isOpen ? "关闭导航" : "打开导航");
    body.classList.toggle("nav-open", isOpen);
    menuButton?.setAttribute("aria-expanded", String(isOpen));
    menuButton?.setAttribute("aria-label", label);
    if (menuLabel) menuLabel.textContent = label;
    if (!isOpen && restoreFocus) menuButton?.focus();
  }

  function closeMenu() {
    setMenuState(false);
  }

  menuButton?.addEventListener("click", () => {
    setMenuState(!body.classList.contains("nav-open"));
  });

  nav?.querySelectorAll("a").forEach((link) => link.addEventListener("click", closeMenu));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && body.classList.contains("nav-open")) {
      setMenuState(false, true);
    }
  });
  window.addEventListener("resize", () => {
    if (window.innerWidth > 820) closeMenu();
  });

  function applyLanguage(language, persist = true) {
    const safeLanguage = language === "en" ? "en" : "zh";
    body.dataset.lang = safeLanguage;
    document.documentElement.lang = safeLanguage === "en" ? "en" : "zh-CN";

    originalTextNodes.forEach((original, node) => {
      if (node.parentElement?.closest("[data-i18n-zh][data-i18n-en]")) return;
      const key = normalizeText(original);
      const translated = safeLanguage === "en" ? i18n.text?.[key] : null;
      if (translated) {
        const leading = original.match(/^\s*/)?.[0] || "";
        const trailing = original.match(/\s*$/)?.[0] || "";
        node.nodeValue = `${leading}${translated}${trailing}`;
      } else {
        node.nodeValue = original;
      }
    });

    document.querySelectorAll("[data-i18n-zh][data-i18n-en]").forEach((element) => {
      const text = safeLanguage === "en" ? element.dataset.i18nEn : element.dataset.i18nZh;
      if (!text) return;
      const textNode = [...element.childNodes].find((child) => child.nodeType === Node.TEXT_NODE);
      if (!textNode) return;
      textNode.nodeValue = text;
    });

    originalAttributes.forEach((original, element) => {
      const translated = safeLanguage === "en" ? i18n.attributes?.[normalizeText(original)] : null;
      element.setAttribute("aria-label", translated || original);
    });

    const pageMeta = i18n.pages?.[pageKey];
    document.title = safeLanguage === "en" && pageMeta?.title ? pageMeta.title : originalTitle;
    const description = document.querySelector('meta[name="description"]');
    if (description) {
      description.setAttribute("content", safeLanguage === "en" && pageMeta?.description ? pageMeta.description : originalDescription);
    }

    languageSwitch?.querySelectorAll("[data-set-lang]").forEach((button) => {
      const active = button.dataset.setLang === safeLanguage;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });

    if (menuButton) {
      const isOpen = body.classList.contains("nav-open");
      const label = safeLanguage === "en"
        ? (isOpen ? "Close navigation" : "Open navigation")
        : (isOpen ? "关闭导航" : "打开导航");
      menuButton.setAttribute("aria-label", label);
      if (menuLabel) menuLabel.textContent = label;
    }

    if (persist) {
      try {
        localStorage.setItem("portfolio-language-v5", safeLanguage);
      } catch (error) {
        // Language switching still works without persistence.
      }
    }
  }

  languageSwitch?.querySelectorAll("[data-set-lang]").forEach((button) => {
    button.addEventListener("click", () => applyLanguage(button.dataset.setLang));
  });

  let initialLanguage = "zh";
  try {
    initialLanguage = localStorage.getItem("portfolio-language-v5") || "zh";
  } catch (error) {
    initialLanguage = "zh";
  }
  applyLanguage(initialLanguage, false);

  function updateHeader() {
    header?.classList.toggle("is-scrolled", window.scrollY > 8);
  }
  updateHeader();
  window.addEventListener("scroll", updateHeader, { passive: true });

  const orbScene = document.querySelector("#orb-scene");
  if (orbScene && reduceMotion.matches) orbScene.classList.add("is-fallback");
  let orbProgress = 0;
  const rootStyle = document.documentElement.style;
  const clamp01 = (value) => Math.min(1, Math.max(0, value));
  const lerp = (start, end, amount) => start + (end - start) * amount;
  const smoothstep = (start, end, value) => {
    const amount = clamp01((value - start) / (end - start));
    return amount * amount * (3 - 2 * amount);
  };

  function getOrbProgress() {
    if (!orbHero) return 0;
    return window.scrollY / Math.max(1, window.innerHeight);
  }

  async function initOrbScene() {
    if (!orbHero || !orbScene || reduceMotion.matches) return;

    try {
      const THREE = await import("./assets/three.module.min.js");
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 100);
      camera.position.z = 4.8;

      const renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance"
      });
      renderer.setClearColor(0x000000, 0);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.domElement.className = "orb-webgl-canvas";
      orbScene.appendChild(renderer.domElement);
      body.classList.add("orb-motion");

      const noise = `
        vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
        vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
        vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
        vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

        float snoise(vec3 v) {
          const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
          const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
          vec3 i = floor(v + dot(v, C.yyy));
          vec3 x0 = v - i + dot(i, C.xxx);
          vec3 g = step(x0.yzx, x0.xyz);
          vec3 l = 1.0 - g;
          vec3 i1 = min(g.xyz, l.zxy);
          vec3 i2 = max(g.xyz, l.zxy);
          vec3 x1 = x0 - i1 + C.xxx;
          vec3 x2 = x0 - i2 + C.yyy;
          vec3 x3 = x0 - D.yyy;
          i = mod289(i);
          vec4 p = permute(permute(permute(
            i.z + vec4(0.0, i1.z, i2.z, 1.0))
            + i.y + vec4(0.0, i1.y, i2.y, 1.0))
            + i.x + vec4(0.0, i1.x, i2.x, 1.0));
          float n_ = 0.142857142857;
          vec3 ns = n_ * D.wyz - D.xzx;
          vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
          vec4 x_ = floor(j * ns.z);
          vec4 y_ = floor(j - 7.0 * x_);
          vec4 x = x_ * ns.x + ns.yyyy;
          vec4 y = y_ * ns.x + ns.yyyy;
          vec4 h = 1.0 - abs(x) - abs(y);
          vec4 b0 = vec4(x.xy, y.xy);
          vec4 b1 = vec4(x.zw, y.zw);
          vec4 s0 = floor(b0) * 2.0 + 1.0;
          vec4 s1 = floor(b1) * 2.0 + 1.0;
          vec4 sh = -step(h, vec4(0.0));
          vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
          vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
          vec3 p0 = vec3(a0.xy, h.x);
          vec3 p1 = vec3(a0.zw, h.y);
          vec3 p2 = vec3(a1.xy, h.z);
          vec3 p3 = vec3(a1.zw, h.w);
          vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
          p0 *= norm.x;
          p1 *= norm.y;
          p2 *= norm.z;
          p3 *= norm.w;
          vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
          m = m * m;
          return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
        }
      `;

      const vertexShader = `
        uniform float time;
        uniform float amplitude;
        varying vec3 vNormal;
        varying vec3 vPosition;
        ${noise}
        void main() {
          float displacement = snoise(position * 2.05 + time * 0.48) * amplitude;
          vec3 newPosition = position + normal * displacement;
          vNormal = normal;
          vPosition = newPosition;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(newPosition, 1.0);
        }
      `;

      const fragmentShader = `
        uniform vec3 color;
        uniform vec3 pointLightPos;
        uniform float opacity;
        varying vec3 vNormal;
        varying vec3 vPosition;
        void main() {
          vec3 normal = normalize(vNormal);
          vec3 lightDir = normalize(pointLightPos - vPosition);
          float diffuse = max(dot(normal, lightDir), 0.0);
          float fresnel = 1.0 - abs(dot(normal, vec3(0.0, 0.0, 1.0)));
          float contrast = pow(diffuse, 1.5) * 1.35 + pow(fresnel, 2.15) * 1.15 + 0.08;
          contrast = smoothstep(0.06, 0.94, contrast);
          vec3 finalColor = color * (0.35 + contrast * 0.95);
          gl_FragColor = vec4(finalColor, opacity * (0.55 + contrast * 0.45));
        }
      `;

      function makeMaterial(color, opacity, amplitude) {
        return new THREE.ShaderMaterial({
          uniforms: {
            time: { value: 0 },
            amplitude: { value: amplitude },
            color: { value: new THREE.Color(color) },
            opacity: { value: opacity },
            pointLightPos: { value: new THREE.Vector3(1.8, 1.5, 3.2) }
          },
          vertexShader,
          fragmentShader,
          wireframe: true,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending
        });
      }

      const smallViewport = window.innerWidth <= 760;
      const mainGeometry = new THREE.IcosahedronGeometry(1.18, smallViewport ? 28 : 40);
      const innerGeometry = new THREE.IcosahedronGeometry(1.02, smallViewport ? 18 : 24);
      const mainMaterial = makeMaterial("#ffe0f0", 0.94, 0.17);
      const innerMaterial = makeMaterial("#ff72b8", 0.54, 0.12);
      const mainMesh = new THREE.Mesh(mainGeometry, mainMaterial);
      const innerMesh = new THREE.Mesh(innerGeometry, innerMaterial);
      mainMesh.frustumCulled = false;
      innerMesh.frustumCulled = false;
      scene.add(innerMesh, mainMesh);

      let width = 1;
      let height = 1;
      let baseScale = 1;
      let currentProgress = 0;
      let targetProgress = orbProgress;
      let lastFrame = performance.now();
      let elapsed = 0;
      let rafId = 0;
      let running = !reduceMotion.matches;

      function resizeScene() {
        width = Math.max(1, orbScene.clientWidth);
        height = Math.max(1, orbScene.clientHeight);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        renderer.setSize(width, height, false);

        const viewHeight = 2 * camera.position.z * Math.tan((camera.fov * Math.PI) / 360);
        const fitScale = (viewHeight * camera.aspect * 0.82) / (1.18 * 2);
        baseScale = Math.min(1, fitScale);
      }

      function setScaleAndPosition() {
        const mobile = window.innerWidth <= 760;
        const firstStage = smoothstep(0, 1, currentProgress);
        const secondStage = smoothstep(1, 2, currentProgress);
        const viewWidth = 2 * camera.position.z * Math.tan((camera.fov * Math.PI) / 360) * camera.aspect;
        const leftEdge = -viewWidth * 0.5 * 0.96;
        const xPosition = lerp(lerp(0, leftEdge, firstStage), 0, secondStage);
        const startY = mobile ? 0.14 : 0.18;
        const sideY = mobile ? 0.48 : 0.64;
        const yLift = lerp(lerp(startY, sideY, firstStage), 0, secondStage);
        const startScale = baseScale;
        const sideScale = baseScale * (mobile ? 1.16 : 1.5);
        const finalScale = baseScale * (mobile ? 2.25 : 3.15);
        const scale = lerp(lerp(startScale, sideScale, firstStage), finalScale, secondStage);
        const opacityFade = smoothstep(1.72, 2.08, currentProgress);
        const mainOpacity = lerp(0.94, 0.2, opacityFade);
        const innerOpacity = lerp(0.54, 0.1, opacityFade);
        mainMesh.scale.setScalar(scale);
        innerMesh.scale.setScalar(scale * 0.96);
        mainMesh.position.x = xPosition;
        innerMesh.position.x = xPosition;
        mainMesh.position.y = yLift;
        innerMesh.position.y = yLift;
        mainMaterial.uniforms.opacity.value = mainOpacity;
        innerMaterial.uniforms.opacity.value = innerOpacity;
      }

      function renderFrame(now) {
        const reduced = reduceMotion.matches;
        const delta = Math.min(48, now - lastFrame || 16);
        lastFrame = now;

        if (!reduced && running) {
          elapsed += delta;
          currentProgress = targetProgress;
          mainMaterial.uniforms.time.value = elapsed * 0.00052;
          innerMaterial.uniforms.time.value = elapsed * 0.00044 + 8;
          mainMesh.rotation.y += delta * 0.00036;
          mainMesh.rotation.x += delta * 0.00012;
          innerMesh.rotation.y -= delta * 0.00024;
          innerMesh.rotation.z += delta * 0.00015;
        } else {
          currentProgress = 0;
        }

        setScaleAndPosition();
        renderer.render(scene, camera);
        rafId = !reduced && running ? window.requestAnimationFrame(renderFrame) : 0;
      }

      function updatePointerLight(event) {
        const x = (event.clientX / window.innerWidth) * 2 - 1;
        const y = -(event.clientY / window.innerHeight) * 2 + 1;
        const direction = new THREE.Vector3(x, y, 0.5)
          .unproject(camera)
          .sub(camera.position)
          .normalize();
        const distance = -camera.position.z / direction.z;
        const lightPosition = camera.position.clone().add(direction.multiplyScalar(distance));
        mainMaterial.uniforms.pointLightPos.value.copy(lightPosition);
        innerMaterial.uniforms.pointLightPos.value.copy(lightPosition);
      }

      window.addEventListener("pointermove", updatePointerLight, { passive: true });
      window.addEventListener("resize", resizeScene);
      reduceMotion.addEventListener?.("change", (event) => {
        running = !event.matches;
        if (running) {
          lastFrame = performance.now();
          if (!rafId) rafId = window.requestAnimationFrame(renderFrame);
        } else {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
          currentProgress = 0;
          setScaleAndPosition();
          renderer.render(scene, camera);
        }
      });

      resizeScene();
      setScaleAndPosition();
      renderer.render(scene, camera);
      window.requestAnimationFrame(() => {
        orbScene.classList.remove("is-fallback");
        orbScene.classList.add("is-webgl");
      });
      rafId = window.requestAnimationFrame(renderFrame);

      window.addEventListener("pagehide", () => {
        window.cancelAnimationFrame(rafId);
        window.removeEventListener("pointermove", updatePointerLight);
        window.removeEventListener("resize", resizeScene);
        mainGeometry.dispose();
        innerGeometry.dispose();
        mainMaterial.dispose();
        innerMaterial.dispose();
        renderer.dispose();
      }, { once: true });

      return {
        setProgress(progress) {
          targetProgress = progress;
          if (reduceMotion.matches) {
            currentProgress = 0;
            setScaleAndPosition();
            renderer.render(scene, camera);
          }
        }
      };
    } catch (error) {
      orbScene.classList.remove("is-webgl");
      orbScene.classList.add("is-fallback");
      body.classList.remove("orb-motion");
      return null;
    }
  }

  let orbController = null;
  function updateOrbScale() {
    if (!orbHero) return;
    const progress = reduceMotion.matches ? 0 : getOrbProgress();
    orbProgress = progress;
    const mobile = window.innerWidth <= 760;
    const firstStage = smoothstep(0, 1, progress);
    const secondStage = smoothstep(1, 2, progress);
    const fallbackScale = lerp(
      lerp(1, mobile ? 1.16 : 1.5, firstStage),
      mobile ? 2.25 : 3.15,
      secondStage
    );
    orbHero.style.setProperty("--orb-scale", fallbackScale.toFixed(3));
    rootStyle.setProperty("--intro-opacity", (1 - smoothstep(0.08, 0.46, progress)).toFixed(3));
    const workProgress = smoothstep(1.38, 1.68, progress);
    rootStyle.setProperty("--work-opacity", workProgress.toFixed(3));
    rootStyle.setProperty("--work-enter-y", `${((1 - workProgress) * 72).toFixed(2)}px`);
    rootStyle.setProperty("--radial-mask-opacity", smoothstep(1.86, 2.16, progress).toFixed(3));
    orbController?.setProgress(progress);
  }

  updateOrbScale();
  window.addEventListener("scroll", updateOrbScale, { passive: true });
  window.addEventListener("resize", updateOrbScale);
  reduceMotion.addEventListener?.("change", updateOrbScale);

  if (orbScene && orbHero && !reduceMotion.matches) {
    initOrbScene().then((controller) => {
      orbController = controller;
      updateOrbScale();
    });
  }

  document.querySelectorAll("[data-year]").forEach((element) => {
    element.textContent = String(new Date().getFullYear());
  });

  function showToast(message) {
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("is-visible");
    window.clearTimeout(showToast.timeoutId);
    showToast.timeoutId = window.setTimeout(() => toast.classList.remove("is-visible"), 1800);
  }

  async function copyValue(value) {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
    } catch (error) {
      const area = document.createElement("textarea");
      area.value = value;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
  }

  copyButtons.forEach((button) => {
    const label = button.querySelector(".copy-button-label");
    const defaultText = label?.textContent || "复制";

    button.addEventListener("click", async () => {
      await copyValue(button.dataset.copy);
      const itemLabel = button.dataset.copyLabel || "内容";
      showToast(`${itemLabel}已复制`);
      button.classList.add("is-copied");
      if (label) label.textContent = "已复制";
      window.clearTimeout(button.copyResetId);
      button.copyResetId = window.setTimeout(() => {
        button.classList.remove("is-copied");
        if (label) label.textContent = defaultText;
      }, 1600);
    });
  });
})();
