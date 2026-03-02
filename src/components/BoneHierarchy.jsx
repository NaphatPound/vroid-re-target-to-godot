import { useState, useMemo } from 'react';
import { BONE_GROUPS, resetBone, resetPose, serializePose, mirrorPose, applyPose } from '../utils/poseUtils';
import './BoneHierarchy.css';

export default function BoneHierarchy({ vrm, selectedBone, onSelectBone }) {
    const [expandedGroups, setExpandedGroups] = useState({
        'Head & Spine': true,
        'Left Arm': false,
        'Right Arm': false,
        'Left Leg': false,
        'Right Leg': false,
    });
    const [showFingers, setShowFingers] = useState(false);

    const availableBones = useMemo(() => {
        if (!vrm) return {};
        const result = {};
        for (const [group, bones] of Object.entries(BONE_GROUPS)) {
            const available = bones.filter((b) => {
                const node = vrm.humanoid?.getRawBoneNode(b) || vrm.humanoid?.getNormalizedBoneNode(b);
                return !!node;
            });
            // Filter fingers if not showing
            const filtered = showFingers
                ? available
                : available.filter(
                    (b) =>
                        !b.includes('Thumb') &&
                        !b.includes('Index') &&
                        !b.includes('Middle') &&
                        !b.includes('Ring') &&
                        !b.includes('Little')
                );
            if (filtered.length > 0) result[group] = filtered;
        }
        return result;
    }, [vrm, showFingers]);

    const toggleGroup = (group) => {
        setExpandedGroups((prev) => ({ ...prev, [group]: !prev[group] }));
    };

    const handleResetAll = () => {
        if (vrm) resetPose(vrm);
    };

    const handleMirror = () => {
        if (!vrm) return;
        const currentPose = serializePose(vrm);
        const mirrored = mirrorPose(currentPose);
        applyPose(vrm, mirrored);
    };

    const handleResetBone = (boneName) => {
        if (vrm) resetBone(vrm, boneName);
    };

    const formatBoneName = (name) => {
        return name
            .replace(/([A-Z])/g, ' $1')
            .replace(/^./, (s) => s.toUpperCase())
            .trim();
    };

    const groupIcons = {
        'Head & Spine': '🦴',
        'Left Arm': '💪',
        'Right Arm': '🦾',
        'Left Leg': '🦵',
        'Right Leg': '🦿',
    };

    if (!vrm) {
        return (
            <div className="bone-hierarchy">
                <div className="bone-empty">Load a VRM model to view bones</div>
            </div>
        );
    }

    return (
        <div className="bone-hierarchy">
            <div className="bone-toolbar">
                <button className="bone-action-btn" onClick={handleResetAll} title="Reset all bones">
                    🔄 Reset All
                </button>
                <button className="bone-action-btn" onClick={handleMirror} title="Mirror pose (L↔R)">
                    🪞 Mirror
                </button>
            </div>

            <label className="fingers-toggle">
                <input
                    type="checkbox"
                    checked={showFingers}
                    onChange={(e) => setShowFingers(e.target.checked)}
                />
                <span>Show finger bones</span>
            </label>

            <div className="bone-groups">
                {Object.entries(availableBones).map(([group, bones]) => (
                    <div key={group} className="bone-group">
                        <button
                            className={`bone-group-header ${expandedGroups[group] ? 'expanded' : ''}`}
                            onClick={() => toggleGroup(group)}
                        >
                            <span className="group-icon">{groupIcons[group] || '🦴'}</span>
                            <span className="group-name">{group}</span>
                            <span className="group-count">{bones.length}</span>
                            <span className="group-chevron">{expandedGroups[group] ? '▾' : '▸'}</span>
                        </button>
                        {expandedGroups[group] && (
                            <div className="bone-items">
                                {bones.map((bone) => (
                                    <div
                                        key={bone}
                                        className={`bone-item ${selectedBone === bone ? 'selected' : ''}`}
                                        onClick={() => onSelectBone(bone)}
                                    >
                                        <span className="bone-name">{formatBoneName(bone)}</span>
                                        <button
                                            className="bone-reset-btn"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                handleResetBone(bone);
                                            }}
                                            title="Reset this bone"
                                        >
                                            ↩
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                ))}
            </div>
        </div>
    );
}
