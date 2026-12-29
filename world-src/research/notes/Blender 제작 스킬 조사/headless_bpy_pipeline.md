# Headless, reproducible Blender Python (bpy) asset pipeline on Windows (late 2026)

> Research date: 2026-12-25. docs.blender.org manual and API pages returned HTTP 403 to the fetch tool in this session, so several API-level statements are labelled **[training knowledge, not re-fetched]** and belong in Gaps until someone checks them against the pinned version's docs. Statements marked with a version apply to that version only.

## 1. Which Blender version to pin, and the bpy API changes that matter

### Takeaway
Pin **Blender 5.2 LTS** (released 2026-07-14, supported until July 2028). Its latest point release on PyPI is bpy 5.2.6 (2026-12-15), and it embeds CPython 3.13. 5.3 (2026-11-10) is the current stable release but is not LTS. 4.5 LTS is still supported until July 2027, but moving to it means taking on the 5.0 API break later. Scripts written against 4.x need porting for the 5.0 changes listed below.

### Cited Findings
- Release table from the official developer-docs index: 5.3 is the "current stable release - November 10, 2026" (not LTS). 5.2 LTS: "July 14, 2026, supported until July 2028". 5.1: March 17, 2026. 5.0: November 18, 2025. 4.5 LTS: "July 15, 2025, supported until July 2027". 4.2 LTS: "July 16, 2024, supported until July 2026", which is now out of support. — [Blender release notes index](https://projects.blender.org/blender/blender-developer-docs/raw/branch/main/docs/release_notes/index.md)
- LTS releases receive no new features or workflow changes during their support window. — [endoflife.date/blender](https://endoflife.date/blender); [blender.org LTS 4.5](https://blender.org/download/lts/4-5/)
- bpy 5.2.6 requires Python ==3.13.*. It ships wheels `bpy-5.2.6-cp313-cp313-win_amd64.whl`, win_arm64, manylinux_2_28_x86_64 and macosx_11_0_arm64, released 2026-12-15. — [PyPI bpy 5.2.6](https://pypi.org/project/bpy/5.2.6/)
- bpy 5.3.1 (2026-12-08) is also cp313. "Each Blender release supports one Python version, and the package is only compatible with that version." Versions outside the current LTS window are removed from PyPI and are served from download.blender.org/pypi/bpy/ via `--extra-index-url`. — [PyPI bpy](https://pypi.org/project/bpy/)
- The bpy 5.0.0 wheels were cp311, so the Python ABI changed during the 5.x series. — [PyPI bpy 5.0.0](https://pypi.org/project/bpy/5.0.0/)
- **5.0 breaking changes relevant to this pipeline** — [Blender 5.0 Python API notes](https://projects.blender.org/blender/blender-developer-docs/raw/branch/main/docs/release_notes/5.0/python_api.md):
  - The EEVEE engine id changed from `BLENDER_EEVEE_NEXT` (4.2–4.5) to `BLENDER_EEVEE` (5.0+).
  - `scene.node_tree` was removed in favour of `scene.compositing_node_group`. `scene.use_nodes`, `material.use_nodes` and `world.use_nodes` are deprecated: they always return True, and they will be removed in 6.0.
  - `ImageFormatSettings.media_type` must be set before `file_format`.
  - Many render passes were renamed (`DiffCol` to "Diffuse Color", `IndexMA` to "Material Index", `Z` to "Depth").
  - The File Output node replaced `file_slots`/`base_path` with `directory`, `file_name` and `file_output_items`. The Compositor "RGBA" output socket was renamed "Color".
  - Properties defined with `bpy.props` are no longer reachable through dict access. For example, `scene['cycles']` no longer works; use `property_unset()`.
  - BGL and `Image.bindcode` were removed.
  - The background render log format changed, which breaks log parsers.
  - `mathutils.Vector` is now float32 in its buffer protocol.
  - A "Working Space" colour-management option was added, so scene linear is no longer necessarily Linear Rec.709.
  - `Context.temp_override(...)` gained `logging_set(True)` for debugging context access.
  - The legacy Action API was removed (fcurves now live on the channelbag).
- The official change log for each version is at [docs.blender.org/api/current/change_log.html](https://docs.blender.org/api/current/change_log.html), with a 4.5→5.0 section.
- 5.1 and 5.2 have their own Python API notes: [5.1](https://developer.blender.org/docs/release_notes/5.1/python_api/), [5.2](https://developer.blender.org/docs/release_notes/5.2/python_api/). Both returned 403 to the fetch tool, so their contents were not read.

### Inferences
- Pin one exact build, for example `blender-5.2.x-windows-x64.zip`, as a **portable zip** and not the MSI or Store build. Record the version string from `bpy.app.version_string` and `bpy.app.build_hash` in every ledger row, and make the script refuse to run on any other build.
- Write version guards for the identifiers known to differ: `BLENDER_EEVEE` vs `BLENDER_EEVEE_NEXT`, `compositing_node_group` vs `node_tree`, and `media_type`.

### Gaps
- I could not read the 5.1 and 5.2 Python API notes (403), so any 5.1/5.2-specific breaking changes are unverified.

## 2. Running headless: background-mode pitfalls, factory startup, add-ons, Python packages, bpy as a pip module

### Takeaway
Run with `blender.exe --background --factory-startup --python-exit-code 1 --python run.py -- <command> <args>`. Use the low-level data API (`bpy.data`, `bmesh`, `obj.modifiers`, `depsgraph`) instead of `bpy.ops` wherever you can. Where an operator is unavoidable (bake, Smart UV Project, modifier apply), wrap it in `bpy.context.temp_override(...)`. Install third-party packages into a pipeline-local directory, not into Blender's own site-packages. The bpy wheel is a valid alternative, but it pins you to CPython 3.13 and adds a dependency of about 356 MB.

### Cited Findings
- Blender's bundled Python has no separate interpreter. Running pip outside Blender's path setup can install duplicates of modules Blender already ships, which causes clashes. — [py-pip project](https://github.com/hannesdelbeke/py-pip)
- `pip install --user` goes to the system user site-packages, not Blender's. A developer task proposed setting PYTHONUSERBASE under Blender's config. In some setups `sys.executable` pointed to the Blender binary rather than a Python interpreter. — [Blender task T71420](https://developer.blender.org/T71420)
- `ensurepip` broke in 2.81 builds. — [issue #71856](https://projects.blender.org/blender/blender/issues/71856)
- Python's documentation recommends running `ensurepip` in a subprocess to avoid side effects on `sys.path` and `os.environ`. — [ensurepip 3.13 docs](https://docs.python.org/3.13/library/ensurepip.html)
- bpy on PyPI is "Blender as a Python module" for pipelines, web services and research. It is tied to one CPython version (3.13 for 5.2/5.3). Its system requirements match Blender's. The win_amd64 wheel for 5.3.1 is 356.3 MB. — [PyPI bpy](https://pypi.org/project/bpy/)
- BlenderProc runs user scripts "inside the blender python environment" through `blenderproc run`. It provides `blenderproc pip install <pkg>` to install packages into Blender's Python, which is the pattern to copy. — [BlenderProc README](https://github.com/DLR-RM/BlenderProc)
- In 5.0, logging uses `--log-level` / `--log "context"`. — [5.0 Python API notes](https://projects.blender.org/blender/blender-developer-docs/raw/branch/main/docs/release_notes/5.0/python_api.md)

### Inferences
- The following flag behaviour is **[training knowledge, not re-fetched; manual page returned 403](https://docs.blender.org/manual/en/latest/advanced/command_line/arguments.html)**:
  - `-b/--background` runs without a UI.
  - `--factory-startup` skips `userpref.blend` and `startup.blend`, so user add-ons and preferences do not load.
  - `--python-exit-code N` returns N when the script raises. Without it, `blender -b` returns 0 even if the script fails, which breaks CI.
  - Everything after `--` is ignored by Blender. Read it with `sys.argv[sys.argv.index("--")+1:]` and parse it with argparse.
  - `--addons a,b` enables named add-ons.
  - `--python-use-system-env` lets PYTHONPATH and similar variables through; Blender isolates them by default.
  - `-t/--threads N` fixes the CPU thread count.
  - `--cycles-device CPU|CUDA|OPTIX` (placed after `--`) selects the Cycles device in recent versions.
  - The environment variables `BLENDER_USER_CONFIG`, `BLENDER_USER_SCRIPTS` and `BLENDER_SYSTEM_SCRIPTS` redirect config and script paths.
- **Recommended reproducibility setup:** use the portable zip, `--factory-startup`, and an empty `BLENDER_USER_CONFIG` directory inside the repo. Put `--python-exit-code 1` on every call. Add vendored pure-Python dependencies through `sys.path.insert(0, "<repo>/vendor")` at the top of `run.py`. Do not pip-install into `<blender>/5.2/python/lib/site-packages`.
- In background mode there are no windows, areas or regions, so operators that check for `VIEW_3D` fail their poll.
  - Bake, `object.modifier_apply`, `uv.smart_project` and `object.select_all` need only the object, selection and active-object context. Supply it with `with bpy.context.temp_override(active_object=o, selected_objects=[o], object=o): ...`.
  - Edit-mode UV operators also need `edit_object` and `bpy.ops.object.mode_set(mode='EDIT')`.
  - **[training knowledge]** The older dict-override form (`bpy.ops.x(ctx_dict)`) was removed in 4.0. Only `temp_override` remains.
- **bpy wheel vs. `blender.exe -b`:**
  - The wheel lets the pipeline use pytest, a normal venv and IDE debugging.
  - The wheel needs exactly CPython 3.13, adds a dependency of about 356 MB, and older versions are evicted from PyPI. Pin the version and keep a local wheel cache.
  - Running `blender.exe` from a pinned zip is simpler to reproduce and is how BlenderProc and Infinigen run in practice.

### Gaps
- I did not verify that `--cycles-device` is accepted in 5.2.
- I found no official Blender page that recommends one method for installing pip packages into a 5.x build.

## 3. Determinism: Cycles seeds, EEVEE headless on Windows, CPU vs GPU, colour management, hashing

### Takeaway
For bit-stable output use **Cycles on CPU** with fixed settings:
- fixed `seed`, `use_animated_seed=False`
- fixed `samples`, `use_adaptive_sampling=False` or a fixed threshold
- denoiser off, or the CPU OpenImageDenoise denoiser
- fixed thread count

Use GPU (OptiX/CUDA) only for preview, because CPU and GPU output is not guaranteed to match. On a logged-in Windows 11 desktop with an NVIDIA driver, EEVEE generally works with `-b`. The official manual says headless rendering is not supported on headless Windows, for example a service or a session with no display, so treat Cycles as the safe path. For colour-managed game textures and cards, use View Transform **Standard** rather than AgX or Filmic, and store image hashes in the ledger with an image-diff tolerance rather than relying on byte equality alone.

### Cited Findings
- The EEVEE limitations page states that headless rendering is not supported on headless Windows systems. EEVEE is OpenGL-based and needs a GPU context, while Cycles CUDA/OptiX does not. — [EEVEE limitations (manual 5.1)](https://docs.blender.org/manual/en/5.1/render/eevee/limitations/limitations.html); [devtalk thread](https://devtalk.blender.org/t/blender-2-8-unable-to-open-a-display-by-the-rendering-on-the-background-cycles/8607)
- A scene set to Cycles can still fail headless if another scene in the file uses EEVEE. — [devtalk thread](https://devtalk.blender.org/t/blender-2-8-unable-to-open-a-display-by-the-rendering-on-the-background-cycles/8607/12)
- CPU and GPU produce different results. Known causes:
  - float precision on near-overlapping or coplanar faces — [#78432](https://projects.blender.org/blender/blender/issues/78432), [#73417](https://developer.blender.org/T73417), [T67448 shader node float precision](https://developer.blender.org/T67448)
  - volume sampling differences — [#50193](https://projects.blender.org/blender/blender/issues/50193)
  - different noise per tile with CPU+GPU and adaptive sampling — [T82717](https://developer.blender.org/T82717)
  - different results across machines — [#95895](https://projects.blender.org/blender/blender/issues/95895)
- The animated-seed option changes the seed every frame. The Noise Threshold (adaptive sampling) stops sampling early in low-noise areas; typical values are 0.1–0.001. — [Cycles sampling manual 4.4](https://docs.blender.org/manual/en/4.4/render/cycles/render_settings/sampling.html)
- One report of the noise pattern changing with the animated seed off was traced by commenters to per-frame scene changes or add-on handlers. This supports `--factory-startup`. — [T97522](https://developer.blender.org/T97522)
- AgX replaced Filmic as the default view transform in new files from 4.0. Standard applies only the display conversion. Data maps such as normal or roughness must be set to Non-Color. — [4.0 colour management notes](https://wiki.blender.org/release_notes/4.0/color_management/); [manual 4.5](https://docs.blender.org/manual/en/4.5/render/color_management.html)
- From 5.0, the "Working Space" setting can make scene linear differ from Rec.709. — [5.0 Python API notes](https://projects.blender.org/blender/blender-developer-docs/raw/branch/main/docs/release_notes/5.0/python_api.md)

### Inferences
- **Settings block to apply in `run.py`:**
  ```
  scene.render.engine = 'CYCLES'
  scene.cycles.device = 'CPU'
  scene.cycles.seed = 0
  scene.cycles.use_animated_seed = False
  scene.cycles.samples = 64
  scene.cycles.use_adaptive_sampling = False
  scene.cycles.use_denoising = False   # or OIDN on CPU
  scene.render.threads_mode = 'FIXED'
  scene.render.threads = N
  scene.view_settings.view_transform = 'Standard'
  scene.view_settings.look = 'None'
  scene.view_settings.exposure = 0
  scene.view_settings.gamma = 1
  scene.display_settings.display_device = 'sRGB'
  scene.sequencer_colorspace_settings.name = 'sRGB'
  ```
  The working space should stay at the default Linear Rec.709 (5.0+).
- Baked albedo should be saved as an sRGB PNG. Baked AO and other data maps should be saved as Non-Color.
- Bit-exact multithreaded CPU Cycles is likely but not proven. Hash the PNG for change detection, and use a perceptual diff (for example max abs channel diff ≤ 1/255, or SSIM) for "same result" gates.
- Cycles' internal float accumulation order may vary with thread scheduling. This is an inference that I could not source.
- Choose EEVEE for speed only if the job always runs in an interactive, logged-in session. A Windows Task Scheduler job set to "run whether user is logged on or not" runs in session 0 without a desktop and is likely to hit the headless limitation. That is an inference from the manual's statement.
- If EEVEE is used, remember the engine id changed in 5.0 (`BLENDER_EEVEE`).

### Gaps
- I found no official statement that Cycles CPU output is bit-identical across runs on the same machine.
- I found no Windows-specific EEVEE headless workaround.
- I did not read the 5.x Cycles sampling manual (403).

## 4. Texture baking via script: Cycles bake, UV unwrapping, single-atlas baking, paper grain and AO

### Takeaway
The baking API is still the Cycles-only `bpy.ops.object.bake(type=...)` operator. It needs an **active Image Texture node holding the target image in every material slot** of the object, and it works in background mode. Join the parts into one object, or use selected-to-active, so that one 512 px image serves as the atlas. Unwrap with Smart UV Project or Lightmap Pack, bake EMIT or DIFFUSE (colour pass only) for albedo with grain baked in, bake AO separately, then multiply or save.

### Cited Findings
- Operator signature as reported by a Blender developer: `bake(type='COMBINED', pass_filter={}, filepath='', width=512, height=512, margin=16, margin_type='EXTEND', use_selected_to_active=False, ...)`. Many settings are read from the scene's bake properties (`scene.render.bake`). — [T48693](https://developer.blender.org/T48693)
- The error "No active image" occurs when no active image node exists. With multiple materials, each material needs an image node. Setting `save_mode='EXTERNAL'` is effectively forced to internal, so save with `image.save()` or `save_render()` afterwards. — [#57143](https://projects.blender.org/blender/blender/issues/57143); [T86608](https://developer.blender.org/T86608); [#51501](https://projects.blender.org/blender/blender/issues/51501)
- Selecting image nodes through a script can break baking. Set `nodes.active = img_node` explicitly. — [T60215](https://developer.blender.org/T60215)
- Black bakes are a known pitfall. — [#46550](https://projects.blender.org/blender/blender/issues/46550)
- The Baker Node add-on bakes in the background (3.3+). Its pattern is: create a temporary Image Texture node, select it and make it active, bake, then remove the node. — [Baker Node add-on](https://blenderartists.org/t/baker-node-add-on/1485711)
- BakeSettings API (margin, margin_type, cage, normal space, pass filters). — [BakeSettings dev API](https://docs.blender.org/api/dev/bpy.types.BakeSettings.html)

### Inferences
- **Recipe (5.2) [API names from training knowledge]:**
  1. Join the part objects with `bpy.ops.object.join` under `temp_override`, or bmesh-merge them.
  2. Unwrap in edit mode with `bpy.ops.uv.smart_project(angle_limit=66°, island_margin=0.02)`, or use `bpy.ops.uv.lightmap_pack(PREF_CONTEXT='ALL_FACES', PREF_MARGIN_DIV=...)` for an even texel density. Smart Project works better on low-poly boxes and cones because it keeps faces connected.
  3. Create the image with `bpy.data.images.new("atlas", 512, 512, alpha=False)` and set its colorspace to sRGB.
  4. In every material, add an `ShaderNodeTexImage` with the image, unconnected, and set `nodes.active` to it.
  5. Bake the colour:
     - With `type='DIFFUSE'` and `pass_filter={'COLOR'}`, procedural paper grain (Noise or Voronoi driving Base Color) bakes without lighting.
     - Alternatively, wire the colour through an Emission shader and use `type='EMIT'` for a pure colour transfer.
  6. Bake fold shading with `type='AO'` at 64–128 samples, or use a Bevel/AO shader node in an EMIT pass. Composite AO into albedo with numpy (`image.pixels.foreach_get`) so the game receives a single 512 texture.
  7. Set `scene.render.bake.margin = 4–8` px. A margin of 16 bleeds across islands at 512.
  8. Save with `image.filepath_raw = ...`, `image.file_format = 'PNG'`, `image.save()`.
- Bakes run on Cycles. Set `scene.cycles.device` to CPU for deterministic output.

### Gaps
- I did not verify the exact `smart_project` and `lightmap_pack` parameter names for 5.2 (API docs returned 403).
- I found no source on bake API changes in 5.0–5.3 (the 5.0 notes do not mention baking).

## 5. Procedural modeling: bmesh / geometry nodes from Python, bevel, solidify, apply, triangle count, decimate

### Takeaway
Build the primitives (plate, box, cylinder, cone, folded strip) with **bmesh**, because it is deterministic and needs no operator context. Add Solidify for paper thickness, then Bevel (`segments=1–2`, `limit_method='ANGLE'`) for the crisp papercraft edge. Optionally add Decimate. Evaluate through the depsgraph and write a new mesh (`obj.evaluated_get(dg).to_mesh()` / `bpy.data.meshes.new_from_object`) instead of using `modifier_apply`. Count triangles from `mesh.loop_triangles`.

### Cited Findings
- Infinigen includes `infinigen/nodes/node_transpiler/dev_script.py`, which converts artist-made node trees into Python code. This is a reusable pattern for authoring geometry-node or shader recipes once and generating them from code. — [Infinigen repo](https://github.com/princeton-vl/infinigen)

### Inferences
- **[training knowledge]** `bmesh.ops.create_cube`, `create_cone` (use `radius1/radius2`; a cone has `radius2=0`), `create_circle`, `extrude_face_region` and `bevel` exist in the 4.x/5.x API.
  - Folded strips: build a subdivided grid and rotate vertex rows about the fold lines, or use `bmesh.ops.bisect_plane` plus a rotate.
  - Felt blobs: start from a low-subdivision icosphere and apply seeded noise displacement with `random.Random(seed)` or `mathutils.noise` with a fixed seed.
  - Thread curves: create a `bpy.data.curves` object with `bevel_depth` and a low `resolution_u`, then convert it to a mesh.
- Modifier stack via the data API: `obj.modifiers.new("solid", 'SOLIDIFY')` with `thickness` and `offset`, then `'BEVEL'` with `width`, `segments` and `limit_method='ANGLE'`, then `'DECIMATE'` with `ratio`, or `'COLLAPSE'`/`'PLANAR'` for low-poly. Apply the stack by creating a new mesh from the evaluated object, so no context override is needed.
- Triangle count: `m.calc_loop_triangles(); len(m.loop_triangles)`. Assert a per-spec budget and record the count in the ledger.
- Keep Python's `random` seeded from a hash of the JSON spec so that geometry is reproducible. `mathutils.noise.seed_set(seed)` sets the seed for noise functions.

### Gaps
- No primary-source documentation was fetched for bmesh, modifier or decimate parameters (403). Check them in the API docs for the pinned version.

## 6. Transparent renders, automatic camera framing, and 2.5D layered renders

### Takeaway
Set `scene.render.film_transparent = True` and output PNG RGBA. Frame an orthographic camera from the world-space bounding box: `ortho_scale` equals the maximum projected extent times a padding factor. For parallax layers, render each layer as its own view layer or its own render pass with the other layers hidden. Use holdout, or "indirect only" plus a shadow catcher, when contact shadows must carry over. Cryptomatte or Object Index gives per-object masks in a single render.

### Cited Findings
- BlenderProc sets, samples or loads camera poses. It renders RGB, depth, normal and segmentation outputs, which shows that per-object masks and camera sampling work headless. — [BlenderProc README](https://github.com/DLR-RM/BlenderProc)
- In 5.0, render passes were renamed ("Depth", "Material Index"). The File Output node API changed to `directory`/`file_name`/`file_output_items`. The compositor tree is `scene.compositing_node_group`. — [5.0 Python API notes](https://projects.blender.org/blender/blender-developer-docs/raw/branch/main/docs/release_notes/5.0/python_api.md)

### Inferences
- **Framing (orthographic):**
  1. Transform the 8 `obj.bound_box` corners by `matrix_world`, then by the inverse of the camera's `matrix_world`.
  2. Take the x/y extents and set `cam.data.ortho_scale = max(w, h * aspect) * 1.1`.
  3. Centre the camera on the bounding-box centre.
  - For perspective framing, `camera.camera_fit_coords(depsgraph, coords)` returns a location that fits the points. [training knowledge]
- Use four fixed angles, such as azimuth 0/90/180/270 at a fixed elevation, or the game's fixed 3/4 view. Generate the camera matrices from constants in the spec, not from viewport state.
- **Word cards:** use a text object (`bpy.data.curves.new(type='FONT')`) or a plane with the card texture, `film_transparent`, and the Standard view transform. If Korean text is needed, bundle an open-licensed font file and load it with `bpy.data.fonts.load`.
- **Layers:** one view layer per depth layer, with collection exclude or holdout. Render RGBA plus a depth pass, then composite in the engine. Alternatively, render each object alone and record its depth order in the ledger. A shadow catcher (`obj.is_shadow_catcher = True`, Cycles) keeps the ground shadow on a transparent background.

### Gaps
- I did not fetch the Cryptomatte, shadow catcher or `film_transparent` manual pages (403).

## 7. Testing, CI, logging and ledgers

### Takeaway
Run pytest either inside `blender.exe -b --python-exit-code 1 --python tests/run_pytest.py`, which calls `pytest.main()` with pytest vendored, or in a CPython 3.13 venv with the pinned `bpy==5.2.x` wheel. Write one JSON-lines ledger row per asset. Gate CI on tri budget, texture size, non-empty alpha and image diff against goldens, and log the Blender build hash.

### Cited Findings
- BlenderProc's debug workflow installs extra packages into Blender's Python with `blenderproc pip install debugpy`. This is a model for installing pytest and debug tooling. — [BlenderProc README](https://github.com/DLR-RM/BlenderProc)
- The bpy wheel lets Blender run inside a standard Python process, which is what pytest needs. — [PyPI bpy](https://pypi.org/project/bpy/)
- 5.0 changed the background render log format, so anything parsing the logs must be pinned to a version. — [5.0 Python API notes](https://projects.blender.org/blender/blender-developer-docs/raw/branch/main/docs/release_notes/5.0/python_api.md)

### Inferences
- **Ledger fields:**
  - spec id
  - spec sha256 (canonical JSON)
  - `bpy.app.version_string` / `build_hash`
  - engine, device, samples, seed
  - tri count per object and in total
  - texture W×H
  - PNG and GLB file sizes and sha256
  - render sha256 for each of the 4 angles
  - bounding-box dimensions
  - wall time
- Use `--python-exit-code 1` plus explicit `sys.exit(code)` so that Windows CI (GitHub Actions windows-latest or a local runner) sees failures.
- Run CI on CPU because GitHub-hosted runners have no NVIDIA GPU. That matches the deterministic CPU path anyway.
- Do not parse Blender stdout. Write the ledger from Python.

### Gaps
- I found no official Blender guidance on running pytest inside Blender.

## 8. Open-source projects to learn from

### Takeaway
**BlenderProc** (GPL-3.0, v2.8.0) and **Infinigen** (BSD-3-Clause) are the two leading headless procedural bpy frameworks.
- BlenderProc: study its CLI wrapper (it manages its own Blender install and pip), its camera sampling and its segmentation outputs. Because it is GPL-3.0, copying its code brings GPL obligations, so reuse the ideas rather than the code.
- Infinigen: its BSD licence permits reuse of code with attribution. Its node transpiler (node tree to Python) and seed-per-job layout are worth copying.

### Cited Findings
- BlenderProc: GPL-3.0. It is run via `blenderproc run <script>` "inside the blender python environment", and `blenderproc debug` opens the UI. It provides `blenderproc pip install`, RGB/depth/normal/segmentation output and camera pose sampling. — [BlenderProc GitHub](https://github.com/DLR-RM/BlenderProc)
- BlenderProc version 2.8.0. — [version.py](https://raw.githubusercontent.com/DLR-RM/BlenderProc/main/blenderproc/version.py)
- Infinigen: BSD-3-Clause. Its node transpiler converts Blender node trees into Python code. Outputs are organised by seed (`outputs/MYJOB/MYSEED/logs/`). — [Infinigen GitHub](https://github.com/princeton-vl/infinigen)

### Inferences
- Infinigen targets Linux-first, large-scale scene generation and is heavy for a small papercraft pipeline. Borrow its patterns: a seed passed per job, a node-to-code transpiler and per-seed output folders. Do not take it as a dependency.

### Gaps
- I did not confirm the pinned Blender versions for BlenderProc 2.8.0 and Infinigen, or their Windows support statements. Infinigen's Installation.md returned 404 at the guessed path, and the BlenderProc README does not state a version.
- I did not research other candidates, such as the Sverchok add-on or the Blender asset-library CLI tools.
