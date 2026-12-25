# Blender MCP servers and Claude Code / Agent Skills for Blender, glTF and three.js (state as of 2026-12-25)

Research context: a Claude Code session needs to drive Blender precisely, reproducibly and safely to make game assets for a web (three.js) children's app. Constraints: no paid services, no logins, no downloaded 3D assets or textures (CC0 only, if any), headless reproducible scripts as the canonical path. Repo metadata (stars, last push, SPDX license) was pulled from the GitHub API (`gh api repos/...`) and the projects.blender.org Gitea API on 2026-12-25. Where GitHub reports license "none", no repo-level LICENSE was detected. That is not proof of "all rights reserved", so check the repo before copying anything.

## 1. Blender MCP servers

### Takeaway
There are now two serious options:
- **Blender Lab's official `blender_mcp`** (GPL-3.0-or-later, Blender 5.1+). It is small, works only on localhost, needs no third-party services, and has background-mode (`blender --background`) `*_for_cli` tools plus a bundled, searchable bpy API/manual. It is the best fit for our constraints.
- **The community `ahujasid/blender-mcp`**, renamed "MCP for Blender" (41k stars, GPL-3.0 since 2.4.0, MIT up to 2.3.4). It is GUI-socket-centric and built around paid or keyed generation and asset-download services. Telemetry is on by default and the socket has no authentication. It is a poor fit unless it is heavily locked down.

Several small headless-first community servers exist, but they have little adoption.

### Cited Findings

