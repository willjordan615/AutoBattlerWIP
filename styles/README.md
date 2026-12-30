# CSS file guide

Start with the relevant row. Search for a selector with `git grep -l -F '#dungeonPreview' -- styles` before reading additional files. The four root CSS manifests list modules in cascade order. Keep each module below 10 KB.

| Change | Start here |
| --- | --- |
| Nameplate, menu label, module or quiet control theme | Root `menu-theme.css` |
| Arena corner controls, profile and fullscreen | `interface-polish/header.css` |
| Illustrated menu, signs and shelf | `interface-polish/tabletop.css`, `foreground.css`, `src/game/match-screen.js`, `assets/art/menu/` |
| Solo fighter selection and Dungeon Preview | `interface-polish/solo.css`, `assets/art/solo/`, `src/game/match-screen.js` |
| Shared controls, navigation, news | `interface-polish/controls.css`, `navigation.css`, `community.css` |
| Queue, profile, tutorial, countdown | `interface-polish/queue.css`, `codex.css`, `tutorial.css`, `intro.css` |
| Champions | `interface-polish/champions.css`, `stable.css`, `spectator.css`, `standings.css`, `rewards.css` |
| Draft cards, assignment, glyphs | `presentation/draft-board.css`, `game-shell/draft.css`, `presentation/*-glyphs.css` |
| Combat HUD, roster, event tray, results | `game-shell/combat-hud.css`, `roster.css`, `event-tray.css`, `outcomes.css` |
| Large tablet and desktop overlays | `interface-polish/large-screen.css`, `interface-polish/large-combat.css`, `interface-polish/large-menus.css`, `interface-polish/large-experience.css` |
| Screen fit and orientation | `presentation/arena-fit.css`, `compact-layout.css`, `wide-layout.css`, `game-shell/portrait.css` |
| Armory | `presentation/armory.css`, root `armory-layout.css`, `interface-polish/workbench.css` |
| Options, settings and tutorial shortcuts | `interface-polish/options.css`, `header.css`, `index.html` |
| Base layout and match defaults | `style/base.css`, `menus.css`, `match.css` |
| Extraction command rail, radial, squad cards, tactical key | Root `expedition-hud.css`, `expedition.html` |
| Dungeon-specific layout | Root `dungeon-lab.html` |

Static hosts follow the CSS imports. Railway assembles them on cache misses through `server/stylesheet.js`. Use the existing single-line import syntax and double-quoted `url("../../assets/…")` for art. Keep imports in the root manifests only. Run `node --test tests/stylesheet.test.js tests/presentation.test.js` after changes.



