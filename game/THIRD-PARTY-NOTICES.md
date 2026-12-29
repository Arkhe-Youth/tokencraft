# Third-party notices

This project bundles permissive open-source runtime libraries and open-source 3D model packs. Every third-party component listed below is distributed under `MIT`, `CC0-1.0`, or `CC-BY-3.0`. No `CC-BY-NC`, `CC-BY-ND`, `GPL`, or proprietary assets are included.

## 1. three.js (r187) and official addons

- Files: `game/vendor/three/three.module.js`, `game/vendor/three/three.core.js`, `game/vendor/three/addons/loaders/GLTFLoader.js`, `game/vendor/three/addons/utils/SkeletonUtils.js`, `game/vendor/three/addons/utils/BufferGeometryUtils.js`, `game/vendor/three/LICENSE`
- License: MIT (Copyright (c) 2010-2026 three.js authors)
- Source: https://github.com/mrdoob/three.js

## 2. meshoptimizer (`MeshoptDecoder`)

- Files: `game/vendor/meshopt_decoder.module.js`
- License: MIT (Copyright (c) 2016-2026 Arseny Kapoulkine)
- Source: https://github.com/zeux/meshoptimizer

## 3. KayKit 3D Characters, Adventurers, Skeletons and Animations (Kay Lousberg)

- Files: `game/assets/models/tier1-heroes.glb`, `game/assets/models/pack-mentors-royals.glb`, `game/assets/models/pack-bosses-12.glb`
- Author: Kay Lousberg (KayKit Game Assets), with custom Blender 4.5.9 hero & royal modifications on `xing_suo`, `king_otto`, and `queen_celine`
- License: CC0-1.0 (Creative Commons Zero v1.0 Universal)
- Source: https://kaylousberg.com and https://github.com/GeorgeQLe/assets-kaykit-3d-characters

## 4. Quaternius 3D Medieval Village, Animals, Ships, RPG Items, Fish and Nature Packs

- Files: `game/assets/models/pack-companions-wildlife.glb`, `game/assets/models/pack-world-props.glb`
- Author: Tomas Laulhe (Quaternius)
- License: CC0-1.0 (Creative Commons Zero v1.0 Universal)
- Source: https://quaternius.com and https://github.com/trebeljahr/quaternius-showcase

## 5. Kenney 3D Castle Kit and Low-Poly Diorama Props

- Files: `game/assets/models/pack-world-props.glb`
- Author: Kenney
- License: CC0-1.0 (Creative Commons Zero v1.0 Universal)
- Source: https://kenney.nl and https://github.com/GeorgeQLe/assets-3d-medieval

## 6. Vuena Low-Poly Rigged Animals (`animal_owl`, `animal_fox`, `animal_cat`)

- Files: `game/assets/models/pack-companions-wildlife.glb`
- Author: Vuena
- License: CC0-1.0 (Creative Commons Zero v1.0 Universal)
- Source: https://github.com/Vuena/free-low-poly-animals-cc0

## 7. Mint CC0 Low-Poly Fantasy Models

- Files: `game/assets/models/pack-companions-wildlife.glb`, `game/assets/models/pack-bosses-12.glb`, `game/assets/models/pack-world-props.glb`
- Author: Mint
- License: CC0-1.0 (Creative Commons Zero v1.0 Universal)
- Source: https://github.com/mintdotgg/free-low-poly-models

## 8. RobotExpressive and Khronos glTF Sample Fox

- Files: `game/assets/models/pack-bosses-12.glb` (`RobotExpressive` by Tomas Laulhe / Quaternius, adapted by Don McCurdy), `game/assets/models/pack-companions-wildlife.glb` (`Fox` by PixelMannen)
- License: CC0-1.0 (Creative Commons Zero v1.0 Universal)
- Source: https://github.com/mrdoob/three.js and https://github.com/KhronosGroup/glTF-Sample-Assets

## 9. Morph-Animated Birds (`Parrot`, `Flamingo`, `Stork`)

- Files: `game/assets/models/pack-companions-wildlife.glb` (`parrot_repeater`, `flamingo_glider`, `stork_messenger`)
- Author: Mirada / ro.me ("3 Dreams of Black"), distributed via three.js examples
- License: CC-BY-3.0 (https://creativecommons.org/licenses/by/3.0/)
- Source: https://github.com/mrdoob/three.js/tree/dev/examples/models/gltf
- Changes: Repacked into Meshopt-compressed `pack-companions-wildlife.glb` with Storybook Toon shading at runtime.

## 10. GameHub Watchtower Beacon and Procedural Scene Modules

- Files: `game/assets/models/pack-world-props.glb` (`prop_beacon_lighthouse`), plus procedural scene geometry, shaders, UI, and Web Audio synthesis in `game/src/`
- License: MIT