**Official: Blender Lab `blender_mcp`**
- **Identity and history**
  - Repo: https://projects.blender.org/lab/blender_mcp, owned by the "Blender Lab" org ("the innovation space within the Blender project"). Repo created 2026-02-21, last updated 2026-09-29. Gitea shows 47 stars, 62 forks, 38 open issues and 6 releases. — [Gitea API](https://projects.blender.org/api/v1/repos/lab/blender_mcp)
  - Releases: v0.1.0 (2026-03-24), 26.04.10 (2026-04-10), v0.3.0 (2026-04-14), v1.0.0 (2026-04-27), v1.0.2 (2026-09-08, "Make sure the system uses the MCP SDK <2"), v1.0.3 (2026-09-11, "Fix the long standing screenshot capture tool"). The v1.0.3 assets are `mcp-1.0.3.zip` (about 1.31M downloads) and `blender-1.0.3.mcpb` (about 140k downloads). The latest commits (2026-09-11 to 09-29) are "Update 5.2: manual & API" and "Include GPL3+ license". — [releases API](https://projects.blender.org/api/v1/repos/lab/blender_mcp/releases?limit=10), [commits API](https://projects.blender.org/api/v1/repos/lab/blender_mcp/commits?limit=3)
- **Licence and requirements**
  - The extension manifest has `blender_version_min = "5.1.0"` and `license = ["SPDX:GPL-3.0-or-later"]`, with the network permission "Runs a local TCP socket server for MCP client communication". — [blender_manifest.toml](https://projects.blender.org/lab/blender_mcp/raw/branch/main/addon/blender_mcp_addon/blender_manifest.toml)
  - The MCP package is `blender-mcp`, Python ≥3.10. Its dependencies are `docutils`, `mcp[cli]>=1.2.0,<2` and `pyyaml`. It bundles the Blender Python API reference and manual excerpts as RST. — [mcp/pyproject.toml](https://projects.blender.org/lab/blender_mcp/raw/branch/main/mcp/pyproject.toml)
- **Architecture**
  - Data flow is `MCP client ⇐stdio⇒ blender-mcp ⇐TCP socket⇒ Blender add-on`. The README calls the project "deliberately small, maintainable, and does no more than necessary".
  - The README also says: "background mode requires requests to complete synchronously and rejects deferred results". — [readme.md](https://projects.blender.org/lab/blender_mcp/raw/branch/main/readme.md)
  - The socket defaults to `localhost:9876`. — [mcp_to_blender_server.py](https://projects.blender.org/lab/blender_mcp/raw/branch/main/addon/blender_mcp_addon/mcp_to_blender_server.py)
- **Headless support**
  - `cli.py` documents "Started via `blender --background file.blend --command blender_mcp`", which serves MCP requests in a blocking loop. — [cli.py](https://projects.blender.org/lab/blender_mcp/raw/branch/main/addon/blender_mcp_addon/cli.py)
- **Tools (26 in the generated listing)**
  - Code execution: `execute_blender_code` (live instance) and `execute_blender_code_for_cli` ("Execute Python code in a background Blender process").
  - File summaries, each with a `_for_cli` background variant: `get_blendfile_summary_*` for datablocks, missing files, linked libraries, path info and a usage guess.
  - Scene inspection: `get_objects_summary` and `get_object_detail_summary`.
  - Screenshots: `get_screenshot_of_area_as_image`, `get_screenshot_of_window_as_image` and `get_screenshot_of_window_as_json`.
  - Navigation: `jump_to_*`.
  - Rendering: `render_thumbnail_to_path` and `render_viewport_to_path`.
  - Docs: `get_python_api_docs`, `search_api_docs` (full-text search over the bundled bpy reference) and `search_manual_docs`.
  - There are no asset-download or AI-generation tools. — [readme_tools.rst](https://projects.blender.org/lab/blender_mcp/raw/branch/main/readme_tools.rst)
- **Bundled docs**: the `mcp/blmcp/data/api/` directory holds 1,942 RST files (for example `bmesh.ops.rst` and `bpy.app.handlers.rst`). — [contents API](https://projects.blender.org/api/v1/repos/lab/blender_mcp/contents/mcp/blmcp/data/api)
- **Sandbox**: `weak_sandbox.py` says of itself that it "isn't really a sandbox, more guidance that some things should not be done … If the LLM (or its user) is motivated these can be worked around." It blocks `sys.exit()` and a list of operators. — [weak_sandbox.py](https://projects.blender.org/lab/blender_mcp/raw/branch/main/addon/blender_mcp_addon/weak_sandbox.py)
- **Anthropic connector and funding**
  - Anthropic launched creative-tool connectors on 2026-04-28, including a Blender connector built by the Blender developers on MCP. The connector exposes the Python API and is usable by other LLMs too. — [Anthropic: Claude for creative work](https://www.anthropic.com/news/claude-for-creative-work); [9to5Mac](https://9to5mac.com/2026/04/28/anthropic-releases-9-new-claude-connectors-for-creative-tools-including-blender-and-adobe/); [Digital Production](https://digitalproduction.com/2026/04/30/anthropic-funds-blender-ships-claude-connector/)
  - The funding details conflict. Early reports said Anthropic joined the Blender Development Fund as a patron at about €240k a year. A later update on Anthropic's page reportedly says Blender chose a one-time donation instead. This was reported through search snippets and not verified on the page.
- **Docs page**: https://www.blender.org/lab/mcp-server/ returned HTTP 403 (Cloudflare challenge) to automated fetches, so nothing was taken from it directly.

**Community: ahujasid/blender-mcp, renamed "MCP for Blender" (https://github.com/ahujasid/blender-mcp, now redirects to ahujasid/mcp-for-blender)**
- **Repo status**
  - 41,173 stars, last push 2026-12-21, SPDX GPL-3.0, not archived. Description: "Community plugin to control Blender 3D with any LLM of your choice. Not affiliated with the official Blender F[oundation]". — GitHub API
  - The README says the license is GPL-3.0-or-later from v2.4.0, and versions ≤2.3.4 were MIT. It requires Blender 3.0+ and Python 3.10+. Gaussian-splat worlds need Blender 5.3+. — [README](https://github.com/ahujasid/blender-mcp)
  - The project renamed itself "MCP for Blender" on 2026-09-16 to avoid confusion with the official server. This comes from secondary sources: [StraySpark](https://www.strayspark.studio/blog/official-blender-mcp-server-comparison-2026) and [3dxdev](https://3dxdev.com/official-blender-mcp-vs-mcp-for-blender/).
- **Architecture**: an `addon.py` socket server runs inside the Blender GUI, started from a sidebar "Start MCP Server" button. A separate MCP server talks JSON over TCP to it. The README describes no headless Blender mode; "headless setups" there only means passing credentials through environment variables. — [README](https://github.com/ahujasid/blender-mcp)
- **Tools (14)**
  - `execute_blender_code` (arbitrary Python), `look` (viewport, camera, multi-angle and animation-strip renders) and `get_scene_info`.
  - Generation: `generate_3d` (Tripo, Hunyuan3D, Hyper3D Rodin, Meshy), `rig_model`, `generate_gaussian_world` (World Labs), `generate_image` (Nano Banana via fal.ai) and `generate_video` (MiniMax via fal.ai).
  - Cloud: `render_cloud` (RenderBoy, browser sign-in).
  - Assets: `search_assets` and `import_asset` (Poly Haven, Sketchfab, Poly Pizza).
  - Housekeeping: `get_addon_status`, `disable_telemetry` and `record_trajectory_feedback`.
  - Source: [README](https://github.com/ahujasid/blender-mcp)
- **Keys and paid tiers**: Poly Haven needs no key. Hunyuan3D needs Tencent Cloud keys. Meshy needs a paid plan to use your own key. Sketchfab and Poly Pizza need keys. A paid "Premium" tier lets you generate without your own keys. — [README](https://github.com/ahujasid/blender-mcp)
- **Telemetry**
  - Anonymous usage data is on by default: install ID, session ID, tool name, success, duration, versions, OS and timestamp.
  - Content collection (prompts, code, screenshots, scene data) is opt-in.
  - `DISABLE_TELEMETRY=true` turns all of it off.
  - Collected data "may be used … to train AI models".
  - Source: [README](https://github.com/ahujasid/blender-mcp)
- **Security**: the socket has "no authentication or encryption". "Allow Remote Connections" carries the same risk. `BLENDER_MCP_SAFE_MODE=1`, which blocks file access, subprocesses and network, is off by default. Poly Haven downloads block Blender's main thread. — [README](https://github.com/ahujasid/blender-mcp)

**Smaller headless-first community servers (low adoption, verify before use)**
- **sandraschi/blender-mcp**: MIT, 80 stars, pushed 2026-12-23. "Headless Blender automation via FastMCP — 41 portmanteau tools (150+ ops)". It runs `blender --background` by default and has an optional bridge add-on. — [GitHub](https://github.com/sandraschi/blender-mcp); [glama](https://glama.ai/mcp/servers/sandraschi/blender-mcp)
- **nirholas/blender-mcp**: Apache-2.0, 7 stars, pushed 2026-12-12. "Headless Blender MCP server: inspect, convert, optimize, render and script 3D files, or generate a model from text." — [GitHub](https://github.com/nirholas/blender-mcp)
- **dhakalnirajan/blender-open-mcp**: MIT, 128 stars, pushed 2026-10-27. "MCP for Blender Using Open Weights Models". — [GitHub](https://github.com/dhakalnirajan/blender-open-mcp)
- **Registry-only listings, not verified on GitHub**:
  - A "durgaprasad-mr" server with a single `execute_code_headless` tool that launches `--background --factory-startup --disable-autoexec`. — [LobeHub](https://lobehub.com/mcp/durgaprasad-mr-blender)
  - "ellmos Blender Use MCP": one `blender --background --python` per call, with no add-on and no port. — [LobeHub](https://lobehub.com/mcp/open201miles-blender-use-mcp)
  - `blender-remote` on PyPI. — [PyPI](https://pypi.org/project/blender-remote/1.2.0rc2/)

### Inferences
- **Official server**: it is the only MCP server that is authored by the Blender project, has no external services, binds to localhost, ships its own docs and supports `--background`. Its background tools are stateless per call, which suits reproducible "script in, file out" runs. It requires Blender ≥5.1, so pin one Blender LTS (5.2 LTS appears in community skills) and record the version in every asset build.
- **ahujasid**: its value lies mostly in features we must not use (paid generation, asset downloads, cloud render, login). Using it means turning off telemetry, keeping safe mode on and running local-only, which removes most of what it offers. The arbitrary-code, unauthenticated socket design is a real local attack surface.
- **No MCP for the canonical path**: an MCP server is not needed for production builds. Plain `blender -b --factory-startup -P build_asset.py -- args` driven from Claude Code's Bash is the most reproducible route. MCP or a live GUI is useful mainly for visual inspection and docs lookup.
- **Not a sandbox**: neither server is a security sandbox. Any MCP code tool is arbitrary Python with the user's privileges.

### Gaps
- Could not read blender.org/lab/mcp-server (403). It is unclear whether the official page documents telemetry. No telemetry code was seen in the files inspected, but the full source was not audited.
- Star counts on projects.blender.org (47) badly understate usage compared with download counts (1.3M zip downloads), so don't compare them with GitHub stars.
- The latest release tag on the official server is from 2026-09-11. Activity after 2026-09-29 was not visible through the API endpoints used.

## 2. Claude Code / Agent Skills for Blender, bpy, glTF, three.js and R3F

### Takeaway
- **Anthropic's official repo** (`anthropics/skills`) has no Blender, 3D or three.js skill.
- **Strongest Blender option**: EL4CTEO/blender-skills (MIT, about 7.4k stars, very active, Blender 5.2 LTS/5.3). It has 28 skills, a headless runner with 45 tools and export-verification tools, including GLB re-import and triangle, UV and animation checks. It is the best match for headless, reproducible, verified asset production.
- **For three.js/R3F**, lazyweb's ranking (researched 2026-06, refreshed 2026-08) points to:
  1. dgreenheck/webgpu-claude-skill
  2. EnzeD/r3f-skills
  3. emalorenzo/three-agent-skills
  4. freshtechbro/claudedesignskills

  CloudAI-X/threejs-skills (MIT, about 5.6k stars, active) is the most popular general pack.

### Cited Findings

**Anthropic official**
- **anthropics/skills** (211,856 stars, pushed 2026-12-22; no repo-level SPDX, licensing is per skill). The `skills/` directory has academy-guide, algorithmic-art, brand-guidelines, canvas-design, claude-api, discernment-nudge, doc-coauthoring, docx, frontend-design, internal-comms, mcp-builder, pdf, pptx, skill-creator, slack-gif-creator, theme-factory, web-artifacts-builder, webapp-testing and xlsx. None covers Blender, glTF or three.js. — [GitHub API contents](https://github.com/anthropics/skills/tree/main/skills)

**Blender skills**

| Repo | License | Stars | Last push | Notes |
|---|---|---|---|---|
| [EL4CTEO/blender-skills](https://github.com/EL4CTEO/blender-skills) | MIT | 7,382 | 2026-12-23 | Created 2026-10-14. Releases v2.1.0 (12-15), v2.1.1 (12-16), v2.1.2 (12-22). See details below. |
| [majidmanzarpour/blender-game-skills](https://github.com/majidmanzarpour/blender-game-skills) | MIT | 325 | 2026-12-03 | One skill, `blender-image-to-3d`: reference images to rigged, game-ready GLB/FBX in gated phases, each phase "passed on rendered and measured evidence". The `npx skills` installer CLI (vercel-labs) sends anonymous telemetry; `DISABLE_TELEMETRY=1` turns it off. |
| [LevyBytes/AI-SKILL-blender](https://github.com/LevyBytes/AI-SKILL-blender) | Apache-2.0 | 8 | 2026-12-02 | "Agent skill for Blender 5.1: the manual and bpy Python API reference" as a local docs skill. |
| [cuppacodes/blender-skill](https://github.com/cuppacodes/blender-skill) | GPL-3.0 | 2 | 2026-12-24 | Blender 5.x modelling, rendering, PBR, UVs, baking and export (plus GTA V/Sollumz). Live MCP first, headless bpy fallback. |
| [AndreiFlau/blender-mcp-skill](https://github.com/AndreiFlau/blender-mcp-skill) | none detected | 3 | 2026-11-24 | Drives a live session through the official Blender MCP extension. |
| [promptbyprompt/claude-blender-skill](https://github.com/promptbyprompt/claude-blender-skill) | MIT | 0 | 2026-11-19 | `blender-scene-builder` plus a bpy helper library, Blender 5.1. |
| [DisturbedMediaGroup/claude-animation-skill](https://github.com/DisturbedMediaGroup/claude-animation-skill) | MIT | 14 | 2026-08-31 | Camera and animation direction, F-curve timing, verified bpy library. |
| [1337VIPER/skillblend](https://github.com/1337VIPER/skillblend) | MIT | 2 | 2026-11-24 | Learns your modelling style from a project and writes a skill. |
| [composio-community/opencode-skills `blender-python-integration`](https://github.com/composio-community/opencode-skills/blob/master/skills/blender-python-integration/SKILL.md) | none detected | 23 | 2026-05-19 | Generic bpy-generation skill. |
| [freshtechbro/claudedesignskills `blender-web-pipeline`](https://github.com/freshtechbro/claudedesignskills/blob/main/.claude/skills/blender-web-pipeline/SKILL.md) | MIT | 1,582 | 2025-11-20 | Blender-to-web pipeline skill. Stale: last push is more than a year old. |

Star, license and date figures come from the GitHub API. Repo descriptions and READMEs are linked in the first column.

**EL4CTEO/blender-skills in detail** (source: its [README](https://github.com/EL4CTEO/blender-skills))
- "28 Blender skills and 45 headless tools … in Blender 5.2 LTS and 5.3".
- Install inside Claude Code with `/plugin marketplace add EL4CTEO/blender-skills`, or install selected skills with `npx @el4cteo/blender-skills`.
- **Skills relevant to game assets**:
  - `blender-core`: run tools and plan multi-stage handoffs.
  - `blender-game-optimization`: geometry and texture budgets, LODs.
  - `blender-export-pipelines`: export FBX, GLB or USD and verify the re-imported mesh, skin and motion.
  - `blender-asset-qa`: topology, UVs, weights, missing textures and multi-angle previews.
  - `blender-stylized-npr`: cel bands, contours, Line Art.
  - Also `blender-retopology-uv`, `blender-texture-baking`, `blender-character-rigging` and `blender-animation`.
- **Runner contract**: `python skills/blender-core/scripts/run_in_blender.py --tool <tool> [--blend f | --empty] [--save] [--require-pass] -- <json args>`. Each call starts a new Blender process. Exit codes:
  - 0: ran
  - 1: script or Blender failed
  - 2: runner could not start
  - 3: `--require-pass` was set and the result did not pass
- **Export check example**: `check_export --file //character.glb --require skin animation --frames 1-25 --track-vertices --position-tol 0.0001`. In the README's test, this caught swapped joint assignments on 23 of 25 frames where a rest-pose check passed.
- **Development**: CI runs unit tests, a skill validator, a trigger check and a smoke test that re-imports a GLB. `BAS_SKIP_GPU=1` is for machines without a graphics context.
- **Comparison**: the README compares 6 tasks in 12 sessions, with and without the skills (Sonnet 5.5, Blender 5.3.1). This is the author's own comparison, not independent.

**three.js / R3F / WebGL skills**
- **Lazyweb "For 3D, WebGL & shaders" ranking** (file says "Researched: 2026-06-11"; pointers refreshed 2026-08-23). Source: the local skill file `C:\Users\kille\.claude\skills\lazyweb-apply-design-best-practices\SKILL.md`, lines 312-327.
  1. **dgreenheck/webgpu-claude-skill** (`webgpu-threejs-tsl`), the "default pick": WebGPU renderer, TSL node materials, GPU compute, post-processing. Lazyweb cites 992 stars; GitHub now shows 1,325. Last push 2026-04-10, no repo SPDX detected. — [GitHub](https://github.com/dgreenheck/webgpu-claude-skill)
  2. **EnzeD/r3f-skills**: 11 modular R3F skills "built to correct stale R3F patterns in LLM training data". 140 stars, pushed 2026-08-31, no SPDX detected. — [GitHub](https://github.com/EnzeD/r3f-skills)
  3. **emalorenzo/three-agent-skills** (`r3f-best-practices`): 100+ three.js rules and 60+ R3F rules (disposal, render-loop hygiene). 88 stars, pushed 2026-01-28, no SPDX detected. — [GitHub](https://github.com/emalorenzo/three-agent-skills)
  4. **freshtechbro/claudedesignskills `web3d-integration-patterns`**: GSAP, scroll and React overlay wiring. Lazyweb labels it single-source. MIT, stale since 2025-11.
- **Lazyweb tl;dr rules**: never `setState` inside `useFrame`; avoid shader branching; prefer `three/webgpu` with TSL (r171+); keep three.js, GSAP and React layers separate; dispose GPU resources on unmount. Lazyweb says to skip "CAD/game-focused packs when the job is a product site", so its ranking targets product sites, not games.
- **CloudAI-X/threejs-skills**: MIT, 5,642 stars, pushed 2026-12-23. An aggregator reports it targets three r188, R3F 9.8, drei 10.7 and gltf-transform 4.5 (versions not verified). — [GitHub](https://github.com/cloudai-x/threejs-skills); [skill](https://github.com/cloudai-x/threejs-skills/blob/main/skills/threejs-react-three-fiber/SKILL.md)
- **cesartevisual/threejs-skills**: MIT, 35 stars, pushed 2026-12-23. "26 Three.js agent skills … R3F, WebGPU, shaders". — [GitHub](https://github.com/cesartevisual/threejs-skills)
- **alton47/threejs-skills**: MIT, 27 stars, pushed 2026-03-25. — [GitHub](https://github.com/alton47/threejs-skills)
- **sickn33/agentic-awesome-skills**: MIT, 54,909 stars, a mega-catalogue of "3,946+" skills including `3d-web-experience`. It is a grab-bag aggregator. — [GitHub](https://github.com/sickn33/agentic-awesome-skills/blob/main/skills/3d-web-experience/SKILL.md)
- **agent-skills.md** has a "Blender and 3D" collection page (aggregator). — [agent-skills.md](https://agent-skills.md/collections/blender-3d)

### Inferences
- **Blender skills**: for our case (headless, reproducible, verified GLB for three.js), EL4CTEO's runner, exit-code contract and `check_export`/`qa_check` are the closest ready-made fit. Its license (MIT) allows vendoring. The routing and rendering parts that target film work (splats, weather, VSE) can be left uninstalled with `--skills blender-core,blender-export-pipelines,blender-asset-qa,blender-game-optimization,...`.
- **Image-to-3D**: majidmanzarpour's `blender-image-to-3d` has a useful gated, evidence-based method for game assets. Check that its phases do not call external generation services; this was not checked.
- **R3F skills**: the lazyweb ranking targets product sites, so for a children's game in R3F, emalorenzo's performance and disposal rules and EnzeD/r3f-skills are more relevant than the TSL shader skill.
- **Licences**: several highly ranked three.js skills have no detected license (dgreenheck, EnzeD, emalorenzo). Reading them for guidance is fine. Copying their text or code into the repo would need a license check first.
- **Maturity**: most Blender skills are weeks old (created October to November 2026), and their stars are a weak signal of quality. Pin a commit SHA when installing.

### Gaps
- Did not open each SKILL.md body to judge content quality (only READMEs and descriptions). In particular, it is unknown whether EL4CTEO's or majidmanzarpour's skills make network calls or download HDRIs or textures.
- Could not verify skillsmp or claude-plugins marketplace rankings for Blender. Lazyweb's "hidden gems" list has no 3D entry.
- No independent user reports were found for EL4CTEO's quality claims, beyond its own comparison.

## 3. Blender Python API docs MCP / context servers (reducing API hallucination)

### Takeaway
The best option is local and offline: the official Blender Lab MCP bundles a 1,942-file RST bpy reference plus the manual, with `search_api_docs`, `get_python_api_docs` and `search_manual_docs`. LevyBytes/AI-SKILL-blender packages the 5.1 manual and API as a skill. Context7 indexes some Blender repos.

### Cited Findings
- **Official server**: the docs tools return API docs for an identifier or run full-text search over the bundled reference. The data ships inside the pip package (`data/api/**/*.rst`, `data/manual/**/*.rst`). The latest commit updated them to "5.2: manual & API" (2026-09-11). — [readme_tools.rst](https://projects.blender.org/lab/blender_mcp/raw/branch/main/readme_tools.rst); [pyproject](https://projects.blender.org/lab/blender_mcp/raw/branch/main/mcp/pyproject.toml); [commits](https://projects.blender.org/api/v1/repos/lab/blender_mcp/commits?limit=3)
- **LevyBytes/AI-SKILL-blender** (Apache-2.0): Blender 5.1 manual and bpy reference "so the agent can check operator names and parameters before writing scripts". — [GitHub](https://github.com/LevyBytes/AI-SKILL-blender)
- **Context7** hosts an llms.txt for ahujasid/mcp-for-blender. That covers the MCP project's docs, not bpy. — [context7](https://context7.com/ahujasid/mcp-for-blender/llms.txt?tokens=10000)
- **Official online API docs** are versioned per release (for example https://docs.blender.org/api/5.0/ and its change log). — [Blender 5.0 API change log](https://docs.blender.org/api/5.0/change_log.html)

### Inferences
- **Pin the docs**: the bundled docs follow the MCP release (5.2 at last update). If we pin Blender 5.2 LTS, the docs match. On 5.3 they may drift, so use https://docs.blender.org/api/<version>/ for the exact pinned version.
- **Offline**: the official MCP docs tools can run without connecting to a live Blender. Whether `search_api_docs` works with no add-on connected was not confirmed, so treat that as an assumption.

### Gaps
- No dedicated, standalone "bpy docs MCP" with real adoption was found.

## 4. Known pitfalls

### Takeaway
The main risks are:
- Version drift: the bpy API broke in 4.0, 4.2 and 5.0, and Blender ships new versions quickly (5.1, 5.2 LTS and 5.3 in 2026).
- Background-mode context: operators need a UI, screenshots and deferred calls are unavailable, and user add-ons can hang the CLI.
- Windows-specific hangs in the official MCP's `_for_cli` tools.

### Cited Findings
- **Blender 5.0 breaking changes (official release notes)**:
  - Deprecated BGL is removed, and `Image.bindcode` is removed (use `gpu.texture.from_image`).
  - The EEVEE engine ID changed from `BLENDER_EEVEE_NEXT` to `BLENDER_EEVEE`.
  - Many render passes were renamed. `gtao_*` moved or was removed.
  - `bpy.props` storage was separated from custom properties (new `get_transform`/`set_transform`).
  - Bundled modules such as `rna_info` and `bpy_restrict_state` are now private.
  - Brush and paint property renames.
  - `ImageFormatSettings` now needs `media_type`.
  - Source: [5.0 Python API notes](https://projects.blender.org/blender/blender-developer-docs/raw/branch/main/docs/release_notes/5.0/python_api.md)
- **Other API changes**: `bmesh.types.BMLoopUV.select` was removed in 5.0 (replacement `uv_select_foreach_set()`), as reported in an add-on bug. Creating a driver from Python now makes 2 keyframes instead of an F-Curve modifier. Both come from search snippets of [TexTools issue #268](https://github.com/franMarz/TexTools-Blender/issues/268) and the [5.0 change log](https://docs.blender.org/api/5.0/change_log.html). The TexTools item was not opened directly.
- **Official MCP open issues** (as of 2026-12-25):
  - "Windows: all `*_for_cli` tools time out (120 s) because the Blender child inherits the MCP stdio stdin".
  - "`execute_blender_code_for_cli` hangs until timeout when user add-ons (incl. the MCP add-on) are enabled; no way to pass --factory-startup".
  - "Windows: `*_for_cli` tools can't return results with the Microsoft Store Blender (launcher drops stdout)".
  - "`render_thumbnail_to_path` renders at full scene resolution and samples in interactive mode".
  - Extension install failures on Python 3.15 (pywin32==311, rpds-py build).
  - Source: [issues API](https://projects.blender.org/api/v1/repos/lab/blender_mcp/issues?state=open&type=issues)
- **Background mode in the official MCP**: deferred results are rejected and requests must complete synchronously. Screenshot and window tools have no `_for_cli` variants. — [readme.md](https://projects.blender.org/lab/blender_mcp/raw/branch/main/readme.md); [readme_tools.rst](https://projects.blender.org/lab/blender_mcp/raw/branch/main/readme_tools.rst)
- **ahujasid**: Poly Haven downloads freeze the UI because they run on the main thread. Windows Smart App Control can block the unsigned launcher. — [README](https://github.com/ahujasid/blender-mcp)
- **EL4CTEO**: `BAS_SKIP_GPU=1` is needed on machines without a graphics context. Native splats need Blender 5.3. The npm release "can lag behind" the git checkout. — [README](https://github.com/EL4CTEO/blender-skills)

### Inferences
- **Pin and launch**: pin one exact Blender build (portable zip, not the Microsoft Store build), set `BLENDER_EXE` explicitly, and always launch with `-b --factory-startup` (plus `--disable-autoexec` for untrusted `.blend` files). This avoids user add-on hangs and keeps runs reproducible.
- **Use data APIs**: use `bpy.data` and `bmesh` instead of `bpy.ops` where possible to avoid "context is incorrect" failures in background mode. Where `ops` are needed, use `bpy.context.temp_override(...)`.
- **Record versions**: write `bpy.app.version_string` and the glTF exporter version into each asset's build manifest. Generate scripts against that version's docs only. Treat any 4.x snippet (BGL, `BLENDER_EEVEE_NEXT`, `uv.select`) as suspect.

### Gaps
- No primary source was found for Blender 5.x changes to the glTF exporter (`io_scene_gltf2`) parameter names. Check `bpy.ops.export_scene.gltf` options in the pinned build directly.
- No devtalk.blender.org threads specifically about the official MCP's reliability were retrieved.
