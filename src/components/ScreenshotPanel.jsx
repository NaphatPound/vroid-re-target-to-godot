import { useState } from 'react';
import './ScreenshotPanel.css';

export default function ScreenshotPanel({ onCapture }) {
    const [transparent, setTransparent] = useState(false);
    const [multiplier, setMultiplier] = useState(1);

    const handleCapture = () => {
        onCapture({ transparent, multiplier });
    };

    return (
        <div className="screenshot-panel">
            <h4 className="panel-subtitle">📸 Screenshot</h4>

            <div className="control-row">
                <label>Transparent BG</label>
                <input
                    type="checkbox"
                    checked={transparent}
                    onChange={(e) => setTransparent(e.target.checked)}
                    className="toggle-input"
                />
            </div>

            <div className="control-row">
                <label>Resolution</label>
                <div className="res-buttons">
                    {[1, 2, 4].map((m) => (
                        <button
                            key={m}
                            className={`res-btn ${multiplier === m ? 'active' : ''}`}
                            onClick={() => setMultiplier(m)}
                        >
                            {m}x
                        </button>
                    ))}
                </div>
            </div>

            <button className="capture-btn" onClick={handleCapture} id="btn-capture-screenshot">
                📷 Capture Screenshot
            </button>

            <div className="export-info">
                <span className="info-icon">💡</span>
                <span>
                    Screenshots saved as PNG{transparent ? ' (with alpha)' : ''} at {multiplier}x resolution
                </span>
            </div>
        </div>
    );
}
