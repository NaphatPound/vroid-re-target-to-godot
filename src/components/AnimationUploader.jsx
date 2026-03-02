import { useState, useRef } from 'react';
import { loadMixamoAnimation } from '../utils/loadMixamoAnimation';
import './AnimationUploader.css';

export default function AnimationUploader({ vrm, onAnimationLoaded, disabled }) {
    const [isLoading, setIsLoading] = useState(false);
    const [loadingName, setLoadingName] = useState('');
    const [isDragOver, setIsDragOver] = useState(false);
    const fileInputRef = useRef(null);

    const handleFiles = async (files) => {
        if (!vrm) {
            alert('Please load a VRM model first.');
            return;
        }

        const fbxFiles = Array.from(files).filter(
            (f) => f.name.endsWith('.fbx') || f.name.endsWith('.FBX')
        );

        if (fbxFiles.length === 0) {
            alert('Please upload .fbx animation files from Mixamo.');
            return;
        }

        setIsLoading(true);

        for (const file of fbxFiles) {
            try {
                setLoadingName(file.name);
                const url = URL.createObjectURL(file);
                const animName = file.name.replace(/\.fbx$/i, '');
                const clip = await loadMixamoAnimation(url, vrm, animName);
                URL.revokeObjectURL(url);

                onAnimationLoaded({
                    name: animName,
                    clip,
                    duration: clip.duration,
                });
            } catch (err) {
                console.error(`Error loading animation ${file.name}:`, err);
                alert(`Error loading ${file.name}: ${err.message}`);
            }
        }

        setIsLoading(false);
        setLoadingName('');
    };

    const handleDrop = (e) => {
        e.preventDefault();
        setIsDragOver(false);
        handleFiles(e.dataTransfer.files);
    };

    const handleDragOver = (e) => {
        e.preventDefault();
        setIsDragOver(true);
    };

    const handleDragLeave = () => {
        setIsDragOver(false);
    };

    const handleClick = () => {
        fileInputRef.current?.click();
    };

    const handleInputChange = (e) => {
        handleFiles(e.target.files);
        e.target.value = '';
    };

    return (
        <div className="animation-uploader">
            <h3 className="section-title">
                <span className="section-icon">🎬</span>
                Mixamo Animations
            </h3>
            <div
                className={`upload-zone anim-upload ${isDragOver ? 'drag-over' : ''} ${isLoading ? 'loading' : ''} ${disabled ? 'disabled' : ''}`}
                onClick={disabled ? undefined : handleClick}
                onDrop={disabled ? undefined : handleDrop}
                onDragOver={disabled ? undefined : handleDragOver}
                onDragLeave={handleDragLeave}
                id="fbx-upload-zone"
            >
                <input
                    ref={fileInputRef}
                    type="file"
                    accept=".fbx"
                    multiple
                    onChange={handleInputChange}
                    style={{ display: 'none' }}
                    id="fbx-file-input"
                />
                {isLoading ? (
                    <div className="upload-loading">
                        <div className="spinner"></div>
                        <span>Retargeting {loadingName}...</span>
                    </div>
                ) : disabled ? (
                    <div className="upload-prompt disabled-prompt">
                        <span className="upload-icon">🔒</span>
                        <span>Load a VRM model first</span>
                    </div>
                ) : (
                    <div className="upload-prompt">
                        <span className="upload-icon">🎭</span>
                        <span>Drop Mixamo .fbx files</span>
                        <span className="upload-hint">Multiple files supported</span>
                    </div>
                )}
            </div>
        </div>
    );
}
