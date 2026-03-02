import * as THREE from 'three';

/**
 * IK Chain definitions for VRM humanoid bones.
 * Each chain: root → mid → end (Two-Bone IK)
 */
export const IK_CHAINS = {
    leftArm: {
        label: 'Left Hand',
        root: 'leftUpperArm',
        mid: 'leftLowerArm',
        end: 'leftHand',
        color: 0x22d3ee,      // cyan
        poleOffset: new THREE.Vector3(0, 0, -1), // elbow bends backward
    },
    rightArm: {
        label: 'Right Hand',
        root: 'rightUpperArm',
        mid: 'rightLowerArm',
        end: 'rightHand',
        color: 0xa78bfa,      // purple
        poleOffset: new THREE.Vector3(0, 0, -1),
    },
    leftLeg: {
        label: 'Left Foot',
        root: 'leftUpperLeg',
        mid: 'leftLowerLeg',
        end: 'leftFoot',
        color: 0x34d399,      // green
        poleOffset: new THREE.Vector3(0, 0, 1), // knee bends forward
    },
    rightLeg: {
        label: 'Right Foot',
        root: 'rightUpperLeg',
        mid: 'rightLowerLeg',
        end: 'rightFoot',
        color: 0xfbbf24,      // yellow
        poleOffset: new THREE.Vector3(0, 0, 1),
    },
    spine: {
        label: 'Head',
        root: 'spine',
        mid: 'chest',
        end: 'head',
        color: 0xf472b6,      // pink
        poleOffset: new THREE.Vector3(0, 0, -1),
    },
    hips: {
        label: 'Hips',
        root: 'hips',
        mid: null,
        end: null,
        color: 0xfb923c,      // orange
        poleOffset: null,
        isPositionOnly: true, // Special: just moves position, no IK solve
    },
};

// Reusable temp objects to avoid GC pressure
const _v0 = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _q0 = new THREE.Quaternion();
const _q1 = new THREE.Quaternion();
const _m0 = new THREE.Matrix4();

/**
 * Analytical Two-Bone IK Solver.
 *
 * Given a 3-bone chain (root → mid → end) and a target position,
 * computes local rotations for root and mid joints so that the
 * end effector reaches (or gets as close as possible to) the target.
 *
 * @param {THREE.Object3D} rootBone  - The root joint (e.g., upperArm)
 * @param {THREE.Object3D} midBone   - The middle joint (e.g., lowerArm)
 * @param {THREE.Object3D} endBone   - The end effector (e.g., hand)
 * @param {THREE.Vector3}  target    - World-space target position
 * @param {THREE.Vector3}  poleTarget - World-space pole vector target (controls bend direction)
 */
export function solveTwoBoneIK(rootBone, midBone, endBone, target, poleTarget) {
    // Get world positions of the chain
    const rootPos = _v0.clone();
    const midPos = _v1.clone();
    const endPos = _v2.clone();

    rootBone.getWorldPosition(rootPos);
    midBone.getWorldPosition(midPos);
    endBone.getWorldPosition(endPos);

    // Bone lengths
    const upperLen = rootPos.distanceTo(midPos);
    const lowerLen = midPos.distanceTo(endPos);
    const chainLen = upperLen + lowerLen;

    // Direction and distance to target
    const targetDir = _v3.copy(target).sub(rootPos);
    let targetDist = targetDir.length();

    // Clamp target distance to chain reach
    if (targetDist < 0.0001) return; // target is at root, skip
    if (targetDist > chainLen * 0.9999) {
        targetDist = chainLen * 0.9999; // nearly straight, avoid singularity
    }

    targetDir.normalize();

    // --- Solve for mid angle using law of cosines ---
    // Triangle: rootPos, midPos (desired), target
    // a = upperLen, b = lowerLen, c = targetDist
    const a = upperLen;
    const b = lowerLen;
    const c = Math.min(targetDist, chainLen * 0.9999);

    // Angle at root (between upper bone and line to target)
    const cosAngleRoot = (a * a + c * c - b * b) / (2 * a * c);
    const angleRoot = Math.acos(THREE.MathUtils.clamp(cosAngleRoot, -1, 1));

    // Angle at mid (between upper and lower bone)
    const cosAngleMid = (a * a + b * b - c * c) / (2 * a * b);
    const angleMid = Math.acos(THREE.MathUtils.clamp(cosAngleMid, -1, 1));

    // --- Build rotation for root bone ---
    // We need to rotate in the plane defined by (targetDir, poleDir)

    // Get the parent's inverse world quaternion to convert from world to local
    const rootParentWorldQuat = _q0.identity();
    if (rootBone.parent) {
        rootBone.parent.getWorldQuaternion(rootParentWorldQuat);
    }
    const rootParentWorldQuatInv = rootParentWorldQuat.clone().invert();

    // Initial direction from root to mid (in world space)
    const rootToMidDir = new THREE.Vector3().subVectors(midPos, rootPos).normalize();

    // Compute the desired mid position using pole target for plane reference
    // Step 1: Rotate rootToMid to aim at target direction
    const aimQuat = new THREE.Quaternion().setFromUnitVectors(rootToMidDir, targetDir);

    // Step 2: Apply the IK angle offset (swing root by angleRoot in the IK plane)
    // The IK plane is defined by targetDir and poleTarget
    const poleDir = new THREE.Vector3().subVectors(poleTarget, rootPos).normalize();

    // Cross product gives us the axis perpendicular to the IK plane
    const ikPlaneNormal = new THREE.Vector3().crossVectors(targetDir, poleDir).normalize();
    if (ikPlaneNormal.lengthSq() < 0.0001) {
        // Pole is aligned with target, use a fallback
        ikPlaneNormal.set(0, 0, 1);
        ikPlaneNormal.crossVectors(targetDir, ikPlaneNormal);
        if (ikPlaneNormal.lengthSq() < 0.0001) {
            ikPlaneNormal.set(0, 1, 0);
        }
        ikPlaneNormal.normalize();
    }

    // Root rotation: aim at target then swing by angleRoot around the IK plane normal
    const rootSwingQuat = new THREE.Quaternion().setFromAxisAngle(ikPlaneNormal, -angleRoot);
    const finalRootWorldQuat = new THREE.Quaternion()
        .multiplyQuaternions(rootSwingQuat, aimQuat)
        .multiply(rootBone.getWorldQuaternion(new THREE.Quaternion()));

    // But we need to express this in local space
    // rootLocalQuat = parentWorldInv * desiredWorldQuat
    // However, we want to SET the rotation, so we compute:
    // desiredWorldQuat = parentWorld * rootLocal * restLocal^-1 ... this gets complex
    // Simpler approach: compute the delta in world space, then convert to local

    const currentRootWorldQuat = rootBone.getWorldQuaternion(new THREE.Quaternion());
    // Delta from current to desired world orientation
    const rootDelta = new THREE.Quaternion()
        .multiplyQuaternions(
            new THREE.Quaternion().multiplyQuaternions(rootSwingQuat, aimQuat),
            new THREE.Quaternion() // identity — applying delta to current
        );

    // Convert world-space delta to local-space delta
    const rootLocalDelta = new THREE.Quaternion()
        .copy(rootParentWorldQuatInv)
        .multiply(rootDelta)
        .multiply(rootParentWorldQuat);

    // Apply delta to current local rotation
    rootBone.quaternion.premultiply(rootLocalDelta);
    rootBone.updateWorldMatrix(false, true);

    // --- Solve mid bone ---
    // After updating root, recalculate positions
    const newMidPos = new THREE.Vector3();
    midBone.getWorldPosition(newMidPos);
    const newEndPos = new THREE.Vector3();
    endBone.getWorldPosition(newEndPos);

    // Current mid→end direction
    const midToEndCurrent = new THREE.Vector3().subVectors(newEndPos, newMidPos).normalize();
    // Desired mid→end direction: towards target
    const midToTarget = new THREE.Vector3().subVectors(target, newMidPos).normalize();

    if (midToEndCurrent.lengthSq() > 0.0001 && midToTarget.lengthSq() > 0.0001) {
        // World-space rotation to point mid->end towards target
        const midAimQuat = new THREE.Quaternion().setFromUnitVectors(midToEndCurrent, midToTarget);

        // Convert to local space
        const midParentWorldQuat = new THREE.Quaternion();
        if (midBone.parent) {
            midBone.parent.getWorldQuaternion(midParentWorldQuat);
        }
        const midParentWorldQuatInv = midParentWorldQuat.clone().invert();

        const midLocalDelta = new THREE.Quaternion()
            .copy(midParentWorldQuatInv)
            .multiply(midAimQuat)
            .multiply(midParentWorldQuat);

        midBone.quaternion.premultiply(midLocalDelta);
        midBone.updateWorldMatrix(false, true);
    }
}

