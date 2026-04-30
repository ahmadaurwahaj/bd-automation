<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

<!-- BEGIN:design-system -->
# Design System — Dossier v2

## Identity
- App name: **Dossier**
- Render the brand name in Cormorant Garamond serif (`var(--font-cormorant)`) at font-weight 500
- The logo is an SVG icon (D letterform in a teal rounded rect) rendered inline next to the wordmark

## Color Palette
All colors are CSS variables defined in `src/app/globals.css`. NEVER hardcode hex values — always use these variables:

| Variable | Value | Usage |
|----------|-------|-------|
| `--bg` | `#F4F0E8` | Page background (warm cream) |
| `--bg-2` | `#FEFCF8` | Sidebar, secondary panels (near white) |
| `--surface` | `#FFFFFF` | Cards, inputs, elevated surfaces |
| `--surface-2` | `#EBF3F6` | Active states, light teal hover |
| `--border` | `rgba(24,20,14,0.08)` | Default border — very subtle |
| `--border-strong` | `rgba(24,20,14,0.15)` | Emphasized borders |
| `--fg` | `#18140E` | Primary text |
| `--muted` | `#8A7D6B` | Secondary text, labels, placeholders |
| `--accent` | `#1B4A5C` | Brand/interactive teal — active states, links |
| `--accent-fg` | `#FFFFFF` | Text on accent backgrounds |
| `--accent-hover` | `#0F2E3A` | Accent hover |
| `--accent-light` | `#EBF3F6` | Light teal bg for active pills/badges |
| `--cta` | `#BF5B27` | Primary CTA buttons (rust/amber) |
| `--cta-hover` | `#A84F22` | CTA hover |
| `--cta-light` | `#FBF0E9` | Light rust bg for badges |
| `--cta-fg` | `#FFFFFF` | Text on CTA backgrounds |
| `--positive` | `#2A7A4A` | Success, matched requirements |
| `--positive-bg` | `#EEFBF3` | Success background |
| `--negative` | `#C0392B` | Errors, rejections |
| `--negative-bg` | `#FFF0EF` | Error background |
| `--shadow` | multi-layer | `0 1px 4px rgba(24,20,14,0.04), 0 6px 24px rgba(24,20,14,0.06)` |
| `--shadow-sm` | multi-layer | `0 1px 3px rgba(24,20,14,0.05), 0 4px 12px rgba(24,20,14,0.05)` |

## Geometry
- **Border radius: 8–12px.** Cards use `borderRadius: 12`, buttons use `borderRadius: 8`, badges use `borderRadius: 5–6`. Use inline `style={{ borderRadius: N }}` — do NOT use `rounded-*` Tailwind classes (conflicts with other resets).
- **Border width: 1px.** Use `border: "1px solid var(--border)"` inline. Structural dividers use `borderBottom: "1px solid var(--border)"`.
- Cards always have `boxShadow: "var(--shadow)"` or `"var(--shadow-sm)"`.

## Typography
- **Font sans:** Plus Jakarta Sans (`var(--font-plus-jakarta)`) — body text, UI labels, nav
- **Font serif:** Cormorant Garamond (`var(--font-cormorant)`) — page titles, large editorial numbers, brand name
- **Font mono:** JetBrains Mono (`var(--font-jetbrains-mono)`) — code, dates, keyboard shortcuts
- **Page titles:** `fontFamily: "var(--font-cormorant), Georgia, serif"`, `fontSize: 32-40px`, `fontWeight: 400`, `letterSpacing: "-0.5px"`, `fontStyle: "italic"` (with non-italic bold key word)
- **Section/field labels:** `fontSize: 11`, `fontWeight: 600`, `color: "var(--muted)"`, `textTransform: "uppercase"`, `letterSpacing: "0.08em"` — in Plus Jakarta Sans
- **Large numbers (KPIs):** `fontFamily: "var(--font-cormorant)"`, `fontSize: 42+`, `fontWeight: 300`, `letterSpacing: "-2px"`
- **Body/UI text:** Plus Jakarta Sans, `fontSize: 13–14px`

## Component Patterns

### Inputs
```tsx
<input
  style={{
    width: "100%", border: "1px solid var(--border)", borderRadius: 8,
    padding: "10px 14px", fontSize: 14, outline: "none",
    background: "var(--surface)", color: "var(--fg)",
    transition: "border-color 0.15s", boxShadow: "var(--shadow-sm)",
  }}
  onFocus={(e) => (e.target.style.borderColor = "var(--accent)")}
  onBlur={(e) => (e.target.style.borderColor = "var(--border)")}
/>
```

### Labels (above inputs)
```tsx
<label style={{ display: "block", fontSize: 11, fontWeight: 600, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 8 }}>
  Field name
</label>
```

