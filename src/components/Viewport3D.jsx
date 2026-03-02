import { useEffect, useRef, forwardRef, useImperativeHandle } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { IK_CHAINS, solveIK, createIKTargetMarker } from '../utils/ikSolver';
import { BONE_GROUPS } from '../utils/poseUtils';
import './Viewport3D.css';

const VignetteShader = {
    uniforms: {
        tDiffuse: { value: null },
        intensity: { value: 0.5 },
    },
    vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
    fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float intensity;
    varying vec2 vUv;
    void main() {
      vec4 color = texture2D(tDiffuse, vUv);
      float dist = distance(vUv, vec2(0.5));
      float vignette = smoothstep(0.8, 0.2, dist * intensity * 2.0);
      color.rgb *= vignette;
      gl_FragColor = color;
    }
  `,
};

const TONE_MAP = {
    ACES: THREE.ACESFilmicToneMapping,
    Reinhard: THREE.ReinhardToneMapping,
    Linear: THREE.LinearToneMapping,
    Cineon: THREE.CineonToneMapping,
};

const MAIN_BONES = [
    'hips', 'spine', 'chest', 'upperChest', 'neck', 'head',
    'leftShoulder', 'leftUpperArm', 'leftLowerArm', 'leftHand',
    'rightShoulder', 'rightUpperArm', 'rightLowerArm', 'rightHand',
    'leftUpperLeg', 'leftLowerLeg', 'leftFoot', 'leftToes',
    'rightUpperLeg', 'rightLowerLeg', 'rightFoot', 'rightToes',
];

function createBoneMarker() {
    const geo = new THREE.SphereGeometry(0.018, 8, 8);
    const mat = new THREE.MeshBasicMaterial({
        color: 0x06b6d4,
        transparent: true,
        opacity: 0.7,
        depthTest: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 9999;
    return mesh;
}

const Viewport3D = forwardRef(function Viewport3D(props, ref) {
    const {
        vrm, activeClip, isPlaying, playbackSpeed,
        onTimeUpdate, onAnimationEnd, appMode, selectedBone,
        onBoneSelected, sceneSettings, lightSettings, postEffects,
        poseToolMode,
    } = props;

    const containerRef = useRef(null);
    const stateRef = useRef({
        renderer: null, scene: null, camera: null, controls: null,
        mixer: null, action: null, clock: new THREE.Clock(),
        frameId: null, vrm: null, model: null,
        grid: null, ground: null,
        dirLight: null, ambientLight: null, rimLight: null, fillLight: null,
        tc: null, composer: null, bloomPass: null, vignettePass: null,
        boneMarkers: [], boneMarkerGroup: null,
        appMode: 'animation', isDraggingGizmo: false,
        poseToolMode: 'rotate',
        ikTargets: [], ikTargetGroup: null, ikLines: [],
        activeIKChain: null,
        bonePositionOffsets: {}, // Track position changes from Move mode
    });

    // Keep appMode and poseToolMode in sync
    useEffect(() => { stateRef.current.appMode = appMode; }, [appMode]);
    useEffect(() => { stateRef.current.poseToolMode = poseToolMode; }, [poseToolMode]);

    useImperativeHandle(ref, () => ({
        getMixer: () => stateRef.current.mixer,
        getAction: () => stateRef.current.action,
        seekTo: (time) => {
            const s = stateRef.current;
            if (s.action && s.mixer) { s.action.time = time; s.mixer.update(0); }
        },
        captureScreenshot: ({ transparent, multiplier }) => {
            const s = stateRef.current;
            if (!s.renderer || !s.scene || !s.camera) return;
            const container = containerRef.current;
            const w = container.clientWidth * multiplier;
            const h = container.clientHeight * multiplier;

            // Hide markers/gizmo for clean screenshot
            const mg = s.boneMarkerGroup;
            const mgVis = mg?.visible; if (mg) mg.visible = false;
            const tcVis = s.tcHelper?.visible; if (s.tcHelper) s.tcHelper.visible = false;

            const offR = new THREE.WebGLRenderer({ antialias: true, alpha: transparent, preserveDrawingBuffer: true });
            offR.setSize(w, h);
            offR.setPixelRatio(1);
            offR.toneMapping = s.renderer.toneMapping;
            offR.toneMappingExposure = s.renderer.toneMappingExposure;
            offR.shadowMap.enabled = true;

            const prevBg = s.scene.background;
            if (transparent) { s.scene.background = null; offR.setClearColor(0x000000, 0); }
            offR.render(s.scene, s.camera);

            const link = document.createElement('a');
            link.href = offR.domElement.toDataURL('image/png');
            link.download = `vroid-screenshot-${Date.now()}.png`;
            link.click();

            if (transparent) s.scene.background = prevBg;
            if (mg) mg.visible = mgVis;
            if (s.tcHelper) s.tcHelper.visible = tcVis;
            offR.dispose();
        },
    }));

    // ── Initialize Three.js scene (runs once) ──
    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;
        const s = stateRef.current;

        const scene = new THREE.Scene();
        scene.background = new THREE.Color(0x1a1a2e);
        scene.fog = new THREE.Fog(0x1a1a2e, 10, 50);
        s.scene = scene;

        const camera = new THREE.PerspectiveCamera(35, container.clientWidth / container.clientHeight, 0.1, 100);
        camera.position.set(0, 1.4, 3.5);
        s.camera = camera;

        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        renderer.setSize(container.clientWidth, container.clientHeight);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.2;
        container.appendChild(renderer.domElement);
        s.renderer = renderer;

        const controls = new OrbitControls(camera, renderer.domElement);
        controls.target.set(0, 0.9, 0);
        controls.enableDamping = true;
        controls.dampingFactor = 0.05;
        controls.minDistance = 1;
        controls.maxDistance = 10;
        controls.update();
        s.controls = controls;

        // TransformControls — bone posing gizmo
        const tc = new TransformControls(camera, renderer.domElement);
        tc.setMode('rotate');
        tc.setSpace('local');
        tc.setSize(0.75);
        // In Three.js 0.183+, TransformControls is not Object3D — add the helper
        const tcHelper = tc.getHelper();
        tcHelper.visible = false;
        tcHelper.enabled = false;
        tc.addEventListener('dragging-changed', (e) => {
            controls.enabled = !e.value;
            s.isDraggingGizmo = e.value;
        });
        // Handle gizmo changes: IK solving + translate position tracking
        tc.addEventListener('change', () => {
            if (!s.isDraggingGizmo || !s.vrm) return;

            // In translate mode: save bone position offset so it survives vrm.update()
            if (s.poseToolMode === 'translate' && tc.object) {
                // Find which bone this node belongs to using BONE_GROUPS
                const allBoneNames = Object.values(BONE_GROUPS).flat();
                for (const bn of allBoneNames) {
                    const node = s.vrm.humanoid.getNormalizedBoneNode(bn);
                    if (node === tc.object) {
                        s.bonePositionOffsets[bn] = tc.object.position.clone();
                        break;
                    }
                }
            }

            // In IK mode: solve IK chain or apply position
            if (s.poseToolMode === 'ik' && s.activeIKChain) {
                const chain = s.activeIKChain;
                const target = s.ikTargets.find(t => t.userData.chainId === chain.id);
                if (!target) return;
                const targetPos = new THREE.Vector3();
                target.getWorldPosition(targetPos);

                if (chain.isPositionOnly) {
                    // Position-only chain (hips): directly set bone position
                    const rootNode = s.vrm.humanoid.getNormalizedBoneNode(chain.root);
                    if (rootNode) {
                        // Convert world target to local position relative to parent
                        if (rootNode.parent) {
                            const parentWorldInv = new THREE.Matrix4();
                            rootNode.parent.updateWorldMatrix(true, false);
                            parentWorldInv.copy(rootNode.parent.matrixWorld).invert();
                            const localPos = targetPos.clone().applyMatrix4(parentWorldInv);
                            rootNode.position.copy(localPos);
                        } else {
                            rootNode.position.copy(targetPos);
                        }
                        s.bonePositionOffsets[chain.root] = rootNode.position.clone();
                        s.vrm.update(0);
                    }
                } else {
                    // Normal IK chain: solve
                    const rootNode = s.vrm.humanoid.getNormalizedBoneNode(chain.root);
                    const midNode = s.vrm.humanoid.getNormalizedBoneNode(chain.mid);
                    const endNode = s.vrm.humanoid.getNormalizedBoneNode(chain.end);
                    if (rootNode && midNode && endNode) {
                        solveIK(rootNode, midNode, endNode, targetPos, 15);
                        s.vrm.update(0);
                    }
                }
            }
        });
        scene.add(tcHelper);
        s.tc = tc;
        s.tcHelper = tcHelper;

        // Bone markers group
        const bmg = new THREE.Group();
        bmg.visible = false;
        scene.add(bmg);
        s.boneMarkerGroup = bmg;

        // IK targets group
        const ikg = new THREE.Group();
        ikg.visible = false;
        scene.add(ikg);
        s.ikTargetGroup = ikg;

        // Lighting
        s.ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
        scene.add(s.ambientLight);

        s.dirLight = new THREE.DirectionalLight(0xffffff, 1.5);
        s.dirLight.position.set(3, 5, 3);
        s.dirLight.castShadow = true;
        s.dirLight.shadow.mapSize.set(2048, 2048);
        s.dirLight.shadow.camera.near = 0.1;
        s.dirLight.shadow.camera.far = 20;
        s.dirLight.shadow.camera.left = -3;
        s.dirLight.shadow.camera.right = 3;
        s.dirLight.shadow.camera.top = 3;
        s.dirLight.shadow.camera.bottom = -3;
        scene.add(s.dirLight);

        s.fillLight = new THREE.DirectionalLight(0x06b6d4, 0.3);
        s.fillLight.position.set(-3, 2, -3);
        scene.add(s.fillLight);

        s.rimLight = new THREE.DirectionalLight(0x7c3aed, 0.4);
        s.rimLight.position.set(0, 3, -5);
        scene.add(s.rimLight);

        // Grid + Ground
        s.grid = new THREE.GridHelper(20, 40, 0x3a3a5e, 0x2a2a4e);
        s.grid.material.opacity = 0.5;
        s.grid.material.transparent = true;
        scene.add(s.grid);

        const groundGeo = new THREE.PlaneGeometry(20, 20);
        const groundMat = new THREE.MeshStandardMaterial({ color: 0x16162a, roughness: 0.9, metalness: 0.1 });
        s.ground = new THREE.Mesh(groundGeo, groundMat);
        s.ground.rotation.x = -Math.PI / 2;
        s.ground.position.y = -0.001;
        s.ground.receiveShadow = true;
        scene.add(s.ground);

        // Post-processing
        s.composer = new EffectComposer(renderer);
        s.composer.addPass(new RenderPass(scene, camera));

        s.bloomPass = new UnrealBloomPass(
            new THREE.Vector2(container.clientWidth, container.clientHeight), 0.5, 0.4, 0.8
        );
        s.bloomPass.enabled = false;
        s.composer.addPass(s.bloomPass);

        s.vignettePass = new ShaderPass(VignetteShader);
        s.vignettePass.enabled = false;
        s.composer.addPass(s.vignettePass);

        // Animation loop
        const animate = () => {
            s.frameId = requestAnimationFrame(animate);
            const delta = s.clock.getDelta();

            if (s.mixer && s.action && s.appMode === 'animation') {
                if (s.action.isRunning()) s.mixer.update(delta);
                if (onTimeUpdate) onTimeUpdate(s.action.time);
            }

            if (s.vrm) {
                // Always call vrm.update() — this syncs normalized → raw bones
                // (following the official three-vrm bones.html pattern)
                s.vrm.update(delta);

                // Reapply position offsets from Move mode (vrm.update resets positions)
                if (s.appMode === 'pose') {
                    for (const [boneName, pos] of Object.entries(s.bonePositionOffsets)) {
                        const node = s.vrm.humanoid?.getNormalizedBoneNode(boneName);
                        if (node) {
                            node.position.copy(pos);
                        }
                    }
                }
            }

            // Update bone marker positions
            if (s.appMode === 'pose' && s.boneMarkerGroup?.visible && s.vrm) {
                for (const { marker, boneName } of s.boneMarkers) {
                    const node = s.vrm.humanoid?.getRawBoneNode(boneName)
                        || s.vrm.humanoid?.getNormalizedBoneNode(boneName);
                    if (node) {
                        const wp = new THREE.Vector3();
                        node.getWorldPosition(wp);
                        marker.position.copy(wp);
                    }
                }
            }

            controls.update();

            if (s.bloomPass.enabled || s.vignettePass.enabled) {
                s.composer.render();
            } else {
                renderer.render(scene, camera);
            }
        };
        animate();

        // Click handler for bone selection
        let pDown = null;
        const onPointerDown = (e) => { pDown = { x: e.clientX, y: e.clientY }; };
        const onPointerUp = (e) => {
            if (s.appMode !== 'pose' || !s.vrm) return;
            if (s.isDraggingGizmo) return;
            // Only treat as click if pointer barely moved
            if (pDown) {
                const dx = e.clientX - pDown.x, dy = e.clientY - pDown.y;
                if (Math.sqrt(dx * dx + dy * dy) > 5) return;
            }

            const rect = container.getBoundingClientRect();
            const mouse = new THREE.Vector2(
                ((e.clientX - rect.left) / rect.width) * 2 - 1,
                -((e.clientY - rect.top) / rect.height) * 2 + 1,
            );
            const rc = new THREE.Raycaster();
            rc.setFromCamera(mouse, camera);

            // Try IK targets first if in IK mode
            if (s.poseToolMode === 'ik' && s.ikTargets.length > 0) {
                const ikHits = rc.intersectObjects(s.ikTargets, true);
                if (ikHits.length > 0) {
                    // Find the IK target mesh (click might hit child ring)
                    let hitObj = ikHits[0].object;
                    while (hitObj && !hitObj.userData.isIKTarget && hitObj.parent) {
                        hitObj = hitObj.parent;
                    }
                    if (hitObj?.userData.isIKTarget) {
                        const chainId = hitObj.userData.chainId;
                        const chain = IK_CHAINS[chainId];
                        if (chain) {
                            s.activeIKChain = { ...chain, id: chainId };
                            s.tc.setMode('translate');
                            s.tc.setSpace('world');
                            s.tc.attach(hitObj);
                            s.tc.enabled = true;
                            if (s.tcHelper) s.tcHelper.visible = true;
                            // Highlight active IK target
                            s.ikTargets.forEach(t => {
                                if (t === hitObj) {
                                    t.material.opacity = 1.0;
                                    t.scale.setScalar(1.5);
                                } else {
                                    t.material.opacity = 0.5;
                                    t.scale.setScalar(1.0);
                                }
                            });
                        }
                        return;
                    }
                }
            }

            // Try bone markers next
            const markerMeshes = s.boneMarkers.map(m => m.marker);
            const mHits = rc.intersectObjects(markerMeshes, false);
            if (mHits.length > 0) {
                const hit = s.boneMarkers.find(m => m.marker === mHits[0].object);
                if (hit && onBoneSelected) { onBoneSelected(hit.boneName); return; }
            }

            // Fallback: raycast model meshes → find closest bone
            const meshes = [];
            s.vrm.scene.traverse(c => { if (c.isMesh || c.isSkinnedMesh) meshes.push(c); });
            const hits = rc.intersectObjects(meshes, false);
            if (hits.length > 0) {
                const pt = hits[0].point;
                let best = null, bestD = Infinity;
                for (const bn of MAIN_BONES) {
                    const node = s.vrm.humanoid?.getRawBoneNode(bn)
                        || s.vrm.humanoid?.getNormalizedBoneNode(bn);
                    if (node) {
                        const wp = new THREE.Vector3();
                        node.getWorldPosition(wp);
                        const d = pt.distanceTo(wp);
                        if (d < bestD) { bestD = d; best = bn; }
                    }
                }
                if (best && onBoneSelected) onBoneSelected(best);
            }
        };

        container.addEventListener('pointerdown', onPointerDown);
        container.addEventListener('pointerup', onPointerUp);

        // Resize
        const onResize = () => {
            const w = container.clientWidth, h = container.clientHeight;
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            renderer.setSize(w, h);
            s.composer.setSize(w, h);
        };
        window.addEventListener('resize', onResize);

        return () => {
            window.removeEventListener('resize', onResize);
            container.removeEventListener('pointerdown', onPointerDown);
            container.removeEventListener('pointerup', onPointerUp);
            if (s.frameId) cancelAnimationFrame(s.frameId);
            controls.dispose();
            tc.dispose();
            renderer.dispose();
            if (renderer.domElement.parentElement === container) container.removeChild(renderer.domElement);
        };
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    // ── VRM model changes ──
    useEffect(() => {
        const s = stateRef.current;
        if (!s.scene) return;

        if (s.model) { s.scene.remove(s.model); s.model = null; s.vrm = null; }
        if (s.tc) { s.tc.detach(); s.tc.enabled = false; }
        if (s.tcHelper) s.tcHelper.visible = false;

        // Clear bone markers
        const bmg = s.boneMarkerGroup;
        if (bmg) {
            while (bmg.children.length) {
                const c = bmg.children[0];
                bmg.remove(c); c.geometry?.dispose(); c.material?.dispose();
            }
            s.boneMarkers = [];
            bmg.visible = false;
        }

        if (vrm) {
            vrm.scene.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } });
            s.scene.add(vrm.scene);
            s.model = vrm.scene;
            s.vrm = vrm;

            // Create bone markers
            for (const bn of MAIN_BONES) {
                const node = vrm.humanoid?.getRawBoneNode(bn)
                    || vrm.humanoid?.getNormalizedBoneNode(bn);
                if (node) {
                    const marker = createBoneMarker();
                    marker.userData.boneName = bn;
                    const wp = new THREE.Vector3();
                    node.getWorldPosition(wp);
                    marker.position.copy(wp);
                    bmg.add(marker);
                    s.boneMarkers.push({ marker, boneName: bn });
                }
            }

            // Create IK target markers
            const ikg = s.ikTargetGroup;
            if (ikg) {
                while (ikg.children.length) {
                    const c = ikg.children[0];
                    ikg.remove(c); c.geometry?.dispose(); c.material?.dispose();
                }
                s.ikTargets = [];
                for (const [chainId, chain] of Object.entries(IK_CHAINS)) {
                    // For position-only chains (hips), use root bone
                    const positionBoneName = chain.isPositionOnly ? chain.root : (chain.end || chain.root);
                    const posNode = vrm.humanoid?.getNormalizedBoneNode(positionBoneName)
                        || vrm.humanoid?.getRawBoneNode(positionBoneName);
                    if (posNode) {
                        const target = createIKTargetMarker(chain.color);
                        target.userData.chainId = chainId;
                        target.userData.isIKTarget = true;
                        const wp = new THREE.Vector3();
                        posNode.getWorldPosition(wp);
                        target.position.copy(wp);
                        ikg.add(target);
                        s.ikTargets.push(target);
                    }
                }
            }

            s.controls.target.set(0, 0.9, 0);
            s.controls.update();
            s.camera.position.set(0, 1.4, 3.5);
        }
    }, [vrm]);

    // ── Mode switch: show/hide markers, set autoUpdateHumanBones ──
    useEffect(() => {
        const s = stateRef.current;
        if (s.boneMarkerGroup) {
            s.boneMarkerGroup.visible = appMode === 'pose' && !!s.vrm;
        }
        if (s.ikTargetGroup) {
            s.ikTargetGroup.visible = appMode === 'pose' && poseToolMode === 'ik' && !!s.vrm;
        }

        if (appMode === 'pose' && s.vrm?.humanoid) {
            // Keep autoUpdateHumanBones = true so vrm.update() syncs normalized → raw
            s.vrm.humanoid.autoUpdateHumanBones = true;
        }

        if (appMode !== 'pose' && s.tc) {
            s.tc.detach();
            s.tc.enabled = false;
            if (s.tcHelper) s.tcHelper.visible = false;
        }
    }, [appMode, vrm, poseToolMode]);

    // ── Pose tool mode changes → switch gizmo + IK targets ──
    useEffect(() => {
        const s = stateRef.current;
        if (!s.tc || appMode !== 'pose') return;

        if (poseToolMode === 'rotate') {
            s.tc.setMode('rotate');
            s.tc.setSpace('local');
            s.activeIKChain = null;
            if (s.ikTargetGroup) s.ikTargetGroup.visible = false;
            // Re-attach to selected bone if one exists
            if (selectedBone && s.vrm) {
                const node = s.vrm.humanoid?.getNormalizedBoneNode(selectedBone);
                if (node) {
                    s.tc.attach(node);
                    s.tc.enabled = true;
                    if (s.tcHelper) s.tcHelper.visible = true;
                }
            }
        } else if (poseToolMode === 'translate') {
            s.tc.setMode('translate');
            s.tc.setSpace('local');
            s.activeIKChain = null;
            if (s.ikTargetGroup) s.ikTargetGroup.visible = false;
            // Re-attach to selected bone if one exists
            if (selectedBone && s.vrm) {
                const node = s.vrm.humanoid?.getNormalizedBoneNode(selectedBone);
                if (node) {
                    s.tc.attach(node);
                    s.tc.enabled = true;
                    if (s.tcHelper) s.tcHelper.visible = true;
                }
            }
        } else if (poseToolMode === 'ik') {
            s.tc.setMode('translate');
            s.tc.setSpace('world');
            // Show IK targets, hide bone gizmo until an IK target is selected
            if (s.ikTargetGroup) s.ikTargetGroup.visible = !!s.vrm;
            // Update IK target positions to match current bone positions
            if (s.vrm) {
                for (const target of s.ikTargets) {
                    const chainId = target.userData.chainId;
                    const chain = IK_CHAINS[chainId];
                    if (chain) {
                        const endNode = s.vrm.humanoid?.getNormalizedBoneNode(chain.end);
                        if (endNode) {
                            const wp = new THREE.Vector3();
                            endNode.getWorldPosition(wp);
                            target.position.copy(wp);
                        }
                    }
                }
            }
            // Detach from any regular bone
            s.tc.detach();
            s.tc.enabled = false;
            if (s.tcHelper) s.tcHelper.visible = false;
        }
    }, [poseToolMode, appMode, selectedBone]);

    // ── Selected bone → attach TransformControls ──
    useEffect(() => {
        const s = stateRef.current;
        if (!s.tc) return;

        // In IK mode, bone selection is handled differently (via IK targets)
        if (poseToolMode === 'ik') {
            // Reset marker highlights
            s.boneMarkers.forEach(({ marker }) => {
                marker.material.color.setHex(0x06b6d4);
                marker.material.opacity = 0.7;
                marker.scale.setScalar(1.0);
            });
            return;
        }

        if (appMode === 'pose' && selectedBone && s.vrm) {
            // Attach gizmo to NORMALIZED bone — vrm.update() syncs changes to raw
            const node = s.vrm.humanoid?.getNormalizedBoneNode(selectedBone)
                || s.vrm.humanoid?.getRawBoneNode(selectedBone);
            if (node) {
                s.tc.attach(node);
                s.tc.enabled = true;
                if (s.tcHelper) s.tcHelper.visible = true;

                // Highlight selected marker
                s.boneMarkers.forEach(({ marker, boneName }) => {
                    if (boneName === selectedBone) {
                        marker.material.color.setHex(0xfbbf24);
                        marker.material.opacity = 1.0;
                        marker.scale.setScalar(1.8);
                    } else {
                        marker.material.color.setHex(0x06b6d4);
                        marker.material.opacity = 0.7;
                        marker.scale.setScalar(1.0);
                    }
                });
            }
        } else {
            s.tc.detach();
            s.tc.enabled = false;
            if (s.tcHelper) s.tcHelper.visible = false;
            s.boneMarkers.forEach(({ marker }) => {
                marker.material.color.setHex(0x06b6d4);
                marker.material.opacity = 0.7;
                marker.scale.setScalar(1.0);
            });
        }
    }, [selectedBone, appMode, poseToolMode]);

    // ── Animation clip changes ──
    useEffect(() => {
        const s = stateRef.current;
        if (s.mixer) {
            s.mixer.stopAllAction();
            s.mixer.uncacheRoot(s.mixer.getRoot());
            s.mixer = null;
            s.action = null;
        }

        if (!vrm || !activeClip || appMode !== 'animation') return;

        if (vrm.humanoid) vrm.humanoid.autoUpdateHumanBones = true;

        const mixer = new THREE.AnimationMixer(vrm.scene);
        s.mixer = mixer;
        const action = mixer.clipAction(activeClip);
        action.play();
        if (!isPlaying) action.paused = true;
        s.action = action;
        s.clock.start();

        mixer.addEventListener('finished', () => { if (onAnimationEnd) onAnimationEnd(); });
        return () => mixer.stopAllAction();
    }, [vrm, activeClip, appMode]);

    // ── Play/Pause ──
    useEffect(() => {
        const s = stateRef.current;
        if (!s.action) return;
        s.action.paused = !isPlaying;
        if (isPlaying) s.clock.start();
    }, [isPlaying]);

    // ── Playback speed ──
    useEffect(() => {
        const s = stateRef.current;
        if (s.action) s.action.timeScale = playbackSpeed || 1;
    }, [playbackSpeed]);

    // ── Scene settings ──
    useEffect(() => {
        const s = stateRef.current;
        if (!s.scene || !sceneSettings) return;

        if (sceneSettings.bgImage) {
            new THREE.TextureLoader().load(sceneSettings.bgImage, (t) => { s.scene.background = t; });
        } else if (sceneSettings.bgColor) {
            s.scene.background = new THREE.Color(sceneSettings.bgColor);
            if (s.scene.fog) s.scene.fog.color.set(sceneSettings.bgColor);
        }
        if (s.grid) s.grid.visible = sceneSettings.showGrid !== false;
        if (s.ground) {
            s.ground.visible = sceneSettings.showGround !== false;
            if (sceneSettings.groundColor) s.ground.material.color.set(sceneSettings.groundColor);
        }
        if (s.camera && sceneSettings.fov) {
            s.camera.fov = sceneSettings.fov;
            s.camera.updateProjectionMatrix();
        }
    }, [sceneSettings]);

    // ── Lighting settings ──
    useEffect(() => {
        const s = stateRef.current;
        if (!lightSettings) return;

        if (s.dirLight) {
            if (lightSettings.mainColor) s.dirLight.color.set(lightSettings.mainColor);
            if (lightSettings.mainIntensity !== undefined) s.dirLight.intensity = lightSettings.mainIntensity;
            const az = ((lightSettings.mainAzimuth ?? 45) * Math.PI) / 180;
            const el = ((lightSettings.mainElevation ?? 60) * Math.PI) / 180;
            s.dirLight.position.set(6 * Math.cos(el) * Math.sin(az), 6 * Math.sin(el), 6 * Math.cos(el) * Math.cos(az));
        }
        if (s.ambientLight) {
            if (lightSettings.ambientColor) s.ambientLight.color.set(lightSettings.ambientColor);
            if (lightSettings.ambientIntensity !== undefined) s.ambientLight.intensity = lightSettings.ambientIntensity;
        }
        if (s.rimLight) {
            s.rimLight.visible = lightSettings.rimEnabled !== false;
            if (lightSettings.rimColor) s.rimLight.color.set(lightSettings.rimColor);
            if (lightSettings.rimIntensity !== undefined) s.rimLight.intensity = lightSettings.rimIntensity;
        }
        if (s.fillLight) {
            s.fillLight.visible = lightSettings.fillEnabled !== false;
            if (lightSettings.fillColor) s.fillLight.color.set(lightSettings.fillColor);
            if (lightSettings.fillIntensity !== undefined) s.fillLight.intensity = lightSettings.fillIntensity;
        }
    }, [lightSettings]);

    // ── Post-effects ──
    useEffect(() => {
        const s = stateRef.current;
        if (!postEffects || !s.renderer) return;

        if (s.bloomPass) {
            s.bloomPass.enabled = postEffects.bloomEnabled || false;
            s.bloomPass.strength = postEffects.bloomIntensity ?? 0.5;
            s.bloomPass.threshold = postEffects.bloomThreshold ?? 0.8;
        }
        if (s.vignettePass) {
            s.vignettePass.enabled = postEffects.vignetteEnabled || false;
            s.vignettePass.uniforms.intensity.value = postEffects.vignetteIntensity ?? 0.5;
        }
        if (postEffects.toneMapping) {
            s.renderer.toneMapping = TONE_MAP[postEffects.toneMapping] || THREE.ACESFilmicToneMapping;
        }
        if (postEffects.toneMappingExposure !== undefined) {
            s.renderer.toneMappingExposure = postEffects.toneMappingExposure;
        }
    }, [postEffects]);

    return (
        <div className="viewport-3d" ref={containerRef}>
            {!vrm && (
                <div className="viewport-placeholder">
                    <div className="viewport-placeholder-icon">🎭</div>
                    <p>Upload a VRM model to get started</p>
                </div>
            )}
            {vrm && appMode === 'pose' && !selectedBone && (
                <div className="viewport-overlay-hint">
                    Click on a bone marker or select from the Bones panel
                </div>
            )}
            {vrm && appMode === 'pose' && selectedBone && (
                <div className="viewport-overlay-hint viewport-overlay-active">
                    🦴 {selectedBone} — Drag the gizmo rings to rotate
                </div>
            )}
        </div>
    );
});

export default Viewport3D;
