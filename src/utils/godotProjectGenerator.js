import JSZip from 'jszip';
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

// ─── Godot project.godot ───────────────────────────────────

function generateProjectGodot(projectName) {
    return `; Engine configuration file.
; It's best edited using the editor UI and not directly,
; since the parameters that go here are not all obvious.
;
; Format:
;   [section] ; section goes between []
;   param=value ; assign values to parameters

config_version=5

[application]

config/name="${projectName}"
run/main_scene="res://scenes/World.tscn"
config/features=PackedStringArray("4.6", "Forward+")

[display]

window/size/viewport_width=1280
window/size/viewport_height=720
window/stretch/mode="canvas_items"

[input]

move_forward={
"deadzone": 0.5,
"events": [Object(InputEventKey,"resource_local_to_scene":false,"resource_name":"","device":-1,"window_id":0,"alt_pressed":false,"shift_pressed":false,"ctrl_pressed":false,"meta_pressed":false,"pressed":false,"keycode":0,"physical_keycode":87,"key_label":0,"unicode":119,"location":0,"echo":false,"script":null)
]
}
move_backward={
"deadzone": 0.5,
"events": [Object(InputEventKey,"resource_local_to_scene":false,"resource_name":"","device":-1,"window_id":0,"alt_pressed":false,"shift_pressed":false,"ctrl_pressed":false,"meta_pressed":false,"pressed":false,"keycode":0,"physical_keycode":83,"key_label":0,"unicode":115,"location":0,"echo":false,"script":null)
]
}
move_left={
"deadzone": 0.5,
"events": [Object(InputEventKey,"resource_local_to_scene":false,"resource_name":"","device":-1,"window_id":0,"alt_pressed":false,"shift_pressed":false,"ctrl_pressed":false,"meta_pressed":false,"pressed":false,"keycode":0,"physical_keycode":65,"key_label":0,"unicode":97,"location":0,"echo":false,"script":null)
]
}
move_right={
"deadzone": 0.5,
"events": [Object(InputEventKey,"resource_local_to_scene":false,"resource_name":"","device":-1,"window_id":0,"alt_pressed":false,"shift_pressed":false,"ctrl_pressed":false,"meta_pressed":false,"pressed":false,"keycode":0,"physical_keycode":68,"key_label":0,"unicode":100,"location":0,"echo":false,"script":null)
]
}
jump={
"deadzone": 0.5,
"events": [Object(InputEventKey,"resource_local_to_scene":false,"resource_name":"","device":-1,"window_id":0,"alt_pressed":false,"shift_pressed":false,"ctrl_pressed":false,"meta_pressed":false,"pressed":false,"keycode":0,"physical_keycode":32,"key_label":0,"unicode":32,"location":0,"echo":false,"script":null)
]
}

[rendering]

renderer/rendering_method="forward_plus"
`;
}

// ─── Player GDScript ───────────────────────────────────────

