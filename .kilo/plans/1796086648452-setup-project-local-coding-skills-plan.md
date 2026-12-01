# Implementation Plan: Setup Project-Local Coding Skills for Kilo Code

## Goal
Install and configure project-local coding skills (`addyosmani/agent-skills` and Ponytail) for Kilo Code in `.kilo/skills/` under Windows, adhering strictly to Kilo's project-local skill specifications, security mandates, and plan mode constraints.

---

## 1. Scope & Source Verification
- **Agent Skills (`addyosmani/agent-skills`)**: 26 production-grade engineering skills. To be installed under `.kilo/skills/` preserving folder structures and shared references (`references/`).
- **Ponytail (`DietrichGebert/ponytail`)**: Lazy senior dev skill (`skills/ponytail/SKILL.md`). To be installed as `.kilo/skills/ponytail/SKILL.md` without overwriting existing files or `AGENTS.md`.
- **Exclusions**: Graphify, hosted indexing, `.env` access, global configuration changes, and Claude-only plugin commands (e.g. `/plugin install`) are strictly excluded. OmniRoute configuration remains untouched.

---

## 2. Directory Structure Design
Kilo Code automatically discovers project-local skills in `.kilo/skills/`. Each skill requires a matching directory name and frontmatter `name`.

```
cards-platform/
└── .kilo/
    └── skills/
        ├── api-and-interface-design/
        │   └── SKILL.md
        ├── ... (all 26 agent-skills)
        ├── references/          # Shared reference checklists for agent-skills
        │   ├── definition-of-done.md
        │   ├── testing-patterns.md
        │   └── security-checklist.md
        └── ponytail/
            └── SKILL.md         # Ponytail lazy senior dev skill
```

---

## 3. Step-by-Step Implementation Instructions

### Step 1: Prepare `.kilo/skills` Directory
Create the project-local skills directory if it does not exist:
```powershell
New-Item -ItemType Directory -Force -Path ".kilo/skills"
```

### Step 2: Install Agent Skills (`addyosmani/agent-skills`)
1. Clone or download `https://github.com/addyosmani/agent-skills.git` to a temporary workspace or staging directory (e.g., `C:\Users\55\AppData\Local\Temp\kilo\agent-skills`).
2. Copy all skill directories from `agent-skills/skills/*` into `.kilo/skills/`.
3. Copy the repo-level `references/` directory from `agent-skills/references/` into `.kilo/skills/references/` so that cross-references within agent skills resolve correctly.
4. Verify name matching: Ensure each skill directory name matches the `name` field in its `SKILL.md` frontmatter.

### Step 3: Install Ponytail (`DietrichGebert/ponytail`)
1. Clone or download `https://github.com/DietrichGebert/ponytail.git` to a temporary workspace (e.g., `C:\Users\55\AppData\Local\Temp\kilo\ponytail`).
2. Create `.kilo/skills/ponytail/`.
3. Copy `ponytail/skills/ponytail/SKILL.md` to `.kilo/skills/ponytail/SKILL.md`.
4. Do NOT overwrite existing `AGENTS.md` or other root files.

---

## 4. Verification Protocol
1. **Discovery Check**: Start a new Kilo session or run `/reload` in the Kilo TUI/extension.
2. **Skill Availability**: Ask the agent: *"What skills do you have available?"* or *"Is the ponytail skill loaded?"*
3. **Tool Invocation Test**: Verify that the agent can invoke `skill` tool for installed skills when a relevant prompt is given.

---

## 5. Rollback Procedure
If any issue arises or if the installation needs to be reverted, execute the following clean rollback steps:
1. Remove the installed project-local skill directories:
   ```powershell
   Remove-Item -Recurse -Force ".kilo/skills/ponytail", ".kilo/skills/references"
   # Remove specific installed agent-skill directories under .kilo/skills/
   ```
2. Reload Kilo session (`/reload`).

---

## 6. Safety & Security Compliance
- No credentials or `.env` files accessed or modified.
- OmniRoute and global settings left untouched.
- No Claude-specific plugin installation commands (`/plugin marketplace add`) used.
- Full validation, error handling, and test suites preserved.
