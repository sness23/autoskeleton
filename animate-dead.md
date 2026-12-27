# Animate Dead: how many per slot

Nezznar at wizard level 10. Zombies and skeletons work the same way: each body becomes one or the other (a zombie needs a corpse, a skeleton needs bones). The rules behind this are in `necromancer-rules.md`.

## The rules that set the numbers

- **Animate Dead (2024):** a 3rd-level slot raises **1** new undead, **or** reasserts control over up to **4** you already have. Each slot level above 3rd adds **+2** to either.
- **Undead Thralls (level 6):** every cast of Animate Dead counts **one level higher**, and there's **one free cast** per Long Rest with no slot. This assumes the DM counts that "effective level" as a higher slot.
- **Casting time is 1 minute,** so raising and maintaining happen before a fight, not during one.

## Two numbers per cast: new and maintenance

- **New:** how many undead the cast raises.
- **Maintenance** (in brackets below): how many undead you already have that the cast keeps under your control.

Each cast does **one or the other**, never both.

**Why maintenance matters:** an undead obeys you for **24 hours**. Recast Animate Dead before then to renew control of up to the maintenance number. If you skip it, those undead stay undead but stop obeying you and attack whatever is nearby.

## Per cast

| You spend | Counts as | New | Maintenance |
|---|---|---|---|
| 3rd-level slot | 4th | 3 | 6 |
| 4th-level slot | 5th | 5 | 8 |
| 5th-level slot | 6th | 7 | 10 |
| Free Thralls cast (once a day) | 4th | 3 | 6 |
| Arcane Recovery (gets back one 5th-level slot) | 6th | 7 | 10 |

## Slot by slot, like the sheet's slot boxes

New, with maintenance in brackets:

| Slot level | Slot 1 | Slot 2 | Slot 3 | Total |
|---|---|---|---|---|
| 3rd | 3 (6) | 3 (6) | 3 (6) | 9 (18) |
| 4th | 5 (8) | 5 (8) | 5 (8) | 15 (24) |
| 5th | 7 (10) | 7 (10) | | 14 (20) |
| Free Thralls cast | 3 (6) | | | 3 (6) |
| Arcane Recovery | 7 (10) | | | 7 (10) |
| **All 10 casts** | | | | **48 (78)** |

- **48** is the most new undead in one day, if every cast raises.
- **78** is the most you can keep under control, if every cast maintains. That's the army's ceiling.

## Keeping the army of 70

| Casts | Maintenance |
|---|---|
| 2 × 5th-level slot | 20 |
| 3 × 4th-level slot | 24 |
| 2 × 3rd-level slot | 12 |
| Free Thralls cast | 6 |
| Arcane Recovery (one 5th) | 10 |
| **Total** | **72** |

That covers all 70 and leaves **one 3rd-level slot** for Fireball, Counterspell or anything else. Arcane Recovery happens on a Short Rest, so recover the slot first, then cast.

## The army now (2026-12-26)

70 undead: 60 skeletons (A1–F10, 23 HP) and 10 zombies (Z1–Z10, 25 HP), named after people the party killed in the old campaign. See `roster.json` and `campaign-notes.md`.