function generatePlayerScript(animationNames) {
    return `extends CharacterBody3D

# ── Movement Settings ──
@export var speed := 5.0
@export var run_speed := 8.0
@export var jump_velocity := 4.5
@export var rotation_speed := 10.0

# ── Camera Settings ──
@export var mouse_sensitivity := 0.002
@export var camera_pitch_min := -30.0
@export var camera_pitch_max := 60.0

# ── References ──
var animation_player: AnimationPlayer = null
@onready var model: Node3D = $Model
@onready var camera_pivot: Node3D = $CameraPivot
@onready var camera: Camera3D = $CameraPivot/Camera3D

var gravity: float = ProjectSettings.get_setting("physics/3d/default_gravity")
var is_running := false

# Animation name mapping (auto-detected)
var anim_idle := ""
var anim_walk := ""
var anim_run := ""
var anim_jump := ""

func _ready() -> void:
\tInput.mouse_mode = Input.MOUSE_MODE_CAPTURED
\t
\t# Find AnimationPlayer anywhere in the Model subtree
\tanimation_player = _find_animation_player(model)
\tif animation_player:
\t\tprint("[Player] Found AnimationPlayer at: ", animation_player.get_path())
\t\t_detect_animations()
\t\tif anim_idle != "":
\t\t\tanimation_player.play(anim_idle)
\telse:
\t\tprint("[Player] WARNING: No AnimationPlayer found in Model!")

func _find_animation_player(node: Node) -> AnimationPlayer:
\t# Check direct children first
\tfor child in node.get_children():
\t\tif child is AnimationPlayer:
\t\t\treturn child
\t# Then search recursively
\tfor child in node.get_children():
\t\tvar found = _find_animation_player(child)
\t\tif found:
\t\t\treturn found
\treturn null

func _detect_animations() -> void:
\tvar anim_list = animation_player.get_animation_list()
\tprint("[Player] Available animations: ", anim_list)
\t
\t# Try to match animation names (case-insensitive)
\tfor anim_name in anim_list:
\t\tvar lower = anim_name.to_lower()
\t\tif anim_idle == "" and ("idle" in lower or "breathing" in lower or "stand" in lower):
\t\t\tanim_idle = anim_name
\t\telif anim_walk == "" and ("walk" in lower):
\t\t\tanim_walk = anim_name
\t\telif anim_run == "" and ("run" in lower or "jog" in lower or "sprint" in lower):
\t\t\tanim_run = anim_name
\t\telif anim_jump == "" and ("jump" in lower or "leap" in lower):
\t\t\tanim_jump = anim_name
\t
\t# Fallbacks
\tif anim_idle == "" and anim_list.size() > 0:
\t\tanim_idle = anim_list[0]  # Use first animation as idle
\tif anim_walk == "" and anim_idle != "":
\t\tanim_walk = anim_idle
\tif anim_run == "" and anim_walk != "":
\t\tanim_run = anim_walk
\t
\tprint("[Player] Idle: ", anim_idle, " | Walk: ", anim_walk, " | Run: ", anim_run, " | Jump: ", anim_jump)

func _unhandled_input(event: InputEvent) -> void:
\t# Camera rotation with mouse
\tif event is InputEventMouseMotion:
\t\tcamera_pivot.rotate_y(-event.relative.x * mouse_sensitivity)
\t\tcamera.rotate_x(-event.relative.y * mouse_sensitivity)
\t\tcamera.rotation.x = clamp(
\t\t\tcamera.rotation.x,
\t\t\tdeg_to_rad(camera_pitch_min),
\t\t\tdeg_to_rad(camera_pitch_max)
\t\t)
\t# Toggle mouse capture
\tif event.is_action_pressed("ui_cancel"):
\t\tif Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
\t\t\tInput.mouse_mode = Input.MOUSE_MODE_VISIBLE
\t\telse:
\t\t\tInput.mouse_mode = Input.MOUSE_MODE_CAPTURED

func _physics_process(delta: float) -> void:
\t# Gravity
\tif not is_on_floor():
\t\tvelocity.y -= gravity * delta

\t# Jump
\tif Input.is_action_just_pressed("jump") and is_on_floor():
\t\tvelocity.y = jump_velocity

\t# Movement direction relative to camera
\tvar input_dir := Input.get_vector("move_left", "move_right", "move_forward", "move_backward")
\tvar direction := (camera_pivot.global_transform.basis * Vector3(input_dir.x, 0, input_dir.y)).normalized()
\tdirection.y = 0

\tvar current_speed := speed

\tif direction:
\t\tvelocity.x = direction.x * current_speed
\t\tvelocity.z = direction.z * current_speed
\t\t# Rotate model to face movement direction
\t\tvar target_rotation := atan2(direction.x, direction.z)
\t\tmodel.rotation.y = lerp_angle(model.rotation.y, target_rotation, rotation_speed * delta)
\telse:
\t\tvelocity.x = move_toward(velocity.x, 0, current_speed)
\t\tvelocity.z = move_toward(velocity.z, 0, current_speed)

\tmove_and_slide()

\t# Animation
\t_update_animation(direction)

func _update_animation(direction: Vector3) -> void:
\tif not animation_player:
\t\treturn

\tvar anim_name: String = anim_idle

\tif not is_on_floor() and anim_jump != "":
\t\tanim_name = anim_jump
\telif direction.length() > 0.1:
\t\tanim_name = anim_walk
\telse:
\t\tanim_name = anim_idle

\tif anim_name != "" and animation_player.current_animation != anim_name:
\t\tanimation_player.play(anim_name)
`;
}

// ─── Player.tscn ───────────────────────────────────────────

