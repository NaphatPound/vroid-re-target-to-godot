import './PostEffectsPanel.css';

export default function PostEffectsPanel({ postEffects, onPostEffectsChange }) {
    const handleChange = (key, value) => {
        onPostEffectsChange({ ...postEffects, [key]: value });
    };

    return (
        <div className="postfx-panel">
            <div className="scene-section">
                <h4 className="panel-subtitle">✨ Bloom</h4>
                <div className="control-row">
                    <label>Enabled</label>
                    <input
                        type="checkbox"
                        checked={postEffects.bloomEnabled || false}
                        onChange={(e) => handleChange('bloomEnabled', e.target.checked)}
                        className="toggle-input"
                    />
                </div>
                <div className="control-row">
                    <label>Intensity</label>
                    <input
                        type="range"
                        min="0"
                        max="3"
                        step="0.05"
                        value={postEffects.bloomIntensity ?? 0.5}
                        onChange={(e) => handleChange('bloomIntensity', parseFloat(e.target.value))}
                        className="scene-slider"
                        disabled={!postEffects.bloomEnabled}
                    />
                    <span className="slider-val">{(postEffects.bloomIntensity ?? 0.5).toFixed(2)}</span>
                </div>
                <div className="control-row">
                    <label>Threshold</label>
                    <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.05"
                        value={postEffects.bloomThreshold ?? 0.8}
                        onChange={(e) => handleChange('bloomThreshold', parseFloat(e.target.value))}
                        className="scene-slider"
                        disabled={!postEffects.bloomEnabled}
                    />
                    <span className="slider-val">{(postEffects.bloomThreshold ?? 0.8).toFixed(2)}</span>
                </div>
            </div>

            <div className="scene-section">
                <h4 className="panel-subtitle">🔲 Vignette</h4>
                <div className="control-row">
                    <label>Enabled</label>
                    <input
                        type="checkbox"
                        checked={postEffects.vignetteEnabled || false}
                        onChange={(e) => handleChange('vignetteEnabled', e.target.checked)}
                        className="toggle-input"
                    />
                </div>
                <div className="control-row">
                    <label>Intensity</label>
                    <input
                        type="range"
                        min="0"
                        max="2"
                        step="0.05"
                        value={postEffects.vignetteIntensity ?? 0.5}
                        onChange={(e) => handleChange('vignetteIntensity', parseFloat(e.target.value))}
                        className="scene-slider"
                        disabled={!postEffects.vignetteEnabled}
                    />
                    <span className="slider-val">{(postEffects.vignetteIntensity ?? 0.5).toFixed(2)}</span>
                </div>
            </div>

            <div className="scene-section">
                <h4 className="panel-subtitle">🎨 Tone Mapping</h4>
                <div className="control-row">
                    <label>Mode</label>
                    <select
                        className="tone-select"
                        value={postEffects.toneMapping ?? 'ACES'}
                        onChange={(e) => handleChange('toneMapping', e.target.value)}
                    >
                        <option value="ACES">ACES Filmic</option>
                        <option value="Reinhard">Reinhard</option>
                        <option value="Linear">Linear</option>
                        <option value="Cineon">Cineon</option>
                    </select>
                </div>
                <div className="control-row">
                    <label>Exposure</label>
                    <input
                        type="range"
                        min="0.1"
                        max="3"
                        step="0.05"
                        value={postEffects.toneMappingExposure ?? 1.2}
                        onChange={(e) => handleChange('toneMappingExposure', parseFloat(e.target.value))}
                        className="scene-slider"
                    />
                    <span className="slider-val">{(postEffects.toneMappingExposure ?? 1.2).toFixed(2)}</span>
                </div>
            </div>
        </div>
    );
}
