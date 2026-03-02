import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { mixamoVRMRigMap } from './mixamoVRMRigMap.js';

/**
 * Load Mixamo animation, convert for three-vrm use, and return it.
 *
 * @param {string} url A url of mixamo animation data
 * @param {import('@pixiv/three-vrm').VRM} vrm A target VRM
 * @param {string} [animationName] Optional custom name for the animation
 * @returns {Promise<THREE.AnimationClip>} The converted AnimationClip
 */
export function loadMixamoAnimation(url, vrm, animationName) {
    const loader = new FBXLoader();
    return loader.loadAsync(url).then((asset) => {
        const clip = THREE.AnimationClip.findByName(asset.animations, 'mixamo.com');

        if (!clip) {
            throw new Error('No mixamo.com animation found in FBX file. Make sure to download from Mixamo.');
        }

        const tracks = [];

        const restRotationInverse = new THREE.Quaternion();
        const parentRestWorldRotation = new THREE.Quaternion();
        const _quatA = new THREE.Quaternion();
        const _vec3 = new THREE.Vector3();

        // Adjust with reference to hips height
        const motionHipsHeight = asset.getObjectByName('mixamorigHips').position.y;
        const vrmHipsY = vrm.humanoid?.getNormalizedBoneNode('hips')?.position?.y || 1;

        // Try to get rest pose hips height
        let vrmHipsHeight = vrmHipsY;
        if (vrm.humanoid.normalizedRestPose?.hips?.position) {
            vrmHipsHeight = vrm.humanoid.normalizedRestPose.hips.position[1];
        }

        const hipsPositionScale = vrmHipsHeight / motionHipsHeight;

        clip.tracks.forEach((track) => {
            const trackSplitted = track.name.split('.');
            const mixamoRigName = trackSplitted[0];
            const vrmBoneName = mixamoVRMRigMap[mixamoRigName];
            const vrmNodeName = vrm.humanoid?.getNormalizedBoneNode(vrmBoneName)?.name;
            const mixamoRigNode = asset.getObjectByName(mixamoRigName);

            if (vrmNodeName != null) {
                const propertyName = trackSplitted[1];

                // Store rotations of rest-pose
                mixamoRigNode.getWorldQuaternion(restRotationInverse).invert();
                mixamoRigNode.parent.getWorldQuaternion(parentRestWorldRotation);

                if (track instanceof THREE.QuaternionKeyframeTrack) {
                    // Retarget rotation of mixamoRig to NormalizedBone
                    for (let i = 0; i < track.values.length; i += 4) {
                        const flatQuaternion = track.values.slice(i, i + 4);

                        _quatA.fromArray(flatQuaternion);

                        _quatA
                            .premultiply(parentRestWorldRotation)
                            .multiply(restRotationInverse);

                        _quatA.toArray(flatQuaternion);

                        flatQuaternion.forEach((v, index) => {
                            track.values[index + i] = v;
                        });
                    }

                    tracks.push(
                        new THREE.QuaternionKeyframeTrack(
                            `${vrmNodeName}.${propertyName}`,
                            track.times,
                            track.values.map((v, i) =>
                                vrm.meta?.metaVersion === '0' && i % 2 === 0 ? -v : v
                            )
                        )
                    );
                } else if (track instanceof THREE.VectorKeyframeTrack) {
                    const value = track.values.map(
                        (v, i) =>
                            (vrm.meta?.metaVersion === '0' && i % 3 !== 1 ? -v : v) *
                            hipsPositionScale
                    );
                    tracks.push(
                        new THREE.VectorKeyframeTrack(
                            `${vrmNodeName}.${propertyName}`,
                            track.times,
                            value
                        )
                    );
                }
            }
        });

        const name = animationName || 'vrmAnimation';
        return new THREE.AnimationClip(name, clip.duration, tracks);
    });
}
