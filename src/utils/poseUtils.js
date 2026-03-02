import * as THREE from 'three';

// VRM humanoid bone names organized by body part
export const BONE_GROUPS = {
    'Head & Spine': ['head', 'neck', 'upperChest', 'chest', 'spine', 'hips'],
    'Left Arm': [
        'leftShoulder', 'leftUpperArm', 'leftLowerArm', 'leftHand',
        'leftThumbMetacarpal', 'leftThumbProximal', 'leftThumbDistal',
        'leftIndexProximal', 'leftIndexIntermediate', 'leftIndexDistal',
        'leftMiddleProximal', 'leftMiddleIntermediate', 'leftMiddleDistal',
        'leftRingProximal', 'leftRingIntermediate', 'leftRingDistal',
        'leftLittleProximal', 'leftLittleIntermediate', 'leftLittleDistal',
    ],
    'Right Arm': [
        'rightShoulder', 'rightUpperArm', 'rightLowerArm', 'rightHand',
        'rightThumbMetacarpal', 'rightThumbProximal', 'rightThumbDistal',
        'rightIndexProximal', 'rightIndexIntermediate', 'rightIndexDistal',
        'rightMiddleProximal', 'rightMiddleIntermediate', 'rightMiddleDistal',
        'rightRingProximal', 'rightRingIntermediate', 'rightRingDistal',
        'rightLittleProximal', 'rightLittleIntermediate', 'rightLittleDistal',
    ],
    'Left Leg': ['leftUpperLeg', 'leftLowerLeg', 'leftFoot', 'leftToes'],
    'Right Leg': ['rightUpperLeg', 'rightLowerLeg', 'rightFoot', 'rightToes'],
};

// Mirror mapping: left bone ↔ right bone
const MIRROR_MAP = {
    leftShoulder: 'rightShoulder', rightShoulder: 'leftShoulder',
    leftUpperArm: 'rightUpperArm', rightUpperArm: 'leftUpperArm',
    leftLowerArm: 'rightLowerArm', rightLowerArm: 'leftLowerArm',
    leftHand: 'rightHand', rightHand: 'leftHand',
    leftUpperLeg: 'rightUpperLeg', rightUpperLeg: 'leftUpperLeg',
    leftLowerLeg: 'rightLowerLeg', rightLowerLeg: 'leftLowerLeg',
    leftFoot: 'rightFoot', rightFoot: 'leftFoot',
    leftToes: 'rightToes', rightToes: 'leftToes',
    leftThumbMetacarpal: 'rightThumbMetacarpal', rightThumbMetacarpal: 'leftThumbMetacarpal',
    leftThumbProximal: 'rightThumbProximal', rightThumbProximal: 'leftThumbProximal',
    leftThumbDistal: 'rightThumbDistal', rightThumbDistal: 'leftThumbDistal',
    leftIndexProximal: 'rightIndexProximal', rightIndexProximal: 'leftIndexProximal',
    leftIndexIntermediate: 'rightIndexIntermediate', rightIndexIntermediate: 'leftIndexIntermediate',
    leftIndexDistal: 'rightIndexDistal', rightIndexDistal: 'leftIndexDistal',
    leftMiddleProximal: 'rightMiddleProximal', rightMiddleProximal: 'leftMiddleProximal',
    leftMiddleIntermediate: 'rightMiddleIntermediate', rightMiddleIntermediate: 'leftMiddleIntermediate',
    leftMiddleDistal: 'rightMiddleDistal', rightMiddleDistal: 'leftMiddleDistal',
    leftRingProximal: 'rightRingProximal', rightRingProximal: 'leftRingProximal',
    leftRingIntermediate: 'rightRingIntermediate', rightRingIntermediate: 'leftRingIntermediate',
    leftRingDistal: 'rightRingDistal', rightRingDistal: 'leftRingDistal',
    leftLittleProximal: 'rightLittleProximal', rightLittleProximal: 'leftLittleProximal',
    leftLittleIntermediate: 'rightLittleIntermediate', rightLittleIntermediate: 'leftLittleIntermediate',
    leftLittleDistal: 'rightLittleDistal', rightLittleDistal: 'leftLittleDistal',
};

/**
 * Get all humanoid bone names from a VRM model
 */
export function getAvailableBones(vrm) {
    const bones = [];
    const allBones = Object.values(BONE_GROUPS).flat();
    for (const boneName of allBones) {
        const node = vrm.humanoid?.getRawBoneNode(boneName);
        if (node) bones.push(boneName);
    }
    return bones;
}

/**
 * Serialize the current pose from normalized bones.
 * Reads quaternions and positions from normalized bone nodes.
 */
export function serializePose(vrm) {
    const pose = {};
    if (!vrm.humanoid) return pose;
    const allBones = Object.values(BONE_GROUPS).flat();
    for (const boneName of allBones) {
        const node = vrm.humanoid.getNormalizedBoneNode(boneName);
        if (node) {
            const entry = {
                x: node.quaternion.x,
                y: node.quaternion.y,
                z: node.quaternion.z,
                w: node.quaternion.w,
            };
            // Only store position if it's non-zero (not default)
            if (node.position.x !== 0 || node.position.y !== 0 || node.position.z !== 0) {
                entry.position = {
                    x: node.position.x,
                    y: node.position.y,
                    z: node.position.z,
                };
            }
            pose[boneName] = entry;
        }
    }
    return pose;
}

