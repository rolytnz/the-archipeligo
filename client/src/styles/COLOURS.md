# Archipeligo Colour Convention

All colours introduced into Archipeligo must be defined using the following process.

---

## Principles

### Single Source of Truth

All colour values originate in:

```text
client/src/styles/archipeligo.css
```

Code must never contain hard-coded colours such as:

```typescript
"#ff0000"
"rgb(255, 0, 0)"
"rgba(255, 0, 0, 1)"
```

outside of CSS theme definitions.

---

### Theme Support Is Mandatory

Every colour must support:

```text
Light Theme
Dark Theme
High Contrast Theme
```

when it is introduced.

---

### Colors.ts Accessors

Every CSS colour variable must have exactly one corresponding accessor in:

```text
client/src/styles/Colors.ts
```

The rest of the codebase should consume colours through:

```typescript
Colors.someColor()
```

rather than:

```typescript
Theme.getVariable(
    "--some-color"
);
```

---

## CSS Naming

All colour variables must end in:

```css
-color
```

Examples:

```css
--temperature-color
--resource-color
--settlement-color
```

---

## Categories

### UI Colours

```css
--bg-color
--text-color
--text-soft-color
--text-strong-color
--subtle-color
--border-color
--shadow-color
--input-color
--outline-color
--mark-color
--accent-color
--accent-bg-color
--accent-text-color
--accent-shadow-color
--accent-mark-color
--light-color
--dark-color
```

### Cartography Colours

```css
--current-location-color
--discovered-island-color
--owned-island-color
```

### Core Attribute Colours

```css
--temperature-color
--moisture-color
--volcanism-color
--island-density-color
```

### Gameplay Colours

```css
--habitability-color
--resource-color
--danger-color
```

---

## CSS Formatting Rule

Archipeligo CSS uses:

```text
Line breaks only after:
{
}
;
```

Example:

```css
:root {

    --temperature-color: light-dark(rgb(249, 115, 22), rgb(251, 146, 60));
}
```

High Contrast:

```css
:root[data-contrast="high"] {

    --temperature-color: light-dark(rgb(255, 140, 0), rgb(255, 180, 0));
}
```

Do not format as:

```css
--temperature-color:
    light-dark(
        ...
    );
```

---

## Colors.ts Convention

Each CSS variable gets exactly one accessor.

Example:

```typescript
public static temperature():
    string {

    return Theme.getVariable(
        "--temperature-color"
    );
}
```

Usage:

```typescript
Factory.gauge(
    region.climate.temperature,
    Colors.temperature()
);
```

Never:

```typescript
Factory.gauge(
    region.climate.temperature,
    Theme.getVariable(
        "--temperature-color"
    )
);
```

---

## Introduction Checklist

Whenever a new colour is proposed, provide:

### 1. Base Theme

```css
:root {

    --example-color: light-dark(...);
}
```

### 2. High Contrast Variant

```css
:root[data-contrast="high"] {

    --example-color: light-dark(...);
}
```

### 3. Colors.ts Accessor

```typescript
public static example():
    string {

    return Theme.getVariable(
        "--example-color"
    );
}
```

All three are required before the colour can be considered complete.

---

## Preferred Usage

✅ Good

```typescript
header.background =
    Colors.accentBackground();

panel.color =
    Colors.border();

Factory.gauge(
    value,
    Colors.volcanism()
);
```

❌ Avoid

```typescript
header.background =
    Theme.getVariable(
        "--accent-bg-color"
    );
```

❌ Never

```typescript
header.background =
    "#ff6600";
```

---

## Goal

The architecture should remain:

```text
archipeligo.css
        ↓
      Theme
        ↓
     Colors
        ↓
Application Code
```

This keeps all visual design decisions centralized, theme-aware, accessibility-aware, and easy to change across the entire project.
