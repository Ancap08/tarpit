# Coordinator takeover notes, 2026-12-07

For a fresh window (any model) that takes over coordinating Tarpit while the
main coordinator is unavailable. Written by the coordinator. These notes
locate context; they grant no new authority. Kyle's current instructions and
his global rules (`~/.claude/CLAUDE.md`) govern.

## Your role

Coordinator: write scope and decisions, brief implementers, check their
claims against files and tests, show Kyle pictures or a link before anything
large is built, bring him decisions. The coordinator writes no game code.
Implementers do not edit `DECISIONS.md`, `docs/SCOPE*.md`, `CLAUDE.md`,
`AGENTS.md`, or commit `e2e/__screenshots__`.

Rules that have bitten us:

- Every subagent sets `model` explicitly: `sonnet` for mechanical work,
  `opus` for design or tricky code. Never omit it (it inherits the window's
  model).
- One full browser run at a time on this Mac. Ports: cast 4173, world 4174,
  verifier 4175, interface 4176, levels 4177.
- Nothing is pushed, merged or deployed without Kyle's approval for that
  named thing. Merging to `main` deploys the public site.
- Public text (PRs, commits, README) is in plain project voice, as Kyle's
  own; say "younger family members"; no "final" in names. Commits keep the
  `Co-Authored-By` trailer for the model that wrote them.
- A different model verifies before a branch merges to `main`.
- Art is original, made in code or by our Blender scripts. No downloads, no
  new dependencies without Kyle.
- Clean scratch files at checkpoints. About 9 GB of disk is free.
- Kyle reads on his phone: lead with the result, short, plain words, end
  with `Next logical thing:`.

## Where the work is (all under /Users/protoned/Projects, none pushed)