/**
 * Apply pose data to a VRM model.
 *
 * Follows the OFFICIAL three-vrm pattern (from bones.html example):
 *   1. Set rotation on NORMALIZED bone nodes
 *   2. Call vrm.update(delta) — VRM handles normalized→raw sync automatically
 *
 * Preset quaternions are in NORMALIZED bone space (world-aligned, identity = T-pose).
 */
export function applyPose(vrm, poseData) {
    if (!vrm.humanoid) return;

    // Keep autoUpdateHumanBones = true (the default) so vrm.update() syncs
    vrm.humanoid.autoUpdateHumanBones = true;

    for (const [boneName, data] of Object.entries(poseData)) {
        const node = vrm.humanoid.getNormalizedBoneNode(boneName);
        if (node) {
            node.quaternion.set(data.x, data.y, data.z, data.w);
            if (data.position) {
                node.position.set(data.position.x, data.position.y, data.position.z);
            }
        }
    }

    // Trigger immediate sync (vrm.update calls humanoid.update → normalized→raw transfer)
    vrm.update(0);
}

/**
 * Mirror pose data (swap left ↔ right bones and mirror quaternion)
 */
export function mirrorPose(poseData) {
    const mirrored = {};
    for (const [boneName, quat] of Object.entries(poseData)) {
        const mirrorBone = MIRROR_MAP[boneName] || boneName;
        // Mirror: negate x and z for quaternion to flip across YZ plane
        mirrored[mirrorBone] = {
            x: -quat.x,
            y: quat.y,
            z: -quat.z,
            w: quat.w,
        };
    }
    return mirrored;
}

/**
 * Reset all bones to rest pose (set normalized bones to identity)
 */
export function resetPose(vrm) {
    if (!vrm.humanoid) return;
    vrm.humanoid.autoUpdateHumanBones = true;
    vrm.humanoid.resetNormalizedPose();
    vrm.update(0);
}

/**
 * Reset a single bone to rest pose (set its normalized bone to identity)
 */
export function resetBone(vrm, boneName) {
    if (!vrm.humanoid) return;
    vrm.humanoid.autoUpdateHumanBones = true;

    const node = vrm.humanoid.getNormalizedBoneNode(boneName);
    if (node) {
        node.quaternion.set(0, 0, 0, 1);
        node.position.set(0, 0, 0);
    }
    vrm.update(0);
}

// ===== Built-in Pose Presets =====

