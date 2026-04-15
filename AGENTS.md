<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

<!-- BEGIN:design-system -->
# Design System — Dossier

## Identity
- App name: **Dossier**
- Always render the brand name in `font-mono uppercase tracking-widest` styled with `color: var(--accent)`

## Color Palette (Foam)
All colors are CSS variables defined in `src/app/globals.css`. NEVER hardcode hex values — always use these variables:

| Variable | Value | Usage |
|----------|-------|-------|
| `--bg` | `#edfaf5` | Page background |
| `--bg-2` | `#d4f2e6` | Sidebar, secondary panels |
| `--surface` | `#f8fefb` | Cards, inputs, elevated surfaces |
| `--surface-2` | `#e2f5ec` | Hover states on surfaces |
| `--border` | `#a8dfc8` | Default border color |
| `--border-strong` | `#7ec8b0` | Emphasized borders |
| `--fg` | `#052a1e` | Primary text |
| `--muted` | `#508070` | Secondary text, labels, placeholders |
| `--accent` | `#00c9a0` | Primary accent (electric teal) |
| `--accent-fg` | `#052a1e` | Text on accent-colored backgrounds |
| `--accent-hover` | `#00b890` | Accent hover state |
| `--positive` | `#00e07a` | Success, high scores |
| `--negative` | `#ff4560` | Errors, low scores |
| `--negative-bg` | `#fff0f2` | Error message backgrounds |

## Geometry — CRITICAL
- **Border radius: 0px on everything.** The global CSS reset enforces `border-radius: 0 !important`. Never add `rounded-*` Tailwind classes — they will be overridden and create confusion.
- **Border width: never 0.** Borders must be visible. Use `border-2` (2px) as the standard. Use `border-4` only for strong emphasis (e.g. left accent bars).
- Structural dividers use `border-t-2` or `border-b-2` with `var(--border)`.

## Typography
- **Font sans:** Inter (`var(--font-inter)`) — body text, UI labels
- **Font mono:** JetBrains Mono (`var(--font-jetbrains-mono)`) — data, numbers, scores, labels, brand name, section headings
- **Section/field labels:** always `text-xs font-mono uppercase tracking-widest` in `var(--muted)`
- **Page titles:** `text-3xl font-semibold tracking-tight` in `var(--fg)`
- **Data values (scores, counts):** `font-mono` always

## Component Patterns

### Inputs
```tsx
<input
  className="w-full border-2 px-3 py-2.5 text-sm outline-none font-mono transition-colors"
  style={{ background: "var(--surface)", borderColor: "var(--border)", color: "var(--fg)" }}
  onFocus={(e) => (e.target.style.borderColor = "var(--accent)")}
  onBlur={(e) => (e.target.style.borderColor = "var(--border)")}
/>
```

### Labels (above inputs)
```tsx
<label className="block text-xs font-mono uppercase tracking-wider mb-2" style={{ color: "var(--muted)" }}>
  Field name
</label>
```

### Primary button
```tsx
<button
  className="px-5 py-2.5 text-sm font-semibold tracking-wide transition-colors disabled:opacity-50"
  style={{ background: "var(--accent)", color: "var(--accent-fg)" }}
  onMouseEnter={(e) => (e.currentTarget.style.background = "var(--accent-hover)")}
  onMouseLeave={(e) => (e.currentTarget.style.background = "var(--accent)")}
>
  Action →
</button>
```

### Ghost/secondary button
```tsx
<button
  className="px-5 py-2.5 text-sm font-mono border-2 transition-colors"
  style={{ borderColor: "var(--border)", color: "var(--fg)", background: "transparent" }}
  onMouseEnter={(e) => (e.currentTarget.style.background = "var(--surface-2)")}
  onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
>
  Action
</button>
```

### Cards / panels
```tsx
<div className="border-2 p-5" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
```

### Left-accent callout (info, notices)
```tsx
<div className="border-2 border-l-4 p-4"
  style={{ borderColor: "var(--border)", borderLeftColor: "var(--accent)", background: "var(--surface)" }}>
```