function generatePlayerScene() {
    return `[gd_scene load_steps=4 format=3 uid="uid://player001"]

[ext_resource type="PackedScene" uid="uid://model001" path="res://character/model.glb" id="1_model"]
[ext_resource type="Script" path="res://scripts/Player.gd" id="2_script"]

[sub_resource type="CapsuleShape3D" id="CapsuleShape3D_001"]
radius = 0.3
height = 1.4

[node name="Player" type="CharacterBody3D"]
script = ExtResource("2_script")

[node name="CollisionShape3D" type="CollisionShape3D" parent="."]
transform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0.7, 0)
shape = SubResource("CapsuleShape3D_001")

[node name="Model" parent="." instance=ExtResource("1_model")]

[node name="CameraPivot" type="Node3D" parent="."]
transform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1.2, 0)

[node name="Camera3D" type="Camera3D" parent="CameraPivot"]
transform = Transform3D(1, 0, 0, 0, 0.965926, 0.258819, 0, -0.258819, 0.965926, 0, 0.5, 3)
fov = 60.0
`;
}

// ─── World.tscn ────────────────────────────────────────────

function generateWorldScene() {
    return `[gd_scene load_steps=6 format=3 uid="uid://world001"]

[ext_resource type="PackedScene" uid="uid://player001" path="res://scenes/Player.tscn" id="1_player"]

[sub_resource type="ProceduralSkyMaterial" id="ProceduralSkyMaterial_001"]
sky_top_color = Color(0.385, 0.454, 0.55, 1)
sky_horizon_color = Color(0.646, 0.654, 0.67, 1)
ground_bottom_color = Color(0.2, 0.17, 0.13, 1)
ground_horizon_color = Color(0.646, 0.654, 0.67, 1)

[sub_resource type="Sky" id="Sky_001"]
sky_material = SubResource("ProceduralSkyMaterial_001")

[sub_resource type="Environment" id="Environment_001"]
background_mode = 2
sky = SubResource("Sky_001")
tonemap_mode = 2
ssao_enabled = true

[sub_resource type="BoxMesh" id="BoxMesh_001"]
size = Vector3(50, 1, 50)

[sub_resource type="BoxShape3D" id="BoxShape3D_001"]
size = Vector3(50, 1, 50)

[node name="World" type="Node3D"]

[node name="WorldEnvironment" type="WorldEnvironment" parent="."]
environment = SubResource("Environment_001")

[node name="DirectionalLight3D" type="DirectionalLight3D" parent="."]
transform = Transform3D(0.866, -0.354, 0.354, 0, 0.707, 0.707, -0.5, -0.612, 0.612, 0, 10, 0)
shadow_enabled = true

[node name="Ground" type="StaticBody3D" parent="."]

[node name="GroundMesh" type="MeshInstance3D" parent="Ground"]
transform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, 0, -0.5, 0)
mesh = SubResource("BoxMesh_001")

[node name="CollisionShape3D" type="CollisionShape3D" parent="Ground"]
transform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, 0, -0.5, 0)
shape = SubResource("BoxShape3D_001")

[node name="Player" parent="." instance=ExtResource("1_player")]
transform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0)
`;
}

// ─── Ground mesh scene (simple box) ────────────────────────

function generateGroundMeshResource() {
    return `[gd_resource type="BoxMesh" format=3]

[resource]
size = Vector3(50, 1, 50)
`;
}

// ─── GLB Import file (.import) ─────────────────────────────

function generateGLBImport() {
    return `[remap]

importer="scene"
importer_version=1
type="PackedScene"
uid="uid://model001"
path="res://.godot/imported/model.glb-hash.scn"

[deps]

source_file="res://character/model.glb"
dest_files=["res://.godot/imported/model.glb-hash.scn"]

[params]

nodes/root_type="Node3D"
nodes/root_name="Model"
meshes/ensure_tangents=true
animation/import=true
`;
}

// ─── README ────────────────────────────────────────────────

function generateReadme(projectName, animationNames) {
    return `# ${projectName}

Generated by **VRoid Retarget** — Mixamo to VRM Animation Tool

## Quick Start

1. Open this folder in **Godot Engine 4.3+**
2. Wait for import to complete
3. Press **F5** (Play) to run!

## Controls

| Key | Action |
|-----|--------|
| WASD | Move |
| Space | Jump |
| Mouse | Look around |
| Escape | Release mouse |

## Included Animations

${animationNames.map(n => `- ${n}`).join('\n')}

## Notes

- The character model is in \`character/model.glb\`
- Edit \`scripts/Player.gd\` to customize movement
- Edit \`scenes/World.tscn\` to add objects to the world
`;
}

// ─── Animation track remapping ─────────────────────────────

