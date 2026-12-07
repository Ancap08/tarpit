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