export const PRESET_POSES = {
    'T-Pose': (() => {
        // Default rest pose (identity quaternions)
        const pose = {};
        const allBones = Object.values(BONE_GROUPS).flat();
        for (const b of allBones) pose[b] = { x: 0, y: 0, z: 0, w: 1 };
        return pose;
    })(),

    'A-Pose': (() => {
        const pose = {};
        const allBones = Object.values(BONE_GROUPS).flat();
        for (const b of allBones) pose[b] = { x: 0, y: 0, z: 0, w: 1 };
        // Arms slightly down (~30 degrees)
        const angle = Math.PI / 6;
        const sinHalf = Math.sin(angle / 2);
        const cosHalf = Math.cos(angle / 2);
        pose.leftUpperArm = { x: 0, y: 0, z: -sinHalf, w: cosHalf };
        pose.rightUpperArm = { x: 0, y: 0, z: sinHalf, w: cosHalf };
        return pose;
    })(),

    'Relaxed Stand': (() => {
        const pose = {};
        const allBones = Object.values(BONE_GROUPS).flat();
        for (const b of allBones) pose[b] = { x: 0, y: 0, z: 0, w: 1 };
        // Arms down ~60 degrees
        const angle60 = Math.PI / 3;
        const s60 = Math.sin(angle60 / 2);
        const c60 = Math.cos(angle60 / 2);
        pose.leftUpperArm = { x: 0, y: 0, z: -s60, w: c60 };
        pose.rightUpperArm = { x: 0, y: 0, z: s60, w: c60 };
        // Slight head tilt
        const headTilt = Math.PI / 24;
        pose.head = { x: 0, y: Math.sin(headTilt / 2), z: 0, w: Math.cos(headTilt / 2) };
        return pose;
    })(),

    'Arms Crossed': (() => {
        const pose = {};
        const allBones = Object.values(BONE_GROUPS).flat();
        for (const b of allBones) pose[b] = { x: 0, y: 0, z: 0, w: 1 };
        // Arms forward and crossed
        const q = new THREE.Quaternion();

        q.setFromEuler(new THREE.Euler(0.3, 0.5, -1.2));
        pose.leftUpperArm = { x: q.x, y: q.y, z: q.z, w: q.w };
        q.setFromEuler(new THREE.Euler(-0.5, 0, 0));
        pose.leftLowerArm = { x: q.x, y: q.y, z: q.z, w: q.w };

        q.setFromEuler(new THREE.Euler(0.3, -0.5, 1.2));
        pose.rightUpperArm = { x: q.x, y: q.y, z: q.z, w: q.w };
        q.setFromEuler(new THREE.Euler(-0.5, 0, 0));
        pose.rightLowerArm = { x: q.x, y: q.y, z: q.z, w: q.w };

        return pose;
    })(),

    'Wave': (() => {
        const pose = {};
        const allBones = Object.values(BONE_GROUPS).flat();
        for (const b of allBones) pose[b] = { x: 0, y: 0, z: 0, w: 1 };
        const q = new THREE.Quaternion();

        // Right arm up waving
        q.setFromEuler(new THREE.Euler(0, 0, 2.5));
        pose.rightUpperArm = { x: q.x, y: q.y, z: q.z, w: q.w };
        q.setFromEuler(new THREE.Euler(0, -1.2, 0));
        pose.rightLowerArm = { x: q.x, y: q.y, z: q.z, w: q.w };

        // Left arm casual
        q.setFromEuler(new THREE.Euler(0, 0, -0.8));
        pose.leftUpperArm = { x: q.x, y: q.y, z: q.z, w: q.w };

        // Slight head tilt
        q.setFromEuler(new THREE.Euler(0, 0, 0.1));
        pose.head = { x: q.x, y: q.y, z: q.z, w: q.w };

        return pose;
    })(),

    'Sitting': (() => {
        const pose = {};
        const allBones = Object.values(BONE_GROUPS).flat();
        for (const b of allBones) pose[b] = { x: 0, y: 0, z: 0, w: 1 };
        const q = new THREE.Quaternion();

        // Legs bent 90 degrees forward
        q.setFromEuler(new THREE.Euler(-1.4, 0, 0.1));
        pose.leftUpperLeg = { x: q.x, y: q.y, z: q.z, w: q.w };
        q.setFromEuler(new THREE.Euler(-1.4, 0, -0.1));
        pose.rightUpperLeg = { x: q.x, y: q.y, z: q.z, w: q.w };

        // Lower legs down
        q.setFromEuler(new THREE.Euler(1.4, 0, 0));
        pose.leftLowerLeg = { x: q.x, y: q.y, z: q.z, w: q.w };
        pose.rightLowerLeg = { x: q.x, y: q.y, z: q.z, w: q.w };

        // Arms relaxed
        q.setFromEuler(new THREE.Euler(0.3, 0, -0.8));
        pose.leftUpperArm = { x: q.x, y: q.y, z: q.z, w: q.w };
        q.setFromEuler(new THREE.Euler(0.3, 0, 0.8));
        pose.rightUpperArm = { x: q.x, y: q.y, z: q.z, w: q.w };

        q.setFromEuler(new THREE.Euler(-0.6, 0, 0));
        pose.leftLowerArm = { x: q.x, y: q.y, z: q.z, w: q.w };
        pose.rightLowerArm = { x: q.x, y: q.y, z: q.z, w: q.w };

        return pose;
    })(),

    'Walking': (() => {
        const pose = {};
        const allBones = Object.values(BONE_GROUPS).flat();
        for (const b of allBones) pose[b] = { x: 0, y: 0, z: 0, w: 1 };
        const q = new THREE.Quaternion();

        // Left leg forward, right leg back
        q.setFromEuler(new THREE.Euler(-0.5, 0, 0));
        pose.leftUpperLeg = { x: q.x, y: q.y, z: q.z, w: q.w };
        q.setFromEuler(new THREE.Euler(0.3, 0, 0));
        pose.rightUpperLeg = { x: q.x, y: q.y, z: q.z, w: q.w };

        q.setFromEuler(new THREE.Euler(0.6, 0, 0));
        pose.leftLowerLeg = { x: q.x, y: q.y, z: q.z, w: q.w };
        q.setFromEuler(new THREE.Euler(0.4, 0, 0));
        pose.rightLowerLeg = { x: q.x, y: q.y, z: q.z, w: q.w };

        // Arms swinging opposite to legs
        q.setFromEuler(new THREE.Euler(0.3, 0, -0.5));
        pose.leftUpperArm = { x: q.x, y: q.y, z: q.z, w: q.w };
        q.setFromEuler(new THREE.Euler(-0.3, 0, 0.5));
        pose.rightUpperArm = { x: q.x, y: q.y, z: q.z, w: q.w };

        q.setFromEuler(new THREE.Euler(-0.4, 0, 0));
        pose.leftLowerArm = { x: q.x, y: q.y, z: q.z, w: q.w };
        q.setFromEuler(new THREE.Euler(-0.6, 0, 0));
        pose.rightLowerArm = { x: q.x, y: q.y, z: q.z, w: q.w };

        // Slight forward lean
        q.setFromEuler(new THREE.Euler(0.08, 0, 0));
        pose.spine = { x: q.x, y: q.y, z: q.z, w: q.w };

        return pose;
    })(),

    'Running': (() => {
        const pose = {};
        const allBones = Object.values(BONE_GROUPS).flat();
        for (const b of allBones) pose[b] = { x: 0, y: 0, z: 0, w: 1 };
        const q = new THREE.Quaternion();

        // Exaggerated leg stride
        q.setFromEuler(new THREE.Euler(-0.9, 0, 0));
        pose.leftUpperLeg = { x: q.x, y: q.y, z: q.z, w: q.w };
        q.setFromEuler(new THREE.Euler(0.5, 0, 0));
        pose.rightUpperLeg = { x: q.x, y: q.y, z: q.z, w: q.w };

        q.setFromEuler(new THREE.Euler(1.0, 0, 0));
        pose.leftLowerLeg = { x: q.x, y: q.y, z: q.z, w: q.w };
        q.setFromEuler(new THREE.Euler(1.2, 0, 0));
        pose.rightLowerLeg = { x: q.x, y: q.y, z: q.z, w: q.w };

        // Arms pumping
        q.setFromEuler(new THREE.Euler(0.6, 0, -0.4));
        pose.leftUpperArm = { x: q.x, y: q.y, z: q.z, w: q.w };
        q.setFromEuler(new THREE.Euler(-0.8, 0, 0.4));
        pose.rightUpperArm = { x: q.x, y: q.y, z: q.z, w: q.w };

        q.setFromEuler(new THREE.Euler(-1.2, 0, 0));
        pose.leftLowerArm = { x: q.x, y: q.y, z: q.z, w: q.w };
        q.setFromEuler(new THREE.Euler(-1.0, 0, 0));
        pose.rightLowerArm = { x: q.x, y: q.y, z: q.z, w: q.w };

        // Forward lean
        q.setFromEuler(new THREE.Euler(0.15, 0, 0));
        pose.spine = { x: q.x, y: q.y, z: q.z, w: q.w };
        q.setFromEuler(new THREE.Euler(0.1, 0, 0));
        pose.chest = { x: q.x, y: q.y, z: q.z, w: q.w };

        return pose;
    })(),

    'Jump': (() => {
        const pose = {};
        const allBones = Object.values(BONE_GROUPS).flat();
        for (const b of allBones) pose[b] = { x: 0, y: 0, z: 0, w: 1 };
        const q = new THREE.Quaternion();

        // Legs slightly bent and apart
        q.setFromEuler(new THREE.Euler(-0.3, 0, 0.1));
        pose.leftUpperLeg = { x: q.x, y: q.y, z: q.z, w: q.w };
        q.setFromEuler(new THREE.Euler(-0.3, 0, -0.1));
        pose.rightUpperLeg = { x: q.x, y: q.y, z: q.z, w: q.w };

        q.setFromEuler(new THREE.Euler(0.5, 0, 0));
        pose.leftLowerLeg = { x: q.x, y: q.y, z: q.z, w: q.w };
        pose.rightLowerLeg = { x: q.x, y: q.y, z: q.z, w: q.w };

        // Arms up
        q.setFromEuler(new THREE.Euler(0, 0, 1.8));
        pose.leftUpperArm = { x: q.x, y: q.y, z: q.z, w: q.w };
        q.setFromEuler(new THREE.Euler(0, 0, -1.8));
        pose.rightUpperArm = { x: q.x, y: q.y, z: q.z, w: q.w };

        q.setFromEuler(new THREE.Euler(0, 0, 0));
        pose.leftLowerArm = { x: q.x, y: q.y, z: q.z, w: q.w };
        pose.rightLowerArm = { x: q.x, y: q.y, z: q.z, w: q.w };

        // Slight back arch
        q.setFromEuler(new THREE.Euler(-0.1, 0, 0));
        pose.spine = { x: q.x, y: q.y, z: q.z, w: q.w };

        return pose;
    })(),

    'Fighting Stance': (() => {
        const pose = {};
        const allBones = Object.values(BONE_GROUPS).flat();
        for (const b of allBones) pose[b] = { x: 0, y: 0, z: 0, w: 1 };
        const q = new THREE.Quaternion();

        // Wide stance, slightly crouched
        q.setFromEuler(new THREE.Euler(-0.3, -0.2, 0.15));
        pose.leftUpperLeg = { x: q.x, y: q.y, z: q.z, w: q.w };
        q.setFromEuler(new THREE.Euler(-0.2, 0.2, -0.15));
        pose.rightUpperLeg = { x: q.x, y: q.y, z: q.z, w: q.w };

        q.setFromEuler(new THREE.Euler(0.5, 0, 0));
        pose.leftLowerLeg = { x: q.x, y: q.y, z: q.z, w: q.w };
        q.setFromEuler(new THREE.Euler(0.4, 0, 0));
        pose.rightLowerLeg = { x: q.x, y: q.y, z: q.z, w: q.w };

        // Fists up, guard position
        q.setFromEuler(new THREE.Euler(0.3, 0.5, -0.4));
        pose.leftUpperArm = { x: q.x, y: q.y, z: q.z, w: q.w };
        q.setFromEuler(new THREE.Euler(0.3, -0.5, 0.4));
        pose.rightUpperArm = { x: q.x, y: q.y, z: q.z, w: q.w };

        q.setFromEuler(new THREE.Euler(-1.4, 0, 0));
        pose.leftLowerArm = { x: q.x, y: q.y, z: q.z, w: q.w };
        q.setFromEuler(new THREE.Euler(-1.5, 0, 0));
        pose.rightLowerArm = { x: q.x, y: q.y, z: q.z, w: q.w };

        // Body rotated slightly
        q.setFromEuler(new THREE.Euler(0.05, 0.3, 0));
        pose.spine = { x: q.x, y: q.y, z: q.z, w: q.w };

        return pose;
    })(),

    'Thinking': (() => {
        const pose = {};
        const allBones = Object.values(BONE_GROUPS).flat();
        for (const b of allBones) pose[b] = { x: 0, y: 0, z: 0, w: 1 };
        const q = new THREE.Quaternion();

        // Right hand on chin
        q.setFromEuler(new THREE.Euler(0.4, -0.3, 0.6));
        pose.rightUpperArm = { x: q.x, y: q.y, z: q.z, w: q.w };
        q.setFromEuler(new THREE.Euler(-1.8, 0, 0));
        pose.rightLowerArm = { x: q.x, y: q.y, z: q.z, w: q.w };

        // Left arm supporting right elbow
        q.setFromEuler(new THREE.Euler(0.5, 0.4, -1.0));
        pose.leftUpperArm = { x: q.x, y: q.y, z: q.z, w: q.w };
        q.setFromEuler(new THREE.Euler(-0.8, 0, 0));
        pose.leftLowerArm = { x: q.x, y: q.y, z: q.z, w: q.w };

        // Slight head tilt
        q.setFromEuler(new THREE.Euler(0.1, 0, 0.08));
        pose.head = { x: q.x, y: q.y, z: q.z, w: q.w };

        // Casual leg
        q.setFromEuler(new THREE.Euler(0, 0, 0.6));
        pose.leftUpperArm = { ...pose.leftUpperArm };

        return pose;
    })(),

    'Dance Pose': (() => {
        const pose = {};
        const allBones = Object.values(BONE_GROUPS).flat();
        for (const b of allBones) pose[b] = { x: 0, y: 0, z: 0, w: 1 };
        const q = new THREE.Quaternion();

        // One leg lifted
        q.setFromEuler(new THREE.Euler(-0.8, 0, 0.3));
        pose.leftUpperLeg = { x: q.x, y: q.y, z: q.z, w: q.w };
        q.setFromEuler(new THREE.Euler(1.2, 0, 0));
        pose.leftLowerLeg = { x: q.x, y: q.y, z: q.z, w: q.w };

        // Standing leg slightly bent
        q.setFromEuler(new THREE.Euler(-0.1, 0, -0.05));
        pose.rightUpperLeg = { x: q.x, y: q.y, z: q.z, w: q.w };
        q.setFromEuler(new THREE.Euler(0.15, 0, 0));
        pose.rightLowerLeg = { x: q.x, y: q.y, z: q.z, w: q.w };

        // Arms artistic pose
        q.setFromEuler(new THREE.Euler(0, 0, 2.0));
        pose.leftUpperArm = { x: q.x, y: q.y, z: q.z, w: q.w };
        q.setFromEuler(new THREE.Euler(0, 0, 0.3));
        pose.leftLowerArm = { x: q.x, y: q.y, z: q.z, w: q.w };

        q.setFromEuler(new THREE.Euler(0, 0, -1.2));
        pose.rightUpperArm = { x: q.x, y: q.y, z: q.z, w: q.w };
        q.setFromEuler(new THREE.Euler(-0.5, 0, 0));
        pose.rightLowerArm = { x: q.x, y: q.y, z: q.z, w: q.w };

        // Body tilt
        q.setFromEuler(new THREE.Euler(0, 0, -0.1));
        pose.spine = { x: q.x, y: q.y, z: q.z, w: q.w };

        return pose;
    })(),

    'Kick': (() => {
        const pose = {};
        const allBones = Object.values(BONE_GROUPS).flat();
        for (const b of allBones) pose[b] = { x: 0, y: 0, z: 0, w: 1 };
        const q = new THREE.Quaternion();

        // Right leg kicking forward
        q.setFromEuler(new THREE.Euler(-1.4, 0, 0));
        pose.rightUpperLeg = { x: q.x, y: q.y, z: q.z, w: q.w };
        q.setFromEuler(new THREE.Euler(0.2, 0, 0));
        pose.rightLowerLeg = { x: q.x, y: q.y, z: q.z, w: q.w };

        // Standing leg
        q.setFromEuler(new THREE.Euler(-0.1, 0, 0));
        pose.leftUpperLeg = { x: q.x, y: q.y, z: q.z, w: q.w };
        q.setFromEuler(new THREE.Euler(0.15, 0, 0));
        pose.leftLowerLeg = { x: q.x, y: q.y, z: q.z, w: q.w };

        // Arms for balance
        q.setFromEuler(new THREE.Euler(0.3, 0, -0.6));
        pose.leftUpperArm = { x: q.x, y: q.y, z: q.z, w: q.w };
        q.setFromEuler(new THREE.Euler(-0.4, 0, 0));
        pose.leftLowerArm = { x: q.x, y: q.y, z: q.z, w: q.w };

        q.setFromEuler(new THREE.Euler(-0.3, 0, 0.8));
        pose.rightUpperArm = { x: q.x, y: q.y, z: q.z, w: q.w };
        q.setFromEuler(new THREE.Euler(-0.3, 0, 0));
        pose.rightLowerArm = { x: q.x, y: q.y, z: q.z, w: q.w };

        // Lean back slightly
        q.setFromEuler(new THREE.Euler(-0.15, 0, 0));
        pose.spine = { x: q.x, y: q.y, z: q.z, w: q.w };

        return pose;
    })(),

    'Victory': (() => {
        const pose = {};
        const allBones = Object.values(BONE_GROUPS).flat();
        for (const b of allBones) pose[b] = { x: 0, y: 0, z: 0, w: 1 };
        const q = new THREE.Quaternion();

        // Both arms raised in V shape
        q.setFromEuler(new THREE.Euler(0, 0, 2.3));
        pose.leftUpperArm = { x: q.x, y: q.y, z: q.z, w: q.w };
        q.setFromEuler(new THREE.Euler(0, 0, -2.3));
        pose.rightUpperArm = { x: q.x, y: q.y, z: q.z, w: q.w };

        q.setFromEuler(new THREE.Euler(0, 0.3, 0));
        pose.leftLowerArm = { x: q.x, y: q.y, z: q.z, w: q.w };
        q.setFromEuler(new THREE.Euler(0, -0.3, 0));
        pose.rightLowerArm = { x: q.x, y: q.y, z: q.z, w: q.w };

        // Slight back arch, chest out
        q.setFromEuler(new THREE.Euler(-0.08, 0, 0));
        pose.spine = { x: q.x, y: q.y, z: q.z, w: q.w };
        q.setFromEuler(new THREE.Euler(-0.1, 0, 0));
        pose.chest = { x: q.x, y: q.y, z: q.z, w: q.w };

        // Head looking up slightly
        q.setFromEuler(new THREE.Euler(-0.15, 0, 0));
        pose.head = { x: q.x, y: q.y, z: q.z, w: q.w };

        return pose;
    })(),

    'Crouch': (() => {
        const pose = {};
        const allBones = Object.values(BONE_GROUPS).flat();
        for (const b of allBones) pose[b] = { x: 0, y: 0, z: 0, w: 1 };
        const q = new THREE.Quaternion();

        // Deep squat
        q.setFromEuler(new THREE.Euler(-1.2, 0, 0.15));
        pose.leftUpperLeg = { x: q.x, y: q.y, z: q.z, w: q.w };
        q.setFromEuler(new THREE.Euler(-1.2, 0, -0.15));
        pose.rightUpperLeg = { x: q.x, y: q.y, z: q.z, w: q.w };

        q.setFromEuler(new THREE.Euler(2.0, 0, 0));
        pose.leftLowerLeg = { x: q.x, y: q.y, z: q.z, w: q.w };
        pose.rightLowerLeg = { x: q.x, y: q.y, z: q.z, w: q.w };

        // Arms on knees
        q.setFromEuler(new THREE.Euler(0.3, 0, -0.6));
        pose.leftUpperArm = { x: q.x, y: q.y, z: q.z, w: q.w };
        q.setFromEuler(new THREE.Euler(0.3, 0, 0.6));
        pose.rightUpperArm = { x: q.x, y: q.y, z: q.z, w: q.w };

        q.setFromEuler(new THREE.Euler(-0.8, 0, 0));
        pose.leftLowerArm = { x: q.x, y: q.y, z: q.z, w: q.w };
        pose.rightLowerArm = { x: q.x, y: q.y, z: q.z, w: q.w };

        // Leaning forward
        q.setFromEuler(new THREE.Euler(0.3, 0, 0));
        pose.spine = { x: q.x, y: q.y, z: q.z, w: q.w };

        return pose;
    })(),

    'Power Pose': (() => {
        const pose = {};
        const allBones = Object.values(BONE_GROUPS).flat();
        for (const b of allBones) pose[b] = { x: 0, y: 0, z: 0, w: 1 };
        const q = new THREE.Quaternion();

        // Hands on hips, wide stance
        q.setFromEuler(new THREE.Euler(0, 0, 0.1));
        pose.leftUpperLeg = { x: q.x, y: q.y, z: q.z, w: q.w };
        q.setFromEuler(new THREE.Euler(0, 0, -0.1));
        pose.rightUpperLeg = { x: q.x, y: q.y, z: q.z, w: q.w };

        // Arms at hips (akimbo)
        q.setFromEuler(new THREE.Euler(0.2, 0.3, -0.8));
        pose.leftUpperArm = { x: q.x, y: q.y, z: q.z, w: q.w };
        q.setFromEuler(new THREE.Euler(0.2, -0.3, 0.8));
        pose.rightUpperArm = { x: q.x, y: q.y, z: q.z, w: q.w };

        q.setFromEuler(new THREE.Euler(-0.6, -0.5, 0));
        pose.leftLowerArm = { x: q.x, y: q.y, z: q.z, w: q.w };
        q.setFromEuler(new THREE.Euler(-0.6, 0.5, 0));
        pose.rightLowerArm = { x: q.x, y: q.y, z: q.z, w: q.w };

        // Chest out
        q.setFromEuler(new THREE.Euler(-0.08, 0, 0));
        pose.chest = { x: q.x, y: q.y, z: q.z, w: q.w };

        return pose;
    })(),
};

