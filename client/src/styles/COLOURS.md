# Archipeligo Colour Convention

All colours introduced into Archipeligo must follow the conventions in this document.

---

## Principles

### Single Source of Truth

All authoritative colour values originate in:

```text
client/src/styles/archipeligo.css
```

Colour values must not be hard-coded in application or rendering code:

```typescript
"#ff0000"
"rgb(255, 0, 0)"
"rgba(255, 0, 0, 1)"
```

Hard-coded colour values belong only in CSS theme definitions.

---

### Theme Support Is Mandatory

Every player-facing colour must support:

```text
Light Theme
Dark Theme
High Contrast Theme
```

when it is introduced.

The base light/dark values are defined using `light-dark()`:

```css
:root {
    --temperature-color: light-dark(rgb(249, 115, 22), rgb(251, 146, 60));
}
```

Where high contrast requires a different value, override the same variable:

```css
:root[data-contrast="high"] {
    --temperature-color: light-dark(rgb(255, 140, 0), rgb(255, 180, 0));
}
```

---

## DOM and Rendering Responsibilities

Archipeligo has two different consumers of colour.

### DOM / CSS UI

DOM-based UI consumes CSS variables directly:

```css
.region-panel__gauge-fill--temperature {
    background: var(--temperature-color);
}

.region-panel__gauge-fill--moisture {
    background: var(--moisture-color);
}
```

TypeScript should not resolve CSS colours merely to pass them back into DOM elements.

Prefer semantic classes:

```typescript
fill.className =
    "region-panel__gauge-fill " +
    "region-panel__gauge-fill--temperature";
```

with presentation remaining in CSS:

```css
.region-panel__gauge-fill--temperature {
    background: var(--temperature-color);
}
```

This allows CSS to remain authoritative for:

```text
colour
theme
contrast
layout
responsive presentation
```

---

### Babylon / Rendering Code

Rendering code sometimes needs an actual resolved colour value because Babylon cannot consume a CSS custom property directly.

In that case, use a `Colors` accessor.

Example:

```typescript
material.diffuseColor =
    Theme.toColor3(
        Colors.temperature()
    );
```

or the appropriate existing rendering conversion.

Application and rendering code should not call:

```typescript
Theme.getVariable(
    "--temperature-color"
);
```

directly when a corresponding `Colors` accessor exists.

`Colors` is therefore an adapter between the CSS theme and code that genuinely requires resolved colour values.

It is not required for ordinary DOM styling.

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
--danger-color
```

Use semantic names that describe the colour's purpose rather than its literal appearance.

Prefer:

```css
--danger-color
```

over:

```css
--red-color
```

and:

```css
--temperature-color
```

over:

```css
--orange-color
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

Archipeligo CSS uses line breaks only after:

```text
{
}
;
```

except where a declaration is intentionally split for readability, such as a complex `calc()`, `grid-template`, `transform`, or `transition`.

Prefer compact declarations:

```css
:root {
    --temperature-color: light-dark(rgb(249, 115, 22), rgb(251, 146, 60));
}
```

High contrast:

```css
:root[data-contrast="high"] {
    --temperature-color: light-dark(rgb(255, 140, 0), rgb(255, 180, 0));
}
```

Do not unnecessarily expand simple values:

```css
--temperature-color:
    light-dark(
        rgb(249, 115, 22),
        rgb(251, 146, 60)
    );
```

---

## DOM Colour Usage

DOM components should express colour through CSS classes.

### Good

TypeScript:

```typescript
fill.className =
    "region-panel__gauge-fill " +
    "region-panel__gauge-fill--volcanism";
```

CSS:

```css
.region-panel__gauge-fill--volcanism {
    background: var(--volcanism-color);
}
```

### Avoid

```typescript
fill.style.background =
    Colors.volcanism();
```

There is no reason for TypeScript to resolve the colour when CSS can apply it directly.

### Never

```typescript
fill.style.background =
    "#ff6600";
```

---

## Rendering Colour Usage

When Babylon or another non-CSS rendering system requires a resolved colour, use the shared colour abstraction.

