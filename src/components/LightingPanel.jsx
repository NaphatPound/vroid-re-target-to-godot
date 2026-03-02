import './LightingPanel.css';

export default function LightingPanel({ lightSettings, onSettingsChange }) {
    const handleChange = (key, value) => {
        onSettingsChange({ ...lightSettings, [key]: value });
    };

    return (
        <div className="lighting-panel">
            <div className="scene-section">
                <h4 className="panel-subtitle">☀️ Main Light</h4>
                <div className="control-row">
                    <label>Color</label>
                    <input
                        type="color"
                        value={lightSettings.mainColor || '#ffffff'}
                        onChange={(e) => handleChange('mainColor', e.target.value)}
                        className="color-input"
                    />
                </div>
                <div className="control-row">
                    <label>Intensity</label>
                    <input
                        type="range"
                        min="0"
                        max="5"
                        step="0.1"
                        value={lightSettings.mainIntensity ?? 1.5}
                        onChange={(e) => handleChange('mainIntensity', parseFloat(e.target.value))}
                        className="scene-slider"
                    />
                    <span className="slider-val">{(lightSettings.mainIntensity ?? 1.5).toFixed(1)}</span>
                </div>
                <div className="control-row">
                    <label>Azimuth</label>
                    <input
                        type="range"
                        min="0"
                        max="360"
                        value={lightSettings.mainAzimuth ?? 45}
                        onChange={(e) => handleChange('mainAzimuth', parseInt(e.target.value))}
                        className="scene-slider"
                    />
                    <span className="slider-val">{lightSettings.mainAzimuth ?? 45}°</span>
                </div>
                <div className="control-row">
                    <label>Elevation</label>
                    <input
                        type="range"
                        min="0"
                        max="90"
                        value={lightSettings.mainElevation ?? 60}
                        onChange={(e) => handleChange('mainElevation', parseInt(e.target.value))}
                        className="scene-slider"
                    />
                    <span className="slider-val">{lightSettings.mainElevation ?? 60}°</span>
                </div>
            </div>

            <div className="scene-section">
                <h4 className="panel-subtitle">🌐 Ambient Light</h4>
                <div className="control-row">
                    <label>Color</label>
                    <input
                        type="color"
                        value={lightSettings.ambientColor || '#ffffff'}
                        onChange={(e) => handleChange('ambientColor', e.target.value)}
                        className="color-input"
                    />
                </div>
                <div className="control-row">
                    <label>Intensity</label>
                    <input
                        type="range"
                        min="0"
                        max="3"
                        step="0.1"
                        value={lightSettings.ambientIntensity ?? 0.6}
                        onChange={(e) => handleChange('ambientIntensity', parseFloat(e.target.value))}
                        className="scene-slider"
                    />
                    <span className="slider-val">{(lightSettings.ambientIntensity ?? 0.6).toFixed(1)}</span>
                </div>
            </div>

            <div className="scene-section">
                <h4 className="panel-subtitle">💜 Rim Light</h4>
                <div className="control-row">
                    <label>Enabled</label>
                    <input
                        type="checkbox"
                        checked={lightSettings.rimEnabled !== false}
                        onChange={(e) => handleChange('rimEnabled', e.target.checked)}
                        className="toggle-input"
                    />
                </div>
                <div className="control-row">
                    <label>Color</label>
                    <input
                        type="color"
                        value={lightSettings.rimColor || '#7c3aed'}
                        onChange={(e) => handleChange('rimColor', e.target.value)}
                        className="color-input"
                    />
                </div>
                <div className="control-row">
                    <label>Intensity</label>
                    <input
                        type="range"
                        min="0"
                        max="3"
                        step="0.1"
                        value={lightSettings.rimIntensity ?? 0.4}
                        onChange={(e) => handleChange('rimIntensity', parseFloat(e.target.value))}
                        className="scene-slider"
                    />
                    <span className="slider-val">{(lightSettings.rimIntensity ?? 0.4).toFixed(1)}</span>
                </div>
            </div>

            <div className="scene-section">
                <h4 className="panel-subtitle">🔵 Fill Light</h4>
                <div className="control-row">
                    <label>Enabled</label>
                    <input
                        type="checkbox"
                        checked={lightSettings.fillEnabled !== false}
                        onChange={(e) => handleChange('fillEnabled', e.target.checked)}
                        className="toggle-input"
                    />
                </div>
                <div className="control-row">
                    <label>Color</label>
                    <input
                        type="color"
                        value={lightSettings.fillColor || '#06b6d4'}
                        onChange={(e) => handleChange('fillColor', e.target.value)}
                        className="color-input"
                    />
                </div>
                <div className="control-row">
                    <label>Intensity</label>
                    <input
                        type="range"
                        min="0"
                        max="3"
                        step="0.1"
                        value={lightSettings.fillIntensity ?? 0.3}
                        onChange={(e) => handleChange('fillIntensity', parseFloat(e.target.value))}
                        className="scene-slider"
                    />
                    <span className="slider-val">{(lightSettings.fillIntensity ?? 0.3).toFixed(1)}</span>
                </div>
            </div>
        </div>
    );
}
