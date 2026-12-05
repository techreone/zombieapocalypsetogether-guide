---
title: "Zombie Apocalypse Together Multiplayer Errors Guide"
mainKeyword: "Zombie Apocalypse Together multiplayer errors"
description: "Fix Zombie Apocalypse Together co-op problems: version mismatch, host world settings, lobby locks, 0x11C7 and lost progress after a reconnect."
lastUpdated: "2026-12-05"
date: "2026-11-30"
img: "/images/guides/co-op-errors-guide.webp"
imgAlt: "Two survivors walking through a dark metro tunnel in Zombie Apocalypse Together"
humanized: true
humanizedAt: "2026-12-05"
related: ["co-op-roles-guide", "first-day-survival-guide", "faq-guide"]
---

# Zombie Apocalypse Together Multiplayer Errors Guide

**Updated 2026-12-05.** Verified against the Steam store page and official patch notes v0.1.1 through v0.1.6. The [v0.1.6 patch notes](/guides/zombie-apocalypse-together-v0-1-6-update-2026-12-05) cover the Steam Cloud saves and world settings added in the newest build.
> Official source: [Steam store page](https://store.steampowered.com/app/5239830/) and the [official patch notes](https://store.steampowered.com/news/app/5239830).


Zombie Apocalypse Together is a host-based online co-op game: one player's world is the world everyone joins. That single fact explains most of the errors players report. When a friend cannot join, when the lobby locks, or when progress seems to vanish after a reconnect, the problem usually sits between a version mismatch and a host who is still holding the old save. This guide lists the documented fixes first and the workarounds second, and it marks the one Windows error you should not blindly "fix". For role setup once everyone is in, read the [co-op roles guide](/guides/co-op-roles-guide).

> [!warning] Everyone must be on the same build
> Patch v0.1.6 states that all players need v0.1.6 to play together, and that saves and worlds carry over. If one person is on an older build, the join can fail before any world settings are exchanged. Update every client before you troubleshoot anything else.

## How the co-op model works

The store page describes online co-op for 1–4 players with built-in voice and text chat. Patch v0.1.3 raised lobbies to 8 players, with 7–8 marked experimental. The patch notes refer to "joining a friend's existing world" and to a host sending world settings, which is the model the game currently uses.



![Two survivors walking through a dark metro tunnel in Zombie Apocalypse Together](/images/inline/co-op-errors-guide.webp)There is no dedicated-server option described on the store page. The host's session is the world. If the host leaves, the session ends. Plan around that:

- The host should be the player with the best connection and the most stable schedule.
- The host backs up the world before a big session.
- Guests do not start a second world and expect progress to merge.
- Nobody should be hosting from a machine that sleeps or updates mid-session.

## Before you invite anyone

- [ ] Every player on the same game version
- [ ] Host has loaded the correct world, not a new one
- [ ] Host has a backup of the save
- [ ] Voice chat tested in the lobby
- [ ] Player names agreed (so storage and callouts stay clear)
- [ ] Difficulty and world settings confirmed out loud

The last item matters more than it sounds. A guest who expects a relaxed build session and joins a Blood Moon night will not have a good time. Confirm the day number before you invite. New groups should also agree on a [first-day plan](/guides/first-day-survival-guide) before the world loads, so nobody is learning the controls at dusk.

## Common errors and fixes

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Friend cannot join at all | Different game version | Update both clients to v0.1.6; restart Steam after updating |
| "Host didn't send world settings" | Lobby handshake bug fixed in v0.1.3 | Update to v0.1.6, then re-invite |
| Menu unclickable after leaving a lobby | Lobby exit bug fixed in v0.1.3 | Update; if it persists, restart the game |
| Death bag missing after reconnect | Fixed in v0.1.2 | Update; report a new case with the in-game reporter |
| Spawning next to or inside a zombie | Spawn fixes in v0.1.1 and v0.1.3 | Update; avoid rejoining during an active horde |
| Joining a friend's existing world fails | Fixed in v0.1.2 | Update; have the host reload the world first |
| Windows blocks the game with 0x11C7 | Smart App Control on an unsigned build | Read the warning below before changing anything |
| Progress looks different for each player | Different worlds or a host change | Confirm everyone is in the same session and the same save |

### The 0x11C7 warning

The v0.1.3 notes call this out as a known issue. On Windows 11, Smart App Control can block the build with error 0x11C7 because the executable is not signed. The developers state this is not a virus warning. They also warn that turning Smart App Control off may be irreversible on some PCs.

Do not disable a Windows security feature just to launch a game. Try the normal routes first: verify the game files, whitelist the install folder, update Windows, and check whether a newer signed build is available. If you do decide to change Smart App Control, understand that you may not be able to turn it back on without reinstalling Windows.

## Room codes and invites

The store page does not document a room-code system. What it does document is a lobby and online co-op, and the patch notes talk about joining a friend's world. In practice, invites go through the platform's friend and lobby flow rather than a typed code.

If you are trying to join and there is no obvious code field, do not invent one. Ask the host to send a platform invite, confirm the host is actually in the world (not the main menu), and confirm the lobby is not full.

> [!guide] co-op-roles-guide

## Progress and saves

Treat the host's save as the single source of truth. Guests are visitors to that world. This has three consequences:

1. **Do not host from two machines.** If two players each load a copy of the world, you now have two timelines.
2. **Back up before major nights.** A Blood Moon, a big build or a long session is worth a backup.
3. **Reconnect before you restart.** If a guest drops, rejoin the same session first. Starting a new world to "fix" it creates the progress mismatch you were trying to avoid.

If a death bag or placed item seems missing after a reconnect, check the v0.1.2 fix list before assuming the save is corrupted. Several reconnect-related inventory bugs were fixed in that patch.

## When the lobby will not work

Work through this order, and stop when it works:

1. Update every client to the same build.
2. Restart Steam on the host and the guest.
3. Have the host load the world and stand in it before inviting.
4. Invite through the platform friend list, not an old invite.
5. Try a different host on the same save backup.
6. Check Windows security blocks (0x11C7) and antivirus quarantine.
7. Use the in-game bug report if the error is reproducible.

Do not reinstall the game first. It is the slowest step and it rarely fixes a version mismatch.

## Co-op etiquette that prevents errors

- Say the day number when you invite.
- Say when you are leaving the base, and when you expect to be back.
- Do not take the shared storage stack "for now".
- Do not start the Blood Moon alone because everyone else is looting.
- Tell the group when you are bleeding or infected.
- Log out inside the wall, with the door barred.

Most "multiplayer errors" in survival games are actually coordination errors. The technical fixes are finite; the coordination habits are what keep a group together.

## FAQ

### Is there a dedicated server?

The store page describes online co-op, not a dedicated-server option. The host's session is the world, and the host leaving ends it.

### Can I join a friend's world with a different version?

No. Patch v0.1.6 requires all players to be on v0.1.6. Keep every client updated before a session.

### Does my character progress carry between worlds?

The save model is host-based, and the store page does not document cross-world character transfer. Treat each host's world as its own save and ask before assuming.

### Why did my death bag disappear after reconnecting?

That was a documented bug fixed in v0.1.2. Update first, then report a fresh case in-game if it still happens.

### Where are the official sources?

The [Steam store page](https://store.steampowered.com/app/5239830/Zombie_Apocalypse_Together/) covers co-op and chat. The [Steam news hub](https://steamcommunity.com/app/5239830/allnews/) has the v0.1.1–v0.1.3 fixes and the 0x11C7 notice. Player reports belong in the [community discussions](https://steamcommunity.com/app/5239830/discussions/).