// ===== Hand Pose Presets =====

// Helper: generate finger quaternion data
function _fq(x, y, z) {
    const q = new THREE.Quaternion();
    q.setFromEuler(new THREE.Euler(x, y, z));
    return { x: q.x, y: q.y, z: q.z, w: q.w };
}

// Finger bone suffixes (without left/right prefix)
const FINGER_SUFFIXES = [
    'ThumbMetacarpal', 'ThumbProximal', 'ThumbDistal',
    'IndexProximal', 'IndexIntermediate', 'IndexDistal',
    'MiddleProximal', 'MiddleIntermediate', 'MiddleDistal',
    'RingProximal', 'RingIntermediate', 'RingDistal',
    'LittleProximal', 'LittleIntermediate', 'LittleDistal',
];

// Build a hand pose for the given side ('left' or 'right')
function buildHandPose(fingerData, side) {
    const pose = {};
    for (const [suffix, rot] of Object.entries(fingerData)) {
        pose[`${side}${suffix}`] = rot;
    }
    return pose;
}

/**
 * Hand pose presets — each defines rotations for finger bones only.
 * Values are for LEFT hand; applyHandPose mirrors for right.
 */
export const HAND_POSE_PRESETS = {
    'Open': (() => {
        // All fingers straight
        const data = {};
        for (const s of FINGER_SUFFIXES) data[s] = _fq(0, 0, 0);
        return data;
    })(),

    'Fist': (() => {
        const data = {};
        // Thumb curled
        data.ThumbMetacarpal = _fq(0, 0, 0.4);
        data.ThumbProximal = _fq(0, 0, 0.6);
        data.ThumbDistal = _fq(0, 0, 0.5);
        // All fingers curled tight
        for (const finger of ['Index', 'Middle', 'Ring', 'Little']) {
            data[`${finger}Proximal`] = _fq(0, 0, 1.4);
            data[`${finger}Intermediate`] = _fq(0, 0, 1.5);
            data[`${finger}Distal`] = _fq(0, 0, 1.0);
        }
        return data;
    })(),

    'Point': (() => {
        const data = {};
        // Thumb slightly in
        data.ThumbMetacarpal = _fq(0, 0, 0.3);
        data.ThumbProximal = _fq(0, 0, 0.4);
        data.ThumbDistal = _fq(0, 0, 0.3);
        // Index straight
        data.IndexProximal = _fq(0, 0, 0);
        data.IndexIntermediate = _fq(0, 0, 0);
        data.IndexDistal = _fq(0, 0, 0);
        // Others curled
        for (const finger of ['Middle', 'Ring', 'Little']) {
            data[`${finger}Proximal`] = _fq(0, 0, 1.4);
            data[`${finger}Intermediate`] = _fq(0, 0, 1.5);
            data[`${finger}Distal`] = _fq(0, 0, 1.0);
        }
        return data;
    })(),

    'Peace': (() => {
        const data = {};
        // Thumb wrapping ring finger
        data.ThumbMetacarpal = _fq(0, 0, 0.5);
        data.ThumbProximal = _fq(0, 0, 0.5);
        data.ThumbDistal = _fq(0, 0, 0.3);
        // Index and middle straight (spread slightly)
        data.IndexProximal = _fq(0, 0.15, 0);
        data.IndexIntermediate = _fq(0, 0, 0);
        data.IndexDistal = _fq(0, 0, 0);
        data.MiddleProximal = _fq(0, -0.15, 0);
        data.MiddleIntermediate = _fq(0, 0, 0);
        data.MiddleDistal = _fq(0, 0, 0);
        // Ring and little curled
        for (const finger of ['Ring', 'Little']) {
            data[`${finger}Proximal`] = _fq(0, 0, 1.4);
            data[`${finger}Intermediate`] = _fq(0, 0, 1.5);
            data[`${finger}Distal`] = _fq(0, 0, 1.0);
        }
        return data;
    })(),

    'Thumbs Up': (() => {
        const data = {};
        // Thumb straight up
        data.ThumbMetacarpal = _fq(0, 0, 0);
        data.ThumbProximal = _fq(0, 0, 0);
        data.ThumbDistal = _fq(0, 0, 0);
        // All other fingers curled
        for (const finger of ['Index', 'Middle', 'Ring', 'Little']) {
            data[`${finger}Proximal`] = _fq(0, 0, 1.4);
            data[`${finger}Intermediate`] = _fq(0, 0, 1.5);
            data[`${finger}Distal`] = _fq(0, 0, 1.0);
        }
        return data;
    })(),

    'Grip': (() => {
        const data = {};
        // Thumb opposing
        data.ThumbMetacarpal = _fq(0, 0, 0.3);
        data.ThumbProximal = _fq(0, 0, 0.5);
        data.ThumbDistal = _fq(0, 0, 0.3);
        // Fingers partially curled (gripping)
        for (const finger of ['Index', 'Middle', 'Ring', 'Little']) {
            data[`${finger}Proximal`] = _fq(0, 0, 0.8);
            data[`${finger}Intermediate`] = _fq(0, 0, 1.0);
            data[`${finger}Distal`] = _fq(0, 0, 0.6);
        }
        return data;
    })(),

    'Rock': (() => {
        const data = {};
        // Thumb over middle/ring
        data.ThumbMetacarpal = _fq(0, 0, 0.5);
        data.ThumbProximal = _fq(0, 0, 0.5);
        data.ThumbDistal = _fq(0, 0, 0.3);
        // Index and little straight (devil horns)
        data.IndexProximal = _fq(0, 0, 0);
        data.IndexIntermediate = _fq(0, 0, 0);
        data.IndexDistal = _fq(0, 0, 0);
        data.LittleProximal = _fq(0, 0, 0);
        data.LittleIntermediate = _fq(0, 0, 0);
        data.LittleDistal = _fq(0, 0, 0);
        // Middle and ring curled
        for (const finger of ['Middle', 'Ring']) {
            data[`${finger}Proximal`] = _fq(0, 0, 1.4);
            data[`${finger}Intermediate`] = _fq(0, 0, 1.5);
            data[`${finger}Distal`] = _fq(0, 0, 1.0);
        }
        return data;
    })(),

    'Gun': (() => {
        const data = {};
        // Thumb up (hammer)
        data.ThumbMetacarpal = _fq(0, 0, 0);
        data.ThumbProximal = _fq(0, 0, 0);
        data.ThumbDistal = _fq(0, 0, 0);
        // Index pointing
        data.IndexProximal = _fq(0, 0, 0);
        data.IndexIntermediate = _fq(0, 0, 0);
        data.IndexDistal = _fq(0, 0, 0);
        // Middle slightly curled (trigger)
        data.MiddleProximal = _fq(0, 0, 0.8);
        data.MiddleIntermediate = _fq(0, 0, 0.6);
        data.MiddleDistal = _fq(0, 0, 0.3);
        // Ring and little curled
        for (const finger of ['Ring', 'Little']) {
            data[`${finger}Proximal`] = _fq(0, 0, 1.4);
            data[`${finger}Intermediate`] = _fq(0, 0, 1.5);
            data[`${finger}Distal`] = _fq(0, 0, 1.0);
        }
        return data;
    })(),

    'OK': (() => {
        const data = {};
        // Thumb and index touching (circle)
        data.ThumbMetacarpal = _fq(0, 0, 0.5);
        data.ThumbProximal = _fq(0, 0, 0.7);
        data.ThumbDistal = _fq(0, 0, 0.5);
        data.IndexProximal = _fq(0, 0, 1.0);
        data.IndexIntermediate = _fq(0, 0, 0.8);
        data.IndexDistal = _fq(0, 0, 0.5);
        // Other fingers spread open
        data.MiddleProximal = _fq(0, 0, 0);
        data.MiddleIntermediate = _fq(0, 0, 0);
        data.MiddleDistal = _fq(0, 0, 0);
        data.RingProximal = _fq(0, 0, 0);
        data.RingIntermediate = _fq(0, 0, 0);
        data.RingDistal = _fq(0, 0, 0);
        data.LittleProximal = _fq(0, 0, 0);
        data.LittleIntermediate = _fq(0, 0, 0);
        data.LittleDistal = _fq(0, 0, 0);
        return data;
    })(),

    'Relax': (() => {
        const data = {};
        // Natural resting hand — slightly curled
        data.ThumbMetacarpal = _fq(0, 0, 0.1);
        data.ThumbProximal = _fq(0, 0, 0.15);
        data.ThumbDistal = _fq(0, 0, 0.1);
        for (const finger of ['Index', 'Middle', 'Ring', 'Little']) {
            data[`${finger}Proximal`] = _fq(0, 0, 0.3);
            data[`${finger}Intermediate`] = _fq(0, 0, 0.4);
            data[`${finger}Distal`] = _fq(0, 0, 0.25);
        }
        return data;
    })(),
};

