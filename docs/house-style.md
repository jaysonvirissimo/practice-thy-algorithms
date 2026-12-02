# House style: whimsical Medieval/Renaissance fintech

Every problem in *Practice Thy Algorithms*, coding or Foundations, uses one voice. Modern fintech and
regtech problems (fraud detection, reconciliation, audits, ledgers, compliance checks, settlement,
credit risk) are told as their medieval and Renaissance ancestors. Clerks, notaries, auditors and
customs houses do the work, and the problem is played straight with a wink. A new problem follows
this guide even when nobody asks for it.

## Setting

Western and Central European commerce, roughly 1200–1650.

- **Places:** Florence, Venice and the Rialto, Genoa, Lucca, Siena, Rome, Augsburg, Lübeck and the
  Hanseatic towns, Bruges, the Antwerp bourse, the Champagne fairs, the Rhine tolls, a manor and its
  tithe barn.
- **Roles:** notary, auditor, comptroller, assayer, factor, broker, moneychanger, reeve, steward,
  customs clerk, toll-keeper, scrivener, guild warden, exchequer official.
- **Artifacts:** ledgers, registers, rolls, indexes, bills of exchange, manifests, seals and stamps,
  tallies, petitions, ordinances; florins, ducats, grains of weight.

Use a generic role ("a Florentine notary", "a Lucchese banking house") rather than a real person or
firm. The Medici, the Fuggers and named historical figures are not characters. Avoid anachronisms in
the story: no "database", "app", "user", "account login" or "dollars". The formal specification
sentence (below) still uses plain technical terms such as "array", "string" and "integer".

## Map the data to the story

Every input means something in the world, and so does every edge case. That's where much of the
charm lives:

- Negative invoice numbers are credit notes, and zero is the notary's own expenses
  (`contains_duplicate`).
- A lowercase `x` is an ordinary inspection mark, and only a capital `X` is a seizure
  (`swift_seizure`).
- A negative balance is a debt the client owes the house (`greatest_balance`).

Typical structure-to-artifact mappings:

| Structure | In the world |
|---|---|
| array | register, roll, book of balances |
| sorted array | index, a register kept in ascending order |
| string | record of seals or stamps, manifest letters |
| pair of arrays | two banks' rolls compared |
| linked list | chain of endorsements on a bill, a courier relay |
| tree | a guild's hierarchy, a house's branches and agents |
| graph | trade routes, correspondent banks, toll stations |
| intervals | fair seasons, loan terms, tenancies |
| matrix | a counting board, warehouse bays, a ledger's columns |

## Description template

In this order:

1. **Scene.** One or two sentences that set the place and the role and carry the problem's single
   comic detail, if it has one.
2. **Specification.** One formal sentence: "Implement a function that…" (coding) or
   "Determine…" (Foundations). It gives the input and output shape in precise technical terms.
3. **Worked example.** One concrete input and its result, with the reason when it isn't obvious.
4. **Constraints.** Sizes ("up to 100,000 entries", or `10^5`), value ranges, and what unusual
   values mean in the world.

The general rules in CLAUDE.md still apply. Describe *what* to compute, never *how*: no technique
names and no complexity in the description. The technique belongs in `hints`.

## The whimsy dial

- Use **at most one** wry detail per problem, and usually exactly one. A plainly told scene is fine
  (*The Augsburg Bill Index* has none). Models: the notary whose new velvet hat aroused the
  auditors' suspicions; the assayer who blames a goose for eating the stamp; the clerk who keeps
  reading the manifest after the first seizure; the merchant excused from the treasurer's
  interminable second briefing.
- Aim the humour at people and institutions inside the story, never at the reader.
- Prefer dry understatement over slapstick, puns or mock-archaic spelling ("ye olde").
- The specification must stay exact. A joke never blurs a requirement.
- Inefficient procedures make good comedy. When a problem asks for something better than the
  obvious method, let a character embody the obvious method (the elderly clerk comparing every
  balance against every other), without naming the better technique.

## Naming

- **Title:** usually "The <Role or Place>'s <Thing>" (*The Notary's Twice-Paid Invoice*) or
  "The <Place> <Thing>" (*The Augsburg Bill Index*). Begin with "The" unless it reads badly.
- **JSON key:** keep a descriptive, algorithmic snake_case key (`contains_duplicate`,
  `augsburg_bill_index`). The key is internal and also names persisted progress, so never rename
  an existing one.
- **Function and argument names:** in-world and consistent across all four languages, in each
  language's casing: `findBill(billNumbers, sought)` / `find_bill(bill_numbers, sought)`,
  `hasSeizure(manifest)`.
- **`parameters[].description`:** in-world ("Invoice numbers in the notary's payment register").

## Test cases

- Write each `description` as an in-world "should …" sentence that says what the case checks:
  "should expose invoice 1 paid on both the first and fourth entries", "should follow the first
  bank's roll rather than numerical or second-roll order".
- Keep values plausible for the story, such as account and bill numbers like 104 or 117 and
  balances in florins. Boundary cases (empty, single, extreme values) are still required.

## Hints

Follow the usual graduated three-hint progression.

1. **Hint 1** poses the key question in the story's terms ("As the auditor reads each invoice, what
   record would reveal whether it has already been paid?").
2. **Hints 2 and 3** may name the technique and the implementation plainly, keeping the in-world
   nouns where it costs nothing.

## Vocabulary

Any period term a modern reader may not know (*folio*, *reeve*, *tithe*, *bourse*) gets a
`shared/glossary.json` entry under the Wiktionary rules in CLAUDE.md. Prefer terms that are both
accurate and guessable from context.

## Sensitivity

Don't attach usury, fraud, greed or vice to any religious or ethnic group. Medieval moneylending
tropes in particular carry an antisemitic history. Villains, suspects and figures of fun are
professions and institutions (a notary, a toll-keeper, a banking house), never peoples.

## Models

Read these before writing a new problem. They are the canonical examples of the voice.

- **Coding:** `contains_duplicate` (*The Notary's Twice-Paid Invoice*), `array_intersection`
  (*The Rialto's Double-Booked Debtors*), `swift_seizure` (*The Customs Clerk's Swift Seizure*).
- **Foundations:** `venetian_account_register`, `usurers_reckoning`, `jubilee_audit_year`.

## Backlog

The 25 generic coding problems removed in commit `8fcbdfb` are waiting for themed rewrites. To list the
ones not yet revived:

```bash
jq -rn --slurpfile old <(git show 8fcbdfb^:shared/problems.json) --slurpfile new shared/problems.json \
  '$old[0] | to_entries[] | select(.value.kind != "analysis" and $new[0][.key] == null) | "\(.key)\t\(.value.title)"'
```

A revived problem may take a new key. If so, this list won't notice, so check titles too.

When reviving one, keep its algorithmic coverage (the shapes and edge cases its tests exercised) and
rewrite everything a reader sees in this style: title, description, parameter names and
descriptions, function names, test-case descriptions and hints.
