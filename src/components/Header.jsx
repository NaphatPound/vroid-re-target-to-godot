import './Header.css';

export default function Header({ appMode, onModeSwitch, hasModel }) {
    return (
        <header className="app-header">
            <div className="header-left">
                <div className="logo">
                    <span className="logo-icon">✨</span>
                    <h1 className="logo-text">
                        VRoid<span className="logo-accent">Retarget</span>
                    </h1>
                </div>
                <span className="header-badge">v2.0</span>
            </div>

            <div className="mode-switcher">
                <button
                    className={`mode-btn ${appMode === 'animation' ? 'active' : ''}`}
                    onClick={() => onModeSwitch('animation')}
                    id="mode-animation"
                >
                    <span className="mode-icon">🎬</span>
                    <span>Animation</span>
                </button>
                <button
                    className={`mode-btn ${appMode === 'pose' ? 'active' : ''}`}
                    onClick={() => onModeSwitch('pose')}
                    disabled={!hasModel}
                    id="mode-pose"
                >
                    <span className="mode-icon">🦴</span>
                    <span>Pose</span>
                </button>
            </div>

            <p className="header-desc">
                {appMode === 'animation'
                    ? 'Import VRoid → Add Mixamo Animations → Export GLB for Godot'
                    : 'Click bones to pose → Adjust expressions → Screenshot or Export'}
            </p>
        </header>
    );
}