/**
 * Apply a hand pose preset to only the finger bones of one side.
 * @param {VRM} vrm - The VRM model
 * @param {Object} handPoseData - Finger rotations (keyed by suffix like 'IndexProximal')
 * @param {'left'|'right'} side - Which hand to apply to
 */
export function applyHandPose(vrm, handPoseData, side) {
    if (!vrm.humanoid) return;
    vrm.humanoid.autoUpdateHumanBones = true;

    for (const [suffix, data] of Object.entries(handPoseData)) {
        const boneName = `${side}${suffix}`;
        const node = vrm.humanoid.getNormalizedBoneNode(boneName);
        if (node) {
            node.quaternion.set(data.x, data.y, data.z, data.w);
        }
    }
    vrm.update(0);
}

// ===== Local Storage for custom poses =====

const STORAGE_KEY = 'vroid-retarget-custom-poses';

export function getCustomPoses() {
    try {
        const data = localStorage.getItem(STORAGE_KEY);
        return data ? JSON.parse(data) : {};
    } catch {
        return {};
    }
}

export function saveCustomPose(name, poseData) {
    const poses = getCustomPoses();
    poses[name] = poseData;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(poses));
}

export function deleteCustomPose(name) {
    const poses = getCustomPoses();
    delete poses[name];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(poses));
}