### Error message
```tsx
<p className="text-xs font-mono border-l-2 pl-3 py-1"
  style={{ color: "var(--negative)", borderColor: "var(--negative)", background: "var(--negative-bg)" }}>
```

### Sidebar nav item (with left-bar hover)
```tsx
<Link
  className="flex items-center px-2 py-2 text-sm border-l-2 transition-colors"
  style={{ color: "var(--fg)", borderColor: "transparent" }}
  onMouseEnter={(e) => {
    e.currentTarget.style.borderColor = "var(--accent)";
    e.currentTarget.style.background = "var(--surface-2)";
  }}
  onMouseLeave={(e) => {
    e.currentTarget.style.borderColor = "transparent";
    e.currentTarget.style.background = "transparent";
  }}
>
```

### Connected stat block (no gap between cells)
```tsx
<div className="grid grid-cols-4 border-2" style={{ borderColor: "var(--border)" }}>
  {stats.map((s, i) => (
    <div key={s.label} className="p-5" style={{
      background: "var(--surface)",
      borderRight: i < stats.length - 1 ? "2px solid var(--border)" : undefined,
    }}>
      <p className="text-xs font-mono uppercase tracking-widest mb-3" style={{ color: "var(--muted)" }}>{s.label}</p>
      <p className="text-4xl font-semibold font-mono">{s.value}</p>
    </div>
  ))}
</div>
```

### Section divider with label
```tsx
<div className="border-b-2 pb-6 mb-8" style={{ borderColor: "var(--border)" }}>
  <p className="text-xs font-mono uppercase tracking-widest mb-1" style={{ color: "var(--muted)" }}>Section name</p>
  <h1 className="text-3xl font-semibold tracking-tight">Page Title</h1>
</div>
```

## Layout Rules
- Sidebar: `w-56`, `bg-2` background, `border-r-2`
- Main content: `bg` background, `p-8`, `max-w-5xl` for content areas
- Page header always includes: mono uppercase section label + large title + divider line below
- No box shadows — borders do all the structural work
- No gradients on UI elements
- Tailwind utility classes are fine for spacing/layout; use CSS variables via `style={{}}` for all colors
<!-- END:design-system -->

<!-- code-review-graph MCP tools -->
## MCP Tools: code-review-graph

**IMPORTANT: This project has a knowledge graph. ALWAYS use the
code-review-graph MCP tools BEFORE using Grep/Glob/Read to explore
the codebase.** The graph is faster, cheaper (fewer tokens), and gives
you structural context (callers, dependents, test coverage) that file
scanning cannot.

### When to use graph tools FIRST

- **Exploring code**: `semantic_search_nodes` or `query_graph` instead of Grep
- **Understanding impact**: `get_impact_radius` instead of manually tracing imports
- **Code review**: `detect_changes` + `get_review_context` instead of reading entire files
- **Finding relationships**: `query_graph` with callers_of/callees_of/imports_of/tests_for
- **Architecture questions**: `get_architecture_overview` + `list_communities`

Fall back to Grep/Glob/Read **only** when the graph doesn't cover what you need.

### Key Tools

| Tool | Use when |
|------|----------|
| `detect_changes` | Reviewing code changes — gives risk-scored analysis |
| `get_review_context` | Need source snippets for review — token-efficient |
| `get_impact_radius` | Understanding blast radius of a change |
| `get_affected_flows` | Finding which execution paths are impacted |
| `query_graph` | Tracing callers, callees, imports, tests, dependencies |
| `semantic_search_nodes` | Finding functions/classes by name or keyword |
| `get_architecture_overview` | Understanding high-level codebase structure |
| `refactor_tool` | Planning renames, finding dead code |

### Workflow

1. The graph auto-updates on file changes (via hooks).
2. Use `detect_changes` for code review.
3. Use `get_affected_flows` to understand impact.
4. Use `query_graph` pattern="tests_for" to check coverage.