/**
 * Remap animation track names from normalized bone node names to raw bone node names.
 * 
 * The retarget system creates tracks like "Normalized_J_Bip_C_Hips.quaternion"
 * but the GLB export needs tracks targeting the raw bone nodes (actual scene objects).
 * 
 * @param {Object} vrm  The VRM object
 * @param {THREE.AnimationClip[]} clips  Animation clips to remap
 * @returns {THREE.AnimationClip[]}  New clips with remapped track names
 */
function remapAnimationsForExport(vrm, clips) {
    if (!vrm.humanoid) return clips;

    // Build mapping: normalized node name → raw node name
    const nameMap = {};
    const humanBoneNames = [
        'hips', 'spine', 'chest', 'upperChest', 'neck', 'head',
        'leftShoulder', 'leftUpperArm', 'leftLowerArm', 'leftHand',
        'rightShoulder', 'rightUpperArm', 'rightLowerArm', 'rightHand',
        'leftUpperLeg', 'leftLowerLeg', 'leftFoot', 'leftToes',
        'rightUpperLeg', 'rightLowerLeg', 'rightFoot', 'rightToes',
        'leftThumbMetacarpal', 'leftThumbProximal', 'leftThumbDistal',
        'leftIndexProximal', 'leftIndexIntermediate', 'leftIndexDistal',
        'leftMiddleProximal', 'leftMiddleIntermediate', 'leftMiddleDistal',
        'leftRingProximal', 'leftRingIntermediate', 'leftRingDistal',
        'leftLittleProximal', 'leftLittleIntermediate', 'leftLittleDistal',
        'rightThumbMetacarpal', 'rightThumbProximal', 'rightThumbDistal',
        'rightIndexProximal', 'rightIndexIntermediate', 'rightIndexDistal',
        'rightMiddleProximal', 'rightMiddleIntermediate', 'rightMiddleDistal',
        'rightRingProximal', 'rightRingIntermediate', 'rightRingDistal',
        'rightLittleProximal', 'rightLittleIntermediate', 'rightLittleDistal',
    ];

    for (const boneName of humanBoneNames) {
        const normalizedNode = vrm.humanoid.getNormalizedBoneNode(boneName);
        const rawNode = vrm.humanoid.getRawBoneNode(boneName);
        if (normalizedNode && rawNode) {
            nameMap[normalizedNode.name] = rawNode.name;
        }
    }

    console.log('[Godot Export] Bone name mapping:', nameMap);

    // Clone clips with remapped track names
    return clips.map(clip => {
        const newTracks = clip.tracks.map(track => {
            // Track name format: "nodeName.property" (e.g. "Normalized_Hips.quaternion")
            const dotIdx = track.name.indexOf('.');
            if (dotIdx === -1) return track.clone();

            const nodeName = track.name.substring(0, dotIdx);
            const property = track.name.substring(dotIdx);

            const rawName = nameMap[nodeName];
            if (rawName) {
                const newTrack = track.clone();
                newTrack.name = rawName + property;
                return newTrack;
            }
            return track.clone();
        });

        return new THREE.AnimationClip(clip.name, clip.duration, newTracks);
    });
}

// ─── Main export function ──────────────────────────────────

/**
 * Generate a complete Godot 4 project as a ZIP file.
 *
 * @param {Object} vrm  The loaded VRM object
 * @param {Array}  animations  Array of { name, clip } objects
 * @param {string} [projectName]  Name for the Godot project
 * @returns {Promise<Blob>}  ZIP file as a Blob
 */
export async function generateGodotProject(vrm, animations = [], projectName = 'VRoidGame') {
    const zip = new JSZip();
    const root = zip.folder(projectName);

    // 1) Collect animation names and clips
    const animNames = animations.map(a => a.name);
    const clips = animations.map(a => a.clip);

    // 2) Remap animation tracks from normalized bone names to raw bone names
    const remappedClips = remapAnimationsForExport(vrm, clips);

    // 3) Generate GLB from the VRM model + remapped animations
    const glbBlob = await exportModelAsGLB(vrm.scene, remappedClips);

    // 3) Add all files to the ZIP
    root.file('project.godot', generateProjectGodot(projectName));
    root.file('README.md', generateReadme(projectName, animNames));

    const charFolder = root.folder('character');
    charFolder.file('model.glb', glbBlob);
    // Note: do NOT include .import file — Godot auto-generates it on first open

    const scenesFolder = root.folder('scenes');
    scenesFolder.file('Player.tscn', generatePlayerScene());
    scenesFolder.file('World.tscn', generateWorldScene());

    const scriptsFolder = root.folder('scripts');
    scriptsFolder.file('Player.gd', generatePlayerScript(animNames));

    // 4) Generate the ZIP
    const zipBlob = await zip.generateAsync({
        type: 'blob',
        compression: 'DEFLATE',
        compressionOptions: { level: 6 },
    });

    return zipBlob;
}

