# Script-only (headless Blender Python) character build, rig, animation and glTF export for three.js — late 2026

Target: original chibi pink axolotl mascot (3 pairs of gill fronds, beanie, tank top, shorts, compass necklace, round feet, stubby hands), ≤12k tris, one 1024 texture, ≤40 bones, clips: idle, walk, listen, head tilt, point, cheer, sit, sleep, receive item, talk (3 mouth shapes). Free/open-source only.

Research date: 2026-12-25. Tool budget limited (~20 calls); several items below are marked as gaps or inferences where no primary source was fetched.

## Script-generated organic base meshes (metaballs / skin modifier / subdivision / geometry nodes; procedural generators)

### Takeaway
Blender's Skin modifier is the most script-friendly "skeleton-to-mesh" path: a vertex/edge graph with per-vertex radii becomes a quad mesh, and it can emit a matching armature. No open-source, game-quality procedural *creature/character* generator was found; the closest procedural creature tools are paid add-ons. Expect a script-built chibi to be built from primitives + skin/subsurf + booleans/joins, which sources describe as weak for organic characters.

### Cited Findings
- Skin modifier "Create Armature": "Create an armature on top of the object. Each edge becomes a bone." A new armature object is added with bones matching the input mesh; weight groups are added to the input mesh and propagated to the output. — [Blender Manual 4.5, Skin Modifier](https://docs.blender.org/manual/en/4.5/modeling/modifiers/generate/skin.html)
- Each connected set of vertices needs one root (Mark Root enforces one-root-per-set). — [Blender Manual 4.5, Skin Modifier](https://docs.blender.org/manual/en/4.5/modeling/modifiers/generate/skin.html)
- The Armature modifier must sit *below* the Skin modifier "because it should only deform the output, whereas if it were above, it might change the resulting topology." — [Blender Manual 4.5, Skin Modifier](https://docs.blender.org/manual/en/4.5/modeling/modifiers/generate/skin.html)
- Procedural creature generators found are commercial: "Oddlings – Procedural Creature Generator" (Superhive, paid, requires Blender 5.2+, each creature = one mesh with one Geometry Nodes modifier); "Nekura" (GN-driven organic worm, paid); "3DT Tentacle Creature Geometry Node" (paid). — [Oddlings docs](https://superhivemarket.com/products/oddlings/docs); [Nekura](https://superhivemarket.com/products/nekura-procedural-creature); [3DT Tentacle](https://superhivemarket.com/products/blender-3dt-tentacle-creaturegeometry-node)
- Blender Studio's "Geometry Nodes from Scratch" course includes low-poly asset generators under CC-BY (props, not characters). — [Blender Studio, low poly assets](https://studio.blender.org/training/geometry-nodes-from-scratch/low-poly-assets)
- Reviewers of the Blender MCP approach say that for "an actual character, creature, or anything organic it is weak," because it builds from primitives and modifiers rather than a model trained on 3D shapes. — [3daistudio honest guide to Blender MCP](https://www.3daistudio.com/3d-generator-ai-comparison-alternatives-guide/blender-mcp) (third-party, vendor of an alternative tool — possible bias)

### Inferences
- A practical script recipe: (1) body/head as UV spheres or a Skin-modifier graph (spine → head, short limbs) with per-vertex skin radii, (2) Subdivision Surface level 1–2, (3) apply modifiers, (4) Decimate (or controlled subsurf level) to land under 12k tris, (5) clothes (beanie, tank top, shorts) as offset shells: duplicate body faces by vertex group, Solidify, shrink-wrap — all scriptable via `bpy.ops.mesh.*`/bmesh. Gill fronds are good candidates for Skin modifier chains (3 per side) or curve-with-bevel converted to mesh.
- The Skin modifier's auto-armature gives one bone per edge; for a ≤40-bone budget it is better to build the armature yourself and use the skin graph only for geometry.
- Metaballs convert to mesh but give triangulated/irregular topology that deforms worse than skin-modifier quads (inference from general Blender behaviour; no source fetched).

### Gaps
- No open-source GitHub Blender character/creature generator with demonstrable game quality was found in search; not verified exhaustively.
- No source fetched on metaball-to-mesh topology quality for deformation.

## Rigging via script (Rigify headless, custom armature vs Rigify, game export tools, automatic weights, bone count)

### Takeaway
For a ≤40-bone glTF mascot, a hand-scripted simple armature (bones created in edit mode via `armature.edit_bones.new`) is lower-risk than Rigify: Rigify generates many control/mechanism bones and its deform (DEF) chains are split per module, which is a known game-export problem, and no fetched source documents headless `rigify_generate`. Automatic weights (bone heat) frequently fail on overlapping/loose/thin geometry — exactly what a mascot with separate clothes, hat, necklace and fronds has.

### Cited Findings
- Rigify generation happens from Object Mode via *Generate Rig*; the UI does not update until the script finishes; keep rig and metarig visible when regenerating or generation may abort. — [Rigify manual source, basics.rst](https://projects.blender.org/blender/blender-manual/raw/branch/main/manual/addons/rigify/basics.rst)
- "All the deforming bones are in the DEF bone collection"; legacy face eye/teeth bones are non-deforming (bind with Child Of). Automatic weights "usually work well" if bones are placed correctly and the mesh has enough topology. — [Rigify manual source](https://projects.blender.org/blender/blender-manual/raw/branch/main/manual/addons/rigify/basics.rst)
- Rigify has a Post Generation script hook (runs with generated rig active in Object Mode) and `rigify.get_generator()` for reading generation data. — [Rigify manual source](https://projects.blender.org/blender/blender-manual/raw/branch/main/manual/addons/rigify/basics.rst)
- The UI button calls `pose.rigify_generate`. — [Rigify ui.py v4.1.1](https://projects.blender.org/blender/blender-addons/src/tag/v4.1.1/rigify/ui.py)
- Generator source asserts object mode at points (`assert(self.obj.mode == 'OBJECT')`). — [Rigify generate.py (Debian, Blender 4.3.2)](https://sources.debian.org/src/blender/4.3.2%2Bdfsg-2/scripts/addons_core/rigify/generate.py)
- A third-party importer hit runtime errors because `bpy.ops.pose` operators fail outside pose mode; fix was to switch mode first. — [Diffeomorphic import_daz issue #1902](https://bitbucket.org/Diffeomorphic/import_daz/issues/1902/cant-generate-rigify-rig)
- Known game-export problem: "rigify splits the deformation bones … into separate chains for each module." — [Blender bug T57536](https://developer.blender.org/T57536)
- Game Rig Tools (CGDive): extracts a simplified deform-only rig with "optimized number of bones", free of scale issues, any hierarchy; itch.io is "pay-what-you-can"; no license stated on the pages seen. — [Game Rig Tools docs](https://game-rig-tools-documentation.readthedocs.io/en/latest/pages/Addon_Overview.html); [itch.io](https://cgdive.itch.io/game-rig-tools)
- GameRig (Arminando, GitHub) — game-engine-compatible rig workflow on top of Rigify, targets Blender 2.92 (likely outdated). Rigify-To-Unity (vignedev, GitHub) converts Rigify to Unity Humanoid-compatible. Licenses not confirmed in search. — [GameRig](https://fr.github.com/Arminando/GameRig); [Rigify-To-Unity](https://github.com/vignedev/Rigify-To-Unity)
- RigPort and Rig Export Preflight are paid (excluded by constraints). — [RigPort](https://superhivemarket.com/products/rigport); [Rig Export Preflight](https://superhivemarket.com/products/rig-export-preflight)
- Bone heat "failed to find solution" is caused by poor/zero-area/very thin geometry, separate intersecting meshes, overlapping layers such as clothing, and islands not visible to any bone; workarounds: scale mesh+rig up (~3× reported), remove unused deform bones; issue still open with no official fix. — [Blender issue #51250](https://projects.blender.org/blender/blender/issues/51250); [#45493](https://projects.blender.org/blender/blender/issues/45493); [#103409 (depends on size/polycount)](https://projects.blender.org/blender/blender/issues/103409); [#84609 small-scale faces](https://projects.blender.org/blender/blender/issues/84609); [#90340 ignores loose parts](https://projects.blender.org/blender/blender/issues/90340); [BlenderNation summary](https://www.blendernation.com/2023/05/19/solutions-to-bone-heat-weighting-error/)
- Community view of MCP agents: rigging is possible only by writing a rigging script (Rigify metarig or hand-placed bones) + automatic weights, "sometimes works on a clean, T-posed human"; a properly rigged character with weight painting, constraints and IK "is not realistic with current MCP capabilities." — [mindstudio blog](https://www.mindstudio.ai/blog/claude-blender-mcp-real-world-performance); [3daistudio guide](https://www.3daistudio.com/3d-generator-ai-comparison-alternatives-guide/blender-mcp) (secondary sources)

### Inferences
- Recommended: custom armature with ~25–35 deform bones (root, hips, spine×2, chest, neck, head, jaw optional, 3 gill bones ×2 sides with 1–2 segments each = 6–12, shoulder/upper/lower arm/hand ×2, thigh/shin/foot ×2, hat tip optional). This fits ≤40 bones and exports directly; no control rig needed since animation is keyed by script.
- Weights: avoid relying on bone heat across separate clothing islands. Safer scripted options: (a) join clothes into the body mesh before ARMATURE_AUTO, (b) assign rigid weights by vertex group (hat/necklace 100% to head/chest), (c) use Data Transfer modifier to copy body weights onto clothing shells, (d) for chibi rigid-ish parts, compute weights procedurally from distance to bone segments in Python. Always check every vertex has ≥1 group after auto weights.
- Headless Rigify likely works if the add-on is enabled (`addon_utils.enable("rigify")`, or the 4.2+ core extension), the metarig is active/selected in Object Mode, and the call is made with a `context.temp_override(...)`; this was NOT confirmed by any source and should be tested before committing to Rigify.

### Gaps
- No primary source confirming `bpy.ops.pose.rigify_generate` behaviour in `blender --background`.
- Licenses for Game Rig Tools, GameRig, Rigify-To-Unity were not confirmed.
- No source on hard bone limits in three.js; (general knowledge: three.js skinning uses a bone texture, so 40 bones is far below any limit — unverified here).

## Animation via script (pose-bone keyframing, actions/NLA per clip, cycles, shape keys, glTF export, three.js mixer)

### Takeaway
One Action per clip, each stashed/pushed to an NLA track (or left as the object's active action), exported with the glTF exporter's default "Actions" mode yields one glTF animation per action, named after the action. Mouth shapes as shape keys export as morph targets with optional shape-key animation. In three.js, `AnimationMixer.clipAction()` + `crossFadeTo()` handles transitions; `LoopOnce` + `clampWhenFinished` for one-shot clips (point, cheer, receive item).

### Cited Findings
- glTF exporter animation modes: **Actions** (default) exports an action if it is an object's active action or stashed to an NLA track; unassociated actions are skipped; each becomes a glTF animation named after the action (unless NLA track renamed). Since Blender 4.4, tracks merge by action rather than by name. **Active Actions merged**, **NLA Tracks** (each track → one animation), **Scene**. Tracks/objects renamed to the same name are combined. — [glTF-Blender-IO docs (scene_gltf2.rst)](https://github.com/KhronosGroup/glTF-Blender-IO/blob/main/docs/blender_docs/scene_gltf2.rst)
- Shape keys need "Export shape keys"; "Shape Keys Animations" exports their animation; "Reset Shape Keys between actions" helps when not every shape key is keyed in every action; bone-driven shape keys are sampled only if the mesh is a direct child of the armature. — [glTF-Blender-IO docs](https://github.com/KhronosGroup/glTF-Blender-IO/blob/main/docs/blender_docs/scene_gltf2.rst)
- Skinning: bone influences per vertex (values other than 4 or 8 may display incorrectly); "Export Deformation Bones only" exports only deform bones and bakes their animation; "Use Rest Position Armature". Sampling is recommended ("skipping sampling can produce incorrect animation"); "Optimize Animation Size" removes duplicate keyframes. — [glTF-Blender-IO docs](https://github.com/KhronosGroup/glTF-Blender-IO/blob/main/docs/blender_docs/scene_gltf2.rst)
- Blender 4.4: main exporter focus was slotted Actions; NLA track-name workaround no longer needed to merge several actions; breaking changes to `gather_tracks_hook` / `gather_actions_hook`; "always bake scene animation". Slotted actions "aren't really designed to work together with the current NLA system." — [Blender 4.4 release notes, Pipeline/IO](https://developer.blender.org/docs/release_notes/4.4/pipeline_assets_io/); [devtalk slotted actions feedback](https://devtalk.blender.org/t/blender-4-4-slotted-actions-feedback/38906)
- three.js AnimationAction: `crossFadeTo(fadeInAction, duration, warp)`, `fadeIn/fadeOut` (after fadeOut `enabled=false`, call `reset()` before reuse), `setLoop(LoopOnce|LoopRepeat|LoopPingPong, reps)`, `clampWhenFinished` (pause on last frame), `weight`, `timeScale`, `warp()`, `syncWith()`. — [three.js docs, AnimationAction](https://threejs.org/docs/pages/AnimationAction.html)
- Blendshape editing is among the BlenderGym tasks VLMs do poorly (best GPT-4o PL 9.14e-3 vs human 0.934e-3). — [BlenderGym arXiv 2504.01786](https://arxiv.org/html/2504.01786v1)

### Inferences
- Script pattern per clip: `act = bpy.data.actions.new("walk")`; `arm.animation_data.action = act`; set `pose.bones[n].rotation_quaternion`/`location` and `keyframe_insert(data_path, frame=f)`; then `track = arm.animation_data.nla_tracks.new(); track.strips.new("walk", 1, act)`; clear active action; repeat. In Blender 4.4+/5.x the action also needs a slot assignment (`animation_data.action_slot`) — verify API in the running Blender version.
- Cyclic walk: make first and last keys identical and add a Cycles F-modifier or just ensure frame N == frame 0 pose; export with sampling on; in three.js use LoopRepeat. Procedural walk for chibi: sinusoidal hip bob (2× step freq), leg swing ±25°, arm counter-swing, gill fronds lag by phase offset.
- Talk: 3 shape keys (e.g. "mouth_closed/neutral", "mouth_open", "mouth_wide/O") driven at runtime via `mesh.morphTargetInfluences[mesh.morphTargetDictionary['mouth_open']]` in three.js — runtime driving avoids baking lip-sync into clips. Keep shape keys on the head/body mesh only (morph targets multiply vertex data).
- Keep the head-tilt/listen clips as additive or partial-body clips; three.js supports `AnimationUtils.makeClipAdditive` (general knowledge, not fetched).

### Gaps
- Exact Blender 5.x Python API for action slots not fetched.
- No fetched three.js morph-target documentation page (morphTargetDictionary usage stated from general knowledge).

## Gill fronds / secondary motion (baked spring vs runtime; cloth/softbody bake)

### Takeaway
Free GPL jiggle add-ons (Wiggle 2 lineage, Jiggle Physics) can bake bone jiggle into keyframes inside Blender, so secondary motion can be pre-baked per clip; alternatively a tiny runtime spring in three.js on the 6 frond bones avoids per-clip baking and responds to crossfades. Script-driven procedural offset (phase-lagged sine on frond bones) is the simplest headless approach.

### Cited Findings
- Wiggle Bones (Hans-xwh fork) on extensions.blender.org: GPL v3+, one-click bake that converts wiggle bones into keyframes, targets Blender 5.1. — [extensions.blender.org Wiggle Bones](https://extensions.blender.org/add-ons/wiggle-bones/)
- Upstream Wiggle 2 (shteeve3d) with one-click bake. — [GitHub blender-wiggle-2](https://github.com/shteeve3d/blender-wiggle-2)
- Jiggle Physics (naelstrof): Wiggle 2 fork with verlet algorithm, GPL v3+, requires baking before rendering. — [extensions.blender.org Jiggle Physics](https://extensions.blender.org/add-ons/jiggle-physics/); [GitHub naelstrof](https://github.com/naelstrof/blender-jiggle-physics)
- Reports that baking broke in some newer Blender releases. — [Blender Artists Wiggle bones thread](https://blenderartists.org/t/wiggle-bones-a-jiggle-bone-implementation-for-2-8/1154726)

### Inferences
- These add-ons are frame-change-handler based; in `--background` you must step frames explicitly (`scene.frame_set(f)` in a loop) and call their bake operator — untested headless.
- Cloth/softbody → bone baking is heavier and unnecessary for 6 short fronds; a closed-form damped-sine lag (frond_rot(t) = A·sin(ωt − φ_i) · parent velocity) keyed by script gives deterministic, loopable results.
- Runtime option: per-frame in three.js after `mixer.update()`, apply a critically damped spring to each frond bone's local rotation; cost is negligible for 6–12 bones.

### Gaps
- No source confirming the jiggle add-ons' bake operators work in background mode.

## Paper-craft look (toon/flat shading, baked AO, outlines) and cost in glTF/three.js

### Takeaway
Toon/cel shading does not travel in glTF: the exporter writes Principled BSDF (PBR) or `KHR_materials_unlit`; the toon look must be rebuilt in three.js (e.g. `MeshToonMaterial` with a gradient map, or unlit + baked lighting/AO into the single 1024 texture). Outlines: three.js `OutlineEffect` (inverted hull at render time, intended for MeshToonMaterial) or geometry inverted hull baked into the glTF; both roughly double the outlined geometry drawn.

### Cited Findings
- Unlit export: mix in a camera ray and avoid Principled BSDF → `KHR_materials_unlit`. Emissive via Principled Emission input or Emission shader; `KHR_materials_emissive_strength` when >1.0. Toon materials not covered by exporter docs. — [glTF-Blender-IO docs](https://github.com/KhronosGroup/glTF-Blender-IO/blob/main/docs/blender_docs/scene_gltf2.rst)
- three.js `OutlineEffect` is intended for meshes rendered with MeshToonMaterial. — [three.js docs, OutlineEffect](https://threejs.org/docs/pages/OutlineEffect.html)
- Forum claim that OutlineEffect adds a render pass rather than draw calls (unverified opinion); conflicting general principle that each mesh is a draw call. Babylon.js analogue: highlight layer doubles draw calls and faces. — [three.js forum](https://discourse.threejs.org/t/unsure-of-correct-approach-to-apply-outline-shader/68515); [Babylon forum](https://forum.babylonjs.com/t/highlightlayer-addmesh-doubles-indices-faces-and-draw-calls/35610) — conflict noted; profile with `renderer.info.render.calls`.
- Inverted-hull outline exported from Blender GLB rendered wrongly until `renderOrder = 1` was set on the outline part. — [three.js forum](https://discourse.threejs.org/t/unsure-of-correct-approach-to-apply-outline-shader/68515)
- Negative scale / flipped winding pitfalls in glTF and Blender export; apply scale and recalc normals before export. — [glTF issue #1697](https://github.com/KhronosGroup/glTF/issues/1697); [Blender T37652](https://developer.blender.org/T37652)

### Inferences
- Paper-craft look within budget: flat-ish colour regions in one 1024 atlas, AO baked (Cycles bake works headless) and multiplied in, paper grain as a subtle texture noise, `MeshToonMaterial` with a 2–3 step gradientMap. Baked-geometry inverted hull (Solidify with flip normals + offset, separate black material, backface culling) doubles triangle count of outlined parts — would push a 12k body toward ~24k drawn; runtime OutlineEffect does the same at draw time but keeps the file at 12k. A skinned inverted hull must also be skinned (Solidify applied before binding, or keep the Solidify modifier and export with Apply Modifiers — note modifiers must be applied before shape keys export issues; inference).
- Alternative low-cost outline: screen-space edge detection post-process (depth/normal) — one fullscreen pass, independent of triangle count.

### Gaps
- No benchmark numbers for OutlineEffect cost found.

## Quality evaluation vs a 2D reference (silhouette IoU, palette, multimodal AI judge)

### Takeaway
The established automated approach in research is VLM-as-judge with pairwise comparisons (GPTEval3D → Elo), plus image metrics such as CLIP similarity and photometric loss (BlenderGym). VLM judges are only moderately human-aligned (Claude 3.5 Sonnet 0.66 pairwise agreement vs 0.79 human–human) and show position bias. No established standard specifically for "silhouette IoU vs character turnaround" was found; it is a reasonable engineered metric.

### Cited Findings
- GPTEval3D (CVPR 2024): GPT-4V compares pairs of 3D assets against user-defined criteria; results → Elo; reported strong alignment with human preference. — [Wu et al., CVPR 2024](https://openaccess.thecvf.com/content/CVPR2024/html/Wu_GPT-4Vision_is_a_Human-Aligned_Evaluator_for_Text-to-3D_Generation_CVPR_2024_paper.html); [arXiv 2401.04092](https://arxiv.org/abs/2401.04092v2)
- Critiques: black-box bias concerns; 3DGen-Bench's own evaluator matches/surpasses GPT-4V; Eval3D reports ~16% better human alignment than GPT-4V. — [3DGen-Bench arXiv 2503.21745](https://arxiv.org/html/2503.21745v2); [Eval3D arXiv 2504.18509](https://arxiv.org/pdf/2504.18509)
- BlenderGym uses photometric loss (PL) and N-CLIP; VLM verifiers: Claude 3.5 Sonnet 0.66 alignment vs human 0.79 vs chance 0.5; Qwen favours second candidate regardless of order; with larger compute budgets, allocate more to verification. — [BlenderGym arXiv 2504.01786](https://arxiv.org/html/2504.01786v1)
- SceneCraft uses a render → multimodal review → revise loop; the feedback loop drives its quality gains. — [SceneCraft arXiv 2403.01248](https://arxiv.org/abs/2403.01248v1)

### Inferences
- Practical harness: render orthographic front/side/back + 3/4 views headless (Eevee/Workbench, flat emission for silhouette); compare with a reference turnaround: (1) silhouette IoU on binary alpha masks after aligning bbox/height, (2) palette match by k-means (k≈6) in CIELAB and ΔE2000 per matched cluster, (3) per-part checks (count gill fronds = 3 per side, hat present), (4) VLM judge with a rubric, run both orderings to cancel position bias, and treat as advisory, (5) a human final look.
- Silhouette IoU is only meaningful when the reference is a turnaround in matching projection; a single 3/4 concept illustration needs pose/camera matching first.

### Gaps
- No primary source for an established "silhouette IoU vs concept art" methodology in character pipelines.

## Realistic assessment of LLM/agent-driven Blender character creation

### Takeaway
Research systems (3D-GPT, SceneCraft, LL3M, BlenderGym) show agents can write working Blender code for props, scenes and edits, but none demonstrates rigging + animation of an organic character; benchmarks show a 2–26× gap to human Blender users and frequent non-executable or irrelevant code on node-heavy tasks. Expect a script-only mascot to reach "recognisable, clean low-poly blockout with functional rig and simple clips"; appealing face/silhouette proportions, weight cleanup at joints/clothing, and pose/timing polish typically need human hand-finishing.

### Cited Findings
- LL3M (arXiv 2508.08228, Aug 2025, UChicago): multi-agent LLMs plan/retrieve/write/debug/refine Blender code, BlenderRAG doc database, visual + code self-critique; examples are props (windmill, piano, drum kit, skateboard, lamp, knife, hats) and one humanoid edit sequence; initial phase can give implausible configurations (disconnected backrest) and overly simple geometry; no rigging/animation mentioned. Code: github.com/threedle/ll3m. — [LL3M project page](https://threedle.github.io/ll3m); [arXiv](https://arxiv.org/abs/2508.08228)
- BlenderGym (CVPR 2025): 245 scenes, 5 tasks; best VLM vs human photometric loss gaps ≈26× placement, ≈10× blend shape, ≈5× geometry, ≈6× material, ≈2× lighting; most open-source VLMs produced no executable script for >75% of geometry instances; edits often don't reflect identified differences, especially scripts >80 lines; generators hallucinate differences. — [BlenderGym arXiv 2504.01786](https://arxiv.org/html/2504.01786v1); [project](https://blendergym.github.io)
- SceneCraft: evaluated mainly on 40 synthetic queries + Sintel case study; criticised for not editing fixed assets finely. 3D-GPT relies on Infinigen procedural generators. — [SceneCraft arXiv 2403.01248](https://arxiv.org/pdf/2403.01248); [3D-GPT arXiv 2310.12945](https://arxiv.org/pdf/2310.12945); [PCGPlanner critique arXiv 2403.15698](https://arxiv.org/html/2403.15698v1)
- WorldClaw (arXiv 2608.05248, 2026): LLM-generated Blender code is unstable because Blender APIs and node workflows are hard for current models. — [WorldClaw](https://arxiv.org/pdf/2608.05248)
- BlenderLLM (arXiv 2412.14203) targets CAD modelling, not characters. — [BlenderLLM](https://arxiv.org/pdf/2412.14203)
- blender-mcp (ahujasid; renamed, PyPI now `mcp-for-blender`): reviewers report weak organic characters and unrealistic production rigging. — [README](https://raw.githubusercontent.com/ahujasid/blender-mcp/HEAD/README.md); [mindstudio review](https://www.mindstudio.ai/blog/claude-blender-mcp-real-world-performance)

### Inferences
- Where hand-finishing is typically needed for this mascot: (1) face appeal — eye size/placement, mouth line, cheek blush (best painted into the texture, possibly with a 2D tool); (2) weights at shoulders/hips and where tank top/shorts meet body (interpenetration during sit/cheer); (3) gill-frond shape silhouette; (4) animation timing/spacing (procedural sine motion reads "robotic"; holds and overshoot need judgment); (5) UV layout efficiency for one 1024 texture (Smart UV Project is scriptable but wasteful).
- Fully scriptable and reliable: armature creation, explicit vertex-group weights, keyframing, NLA stashing, shape keys, glTF export, AO bake, multi-view renders for review.
- Mitigation: keep geometry deterministic and parameterised (a single Python build script with constants), iterate with a render→compare loop (SceneCraft-style), and budget a human pass.

### Gaps
- No case study found of an LLM agent producing a rigged + animated game-ready stylised character end-to-end; claims of such in vendor marketing (e.g. blendermcp.org) were not verified.
