import { useState, useRef } from 'react';
import './ModelUploader.css';

export default function ModelUploader({ onModelLoaded, isLoading, setIsLoading }) {
    const [isDragOver, setIsDragOver] = useState(false);
    const [modelName, setModelName] = useState(null);
    const fileInputRef = useRef(null);

    const handleFile = async (file) => {
        if (!file || !file.name.endsWith('.vrm')) {
            alert('Please upload a .vrm file');
            return;
        }

        setIsLoading(true);
        setModelName(null);

        try {
            const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
            const { VRMLoaderPlugin } = await import('@pixiv/three-vrm');

            const loader = new GLTFLoader();
            loader.register((parser) => new VRMLoaderPlugin(parser));

            const url = URL.createObjectURL(file);

            loader.load(
                url,
                (gltf) => {
                    const vrm = gltf.userData.vrm;
                    if (vrm) {
                        // Rotate model to face camera (VRM is z-forward)
                        vrm.scene.rotation.y = Math.PI;
                        setModelName(file.name);
                        onModelLoaded(vrm);
                    } else {
                        alert('Failed to parse VRM data from the file.');
                    }
                    setIsLoading(false);
                    URL.revokeObjectURL(url);
                },
                (progress) => {
                    // Could add progress tracking here
                },
                (error) => {
                    console.error('Error loading VRM:', error);
                    alert('Error loading VRM file: ' + error.message);
                    setIsLoading(false);
                    URL.revokeObjectURL(url);
                }
            );
        } catch (err) {
            console.error('Error loading VRM:', err);
            alert('Error loading VRM file');
            setIsLoading(false);
        }
    };

    const handleDrop = (e) => {
        e.preventDefault();
        setIsDragOver(false);
        const file = e.dataTransfer.files[0];
        handleFile(file);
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
        const file = e.target.files[0];
        if (file) handleFile(file);
    };

    return (
        <div className="model-uploader">
            <h3 className="section-title">
                <span className="section-icon">📦</span>
                VRM Model
            </h3>
            <div
                className={`upload-zone ${isDragOver ? 'drag-over' : ''} ${isLoading ? 'loading' : ''} ${modelName ? 'has-model' : ''}`}
                onClick={handleClick}
                onDrop={handleDrop}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                id="vrm-upload-zone"
            >
                <input
                    ref={fileInputRef}
                    type="file"
                    accept=".vrm"
                    onChange={handleInputChange}
                    style={{ display: 'none' }}
                    id="vrm-file-input"
                />
                {isLoading ? (
                    <div className="upload-loading">
                        <div className="spinner"></div>
                        <span>Loading model...</span>
                    </div>
                ) : modelName ? (
                    <div className="upload-success">
                        <span className="success-icon">✅</span>
                        <span className="model-name">{modelName}</span>
                        <span className="upload-hint">Click to replace</span>
                    </div>
                ) : (
                    <div className="upload-prompt">
                        <span className="upload-icon">⬆️</span>
                        <span>Drop .vrm file here</span>
                        <span className="upload-hint">or click to browse</span>
                    </div>
                )}
            </div>
        </div>
    );
}