/**
 * Convert a VRM/MToon material to MeshStandardMaterial for GLB export.
 */
function convertMaterial(mat) {
    if (!mat) return mat;
    // Already a standard material — keep it
    if (mat.isMeshStandardMaterial || mat.isMeshBasicMaterial || mat.isMeshPhongMaterial) {
        return mat;
    }

    // Build a StandardMaterial from whatever properties we can find
    const props = {};

    // Color / diffuse
    if (mat.color) props.color = mat.color;
    if (mat.map) props.map = mat.map;

    // Normal map
    if (mat.normalMap) props.normalMap = mat.normalMap;
    if (mat.normalScale) props.normalScale = mat.normalScale;

    // Emissive
    if (mat.emissive) props.emissive = mat.emissive;
    if (mat.emissiveMap) props.emissiveMap = mat.emissiveMap;
    if (mat.emissiveIntensity !== undefined) props.emissiveIntensity = mat.emissiveIntensity;

    // Alpha / transparency
    if (mat.opacity !== undefined) props.opacity = mat.opacity;
    if (mat.transparent !== undefined) props.transparent = mat.transparent;
    if (mat.alphaTest !== undefined && mat.alphaTest > 0) props.alphaTest = mat.alphaTest;
    if (mat.alphaMap) props.alphaMap = mat.alphaMap;

    // Side (double-sided)
    if (mat.side !== undefined) props.side = mat.side;

    // Roughness / metalness (VRM models are typically non-metallic)
    props.roughness = mat.roughness !== undefined ? mat.roughness : 0.9;
    props.metalness = mat.metalness !== undefined ? mat.metalness : 0.0;

    // MToon-specific: try shade texture as diffuse fallback
    if (!props.map && mat.uniforms) {
        // ShaderMaterial with uniforms (MToon internals)
        const u = mat.uniforms;
        if (u.map?.value) props.map = u.map.value;
        if (u.mainTex?.value) props.map = u.mainTex.value;
        if (u.litFactor?.value) props.color = u.litFactor.value;
    }

    const newMat = new THREE.MeshStandardMaterial(props);
    newMat.name = mat.name || 'material';
    return newMat;
}

/**
 * Export a Three.js model with animations as a GLB Blob.
 * 
 * IMPORTANT: We do NOT clone the model because clone(true) breaks SkinnedMesh
 * skeleton bindings. Instead, we temporarily swap materials on the original
 * model and restore them after export.
 */
async function exportModelAsGLB(model, animations = []) {
    const exporter = new GLTFExporter();

    // Save original materials and userData, then swap for export
    const savedMaterials = new Map();
    const savedUserData = new Map();

    model.traverse((child) => {
        // Save and clean userData
        if (child.userData && (child.userData.vrm || child.userData.vrmMaterials || child.userData.gltfExtensions)) {
            savedUserData.set(child, { ...child.userData });
            delete child.userData.vrm;
            delete child.userData.vrmMaterials;
            delete child.userData.gltfExtensions;
        }

        // Save and convert materials
        if (child.material) {
            savedMaterials.set(child, child.material);
            if (Array.isArray(child.material)) {
                child.material = child.material.map(m => convertMaterial(m));
            } else {
                child.material = convertMaterial(child.material);
            }
        }
    });

    // Export the original scene (preserves skeleton bindings, textures, etc.)
    let result;
    try {
        result = await new Promise((resolve, reject) => {
            exporter.parse(
                model,
                (glb) => resolve(glb),
                (error) => reject(error),
                {
                    binary: true,
                    animations,
                    includeCustomExtensions: false,
                }
            );
        });
    } finally {
        // ALWAYS restore original materials and userData
        for (const [child, mat] of savedMaterials) {
            child.material = mat;
        }
        for (const [child, ud] of savedUserData) {
            child.userData = ud;
        }
    }

    return new Blob([result], { type: 'application/octet-stream' });
}

/**
 * Trigger download of the Godot project ZIP.
 */
export async function downloadGodotProject(vrm, animations = [], projectName = 'VRoidGame') {
    const zipBlob = await generateGodotProject(vrm, animations, projectName);

    const url = URL.createObjectURL(zipBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${projectName}.zip`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}
