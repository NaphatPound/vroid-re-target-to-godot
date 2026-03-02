import { useState, useRef, useCallback, useEffect } from 'react';
import Header from './components/Header';
import ModelUploader from './components/ModelUploader';
import AnimationUploader from './components/AnimationUploader';
import AnimationList from './components/AnimationList';
import PlaybackControls from './components/PlaybackControls';
import ExportPanel from './components/ExportPanel';
import Viewport3D from './components/Viewport3D';
import TabPanel from './components/TabPanel';
import BoneHierarchy from './components/BoneHierarchy';
import PosePresets from './components/PosePresets';
import ExpressionPanel from './components/ExpressionPanel';
import ScenePanel from './components/ScenePanel';
import LightingPanel from './components/LightingPanel';
import ScreenshotPanel from './components/ScreenshotPanel';
import PostEffectsPanel from './components/PostEffectsPanel';
import PoseToolbar from './components/PoseToolbar';
import './App.css';

function App() {
  // Mode: 'animation' or 'pose'
  const [appMode, setAppMode] = useState('animation');

  // Model & animation state
  const [vrm, setVrm] = useState(null);
  const [animations, setAnimations] = useState([]);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [currentTime, setCurrentTime] = useState(0);
  const [isLooping, setIsLooping] = useState(true);
  const [isModelLoading, setIsModelLoading] = useState(false);

  // Pose state
  const [selectedBone, setSelectedBone] = useState(null);
  const [rightTab, setRightTab] = useState('bones');
  const [poseToolMode, setPoseToolMode] = useState('rotate');

  // Scene settings
  const [sceneSettings, setSceneSettings] = useState({
    bgColor: '#1a1a2e',
    bgImage: null,
    showGrid: true,
    showGround: true,
    groundColor: '#16162a',
    fov: 35,
  });

  // Lighting settings
  const [lightSettings, setLightSettings] = useState({
    mainColor: '#ffffff',
    mainIntensity: 1.5,
    mainAzimuth: 45,
    mainElevation: 60,
    ambientColor: '#ffffff',
    ambientIntensity: 0.6,
    rimEnabled: true,
    rimColor: '#7c3aed',
    rimIntensity: 0.4,
    fillEnabled: true,
    fillColor: '#06b6d4',
    fillIntensity: 0.3,
  });

  // Post-effects
  const [postEffects, setPostEffects] = useState({
    bloomEnabled: false,
    bloomIntensity: 0.5,
    bloomThreshold: 0.8,
    vignetteEnabled: false,
    vignetteIntensity: 0.5,
    toneMapping: 'ACES',
    toneMappingExposure: 1.2,
  });

  const viewportRef = useRef(null);

  // === Model & Animation Handlers ===
  const handleModelLoaded = useCallback((newVrm) => {
    setVrm(newVrm);
    setAnimations([]);
    setActiveIndex(-1);
    setIsPlaying(false);
    setCurrentTime(0);
    setSelectedBone(null);
  }, []);

  const handleAnimationLoaded = useCallback((animData) => {
    setAnimations((prev) => {
      const newAnims = [...prev, animData];
      if (prev.length === 0) {
        setActiveIndex(0);
        setIsPlaying(true);
      }
      return newAnims;
    });
  }, []);

  const handleSelectAnimation = useCallback((index) => {
    setActiveIndex(index);
    setCurrentTime(0);
    setIsPlaying(true);
  }, []);

  const handleDeleteAnimation = useCallback(
    (index) => {
      setAnimations((prev) => {
        const newAnims = prev.filter((_, i) => i !== index);
        if (activeIndex === index) {
          setActiveIndex(newAnims.length > 0 ? 0 : -1);
          setIsPlaying(newAnims.length > 0);
        } else if (activeIndex > index) {
          setActiveIndex((prev) => prev - 1);
        }
        return newAnims;
      });
    },
    [activeIndex]
  );

  const handlePlayPause = useCallback(() => setIsPlaying((p) => !p), []);

  const handleStop = useCallback(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    if (viewportRef.current) viewportRef.current.seekTo(0);
  }, []);

  const handleSeek = useCallback((time) => {
    setCurrentTime(time);
    if (viewportRef.current) viewportRef.current.seekTo(time);
  }, []);

  const handleTimeUpdate = useCallback((time) => setCurrentTime(time), []);

  const handleAnimationEnd = useCallback(() => {
    if (!isLooping) setIsPlaying(false);
  }, [isLooping]);

  // === Pose Handlers ===
  const handleBoneSelected = useCallback((boneName) => {
    setSelectedBone(boneName);
  }, []);

  const handleScreenshot = useCallback(({ transparent, multiplier }) => {
    if (viewportRef.current) {
      viewportRef.current.captureScreenshot({ transparent, multiplier });
    }
  }, []);

  // === Mode switch ===
  const handleModeSwitch = useCallback(
    (mode) => {
      setAppMode(mode);
      if (mode === 'pose') {
        // Stop animation when switching to pose mode
        setIsPlaying(false);
        setSelectedBone(null);
      } else {
        // Clear bone selection when switching to animation mode
        setSelectedBone(null);
      }
    },
    []
  );

  // === Keyboard shortcuts for pose tool mode ===
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (appMode !== 'pose') return;
      // Don't intercept if user is typing in an input
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      const key = e.key.toLowerCase();
      if (key === 'r') setPoseToolMode('rotate');
      else if (key === 'g') setPoseToolMode('translate');
      else if (key === 'i') setPoseToolMode('ik');
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [appMode]);

  const activeClip = activeIndex >= 0 ? animations[activeIndex]?.clip : null;
  const activeDuration = activeClip ? activeClip.duration : 0;

  // Right sidebar tabs for pose mode
  const rightTabs = [
    {
      id: 'bones',
      icon: '🦴',
      label: 'Bones',
      content: (
        <BoneHierarchy
          vrm={vrm}
          selectedBone={selectedBone}
          onSelectBone={handleBoneSelected}
        />
      ),
    },
    {
      id: 'presets',
      icon: '📐',
      label: 'Presets',
      content: <PosePresets vrm={vrm} />,
    },
    {
      id: 'expression',
      icon: '😊',
      label: 'Face',
      content: <ExpressionPanel vrm={vrm} />,
    },
    {
      id: 'scene',
      icon: '🎨',
      label: 'Scene',
      content: (
        <ScenePanel
          sceneSettings={sceneSettings}
          onSettingsChange={setSceneSettings}
        />
      ),
    },
    {
      id: 'lighting',
      icon: '💡',
      label: 'Light',
      content: (
        <LightingPanel
          lightSettings={lightSettings}
          onSettingsChange={setLightSettings}
        />
      ),
    },
    {
      id: 'screenshot',
      icon: '📸',
      label: 'Photo',
      content: <ScreenshotPanel onCapture={handleScreenshot} />,
    },
    {
      id: 'effects',
      icon: '✨',
      label: 'FX',
      content: (
        <PostEffectsPanel
          postEffects={postEffects}
          onPostEffectsChange={setPostEffects}
        />
      ),
    },
  ];

  return (
    <div className="app">
      <Header appMode={appMode} onModeSwitch={handleModeSwitch} hasModel={!!vrm} />

      <div className="app-body">
        {/* Left Sidebar — always visible */}
        <aside className="sidebar sidebar-left">
          <div className="sidebar-content">
            <ModelUploader
              onModelLoaded={handleModelLoaded}
              isLoading={isModelLoading}
              setIsLoading={setIsModelLoading}
            />

            {appMode === 'animation' && (
              <>
                <AnimationUploader
                  vrm={vrm}
                  onAnimationLoaded={handleAnimationLoaded}
                  disabled={!vrm}
                />
                <AnimationList
                  animations={animations}
                  activeIndex={activeIndex}
                  onSelect={handleSelectAnimation}
                  onDelete={handleDeleteAnimation}
                />
                <ExportPanel
                  vrm={vrm}
                  animations={animations}
                  activeIndex={activeIndex}
                />
              </>
            )}

            {appMode === 'pose' && (
              <ExportPanel
                vrm={vrm}
                animations={animations}
                activeIndex={activeIndex}
              />
            )}
          </div>
        </aside>

        {/* Main Viewport */}
        <main className="main-area">
          <div className="viewport-container">
            <Viewport3D
              ref={viewportRef}
              vrm={vrm}
              activeClip={appMode === 'animation' ? activeClip : null}
              isPlaying={isPlaying}
              playbackSpeed={playbackSpeed}
              onTimeUpdate={handleTimeUpdate}
              onAnimationEnd={handleAnimationEnd}
              appMode={appMode}
              selectedBone={selectedBone}
              onBoneSelected={handleBoneSelected}
              sceneSettings={sceneSettings}
              lightSettings={lightSettings}
              postEffects={postEffects}
              poseToolMode={poseToolMode}
            />
            {appMode === 'pose' && vrm && (
              <PoseToolbar mode={poseToolMode} onModeChange={setPoseToolMode} />
            )}
          </div>

          {appMode === 'animation' && (
            <PlaybackControls
              isPlaying={isPlaying}
              onPlayPause={handlePlayPause}
              onStop={handleStop}
              currentTime={currentTime}
              duration={activeDuration}
              playbackSpeed={playbackSpeed}
              onSpeedChange={setPlaybackSpeed}
              onSeek={handleSeek}
              isLooping={isLooping}
              onLoopToggle={() => setIsLooping((p) => !p)}
              hasAnimation={activeClip !== null}
            />
          )}
        </main>

        {/* Right Sidebar — Pose mode tools */}
        {appMode === 'pose' && (
          <aside className="sidebar sidebar-right">
            <TabPanel
              tabs={rightTabs}
              activeTab={rightTab}
              onTabChange={setRightTab}
            />
          </aside>
        )}
      </div>
    </div>
  );
}

export default App;
