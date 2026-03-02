import { useState } from 'react';
import { exportToGLB } from '../utils/exportToGLB';
import { downloadGodotProject } from '../utils/godotProjectGenerator';
import './ExportPanel.css';

export default function ExportPanel({ vrm, animations, activeIndex }) {
    const [isExporting, setIsExporting] = useState(false);
    const [isExportingGodot, setIsExportingGodot] = useState(false);
    const [exportMode, setExportMode] = useState('selected'); // 'selected' | 'all'

    const canExport = vrm && animations.length > 0;

    const handleExport = async () => {
        if (!canExport) return;

        setIsExporting(true);
        try {
            const clips =
                exportMode === 'all'
                    ? animations.map((a) => a.clip)
                    : activeIndex >= 0
                        ? [animations[activeIndex].clip]
                        : [animations[0].clip];

            const name =
                exportMode === 'all'
                    ? 'vroid-model-all-animations.glb'
                    : `vroid-model-${animations[activeIndex >= 0 ? activeIndex : 0].name}.glb`;

            await exportToGLB(vrm.scene, clips, name);
        } catch (err) {
            console.error('Export error:', err);
            alert('Export failed: ' + err.message);
        }
        setIsExporting(false);
    };

    const handleExportGodot = async () => {
        if (!canExport) return;

        setIsExportingGodot(true);
        try {
            await downloadGodotProject(vrm, animations, 'VRoidGame');
        } catch (err) {
            console.error('Godot export error:', err);
            alert('Godot project export failed: ' + err.message);
        }
        setIsExportingGodot(false);
    };

    return (
        <div className="export-panel">
            <h3 className="section-title">
                <span className="section-icon">📤</span>
                EXPORT
            </h3>

            <div className="export-options">
                <label className="export-option">
                    <input
                        type="radio"
                        name="exportMode"
                        value="selected"
                        checked={exportMode === 'selected'}
                        onChange={() => setExportMode('selected')}
                        disabled={!canExport}
                    />
                    <span>Selected animation</span>
                </label>
                <label className="export-option">
                    <input
                        type="radio"
                        name="exportMode"
                        value="all"
                        checked={exportMode === 'all'}
                        onChange={() => setExportMode('all')}
                        disabled={!canExport}
                    />
                    <span>All animations</span>
                </label>
            </div>

            <button
                className={`export-btn ${isExporting ? 'exporting' : ''}`}
                onClick={handleExport}
                disabled={!canExport || isExporting}
                id="btn-export-glb"
            >
                {isExporting ? (
                    <>
                        <div className="spinner small"></div>
                        <span>Exporting...</span>
                    </>
                ) : (
                    <>
                        <span>⬇️</span>
                        <span>Export as GLB</span>
                    </>
                )}
            </button>

            <button
                className={`export-btn godot-btn ${isExportingGodot ? 'exporting' : ''}`}
                onClick={handleExportGodot}
                disabled={!canExport || isExportingGodot}
                id="btn-export-godot"
                style={{ marginTop: '8px' }}
            >
                {isExportingGodot ? (
                    <>
                        <div className="spinner small"></div>
                        <span>Generating project...</span>
                    </>
                ) : (
                    <>
                        <span>🎮</span>
                        <span>Export Godot Project</span>
                    </>
                )}
            </button>

            <div className="export-info">
                <span className="info-icon">💡</span>
                <span>GLB files can be directly imported into Godot Engine via drag-and-drop</span>
            </div>
        </div>
    );
}