### Good

```typescript
const color =
    Colors.background();
```

or:

```typescript
const color =
    Theme.toColor4(
        Colors.background()
    );
```

depending on the API being used.

### Avoid

```typescript
const color =
    Theme.getVariable(
        "--bg-color"
    );
```

when a `Colors` accessor already represents that semantic colour.

### Never

```typescript
const color =
    "#202020";
```

---

## Colors.ts Convention

A `Colors.ts` accessor is required when a colour must be consumed by TypeScript rendering code.

Example:

```typescript
public static temperature():
    string {

    return Theme.getVariable(
        "--temperature-color"
    );
}
```

Do not create a `Colors.ts` accessor solely because a CSS variable exists.

If a colour is used only by DOM/CSS:

```css
.some-component {
    color: var(--some-color);
}
```

then the CSS variable itself is sufficient.

This avoids maintaining unnecessary TypeScript mirrors of CSS presentation state.

---

## Introducing a New Colour

When a new colour is proposed, determine first whether it is:

```text
DOM/CSS only
```

or:

```text
required by rendering code
```

### 1. Define the base theme variable

```css
:root {
    --example-color: light-dark(...);
}
```

### 2. Define a high-contrast override when required

```css
:root[data-contrast="high"] {
    --example-color: light-dark(...);
}
```

If the base value already provides the intended high-contrast appearance, do not duplicate the declaration unnecessarily.

### 3. Use the variable from CSS

```css
.example-component {
    color: var(--example-color);
}
```

### 4. Add a Colors.ts accessor only when code needs the resolved value

```typescript
public static example():
    string {

    return Theme.getVariable(
        "--example-color"
    );
}
```

Do not add the accessor if the colour remains entirely within CSS.

---

## Introduction Checklist

For every new colour:

- [ ] Semantic name ending in `-color`.
- [ ] Base light/dark value defined in CSS.
- [ ] High-contrast behaviour considered.
- [ ] No duplicate hard-coded value in TypeScript.
- [ ] DOM presentation uses `var(--...)` through CSS.
- [ ] `Colors.ts` accessor added only if non-CSS code requires the resolved colour.
- [ ] Existing theme behaviour tested in light mode.
- [ ] Existing theme behaviour tested in dark mode.
- [ ] Existing theme behaviour tested in high-contrast mode.

---

## Examples

### Region metric gauge

```css
.region-panel__gauge-fill--temperature {
    background: var(--temperature-color);
}

.region-panel__gauge-fill--moisture {
    background: var(--moisture-color);
}

.region-panel__gauge-fill--volcanism {
    background: var(--volcanism-color);
}

.region-panel__gauge-fill--islandDensity {
    background: var(--island-density-color);
}
```

No TypeScript colour lookup is necessary.

### Gameplay HUD

```css
.speed-gauge__indicator {
    background: var(--accent-color);
}

.speed-gauge__label--manoeuvring {
    color: var(--accent-color);
}
```

Again, no TypeScript colour lookup is necessary.

### Babylon rendering

Where Babylon requires an actual colour value:

```typescript
scene.clearColor =
    Theme.toColor4(
        Colors.background()
    );
```

The CSS variable remains the source of truth, while `Colors` and `Theme` provide the adapter required by Babylon.

---

## Architecture

For DOM-based UI:

```text
archipeligo.css
        ↓
CSS custom properties
        ↓
component CSS
        ↓
DOM
```

For Babylon/rendering code:

```text
archipeligo.css
        ↓
CSS custom properties
        ↓
Theme
        ↓
Colors
        ↓
renderer
```

The application should not route DOM presentation through TypeScript when CSS can express it directly.

---

## Goal

Archipeligo's colour system should remain:

```text
centralized
theme-aware
high-contrast aware
semantic
DOM-friendly
renderer-compatible
```

CSS owns visual presentation.

TypeScript owns behaviour.

Rendering code may resolve CSS colours through `Colors` and `Theme` when the rendering API requires concrete colour values.

This keeps the theme authoritative without coupling DOM components to rendering-oriented colour infrastructure.