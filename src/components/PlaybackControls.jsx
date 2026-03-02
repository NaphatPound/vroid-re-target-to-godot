import { useEffect, useState } from 'react';
import './PlaybackControls.css';

export default function PlaybackControls({
    isPlaying,
    onPlayPause,
    onStop,
    currentTime,
    duration,
    playbackSpeed,
    onSpeedChange,
    onSeek,
    isLooping,
    onLoopToggle,
    hasAnimation,
}) {
    const formatTime = (t) => {
        if (!t || !isFinite(t)) return '0:00.0';
        const mins = Math.floor(t / 60);
        const secs = (t % 60).toFixed(1);
        return `${mins}:${secs.padStart(4, '0')}`;
    };

    const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

    const speeds = [0.25, 0.5, 0.75, 1, 1.5, 2];

    return (
        <div className={`playback-controls ${!hasAnimation ? 'disabled' : ''}`}>
            <div className="playback-timeline">
                <span className="time-display">{formatTime(currentTime)}</span>
                <div className="timeline-bar-container">
                    <input
                        type="range"
                        className="timeline-bar"
                        min="0"
                        max={duration || 1}
                        step="0.01"
                        value={currentTime || 0}
                        onChange={(e) => onSeek(parseFloat(e.target.value))}
                        disabled={!hasAnimation}
                        id="timeline-scrubber"
                        style={{ '--progress': `${progress}%` }}
                    />
                </div>
                <span className="time-display">{formatTime(duration)}</span>
            </div>

            <div className="playback-buttons">
                <div className="transport-controls">
                    <button
                        className="control-btn stop-btn"
                        onClick={onStop}
                        disabled={!hasAnimation}
                        title="Stop"
                        id="btn-stop"
                    >
                        ⏹
                    </button>
                    <button
                        className="control-btn play-btn"
                        onClick={onPlayPause}
                        disabled={!hasAnimation}
                        title={isPlaying ? 'Pause' : 'Play'}
                        id="btn-play-pause"
                    >
                        {isPlaying ? '⏸' : '▶️'}
                    </button>
                    <button
                        className={`control-btn loop-btn ${isLooping ? 'active' : ''}`}
                        onClick={onLoopToggle}
                        disabled={!hasAnimation}
                        title="Loop"
                        id="btn-loop"
                    >
                        🔁
                    </button>
                </div>

                <div className="speed-controls">
                    <span className="speed-label">Speed:</span>
                    {speeds.map((s) => (
                        <button
                            key={s}
                            className={`speed-btn ${playbackSpeed === s ? 'active' : ''}`}
                            onClick={() => onSpeedChange(s)}
                            disabled={!hasAnimation}
                            id={`speed-${s}`}
                        >
                            {s}x
                        </button>
                    ))}
                </div>
            </div>
        </div>
    );
}
