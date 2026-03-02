import { useState, useEffect } from 'react';
import {
    PRESET_POSES,
    HAND_POSE_PRESETS,
    getCustomPoses,
    saveCustomPose,
    deleteCustomPose,
    serializePose,
    applyPose,
    applyHandPose,
} from '../utils/poseUtils';
import './PosePresets.css';

export default function PosePresets({ vrm }) {
    const [customPoses, setCustomPoses] = useState({});
    const [saveName, setSaveName] = useState('');
    const [showSaveInput, setShowSaveInput] = useState(false);
    const [handSide, setHandSide] = useState('both'); // 'left', 'right', 'both'

    useEffect(() => {
        setCustomPoses(getCustomPoses());
    }, []);

    const handleApplyPreset = (poseData) => {
        if (!vrm) return;
        applyPose(vrm, poseData);
    };

    const handleApplyHandPreset = (handPoseData) => {
        if (!vrm) return;
        if (handSide === 'both') {
            applyHandPose(vrm, handPoseData, 'left');
            applyHandPose(vrm, handPoseData, 'right');
        } else {
            applyHandPose(vrm, handPoseData, handSide);
        }
    };

    const handleSavePose = () => {
        if (!vrm || !saveName.trim()) return;
        const poseData = serializePose(vrm);
        saveCustomPose(saveName.trim(), poseData);
        setCustomPoses(getCustomPoses());
        setSaveName('');
        setShowSaveInput(false);
    };

    const handleDeletePose = (name) => {
        deleteCustomPose(name);
        setCustomPoses(getCustomPoses());
    };

    const presetIcons = {
        'T-Pose': '🧍',
        'A-Pose': '🅰️',
        'Relaxed Stand': '🧘',
        'Arms Crossed': '💪',
        'Wave': '👋',
        'Sitting': '🪑',
        'Walking': '🚶',
        'Running': '🏃',
        'Jump': '⬆️',
        'Fighting Stance': '🥊',
        'Thinking': '🤔',
        'Dance Pose': '💃',
        'Kick': '🦶',
        'Victory': '🏆',
        'Crouch': '⬇️',
        'Power Pose': '🦸',
    };

    const handIcons = {
        'Open': '🖐️',
        'Fist': '✊',
        'Point': '☝️',
        'Peace': '✌️',
        'Thumbs Up': '👍',
        'Grip': '🤏',
        'Rock': '🤘',
        'Gun': '👉',
        'OK': '👌',
        'Relax': '🤚',
    };

    if (!vrm) {
        return (
            <div className="pose-presets">
                <div className="bone-empty">Load a VRM model to use presets</div>
            </div>
        );
    }

    return (
        <div className="pose-presets">
            <h4 className="panel-subtitle">Body Presets</h4>
            <div className="preset-grid">
                {Object.entries(PRESET_POSES).map(([name, data]) => (
                    <button
                        key={name}
                        className="preset-card"
                        onClick={() => handleApplyPreset(data)}
                        title={name}
                    >
                        <span className="preset-icon">{presetIcons[name] || '📐'}</span>
                        <span className="preset-name">{name}</span>
                    </button>
                ))}
            </div>

            <h4 className="panel-subtitle">
                ✋ Hand Presets
                <div className="hand-side-toggle">
                    <button
                        className={`side-btn ${handSide === 'left' ? 'active' : ''}`}
                        onClick={() => setHandSide('left')}
                        title="Apply to left hand only"
                    >L</button>
                    <button
                        className={`side-btn ${handSide === 'both' ? 'active' : ''}`}
                        onClick={() => setHandSide('both')}
                        title="Apply to both hands"
                    >Both</button>
                    <button
                        className={`side-btn ${handSide === 'right' ? 'active' : ''}`}
                        onClick={() => setHandSide('right')}
                        title="Apply to right hand only"
                    >R</button>
                </div>
            </h4>
            <div className="preset-grid hand-grid">
                {Object.entries(HAND_POSE_PRESETS).map(([name, data]) => (
                    <button
                        key={name}
                        className="preset-card hand-card"
                        onClick={() => handleApplyHandPreset(data)}
                        title={`${name} (${handSide === 'both' ? 'Both Hands' : handSide === 'left' ? 'Left Hand' : 'Right Hand'})`}
                    >
                        <span className="preset-icon">{handIcons[name] || '🤚'}</span>
                        <span className="preset-name">{name}</span>
                    </button>
                ))}
            </div>

            <h4 className="panel-subtitle">
                Custom Poses
                <button
                    className="save-pose-btn"
                    onClick={() => setShowSaveInput(!showSaveInput)}
                    title="Save current pose"
                >
                    + Save
                </button>
            </h4>

            {showSaveInput && (
                <div className="save-input-row">
                    <input
                        type="text"
                        className="save-input"
                        placeholder="Pose name..."
                        value={saveName}
                        onChange={(e) => setSaveName(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleSavePose()}
                        autoFocus
                    />
                    <button className="save-confirm-btn" onClick={handleSavePose}>
                        💾
                    </button>
                </div>
            )}

            {Object.keys(customPoses).length === 0 ? (
                <div className="custom-empty">No saved poses yet</div>
            ) : (
                <div className="custom-poses-list">
                    {Object.entries(customPoses).map(([name, data]) => (
                        <div key={name} className="custom-pose-item">
                            <button
                                className="custom-pose-btn"
                                onClick={() => handleApplyPreset(data)}
                            >
                                📌 {name}
                            </button>
                            <button
                                className="custom-delete-btn"
                                onClick={() => handleDeletePose(name)}
                                title="Delete pose"
                            >
                                ✕
                            </button>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