/**
 * Simple iterative CCD-like IK solver that's more robust.
 * Iteratively rotates each bone in the chain to reach the target.
 *
 * @param {THREE.Object3D} rootBone
 * @param {THREE.Object3D} midBone
 * @param {THREE.Object3D} endBone
 * @param {THREE.Vector3} target - World-space target position
 * @param {number} iterations - Number of solver iterations (default: 10)
 */
export function solveIK(rootBone, midBone, endBone, target, iterations = 10) {
    const bones = [rootBone, midBone];

    for (let iter = 0; iter < iterations; iter++) {
        // Iterate from end to root (CCD order)
        for (let i = bones.length - 1; i >= 0; i--) {
            const bone = bones[i];

            // Get current end effector world pos
            const effectorPos = new THREE.Vector3();
            endBone.getWorldPosition(effectorPos);

            // Get current bone world pos
            const bonePos = new THREE.Vector3();
            bone.getWorldPosition(bonePos);

            // Direction from bone to effector
            const toEffector = new THREE.Vector3().subVectors(effectorPos, bonePos).normalize();
            // Direction from bone to target
            const toTarget = new THREE.Vector3().subVectors(target, bonePos).normalize();

            if (toEffector.lengthSq() < 0.0001 || toTarget.lengthSq() < 0.0001) continue;

            // World-space rotation from current effector direction to target direction
            const worldDelta = new THREE.Quaternion().setFromUnitVectors(toEffector, toTarget);

            // Convert to local space
            const parentWorldQuat = new THREE.Quaternion();
            if (bone.parent) {
                bone.parent.getWorldQuaternion(parentWorldQuat);
            }
            const parentInv = parentWorldQuat.clone().invert();

            const localDelta = new THREE.Quaternion()
                .copy(parentInv)
                .multiply(worldDelta)
                .multiply(parentWorldQuat);

            bone.quaternion.premultiply(localDelta);
            bone.updateWorldMatrix(false, true);
        }

        // Check convergence
        const finalPos = new THREE.Vector3();
        endBone.getWorldPosition(finalPos);
        if (finalPos.distanceTo(target) < 0.001) break;
    }
}

/**
 * Create an IK target marker (draggable sphere).
 */
export function createIKTargetMarker(color = 0xfbbf24) {
    const geo = new THREE.SphereGeometry(0.035, 12, 12);
    const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.9,
        depthTest: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 10000;

    // Add a ring around the sphere for better visibility
    const ringGeo = new THREE.RingGeometry(0.04, 0.055, 24);
    const ringMat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.4,
        side: THREE.DoubleSide,
        depthTest: false,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.renderOrder = 10000;
    mesh.add(ring);

    return mesh;
}
