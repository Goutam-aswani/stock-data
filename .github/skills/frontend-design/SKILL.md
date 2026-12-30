---
name: frontend-design
description: Create distinctive, accessible, responsive interfaces for this stock dashboard. Use when designing or redesigning frontend screens, choosing visual direction, or polishing layout, typography, color, spacing, and interaction states.
---

# Frontend Design

## Purpose

Build intentional interfaces that fit the Tally stock-data dashboard instead of producing generic SaaS layouts.

## Workflow

1. Start with the existing data and user tasks. This app helps users browse stock items, switch between group and godown views, search inventory, expand collections, and confirm sync status.
2. Establish a visual direction before implementation. If a reference is available, explain the specific traits to preserve: hierarchy, density, typography, spacing, color, and interaction style.
3. Prefer a concise layout and clear data hierarchy. Avoid decorative cards, excessive gradients, rounded containers, and centered hero sections unless they serve a specific task.
4. Use a neutral base with one restrained functional accent. Preserve strong text contrast and reserve red for errors or destructive states.
5. Make every state visible: loading, empty, filtered, error, expanded, selected, hover, focus, and mobile.
6. Build for keyboard and touch first. Use semantic HTML, visible focus indicators, useful labels, and a minimum 44px touch target where practical.
7. Preserve numeric alignment and use tabular numerals for quantities. Keep item names and sync timestamps readable without clipping.
8. Verify desktop and mobile layouts, no horizontal page overflow, reduced-motion behavior, and keyboard operation.

## Avoid

- Purple or blue-purple gradients
- Default dashboard cards around every section
- Unexplained icons
- Dense text in tiny uppercase labels
- Inconsistent rounded corners or shadows
- Auto-rotating, animated, or unnecessary content
- Placeholder interfaces that do not represent real stock states

