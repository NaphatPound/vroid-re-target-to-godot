import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

/**
 * Export a Three.js object (e.g. VRM model) with animations as a .glb file.
 *
 * @param {import('three').Object3D} model The model to export
 * @param {import('three').AnimationClip[]} animations Array of AnimationClips to include
 * @param {string} [filename='model.glb'] Filename for the download
 * @returns {Promise<void>}
 */
export async function exportToGLB(model, animations = [], filename = 'model.glb') {
    const exporter = new GLTFExporter();

    // Clone the model's scene graph to avoid mutating the live scene
    const exportScene = model.clone(true);

    // Remove VRM-specific userData that can cause export issues
    exportScene.traverse((child) => {
        if (child.userData?.vrm) {
            delete child.userData.vrm;
        }
        // Ensure materials are compatible - convert MToon to Standard
        if (child.material && child.material.isMToonMaterial) {
            const { map, color, opacity, transparent, side } = child.material;
            const newMat = new THREE.MeshStandardMaterial({
                map,
                color,
                opacity,
                transparent,
                side,
            });
            child.material = newMat;
        }
    });

    const options = {
        binary: true,
        animations: animations,
        includeCustomExtensions: false,
    };

    return new Promise((resolve, reject) => {
        exporter.parse(
            exportScene,
            (result) => {
                const blob = new Blob([result], { type: 'application/octet-stream' });
                const url = URL.createObjectURL(blob);
                const link = document.createElement('a');
                link.href = url;
                link.download = filename;
                link.click();

                // Cleanup
                setTimeout(() => URL.revokeObjectURL(url), 1000);
                resolve();
            },
            (error) => {
                console.error('GLB export error:', error);
                reject(error);
            },
            options
        );
    });
}