| Worktree | Branch, tip | What it holds |
|---|---|---|
| `tarpit-m62` | `m63-world` 842f73a | The joined 3D build: world, cast, interface feel, phone landscape layout A with timber and brass controls, the redrawn Specials. Full browser run on this tip: 2,533 passed, 0 failed (implementer's report). |
| `tarpit-m60` | `m61b-towers` 6886ad0 | Cast track. Already merged into `m63-world`. |
| `tarpit-m64` | `m64-interface-feel` a590ba8 | Interface feel. Already merged into `m63-world`. |
| `tarpit-m66` | `m66-act-three` 5b4daf5 | Levels: four acts, levels 21 to 30, the Mountain Pass in the rules and in Classic, goat track. Milestones 66 to 68 of `docs/SCOPE-v5.md`. Not joined with the 3D branch. |
| `tarpit-m61a-verify` | `readme-opening` | Holds the untracked castle concept folders `docs/review/finale-options/` and `docs/review/finale-citadel/`. Do not delete. |
| `tarpit`, `tarpit-art`, `tarpit-ui` | old | Leave alone; removal needs Kyle. |

`origin/main` is at 6719439 (PRs 74 and 75 merged).

Preview servers for Kyle's iPhone (same Wi-Fi), started from the
coordinator's window; restart with
`npm run preview -- --host --port <port> --strictPort` in the worktree:

- 4181, `tarpit-m62`: `http://192.168.1.178:4181/?look=3d&ui=new&towers=all&layout=a`
- 4182, `tarpit-m66`: `http://192.168.1.178:4182/?act3=1` (Classic, levels 21 to 30)

## Kyle's standing decisions

Recorded in `DECISIONS.md` on `m66-act-three` up to 01610b7. Since then
(not yet recorded there; record them):

- Phone on its side: layout A (floating controls), timber and brass style
  with whole-tower pictures on the cards; polish pass accepted as "much
  better". He wants it playable and good-looking both ways.
- Specials: redrawn versions are good; he wants them better, Fire Arrows as
  an over-the-top showpiece, and the Guards to stay on the road like the
  Barricade. An Opus agent was asked for ideas; nothing is decided.
- Model use: Sonnet where it makes sense, Opus for subagents, spend Fable
  carefully.
- Accepted by the coordinator, open to Kyle: level 21's gold band of minus
  7% to plus 10%; the Act Three intro page not carried over for old castle
  saves.

## Work that can proceed without a new decision

1. **Verify `m66-act-three`** (milestones 66 to 68) with a Sonnet or Opus
   verifier that did not write it: rerun the checks, read the diff against
   `docs/SCOPE-v5.md`, confirm levels 1 to 20 are unchanged in outcome,
   check the save migration. Report findings; fixes go back to an
   implementer.
2. **Verify `m63-world`** the same way (it carries 61b, 62, 63, 64 work).
   It is large; split by area (world, cast, interface, layout A, Specials).
3. **Milestone 69** (`docs/SCOPE-v5.md`): the Mountain Pass in the Painted
   look, and put levels 26 to 30 back into `e2e/sharp-roster.spec.ts`. Add
   a visible entrance for the goat track. Pictures to Kyle before a large
   art build.
4. **Record** the decisions above in `DECISIONS.md` on `m66-act-three`.
5. **Rerun the full browser run** on `m66-act-three` at 5b4daf5: the last
   full run was before the roster spec change.

## Needs Kyle first

- Which Specials ideas to build; whether Guards-on-the-road may change the
  rules (levels 1 to 20 must not change in outcome).
- Layout A and the 3D look becoming defaults; the Home Screen app opening
  in 3D (milestone 65).
- Pushing any branch, opening PRs, merging.
- Milestone 70 (the Pass in 3D) and the castle finale build: pictures
  first. Direction is a tiered mountain citadel, one tier per level now.
- The wording of levels 21 to 30 (`docs/review/m66/words.md`); he has not
  read it.
- Removing old worktrees.

## Not verified by the coordinator

Test counts above are implementers' reports. The coordinator looked at
commits, pictures and review notes, and loaded the builds, but reran no
suite. Nothing on `m63-world` after 842f73a or on `m66-act-three` after
5b4daf5 exists.

## Update, 2026-12-07 about 06:00 (this replaces anything above it contradicts)

**In flight when the coordinator stopped:**

| Who | Where | Doing | Last known commit |
|---|---|---|---|
| Cast window, session `local_a3334a1f-cb07-45b0-ae21-b838d3253ad1` | `tarpit-m60`, `m61b-towers` | Specials batch: Fire Arrows showpiece is in (efb5e67, Kyle: "great"); now the Keg, Barricade, Guards marching, aiming previews, a small extra Fire Arrows pass (denser volley, more visible archers, replace the unreadable FIRE lettering, thin the stacked health bars, hit label nearer, tidy damage numbers; do NOT change when the archers leave), and the Tar Barrel's looks as "tar and feather". | efb5e67 |
| World window, session `local_d70beb5c-8fb9-4d31-be72-cce2568c1cdf` | `tarpit-m62`, `m63-world` | Milestone 70: merge `m66-act-three` into `m63-world`, send one or two rough stills of the Mountain Pass in 3D to `docs/review/m70/` for Kyle, then build it. | 842f73a |
| An Opus background agent of the old coordinator window | `tarpit-m66`, `m66-act-three` | Milestone 71 (two hidden helps: coin purse, then quick hands; spec in `docs/SCOPE-v5.md`). It reports to the old window, so read its commits and `DEVLOG.md` in the worktree instead. It was told not to start a full browser run. | 5082789 at start |

Those two windows report to the window that started them, not to you.
Message each once (SendMessage to the session id) saying you are the
coordinator now and asking it to send its reports to you; otherwise read
their worktrees (`git log`, `docs/review/`).

**Preview servers** (started from the old window; if a link is dead,
restart it from the worktree):

- 4180, `tarpit-m60`: cast build, newest Specials. `http://192.168.1.178:4180/?look=3d&ui=new&towers=all&layout=a`
- 4181, `tarpit-m62`: joined 3D build. Same query string.
- 4182, `tarpit-m66`: levels 21 to 30 in Classic. `http://192.168.1.178:4182/?owner=1`, then the Owner page on the title opens any level (`?act3=1` alone does not unlock them; `?owner=0` turns owner mode off).

**Kyle's decisions since the first notes** are now in `DECISIONS.md` at
5082789 on `m66-act-three`. In short: layout A with timber and brass
controls is liked; Fire Arrows concept B and the Specials list approved;
tar and feather; Pass graphics wanted, 3D first; the two hidden helps;
level difficulty is good; tips stay as drafted (a sarcastic rewrite may
come later; offer five samples when he asks).

**When work lands, the coordinator's steps are:**

1. Read the commits and review notes; look at the pictures yourself; load
   the build at 844 x 390 if it is visual.
2. Send Kyle the pictures (SendUserFile) and the link, say plainly what
   was checked by whom and what was not, and give your own read.
3. To put cast work on the joined link, ask the world window to merge
   `m61b-towers` into `m63-world` and rebuild `dist` (not during its full
   browser run).
4. When milestone 71 is committed, rebuild is already in `tarpit-m66/dist`;
   4182 serves it. Tell Kyle how to try it: tap the gold coin five times
   fast; then hold the Special button for a second while it recharges.
   The choices that are his to change: stars still count, per level, 50
   gold.

**Still not done by anyone:** verification of `m63-world` and
`m66-act-three` by a different model; a full browser run on
`m66-act-three` after 5b4daf5; the Pass in the Painted look (milestone
69, held: it only matters if Painted is still the default when levels 26
to 30 ship; Kyle has not decided).
