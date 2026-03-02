import './AnimationList.css';

export default function AnimationList({ animations, activeIndex, onSelect, onDelete }) {
    if (animations.length === 0) {
        return (
            <div className="animation-list">
                <h3 className="section-title">
                    <span className="section-icon">📋</span>
                    Animation List
                </h3>
                <div className="empty-list">
                    <span className="empty-icon">🎵</span>
                    <span>No animations loaded</span>
                </div>
            </div>
        );
    }

    const formatDuration = (seconds) => {
        const mins = Math.floor(seconds / 60);
        const secs = (seconds % 60).toFixed(1);
        return mins > 0 ? `${mins}:${secs.padStart(4, '0')}` : `${secs}s`;
    };

    return (
        <div className="animation-list">
            <h3 className="section-title">
                <span className="section-icon">📋</span>
                Animation List
                <span className="anim-count">{animations.length}</span>
            </h3>
            <div className="anim-items">
                {animations.map((anim, index) => (
                    <div
                        key={index}
                        className={`anim-item ${activeIndex === index ? 'active' : ''}`}
                        onClick={() => onSelect(index)}
                        id={`anim-item-${index}`}
                    >
                        <div className="anim-item-info">
                            <span className="anim-item-icon">
                                {activeIndex === index ? '▶️' : '🎬'}
                            </span>
                            <div className="anim-item-details">
                                <span className="anim-item-name">{anim.name}</span>
                                <span className="anim-item-duration">
                                    {formatDuration(anim.duration)}
                                </span>
                            </div>
                        </div>
                        <button
                            className="anim-delete-btn"
                            onClick={(e) => {
                                e.stopPropagation();
                                onDelete(index);
                            }}
                            title="Remove animation"
                            id={`anim-delete-${index}`}
                        >
                            ✕
                        </button>
                    </div>
                ))}
            </div>
        </div>
    );
}
