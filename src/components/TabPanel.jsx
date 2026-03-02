import { useState } from 'react';
import './TabPanel.css';

export default function TabPanel({ tabs, activeTab, onTabChange }) {
    return (
        <div className="tab-panel">
            <div className="tab-headers">
                {tabs.map((tab) => (
                    <button
                        key={tab.id}
                        className={`tab-btn ${activeTab === tab.id ? 'active' : ''}`}
                        onClick={() => onTabChange(tab.id)}
                        title={tab.label}
                        id={`tab-${tab.id}`}
                    >
                        <span className="tab-icon">{tab.icon}</span>
                        <span className="tab-label">{tab.label}</span>
                    </button>
                ))}
            </div>
            <div className="tab-content">
                {tabs.find((t) => t.id === activeTab)?.content}
            </div>
        </div>
    );
}
