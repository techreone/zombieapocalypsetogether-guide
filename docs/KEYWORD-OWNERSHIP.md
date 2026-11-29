# Keyword ownership: Zombie Apocalypse Together Guides

Snapshot: 2026-11-30. Game: Zombie Apocalypse Together, Steam AppID 5239830, Early Access v0.1.3.

## Why this site exists

The exact-match domains `zombieapocalypsetogether.wiki` and the hyphenated variant are already held by another English guide site. We do not compete for the bare game name. Every page targets a game-scoped long-tail phrase plus a specific survival job, so a reader who lands here is looking for a decision, not a generic zombie apocalypse listicle.

## Google Suggest check

Method: Google Suggest completion endpoint, `client=chrome`, `hl=en`, `gl=us`, one request at a time with an 800 ms gap. Seeds included:

`zombie apocalypse together`, `... guide`, `... base`, `... base building`, `... how to`, `... best`, `... co op`, `... blood moon`, `... weapons`, `... crafting`, `... skills`, `... trader`, `... vehicle`, `... solo`, `... tips`, `... wiki`, `... update`, `... multiplayer`, `... loot`, `... map`, `... server`, `... steam`, `... game`, `... beginner`, `... night`, `... horde`, `... mods`, `... crossplay`, `... reddit`, `... patch notes`, `... 8 player`, `... review`, `... price`, `... system requirements`, `... controller`, `... food`, `... mining`, `... guns`, `... friends`, plus the unspaced form `zombieapocalypsetogether`.

Result: the only game-specific completion was the bare brand term itself. Appending any modifier returned either an empty list or non-game zombie phrases. The game is four days into Early Access, so Google has not accumulated modifier demand yet.

Consequence: there is no verified 25-page keyword family. Padding to 25 would mean inventing queries, which the dispatch forbids. The site therefore launches this expansion at **20 guides**: the 10 existing pages plus 10 new pages, each tied to a named system in the Steam store description or an official patch note. The cap is 20, not a target to exceed without evidence.

## Page map

| Slug | Page type | Primary phrasing | Wording source | Search-job overlap rule |
|---|---|---|---|---|
| first-day-survival-guide | Beginner | zombie apocalypse together first day | Steam description: start with nothing, stone axe, first night | Owns the opening 24 hours only |
| first-week-roadmap | Progression | zombie apocalypse together first week | Steam Blood Moon cadence + patch v0.1.3 day-3 hordes | Owns days 2-7; links to first day instead of repeating it |
| base-building-priority-guide | Build | zombie apocalypse together base building | Steam walls/traps list | Owns build order and material ladder |
| base-location-guide | Location | zombie apocalypse together base location | Steam claim-anywhere + patch v0.1.3 claim inside building | Owns site selection; not build order |
| crafting-stations-guide | Progression | zombie apocalypse together crafting stations | Steam workbench/forge/chemistry table/ammo press | Owns station chain and magazine logic |
| traps-defense-guide | Defense | zombie apocalypse together traps | Steam spike traps, barbed wire, palisades | Owns trap placement and repair loop |
| blood-moon-defense-guide | Defense | zombie apocalypse together blood moon | Steam every seventh night | Owns the event-night plan |
| herd-survival-guide | Defense | zombie apocalypse together horde | Steam herds of hundreds, heard before seen | Owns roaming herds; not Blood Moon |
| zombie-types-guide | Reference | zombie apocalypse together zombie types | Steam behavior bullets | Owns behavior catalog |
| weapons-ammo-economy-guide | Loadout | zombie apocalypse together weapons | Steam weapon list + ammo press | Owns ammo and gun choice |
| weapon-mods-guide | Loadout | zombie apocalypse together weapon mods | Steam mods, molotovs, pipe bombs | Owns attachments and thrown explosives |
| stealth-guide | Combat | zombie apocalypse together stealth | Steam sneak kill, shove, sleepers | Owns avoidance and silent clearing |
| co-op-roles-guide | Co-op | zombie apocalypse together co op | Steam 1-4 co-op jobs | Owns role split |
| co-op-errors-guide | Co-op | zombie apocalypse together multiplayer not working | Patch v0.1.2/v0.1.3 co-op fixes | Owns connection faults |
| solo-guide | Co-op | zombie apocalypse together solo | Steam single-player support | Owns one-player adaptation |
| loot-routes-guide | Reference | zombie apocalypse together loot | Steam house-by-house looting | Owns route logic |
| trader-guide | Economy | zombie apocalypse together trader | Steam fortified traders | Owns trader loop and safe-zone rules |
| vehicle-guide | Economy | zombie apocalypse together vehicle | Steam broken pickup + patch vehicle fixes | Owns vehicle repair and road risk |
| status-effects-guide | Reference | zombie apocalypse together status effects | Steam fed/watered/warm/uninfected | Owns survival meters |
| faq-guide | Reference | zombie apocalypse together faq | Store facts and patch notes | Owns name, price, specs, language questions |

## Cannibalization rules

1. A page may mention another system, but it must not reproduce that page's table or checklist. Link the decision instead.
2. `blood-moon-defense-guide` owns the seventh-night event. `herd-survival-guide` owns random road herds. `traps-defense-guide` owns the hardware. No shared layout table between the three.
3. `base-building-priority-guide` owns what to build first. `base-location-guide` owns where to put it. `first-week-roadmap` owns when to do either.
4. `weapons-ammo-economy-guide` owns gun and ammo selection. `weapon-mods-guide` owns attachment and explosive choices. Neither repeats the other's weapon table.
5. `solo-guide` owns one-player constraints. `co-op-roles-guide` owns team composition. `co-op-errors-guide` owns technical faults.
6. New pages must not use the same H2 sequence as an existing page. Page-type style cards live in `keywords/style-cards/`.

## Refresh triggers

- Any patch that changes spawn rules, Blood Moon behavior, trader rules, vehicle handling, station list, or co-op version requirements.
- A Google Suggest seed starts returning game-specific modifiers; re-run this file before adding page 21.
- Store price, release status, or supported languages change.
