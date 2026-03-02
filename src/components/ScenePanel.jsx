import { useState } from 'react';
import './ScenePanel.css';

export default function ScenePanel({ sceneSettings, onSettingsChange }) {
    const handleChange = (key, value) => {
        onSettingsChange({ ...sceneSettings, [key]: value });
    };

    const handleBgImageUpload = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const url = URL.createObjectURL(file);
        handleChange('bgImage', url);
    };

    const handleClearBgImage = () => {
        if (sceneSettings.bgImage) {
            URL.revokeObjectURL(sceneSettings.bgImage);
        }
        handleChange('bgImage', null);
    };

    return (
        <div className="scene-panel">
            <div className="scene-section">
                <h4 className="panel-subtitle">🎨 Background</h4>
                <div className="control-row">
                    <label>Color</label>
                    <input
                        type="color"
                        value={sceneSettings.bgColor || '#1a1a2e'}
                        onChange={(e) => handleChange('bgColor', e.target.value)}
                        className="color-input"
                    />
                </div>
                <div className="control-row">
                    <label>Image</label>
                    <div className="bg-image-controls">
                        <label className="bg-image-btn">
                            📁 Upload
                            <input
                                type="file"
                                accept="image/*"
                                onChange={handleBgImageUpload}
                                style={{ display: 'none' }}
                            />
                        </label>
                        {sceneSettings.bgImage && (
                            <button className="bg-clear-btn" onClick={handleClearBgImage}>
                                ✕ Clear
                            </button>
                        )}
                    </div>
                </div>
            </div>

            <div className="scene-section">
                <h4 className="panel-subtitle">🏗️ Ground & Grid</h4>
                <div className="control-row">
                    <label>Show Grid</label>
                    <input
                        type="checkbox"
                        checked={sceneSettings.showGrid !== false}
                        onChange={(e) => handleChange('showGrid', e.target.checked)}
                        className="toggle-input"
                    />
                </div>
                <div className="control-row">
                    <label>Show Ground</label>
                    <input
                        type="checkbox"
                        checked={sceneSettings.showGround !== false}
                        onChange={(e) => handleChange('showGround', e.target.checked)}
                        className="toggle-input"
                    />
                </div>
                <div className="control-row">
                    <label>Ground Color</label>
                    <input
                        type="color"
                        value={sceneSettings.groundColor || '#16162a'}
                        onChange={(e) => handleChange('groundColor', e.target.value)}
                        className="color-input"
                    />
                </div>
            </div>

            <div className="scene-section">
                <h4 className="panel-subtitle">📷 Camera</h4>
                <div className="control-row">
                    <label>FOV</label>
                    <input
                        type="range"
                        min="15"
                        max="100"
                        value={sceneSettings.fov || 35}
                        onChange={(e) => handleChange('fov', parseInt(e.target.value))}
                        className="scene-slider"
                    />
                    <span className="slider-val">{sceneSettings.fov || 35}°</span>
                </div>
            </div>
        </div>
    );
}
