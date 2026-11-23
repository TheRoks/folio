# Folio design system

## Overview

Folio is a focused personal reader. The interface should keep the article list easy to scan and make the reading surface calm, comfortable, and responsive. Keep the existing slate, indigo, and clay direction; do not make green the dominant color.

## Colors

- `--paper`, `--bg`, and `--sidebar` define the light or dark neutral surfaces.
- `--ink`, `--muted`, and `--subtle` form the text hierarchy.
- `--accent` is for navigation state, links, focus, and primary actions. `--accent-hover` is its hover color.
- `--brand` and `--spark` carry the Folio clay accent in the wordmark and small brand details.
- `--danger-*` communicates destructive actions and errors. `--success-*` communicates successful completion.
- Keep article imagery and content colors natural. Do not tint every surface with the accent color.

## Typography

- Interface: DM Sans (`--font-interface`).
- Display: Playfair Display (`--font-display`) for article titles and restrained brand moments.
- Reading: the selected `--font-reading`, with Georgia as the default.
- Use `--text-label` (12px), `--text-small` (13px), and `--text-body` (15px) for interface text. Reserve smaller sizes for nonessential timestamps and metadata.
- Keep article copy near 65–75 characters per line, with generous line height.

## Layout

- Keep the navigation distinct from the main reading surface.
- Keep the article reading column near 65–75 characters wide.
- At narrow widths, prioritize source names, article titles, and the actions needed to continue reading. Avoid requiring horizontal scrolling for core workflows.
- Group less frequent filters; show when filters are active and provide a clear reset.

## Elevation and depth

- Use borders and spacing to distinguish reader surfaces. Apply shadows only to floating menus, dialogs, and overlays that need separation.
- Avoid decorative shadows that compete with article content.

## Shapes

- Controls: `--radius-control` (6px).
- Cards: `--radius-card` (8px).
- Dialogs and larger panels: `--radius-panel` (10px).
- Keep focus outlines visible in both themes.

## Components

- Article lists should prioritize title, source, and date; actions may be quieter until focus or hover, but must remain available to touch users.
- Article overlays use a restrained toolbar and a dedicated reading column.
- Source management uses a table on desktop and a compact, labeled row layout on mobile.
- Loading states should describe the active work and use one restrained activity indicator.

## Do and don’t

- Do maintain equivalent information and actions across desktop, mobile, light, and dark themes.
- Do use motion to indicate work in progress and respect reduced-motion preferences.
- Don’t use tiny all-caps text for essential controls or repeat labels that add no meaning.
- Don’t use an italic serif hero headline as the default editorial treatment.

## Review checklist

- Inspect the article list, open filter menu, article overlay, preferences dialog, and source organizer.
- Check 1280×800 and 390×844 viewports in light and dark themes.
- Include long source names, long article titles, active filters, and unreachable-source status.
- Check keyboard focus, touch availability, and reduced-motion behavior.
