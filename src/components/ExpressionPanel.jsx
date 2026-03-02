import { useState, useEffect, useMemo } from 'react';
import './ExpressionPanel.css';

export default function ExpressionPanel({ vrm }) {
    const [expressions, setExpressions] = useState({});

    // Standard VRM expressions
    const EXPRESSION_GROUPS = {
        'Emotion': ['happy', 'angry', 'sad', 'relaxed', 'surprised'],
        'Mouth': ['aa', 'ih', 'ou', 'ee', 'oh'],
        'Eyes': ['blink', 'blinkLeft', 'blinkRight', 'lookUp', 'lookDown', 'lookLeft', 'lookRight'],
        'Other': ['neutral'],
    };

    const availableExpressions = useMemo(() => {
        if (!vrm?.expressionManager) return {};
        const result = {};
        for (const [group, names] of Object.entries(EXPRESSION_GROUPS)) {
            const available = names.filter((name) => {
                try {
                    return vrm.expressionManager.getExpression(name) !== null ||
                        vrm.expressionManager.getValue(name) !== undefined;
                } catch {
                    return false;
                }
            });
            if (available.length > 0) result[group] = available;
        }
        // Also check for custom expressions
        return result;
    }, [vrm]);

    const handleExpressionChange = (name, value) => {
        if (!vrm?.expressionManager) return;
        try {
            vrm.expressionManager.setValue(name, value);
            setExpressions((prev) => ({ ...prev, [name]: value }));
        } catch (err) {
            console.warn(`Expression ${name} not available:`, err);
        }
    };

    const handleResetAll = () => {
        if (!vrm?.expressionManager) return;
        const reset = {};
        for (const names of Object.values(EXPRESSION_GROUPS)) {
            for (const name of names) {
                try {
                    vrm.expressionManager.setValue(name, 0);
                    reset[name] = 0;
                } catch { }
            }
        }
        setExpressions(reset);
    };

    const formatName = (name) => {
        return name.replace(/([A-Z])/g, ' $1').replace(/^./, (s) => s.toUpperCase());
    };

    const groupIcons = {
        Emotion: '😊',
        Mouth: '👄',
        Eyes: '👁️',
        Other: '🎭',
    };

    if (!vrm) {
        return (
            <div className="expression-panel">
                <div className="bone-empty">Load a VRM model to use expressions</div>
            </div>
        );
    }

    return (
        <div className="expression-panel">
            <div className="expression-toolbar">
                <button className="bone-action-btn" onClick={handleResetAll}>
                    🔄 Reset Expressions
                </button>
            </div>

            {Object.entries(EXPRESSION_GROUPS).map(([group, names]) => (
                <div key={group} className="expression-group">
                    <h4 className="expression-group-title">
                        <span>{groupIcons[group]}</span>
                        {group}
                    </h4>
                    <div className="expression-sliders">
                        {names.map((name) => (
                            <div key={name} className="expression-slider-row">
                                <label className="expression-label">{formatName(name)}</label>
                                <input
                                    type="range"
                                    className="expression-slider"
                                    min="0"
                                    max="1"
                                    step="0.01"
                                    value={expressions[name] || 0}
                                    onChange={(e) => handleExpressionChange(name, parseFloat(e.target.value))}
                                    id={`expr-${name}`}
                                />
                                <span className="expression-value">
                                    {((expressions[name] || 0) * 100).toFixed(0)}%
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            ))}
        </div>
    );
}
