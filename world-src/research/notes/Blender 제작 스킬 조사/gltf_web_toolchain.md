# glTF/glb Web Toolchain for Blender → three.js on tablets (as of 2026-12-25)

Version snapshot. I checked these on 2026-12-25 against the GitHub API, the npm registry and raw source files.
- Blender glTF add-on (Khronos glTF-Blender-IO): `blender-v5.2-release` = add-on 5.2.39, `blender-v5.3-release` = 5.3.43, `main` = 5.4.25 (targets Blender 5.3+ API, still in development) — [__init__.py main](https://raw.githubusercontent.com/KhronosGroup/glTF-Blender-IO/main/addons/io_scene_gltf2/__init__.py), [5.3 branch](https://raw.githubusercontent.com/KhronosGroup/glTF-Blender-IO/blender-v5.3-release/addons/io_scene_gltf2/__init__.py)
- three.js r188 (2026-12-21), r187 (2026-10-30), r186 (2026-09-24); npm `three` 0.188.0, MIT — [releases](https://github.com/mrdoob/three.js/releases), [npm](https://registry.npmjs.org/three/latest)
- @gltf-transform/cli and @gltf-transform/functions 4.5.1 (npm modified 2026-09-28), MIT — [npm](https://registry.npmjs.org/@gltf-transform/cli/latest), [repo](https://github.com/donmccurdy/glTF-Transform)
- meshoptimizer / gltfpack v1.3 (2026-09-25), v1.2 (2026-06-30), v1.1 (2026-04-02), MIT — [releases](https://github.com/zeux/meshoptimizer/releases), [npm gltfpack](https://registry.npmjs.org/gltfpack/latest)
- KTX-Software: latest stable is v4.4.2 (2025-10-04). v5.0.0-rc1 (2026-05-01) and v5.0.0-rc2 (2026-08-17) are prereleases — [releases](https://github.com/KhronosGroup/KTX-Software/releases)
- Basis Universal: tags `v2_50` (2026-08-03) and `v2_50_final_snapshot` (2026-12-22) — [releases](https://github.com/BinomialLLC/basis_universal/releases)
- glTF-Validator: npm `gltf-validator` 2.0.0-dev.3.10 (2024-10-22), Apache-2.0. The last repo commit was 2026-11-24 — [npm](https://registry.npmjs.org/gltf-validator/latest), [repo](https://github.com/KhronosGroup/glTF-Validator)
- gltfjsx 6.5.3 (npm 2024-11-04), MIT. The last commit was 2024-11-04, so the project is stale — [npm](https://registry.npmjs.org/gltfjsx/latest), [repo](https://github.com/pmndrs/gltfjsx)
- @react-three/fiber 9.8.2 (2026-12-06), @react-three/drei 10.7.9 (2026-12-03), r3f-perf 7.2.3 (2024-11), stats-gl 4.2.3 (2026-07), spectorjs 0.9.33 (2026-09), stats.js 0.17.0 (2022). All are MIT — npm registry `/latest` for each package (e.g. [r3f-perf](https://registry.npmjs.org/r3f-perf/latest), [stats-gl](https://registry.npmjs.org/stats-gl/latest), [spectorjs](https://registry.npmjs.org/spectorjs/latest))
- draco3d 1.5.9 (npm 2026-10-16), Apache-2.0 — [npm](https://registry.npmjs.org/draco3d/latest)

## Blender's built-in glTF 2.0 exporter (io_scene_gltf2 / Khronos glTF-Blender-IO)

### Takeaway
The exporter is maintained by the Blender Foundation and Khronos and ships with Blender. Every option is scriptable through `bpy.ops.export_scene.gltf(...)`. It can export Draco (all versions), Meshopt (EXT_ or KHR_ variant, add-on 5.2+), KTX2/WebP "compressed images" (KTX2 option added in 5.3), and EXT_mesh_gpu_instancing. Animation modes are ACTIONS, ACTIVE_ACTIONS, BROADCAST, NLA_TRACKS and SCENE. For a web pipeline, keep Blender's output simple (GLB, no compression or light compression) and do compression and budget enforcement in a separate CLI step.

### Cited Findings
- `bl_info` on `main` reads `'author': "Blender Foundation, Khronos Group"`, `"version": (5, 4, 25)`, `'blender': (5, 3, 0)`, `'support': 'OFFICIAL'` — [__init__.py main](https://raw.githubusercontent.com/KhronosGroup/glTF-Blender-IO/main/addons/io_scene_gltf2/__init__.py)
- Scripted parameter names, quoted exactly from the source:
  - General: `export_format` (default index 0 = GLB; "Binary is most efficient"), `export_copyright`, `use_selection`, `use_visible`, `use_renderable`, `use_active_collection`, `use_active_collection_with_nested`, `use_active_scene`, `export_extras`, `export_yup`, `export_apply`, `export_shared_accessors`, `export_cameras`, `export_lights`, `export_gpu_instances`, `export_khr_node_visibility`, `export_hierarchy_flatten_objs`, `export_hierarchy_full_collections`, `will_save_settings`, `export_loglevel`
  - Mesh: `export_texcoords`, `export_normals`, `export_tangents`, `export_gn_mesh`, `export_attributes`, `export_vertex_color`, `use_mesh_edges`, `use_mesh_vertices`
  - Materials and images: `export_materials`, `export_image_format` (AUTO / JPEG / WEBP / NONE), `export_image_quality`, `export_texture_dir`, `export_keep_originals`, `export_unused_images`, `export_unused_textures`, `export_image_add_compressed_images`, `export_compressed_images_fallback`, `export_compressed_images_type` (WEBP default / KTX2), `export_use_ktx_compression` (Zstandard for UASTC non-color KTX2), `export_ktx_zstd_level` (1–22, default 1)
  - Draco: `export_draco_mesh_compression_enable` (default False), `export_draco_mesh_compression_level` (default 6; "0 = most speed, 6 = most compression, higher values currently not supported"), `export_draco_position_quantization` (14), `export_draco_normal_quantization` (10), `export_draco_texcoord_quantization` (12), `export_draco_color_quantization` (10), `export_draco_generic_quantization`
  - Meshopt: `export_meshopt_compression_enable` (default False), `export_meshopt_extension` ('EXT_meshopt_compression' default / 'KHR_meshopt_compression')
  - gltfpack integration: `export_use_gltfpack`, `export_gltfpack_tc` ("Convert all textures to KTX2 with BasisU supercompression", default True), `export_gltfpack_tq` (1–10, default 8), `export_gltfpack_si` (simplification ratio, default 1.0), `export_gltfpack_sa`, `export_gltfpack_slb`, `export_gltfpack_vp/vt/vn/vc`, `export_gltfpack_noq`, `export_gltfpack_kn`
  - Animation: `export_animations`, `export_animation_mode`, `export_frame_range`, `export_frame_step`, `export_force_sampling`, `export_sampling_interpolation_fallback`, `export_pointer_animation`, `export_nla_strips`, `export_nla_strips_merged_animation_name`, `export_merge_animation`, `export_optimize_animation_size` ("removing duplicate keyframes"), `export_optimize_animation_keep_anim_armature/object`, `export_anim_slide_to_zero`, `export_bake_animation`, `export_anim_single_armature`, `export_reset_pose_bones`, `export_def_bones`, `export_leaf_bone`, `export_hierarchy_flatten_bones`, `export_armature_object_remove`, `export_rest_position_armature`, `export_anim_scene_split_object`, `export_action_filter`, `export_extra_animations`
  - Skins and morphs: `export_skins`, `export_influence_nb`, `export_all_influences`, `export_morph`, `export_morph_normal`, `export_morph_tangent`, `export_morph_animation`, `export_morph_reset_sk_data`, `export_try_sparse_sk`, `export_try_omit_sparse_sk`
  - Source: [__init__.py main](https://raw.githubusercontent.com/KhronosGroup/glTF-Blender-IO/main/addons/io_scene_gltf2/__init__.py)
- `export_animation_mode` values (quoted): `ACTIONS` "Export actions (actives and on NLA tracks) as separate animations" (default); `ACTIVE_ACTIONS` "All the currently assigned actions become one glTF animation"; `BROADCAST` "Broadcast all compatible actions to all objects"; `NLA_TRACKS` "Export individual NLA Tracks as separate animation"; `SCENE` "Export baked scene as a single animation" — [__init__.py main](https://raw.githubusercontent.com/KhronosGroup/glTF-Blender-IO/main/addons/io_scene_gltf2/__init__.py)
- In the manual, only Actions and Active Actions merged can handle non-sampled animations. Scene mode handles only object transforms, pose bones and shape key values. It also warns that not sampling can produce incorrect animation, and that "Reset Shape Keys between actions" is needed when some keys are not keyed in every action — [manual source rst](https://raw.githubusercontent.com/KhronosGroup/glTF-Blender-IO/main/docs/blender_docs/scene_gltf2.rst)
- Export extensions on `main`: KHR_draco_mesh_compression, KHR_lights_punctual, KHR_materials_{clearcoat, transmission, unlit, emissive_strength, volume, sheen, specular, anisotropy, dispersion, ior, variants}, KHR_texture_transform, EXT_mesh_gpu_instancing, EXT_meshopt_compression, KHR_meshopt_compression, KHR_animation_pointer, EXT_texture_webp, KHR_texture_basisu and KHR_node_visibility. Import only: KHR_materials_pbrSpecularGlossiness, KHR_mesh_quantization and KHR_gaussian_splatting — [manual source rst](https://raw.githubusercontent.com/KhronosGroup/glTF-Blender-IO/main/docs/blender_docs/scene_gltf2.rst)
- Version-specific: the gltfpack options exist in the 4.5 branch (add-on 4.5.47). Meshopt export first appears in the 5.2 branch (5.2.39). `export_compressed_images_type` (KTX2) and `export_use_ktx_compression` first appear in the 5.3 branch (5.3.43). KTX2 import/export work was still being merged into the `ktx_io` branch in Sept–Oct 2026, and one commit message reads "Remove ktx2 as main image format — This is not (yet) available in Blender" (2026-09-17) — [5.2 branch](https://raw.githubusercontent.com/KhronosGroup/glTF-Blender-IO/blender-v5.2-release/addons/io_scene_gltf2/__init__.py), [4.5 branch](https://raw.githubusercontent.com/KhronosGroup/glTF-Blender-IO/blender-v4.5-release/addons/io_scene_gltf2/__init__.py), [commit history](https://github.com/KhronosGroup/glTF-Blender-IO/commits/main/addons/io_scene_gltf2/__init__.py)
- Meshopt export depends on a native library bundled with Blender. The code checks `dll_exists('bf_intern_meshopt_bridge', 'MeshOptimizer')` and disables meshopt if the library is missing. The gltfpack options are hidden unless a gltfpack binary path is set in the add-on preferences (`gltfpack_path_ui`, "Path to gltfpack binary") — [5.3 branch](https://raw.githubusercontent.com/KhronosGroup/glTF-Blender-IO/blender-v5.3-release/addons/io_scene_gltf2/__init__.py)
- GPU instancing export limits: instances must be meshes without children, all instances must be children of the same object, material variation is not managed, and instances are detected as objects that share mesh data. The exporter triangulates quads and n-gons, does not export area or World lights, splits UDIM into one image per tile, and marks Animation Pointer and Geometry Nodes instance export as experimental — [manual source rst](https://raw.githubusercontent.com/KhronosGroup/glTF-Blender-IO/main/docs/blender_docs/scene_gltf2.rst)
- Blender 5.3 release notes list glTF changes such as Animation Pointer export for extras/custom properties and a material node-tree export speedup — [Blender 5.3 Pipeline & I/O](https://developer.blender.org/docs/release_notes/5.3/pipeline_io/)
- The Blender MCP skill listing advises a headless CLI (`blender -b ... --python`) for glTF exports, because the MCP server times out on export operations. This is a third-party claim I did not verify — [skill listing](https://claudeskills.info/skills/vladmdgolam/agent-skills/blender-mcp/)

### Inferences
- For a reproducible pipeline, run `blender -b file.blend --python export.py` with explicit params (`export_format='GLB'`, `export_apply=True`, `export_yup=True`, `export_animation_mode='ACTIONS'`, `export_force_sampling=True`, `export_optimize_animation_size=True`, `export_gpu_instances=True` where useful, `export_image_format='AUTO'`). Leave Draco and Meshopt off in Blender and compress in glTF-Transform or gltfpack, so that the budget gate sees one canonical uncompressed intermediate and you avoid double-compression mixes.
- In-Blender KTX2 export (5.3+) is new, so treat it as unproven. The CLI toolchain (KTX-Software via glTF-Transform, or gltfpack `-tc`) is the more established path.

### Gaps
- I could not fetch the official Blender Python API page (`docs.blender.org/api/current/bpy.ops.export_scene.html` returned 403). The parameter names above come from the add-on source instead, which is authoritative for the add-on version, but I did not confirm which Blender release (5.2 or 5.3) each stable user has installed.
- I could not determine which encoder the 5.3 KTX2 "compressed images" option uses (a bundled library or an external tool).
- I found no consolidated "known issues" list. The GitHub issue tracker would need a separate survey.

## glTF-Transform (donmccurdy/glTF-Transform)

### Takeaway
glTF-Transform (MIT, 4.5.x, actively released in 2026) is the most complete scriptable Node/CLI toolkit. `optimize` defaults to meshopt geometry plus auto texture compression with a 2048 max texture size. KTX2 needs KTX-Software ≥ 4.4.0 (the `ktx` CLI) on PATH. The `inspect()` function in `@gltf-transform/functions` returns structured per-scene, mesh and texture stats, which makes it a natural Node budget gate.

### Cited Findings
- CLI 4.5.0 commands: inspect, validate; copy, optimize, merge, partition, dedup, prune, gzip, xmp; center, instance, flatten, join; draco, meshopt, quantize, dequantize, weld, unweld, tangents, unwrap, reorder, simplify; metalrough, palette, unlit; resize, etc1s, uastc, ktxdecompress, ktxfix, avif, webp, png, jpeg; resample, sequence, sparse — [gltf-transform.dev/cli](https://gltf-transform.dev/cli)
- `optimize` defaults from the source: `--compress meshopt` (choices draco/meshopt/quantize/false), `--texture-compress auto` (ktx2/webp/avif/auto/false), `--texture-size 2048`, and `--simplify`, `--instance`, `--join`, `--flatten`, `--palette`, `--weld` and `--prune` all true. The docs warn that "Defaults in the `optimize` command may not be ideal for all scenes" — [cli.ts](https://raw.githubusercontent.com/donmccurdy/glTF-Transform/main/packages/cli/src/cli.ts), [gltf-transform.dev/cli](https://gltf-transform.dev/cli)
- Function defaults: simplify `ratio: 0.0, error: 0.0001, lockBorder: false`; instance `min: 5`; palette `min: 5` — [simplify.ts](https://raw.githubusercontent.com/donmccurdy/glTF-Transform/main/packages/functions/src/simplify.ts), [instance.ts](https://raw.githubusercontent.com/donmccurdy/glTF-Transform/main/packages/functions/src/instance.ts), [palette.ts](https://raw.githubusercontent.com/donmccurdy/glTF-Transform/main/packages/functions/src/palette.ts)
- KTX2: `etc1s` and `uastc` spawn the `ktx create` CLI from KTX-Software, with `KTX_SOFTWARE_VERSION_MIN = '4.4.0'`. The error text reads `Command "ktx" not found. Please install KTX-Software 4.4.0+` — [toktx.ts](https://raw.githubusercontent.com/donmccurdy/glTF-Transform/main/packages/cli/src/transforms/toktx.ts)
- WebP and AVIF go through Sharp (native dependency) — [gltf-transform.dev/cli](https://gltf-transform.dev/cli)
- KHR_texture_basisu docs: RGB normal maps and occlusion/roughness/metalness maps "may look poor with ETC1S" and "can often be avoided with the larger UASTC compression option". The extension should be marked required because no PNG/JPEG fallback is written — [KHRTextureBasisu](https://gltf-transform.dev/modules/extensions/classes/KHRTextureBasisu)
- `inspect` report fields: per scene `renderVertexCount`, `uploadVertexCount`, `uploadNaiveVertexCount`, `bboxMin` and `bboxMax`; per mesh `meshPrimitives`, `glPrimitives`, `vertices`, `indices`, `attributes`, `instances` and `size`; per material `textures`, `alphaMode` and `doubleSided`; per texture `mimeType`, `resolution` ("WxH"), `size` (bytes) and `gpuSize` (estimated VRAM); per animation `channels`, `samplers`, `duration`, `keyframes` and `size`. The CLI `inspect --format` accepts pretty, csv or md — [functions/inspect.ts](https://raw.githubusercontent.com/donmccurdy/glTF-Transform/main/packages/functions/src/inspect.ts), [cli/inspect.ts](https://raw.githubusercontent.com/donmccurdy/glTF-Transform/main/packages/cli/src/inspect.ts), [cli.ts](https://raw.githubusercontent.com/donmccurdy/glTF-Transform/main/packages/cli/src/cli.ts)
- The CLI `validate` command dynamically imports the `gltf-validator` npm package (the Khronos validator). Options are `--limit` (default 1e7), `--ignore` and `--format` — [validate.ts](https://raw.githubusercontent.com/donmccurdy/glTF-Transform/main/packages/cli/src/validate.ts), [cli.ts](https://raw.githubusercontent.com/donmccurdy/glTF-Transform/main/packages/cli/src/cli.ts)
- License is MIT. The repo has about 2.2k stars, packages core/extensions/functions/cli, and a Sponsor button. The docs are CC-BY 3.0 — [GitHub repo](https://github.com/donmccurdy/glTF-Transform), [gltf-transform.dev/cli](https://gltf-transform.dev/cli)

### Inferences
- Budget gate: in Node, `const report = inspect(doc)`. Sum `glPrimitives × instances` (or use the scene's render counts) for triangles, check `textures.properties[].resolution ≤ 1024x1024` and `gpuSize`, and fail CI when a limit is exceeded. Instancing changes counts, so gate on the post-optimize file.
- `optimize --texture-size 2048` is too large for a tablet budget. Pass `--texture-size 1024` (or 512), or use explicit `resize` / `etc1s` / `uastc` with per-slot patterns.

### Gaps
- `glPrimitives` is a GL primitive count, which equals triangles for TRIANGLES mode. I did not verify the exact semantics in the source.
- `SIMPLIFY_DEFAULTS.error` as used by the CLI `optimize`, and the exact KTX defaults, were not visible in cli.ts. Check `optimize -h`.

## gltfpack / meshoptimizer (zeux)

### Takeaway
gltfpack (MIT, v1.3, Sept 2026) is a fast single-binary optimizer. It quantizes, reorders, merges, simplifies, compresses with EXT_/KHR_meshopt_compression and encodes KTX2 internally (`-tc`, native binary only). It does not do Draco. Meshopt decodes much faster than Draco and also compresses animation and morph targets. Draco is usually somewhat smaller for static geometry.

### Cited Findings
- Flags: `-c`/`-cc` for EXT_meshopt_compression (cc = further compression, designed to compress well with gzip/deflate), `-cz` for KHR_meshopt_compression at a higher level, `-tc` for KTX2 Basis (KHR_texture_basisu), `-tw` for WebP, `-si R` to simplify to a ratio, `-kn`/`-km`/`-ke` to keep names, materials and extras, `-mi` for EXT_mesh_gpu_instancing, and `-noq`/`-vpf`/`-cf` for no quantization, float positions and an uncompressed fallback. Native binaries are recommended over npm (faster, larger files, texture compression). Draco is listed as unsupported. License is MIT — [gltfpack README](https://github.com/zeux/meshoptimizer/blob/master/gltf/README.md)
- three.js supports KHR_mesh_quantization from r111 and EXT_meshopt_compression from r122 via `GLTFLoader.setMeshoptDecoder` — [gltfpack README](https://github.com/zeux/meshoptimizer/blob/master/gltf/README.md)
- Version-specific: three.js GLTFLoader (dev) registers both `EXT_MESHOPT_COMPRESSION` and `KHR_MESHOPT_COMPRESSION`. Support was added in r183 (PR #32163 by zeux) — [GLTFLoader.js](https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/jsm/loaders/GLTFLoader.js), [r183 release notes](https://newreleases.io/project/github/mrdoob/three.js/release/r183)
- KHR_meshopt_compression's status in the Khronos registry is "Release Candidate" (not yet ratified as of this check). EXT_meshopt_compression is listed as a vendor extension — [KHR_meshopt_compression README](https://raw.githubusercontent.com/KhronosGroup/glTF/main/extensions/2.0/Khronos/KHR_meshopt_compression/README.md), [extensions registry](https://raw.githubusercontent.com/KhronosGroup/glTF/main/extensions/README.md)
- Decoder throughput on modern desktop CPUs: vertex 3–6 GB/s, index 3–6 GB/s, filters 5–10 GB/s. Typical sizes are 2–4× compression of vertex data and about 1–1.2 bytes/triangle for indices. Draco-style codecs are described as reordering vertices, which hurts GPU efficiency, and as having slower decompression — [meshoptimizer.org](https://meshoptimizer.org/)
- glTF-Transform docs say "Meshopt decoding is considerably faster than Draco decoding", that meshopt needs gzip or brotli on top for full savings, and that meshopt covers "geometry, morph targets, animation" data — [EXTMeshoptCompression](https://gltf-transform.dev/modules/extensions/classes/EXTMeshoptCompression)
- Third-party summaries say Draco is often slightly smaller, needs a larger decoder, and leaves animation and morph targets uncompressed. There is no controlled mobile benchmark — [jvinhit blog](https://jvinhit.github.io/blog/threejs-16-gltf-compression-draco-meshopt-ktx2/), [Babylon forum](https://forum.babylonjs.com/t/how-to-fast-loading/25386)

### Inferences
- For small tablet game assets (characters with skins, morphs and actions), meshopt (EXT_, for widest loader compatibility) plus brotli or gzip is the better default. Draco adds decode time and its wasm decoder, and does not compress animation. Use KHR_meshopt only once the target three.js is r183 or later and every consumer (validator, viewers) supports it.
- Do not apply Draco and meshopt to the same asset. Pick one compressor for the final step.

### Gaps
- I found no primary benchmark of meshopt vs Draco decode time on iPad or Android tablet SoCs. The device figures above are for desktop CPUs.

## KTX2 / Basis Universal (toktx/ktx, basisu)

### Takeaway
KTX2 stays compressed in GPU memory, which matters more than download size on tablets. Use ETC1S for flat, toon or UI color maps (smallest files) and UASTC for normal, ORM and high-detail maps. Dimensions should be power of two (at minimum multiples of 4), with a mip chain. Encode with KTX-Software's `ktx create` (≥ 4.4.0 for glTF-Transform) or gltfpack `-tc`. In three.js, `KTX2Loader` needs the transcoder files served and `detectSupport(renderer)`.

### Cited Findings
- "ETC1S offers greater compression and works better with large areas of solid colors or mostly monochromatic values". It is good for toon or interface assets. "UASTC offers higher visual quality for high-contrast high-detail color textures" and suits packed ORM and normal maps. Consider "less aggressive compression settings for occlusion/roughness/metalness maps or normal maps" — [Khronos KTX Artist Guide](https://github.com/KhronosGroup/3D-Formats-Guidelines/blob/main/KTXArtistGuide.md)
- GPU memory examples: a lamp went from 96 MB to 21 MB in GPU memory with KTX (10 MB file). A duck with ETC1S "saves only about 2% in file size, but saves about 82% in GPU memory" — [KTX Artist Guide](https://github.com/KhronosGroup/3D-Formats-Guidelines/blob/main/KTXArtistGuide.md)
- "Power-of-two dimensions are almost always required for glTF textures". KHR_texture_basisu dimensions "must be multiples of 4". Use `--genmipmap` for mips. Example flags include `--uastc_rdo_l`, `--uastc_rdo_d` and `--zcmp 22` — [KTX Artist Guide](https://github.com/KhronosGroup/3D-Formats-Guidelines/blob/main/KTXArtistGuide.md)
- KTX-Software latest stable is v4.4.2 (Oct 2025), with v5.0.0-rc2 (Aug 2026) as a prerelease. Basis Universal `v2_50` was tagged Aug 2026 — [KTX-Software releases](https://github.com/KhronosGroup/KTX-Software/releases), [basis_universal releases](https://github.com/BinomialLLC/basis_universal/releases)
- three.js GLTFLoader implements KHR_texture_basisu, EXT_texture_webp and EXT_texture_avif — [GLTFLoader.js](https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/jsm/loaders/GLTFLoader.js)
- Third-party skill notes recommend mixing ETC1S for albedo and UASTC for normals in one asset — [Tessl threejs-asset-pipeline skill review](https://tessl.io/registry/skills/github/CloudAI-X/threejs-skills/threejs-asset-pipeline/review)

### Inferences
- For 512–1024 px textures on tablets: if the art is stylized with flat colors, ETC1S for base color and emissive keeps files tiny with acceptable quality. Use UASTC (+RDO, +zstd) for normal and ORM maps. At 1024², a UASTC texture transcoded to ASTC or ETC2 occurs about 1 byte/px (~1.3 MB with mips) in VRAM versus ~5.3 MB for RGBA8. These numbers are my arithmetic, not measured.
- The setup is `new KTX2Loader().setTranscoderPath('/basis/').detectSupport(renderer)`. Copy `node_modules/three/examples/jsm/libs/basis/` to `public/basis/` and keep it version-matched to three. The same applies to `libs/draco/` if Draco is used.

### Gaps
- I could not retrieve the KTX2Loader doc page itself (the docs SPA returned only the navigation). The loader setup above comes from three.js examples conventions and is not quoted from the docs.
- I found no primary source on which formats iPadOS Safari and Android Chrome tablets transcode to (ASTC or ETC2) in late 2026, and no ETC1S vs UASTC tests at 512–1024 px on tablets.

## Validation (Khronos glTF-Validator, gltf-report, three.js editor, Node checks)

### Takeaway
The Khronos glTF-Validator (Apache-2.0) is the reference validator, usable in Node through the `gltf-validator` npm package and wrapped by `gltf-transform validate`. Its npm build has not been released since 2024-10 (2.0.0-dev.3.10). That makes it a schema/spec gate, combined with a custom `inspect()` budget gate. Very new extensions may be reported as unknown.

### Cited Findings
- npm `gltf-validator` 2.0.0-dev.3.10, Apache-2.0, published 2024-10-22. The repo's last commit was 2026-11-24 — [npm](https://registry.npmjs.org/gltf-validator/latest), [GitHub](https://github.com/KhronosGroup/glTF-Validator)
- `gltf-transform validate` runs it, with `--limit` (1e7) and `--ignore <codes>` — [validate.ts](https://raw.githubusercontent.com/donmccurdy/glTF-Transform/main/packages/cli/src/validate.ts)
- The 3D Asset Processing MCP server exposes analyze_model, validate_model, gltf-pipeline-executor and gltf-transform-executor tools. This is a third-party listing I did not audit — [glama listing](https://glama.ai/mcp/servers/@GeoLibra/3d-asset-processing-mcp/tree)

### Inferences
- In CI: (1) run the validator with zero errors required (warnings allowed via `--ignore`), (2) run `inspect()` budgets, (3) load a headless three.js smoke test, optional.
- Because the validator release is old, KHR_meshopt_compression or newer KHR material extensions may be flagged as unsupported. Validate the pre-compression GLB as well as the final file.

### Gaps
- I did not check gltf-report (donmccurdy's web viewer) or the three.js editor for current features. Both are interactive tools, not CI tools.
- I did not verify whether the validator's current main branch recognizes KHR_meshopt_compression.

## three.js / react-three-fiber loading (GLTFLoader, DRACOLoader, KTX2Loader, MeshoptDecoder, gltfjsx, Next.js 14)

### Takeaway
three.js r188 GLTFLoader natively handles Draco (via DRACOLoader), EXT and KHR meshopt (via MeshoptDecoder), KTX2 (via KTX2Loader), WebP and AVIF, and EXT_mesh_gpu_instancing. drei's `useGLTF` enables Draco (gstatic CDN 1.5.5 by default) and Meshopt by default, but KTX2 must be attached through the `extendLoader` callback. gltfjsx (MIT) still works but has not been updated since Nov 2024.

### Cited Findings
- The GLTFLoader extension list includes KHR_draco_mesh_compression, KHR_texture_basisu, EXT_texture_webp, EXT_texture_avif, EXT_meshopt_compression, KHR_meshopt_compression and EXT_mesh_gpu_instancing — [GLTFLoader.js (dev)](https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/jsm/loaders/GLTFLoader.js)
- drei `useGLTF`: `extensions(useDraco = true, useMeshopt = true, extendLoader?)`, with default `decoderPath = 'https://www.gstatic.com/draco/versioned/decoders/1.5.5/'`. A string passed as `useDraco` overrides the path, and meshopt is wired through `loader.setMeshoptDecoder(...)` — [drei Gltf.tsx](https://raw.githubusercontent.com/pmndrs/drei/master/src/core/Gltf.tsx)
- gltfjsx flags: `--types`, `--keepnames`, `--instance`/`--instanceall`, `--transform` (glTF-Transform: draco, resize to 1024, webp, dedup, instance, prune; "can reduce the size of an asset by 70%-90%"), `--resolution`, `--format`, `--simplify`, `--draco` (local binary path). `--instance` creates instances usable with drei `<Merged>` — [gltfjsx readme](https://raw.githubusercontent.com/pmndrs/gltfjsx/master/readme.md)
- gltfjsx is MIT, at 6.5.3, with its last commit on 2024-11-04 — [npm](https://registry.npmjs.org/gltfjsx/latest), [GitHub](https://github.com/pmndrs/gltfjsx)
- @react-three/fiber 9.8.2 and drei 10.7.9 are MIT and were released in Dec 2026 — [npm fiber](https://registry.npmjs.org/@react-three/fiber/latest), [npm drei](https://registry.npmjs.org/@react-three/drei/latest)

### Inferences
- gltfjsx `--transform` defaults (Draco + WebP + 1024) conflict with a meshopt + KTX2 pipeline. Use gltfjsx only for JSX generation (no `--transform`) on the already-optimized GLB, or skip it and use `useGLTF` plus node lookup.
- Self-host the decoders (Draco, Basis transcoder) in `public/` rather than using the gstatic CDN, to control versions and avoid an external dependency on tablets.
- Next.js 14 (App Router): put the Canvas in a `'use client'` component and load it with `next/dynamic(() => import(...), { ssr: false })`, since WebGL, `window` and wasm decoders are browser-only. Also confirm that fiber 9.x requires React 19, which would conflict with the Next 14 / React 18 stack (fiber 8.x pairs with React 18).

### Gaps
- I did not fetch the Next.js docs or the R3F React-version compatibility table. Verify the React 18/19 requirement of fiber 9 against the official R3F docs before choosing a version.
- I did not confirm KTX2Loader/WebGPU renderer differences in r188.

## Performance measurement (renderer.info, stats.js / stats-gl / r3f-perf, Spector.js, DevTools; hitting ≤100 draw calls and ≤150k triangles)

### Takeaway
`renderer.info.render.{calls, triangles, points, lines}` and `renderer.info.memory.{geometries, textures}` are the in-engine counters. With instancing, triangles are counted as `instanceCount × count/3`, so the 150k budget includes instances. r3f-perf (MIT, last released Nov 2024) and stats-gl (MIT, maintained in 2026) provide HUDs. Spector.js (MIT) captures a frame for draw-call inspection. Instancing, mesh joining and material palettes (glTF-Transform `instance`, `join`, `palette`; gltfpack `-mi`) are the main tools for reaching ≤100 draw calls.

### Cited Findings
- WebGLInfo tracks `memory: { geometries, textures }` and `render: { frame, calls, triangles, points, lines }`. Each draw does `render.calls++`, and triangles add `instanceCount * (count / 3)`. The counters reset per frame (autoReset) — [WebGLInfo.js](https://raw.githubusercontent.com/mrdoob/three.js/dev/src/renderers/webgl/WebGLInfo.js)
- r3f-perf options include `overClock` (lifts the monitor refresh cap on FPS), `deepAnalyze` (program details), `minimal`, and `matrixUpdate` (counts matrixWorld updates per frame) — [r3f-perf README](https://raw.githubusercontent.com/utsuboco/r3f-perf/main/README.md)
- Package versions: r3f-perf 7.2.3 (2024-11), stats-gl 4.2.3 (2026-07), spectorjs 0.9.33 (2026-09), stats.js 0.17.0 (2022). All MIT — npm registry ([r3f-perf](https://registry.npmjs.org/r3f-perf/latest), [stats-gl](https://registry.npmjs.org/stats-gl/latest), [spectorjs](https://registry.npmjs.org/spectorjs/latest), [stats.js](https://registry.npmjs.org/stats.js/latest))
- glTF-Transform `optimize` runs instance (min 5 repeats), join, flatten and palette (min 5) by default. These reduce draw calls — [cli.ts](https://raw.githubusercontent.com/donmccurdy/glTF-Transform/main/packages/cli/src/cli.ts), [instance.ts](https://raw.githubusercontent.com/donmccurdy/glTF-Transform/main/packages/functions/src/instance.ts)
- gltfpack merges meshes and has `-mi` for EXT_mesh_gpu_instancing. Blender can export EXT_mesh_gpu_instancing with `export_gpu_instances` — [gltfpack README](https://github.com/zeux/meshoptimizer/blob/master/gltf/README.md), [__init__.py](https://raw.githubusercontent.com/KhronosGroup/glTF-Blender-IO/main/addons/io_scene_gltf2/__init__.py)
- drei `<Merged>` together with gltfjsx `--instance` lets R3F instance repeated meshes — [gltfjsx readme](https://raw.githubusercontent.com/pmndrs/gltfjsx/master/readme.md)

### Inferences
- How to measure reliably:
  - Read `renderer.info` after `render()` (or set `info.autoReset=false` and reset manually when using multiple passes) and log per-scene maxima in a dev overlay.
  - Measure frame time as rolling percentiles (p50/p95) of `requestAnimationFrame` deltas over 10–30 s on the real tablet, after warm-up (shader compilation, texture upload).
  - Use stats-gl or r3f-perf for GPU timing where the browser exposes timer queries, Spector.js for per-draw inspection, and remote DevTools (Chrome `chrome://inspect` for Android, Safari Web Inspector for iPad) Performance recordings.
  - Don't trust desktop numbers.
- Budget enforcement has two layers: offline (`inspect()` triangles ≤150k per scene composition, texture resolution ≤1024, material count) and runtime (dev assert on `info.render.calls ≤ 100` and `triangles ≤ 150000`).

### Gaps
- I found no primary three.js doc that prescribes a frame-time measurement method. The method above is standard practice, not a cited source.
- I did not verify whether iPadOS Safari exposes `EXT_disjoint_timer_query_webgl2` in 2026, which determines whether GPU timers in stats-gl or r3f-perf work there.
- I did not check `renderer.info` semantics for WebGPURenderer.

## Claude/agent skills or MCP for glTF/three.js optimization

### Takeaway
Several third-party Claude skills and MCP servers exist. They wrap gltf-transform, gltf-pipeline or Blender, but none are official from Khronos, three.js or Anthropic, and I did not audit them. A plain project script (Blender headless export → glTF-Transform API → validator → inspect gate) is simpler and more trustworthy.

### Cited Findings
- `rawwerks/gltf-transform` skill (wraps the gltf-transform CLI: Draco, meshopt, WebP, inspect, merge) — [Smithery](https://smithery.ai/skills/rawwerks/gltf-transform)
- CloudAI-X `threejs-asset-pipeline` skill (inspect, validate, optimize, Draco, meshopt, KTX2, WebP/AVIF, loader setup). A review noted generic boilerplate — [Tessl](https://tessl.io/registry/skills/github/CloudAI-X/threejs-skills/threejs-asset-pipeline/review)
- openaec-foundation `threejs-agents-model-optimizer` skill. It warns never to mix gltfpack meshopt output with gltf-transform Draco — [skills.sh](https://skills.sh/openaec-foundation/three.js-claude-skill-package/threejs-agents-model-optimizer)
- glb-web-optimizer skill (gltf-transform + sharp, R3F snippets, no KTX2) — [agensi](https://www.agensi.io/skills/glb-web-optimizer)
- 3D Asset Processing MCP (analyze_model, validate_model, gltf-pipeline-executor, gltf-transform-executor) — [glama](https://glama.ai/mcp/servers/@GeoLibra/3d-asset-processing-mcp/tree), [mcp.so](https://mcp.so/servers/3d-asset-processing-mcp)
- `vladmdgolam/agent-skills` blender-mcp skill. It advises a headless CLI for glTF export because of MCP timeouts — [claudeskills.info](https://claudeskills.info/skills/vladmdgolam/agent-skills/blender-mcp/)

### Inferences
- **Recommended pipeline** (synthesis of the above):
  1. **Blender export:** `blender -b x.blend --python export.py` → GLB with `export_apply`, `export_force_sampling`, `export_optimize_animation_size`, `export_animation_mode='ACTIONS'` (or NLA_TRACKS), and no Draco or Meshopt.
  2. **Optimization:** a glTF-Transform Node script runs dedup → prune → weld → instance → palette → join → flatten → simplify (only for meshes over budget) → resize (1024/512) → `etc1s` for color/UI maps and `uastc` for normal/ORM maps (KTX-Software ≥ 4.4.0 on PATH) → meshopt (EXT_) → final GLB. gltfpack (`-cc -tc -mi -kn`) is the faster single-binary alternative.
  3. **Validation:** `gltf-validator` with 0 errors required.
  4. **Budget enforcement:** an `inspect()` gate on triangles, texture resolution, gpuSize and material/draw-proxy counts.
  5. **three.js loading:** GLTFLoader with self-hosted KTX2Loader transcoder + MeshoptDecoder (+ DRACOLoader only if needed). In R3F, use `useGLTF` with `extendLoader` to attach KTX2, inside a client-only dynamic component.
  6. **Performance measurement:** a dev overlay reading `renderer.info`, plus stats-gl or r3f-perf and rAF p95 frame time on the real tablet, with remote DevTools and Spector for drill-down.
- Third-party skill or MCP packages need a code and license review before use. They add little beyond the official CLIs.

### Gaps
- I did not verify the licenses or maintenance of the listed skills and MCP servers. The listings are aggregator pages, not primary repos.
