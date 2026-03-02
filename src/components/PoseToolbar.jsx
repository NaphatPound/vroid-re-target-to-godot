import './PoseToolbar.css';

export default function PoseToolbar({ mode, onModeChange }) {
    const tools = [
        { id: 'rotate', icon: '🔄', label: 'Rotate', shortcut: 'R' },
        { id: 'translate', icon: '✥', label: 'Move', shortcut: 'G' },
        { id: 'ik', icon: '🦴', label: 'IK', shortcut: 'I' },
    ];

    return (
        <div className="pose-toolbar">
            {tools.map((tool) => (
                <button
                    key={tool.id}
                    className={`pose-tool-btn ${mode === tool.id ? 'active' : ''}`}
                    onClick={() => onModeChange(tool.id)}
                    title={`${tool.label} (${tool.shortcut})`}
                >
                    <span className="tool-icon">{tool.icon}</span>
                    <span className="tool-label">{tool.label}</span>
                    <span className="tool-shortcut">{tool.shortcut}</span>
                </button>
            ))}
        </div>
    );
}