### Primary CTA button (rust)
```tsx
<button
  style={{ padding: "10px 20px", borderRadius: 8, border: "none", cursor: "pointer",
    background: "var(--cta)", color: "var(--cta-fg)", fontSize: 14, fontWeight: 600,
    boxShadow: "0 2px 8px rgba(191,91,39,0.28)", transition: "background 0.15s" }}
  onMouseEnter={(e) => (e.currentTarget.style.background = "var(--cta-hover)")}
  onMouseLeave={(e) => (e.currentTarget.style.background = "var(--cta)")}
>
  Action →
</button>
```

### Secondary button (teal accent)
```tsx
<button
  style={{ padding: "10px 20px", borderRadius: 8,
    border: "1px solid var(--accent)", cursor: "pointer",
    background: "var(--accent-light)", color: "var(--accent)",
    fontSize: 13, fontWeight: 600, transition: "all 0.15s" }}
>
  Action
</button>
```

### Ghost button
```tsx
<button
  style={{ padding: "10px 20px", borderRadius: 8,
    border: "1px solid var(--border)", cursor: "pointer",
    background: "transparent", color: "var(--muted)",
    fontSize: 13, fontWeight: 500, transition: "all 0.15s" }}
  onMouseEnter={(e) => { e.currentTarget.style.borderColor = "rgba(27,74,92,0.3)"; e.currentTarget.style.color = "var(--accent)"; }}
  onMouseLeave={(e) => { e.currentTarget.style.borderColor = "var(--border)"; e.currentTarget.style.color = "var(--muted)"; }}
>
  Action
</button>
```

### Card / panel
```tsx
<div style={{
  background: "var(--surface)", border: "1px solid var(--border)",
  borderRadius: 12, padding: "24px 26px", boxShadow: "var(--shadow)",
}}>
```

### Left-accent callout (AI insights, notices)
```tsx
<div style={{
  background: "var(--surface)", border: "1px solid var(--border)",
  borderRadius: 12, padding: "18px 24px",
  borderLeft: "3px solid var(--accent)", boxShadow: "var(--shadow-sm)",
}}>
```

### Error message
```tsx
<div style={{
  fontSize: 12, padding: "10px 14px", borderRadius: 8,
  background: "var(--negative-bg)", color: "var(--negative)",
  borderLeft: "3px solid var(--negative)",
}}>
```

### Badge / status pill
```tsx
<span style={{
  fontSize: 11.5, fontWeight: 600, padding: "3px 8px",
  borderRadius: 5, background: "var(--accent-light)", color: "var(--accent)",
}}>
  Label
</span>
```

### Sidebar nav item (rounded, full-bg active)
```tsx
<Link
  style={{
    display: "flex", alignItems: "center", gap: 10,
    padding: "9px 12px", borderRadius: 8,
    background: active ? "var(--accent-light)" : "transparent",
    color: active ? "var(--accent)" : "var(--muted)",
    fontSize: 13.5, fontWeight: active ? 600 : 400,
    textDecoration: "none", transition: "all 0.15s",
  }}
  onMouseEnter={(e) => { if (!active) { e.currentTarget.style.background = "var(--accent-light)"; e.currentTarget.style.color = "var(--accent)"; }}}
  onMouseLeave={(e) => { if (!active) { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "var(--muted)"; }}}
>
```

### Section divider with editorial title
```tsx
<div style={{ borderBottom: "1px solid var(--border)", paddingBottom: 24, marginBottom: 32 }}>
  <p style={{ fontSize: 12, fontWeight: 500, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 6 }}>Section name</p>
  <h1 style={{ fontFamily: "var(--font-cormorant), Georgia, serif", fontSize: 34, fontWeight: 400, fontStyle: "italic", color: "var(--fg)", letterSpacing: "-0.5px" }}>
    Page <span style={{ fontStyle: "normal", fontWeight: 600 }}>Title</span>
  </h1>
</div>
```

### KPI stat row (editorial large numbers)
```tsx
<div style={{ display: "flex", background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 12, boxShadow: "var(--shadow)", overflow: "hidden" }}>
  {stats.map((s, i) => (
    <div key={s.label} style={{ flex: 1, padding: "20px 24px", borderRight: i < stats.length - 1 ? "1px solid var(--border)" : "none" }}>
      <p style={{ fontSize: 11, fontWeight: 600, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 12 }}>{s.label}</p>
      <p style={{ fontFamily: "var(--font-cormorant), Georgia, serif", fontSize: 42, fontWeight: 300, color: "var(--fg)", letterSpacing: "-2px", lineHeight: 1 }}>{s.value}</p>
    </div>
  ))}
</div>
```

## Layout Rules
- Sidebar: `width: 224`, `bg-2` background, `borderRight: "1px solid var(--border)"`
- Main content: `bg` background, `p-8 lg:p-10`, `max-w-5xl` for content areas
- Page header always includes: small uppercase muted label + italic serif title (bold key word) + bottom border
- Cards use shadows for depth — not heavy borders
- No gradients on UI elements
- Prefer inline `style={{}}` for all colors and border-radius; Tailwind for spacing/layout only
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
