(() => {
  const backdrop = document.querySelector("#case-backdrop");
  if (!backdrop) return;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (reduceMotion.matches) {
    backdrop.classList.add("is-fallback");
    return;
  }

  const scriptUrl = document.currentScript?.src || window.location.href;
  const threeUrl = new URL("./assets/three.module.min.js", scriptUrl).href;

  async function initCaseOrb() {
    try {
      const THREE = await import(threeUrl);
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(44, 1, 0.1, 100);
      camera.position.z = 5.5;

      const renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance"
      });
      renderer.setClearColor(0x000000, 0);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.domElement.className = "case-webgl-canvas";
      renderer.domElement.setAttribute("aria-hidden", "true");
      backdrop.appendChild(renderer.domElement);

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
      const mainMaterial = makeMaterial("#ffe0f0", smallViewport ? 0.22 : 0.32, 0.08);
      const innerMaterial = makeMaterial("#ff72b8", smallViewport ? 0.13 : 0.18, 0.055);
      const mainMesh = new THREE.Mesh(mainGeometry, mainMaterial);
      const innerMesh = new THREE.Mesh(innerGeometry, innerMaterial);
      mainMesh.frustumCulled = false;
      innerMesh.frustumCulled = false;
      scene.add(innerMesh, mainMesh);

      let width = 1;
      let height = 1;
      let elapsed = 0;
      let lastFrame = performance.now();
      let rafId = 0;
      let running = !reduceMotion.matches;

      function resizeScene() {
        width = Math.max(1, backdrop.clientWidth);
        height = Math.max(1, backdrop.clientHeight);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        renderer.setSize(width, height, false);
        positionScene();
      }

      function positionScene() {
        const viewHeight = 2 * camera.position.z * Math.tan((camera.fov * Math.PI) / 360);
        const viewWidth = viewHeight * camera.aspect;
        const scale = (Math.hypot(viewWidth / 2, viewHeight / 2) * 0.72) / 1.18;
        mainMesh.scale.setScalar(scale);
        innerMesh.scale.setScalar(scale * 1.13);
        mainMesh.position.set(0, 0, 0);
        innerMesh.position.set(0, 0, 0);
      }

      function updatePointerLight(event) {
        const x = (event.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
        const y = -(event.clientY / Math.max(1, window.innerHeight)) * 2 + 1;
        const direction = new THREE.Vector3(x, y, 0.5)
          .unproject(camera)
          .sub(camera.position)
          .normalize();
        const distance = -camera.position.z / direction.z;
        const lightPosition = camera.position.clone().add(direction.multiplyScalar(distance));
        mainMaterial.uniforms.pointLightPos.value.copy(lightPosition);
        innerMaterial.uniforms.pointLightPos.value.copy(lightPosition);
      }

      function renderFrame(now) {
        const delta = Math.min(48, now - lastFrame || 16);
        lastFrame = now;

        if (running && !reduceMotion.matches) {
          elapsed += delta;
          mainMaterial.uniforms.time.value = elapsed * 0.00007;
          innerMaterial.uniforms.time.value = elapsed * 0.000055 + 8;
          mainMesh.rotation.y += delta * 0.000018;
          mainMesh.rotation.x += delta * 0.000005;
          innerMesh.rotation.y -= delta * 0.00001;
          innerMesh.rotation.z += delta * 0.000004;
        }

        renderer.render(scene, camera);
        rafId = running && !reduceMotion.matches ? window.requestAnimationFrame(renderFrame) : 0;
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
          renderer.render(scene, camera);
        }
      });

      resizeScene();
      renderer.render(scene, camera);
      window.requestAnimationFrame(() => {
        backdrop.classList.remove("is-fallback");
        backdrop.classList.add("is-webgl");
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
    } catch (error) {
      backdrop.classList.remove("is-webgl");
      backdrop.classList.add("is-fallback");
    }
  }

  initCaseOrb();
})();
