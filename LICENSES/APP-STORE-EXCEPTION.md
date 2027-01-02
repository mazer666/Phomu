# The Phomu App Store Exception

> **Additional permission under the GNU Affero General Public License,
> version 3, section 7.**

---

## 1. What this document is

Phomu is licensed under the **GNU Affero General Public License, version 3 or
later** — **AGPL-3.0-or-later**. The full licence text is in [`LICENSE`](../LICENSE).

AGPL-3.0 §7 permits the copyright holders of a covered work to grant further
permissions, _"in the form of a separately written license, or stated as
exceptions"_. This document is that separately written permission. It is an
**additional permission**, not a change of licence.

This permission exists for one reason: the Apple App Store — and every other
app-store distribution service — imposes terms of service, usage rules and
digital-rights-management requirements that would otherwise be read as further
restrictions on the covered work. The permission removes that single conflict
and nothing else.

The decision behind this document is recorded in
[`docs/adr/ADR-0007-apple-distribution-and-licensing-strategy.md`](../docs/adr/ADR-0007-apple-distribution-and-licensing-strategy.md).
The reasoning behind it is recorded in
[`docs/licensing/APPLE-LICENSING.md`](../docs/licensing/APPLE-LICENSING.md).

---

## 2. The grant

> **Additional permission under GNU Affero General Public License version 3
> section 7:**
>
> The copyright holders grant permission to convey the covered work through
> application distribution services operated by third parties — including but
> not limited to the Apple App Store, Google Play and alternative app
> marketplaces — notwithstanding any terms of service, usage rules or digital
> distribution requirements of such services that might otherwise be read as
> further restrictions under this License, provided that the complete
> corresponding source of the conveyed work remains available to its users as
> this License requires.

---

## 3. What this permission does not do

This permission is narrow. It does **not**:

1. **Change the licence of the work.** The work stays licensed under
   AGPL-3.0-or-later, in its entirety. There is no dual licensing, no
   relicensing to a weaker licence and no exception for any part of the
   source tree.
2. **Weaken the source obligation.** The obligation of §13 of the AGPL — the
   complete corresponding source of the running program — remains in force
   for every distribution through an app-store distribution service. The
   source travels with the binary; it does not replace it.
3. **Weaken the licence notice.** Every copy of the work still carries the
   licence notice of the AGPL, and the notice of this permission.
4. **Allow further restrictions by Phomu.** Nothing in this permission allows
   the project to impose additional restrictions on the covered work beyond
   those of the AGPL. The permission resolves a conflict between two sets of
   terms; it does not create room for a third.
5. **Extend to other rights.** The permission does not touch the patent
   rights, the trademark rights, the privacy obligations or the terms of any
   service that Phomu uses — it only removes the conflict described in §1.
6. **Cover third-party components.** The permission applies to the covered
   work of Phomu. The components that Phomu uses keep their own licences and
   their own terms.

---

## 4. The conditions of the grant

The permission in §2 is granted under these conditions:

1. **The complete corresponding source.** The conveyed work is accompanied by
   — or points to — the complete corresponding source of the version that is
   conveyed, in the form the AGPL requires, and the notice required by §13
   of the AGPL is given.
2. **The licence notice.** Every copy of the work carries the notice of the
   AGPL-3.0-or-later and a notice indicating where this permission can be
   found — this document, in the repository of the work.
3. **No further restrictions by the project.** The project imposes no
   further restrictions on the conveyed work beyond the terms of the AGPL and
   the terms of this permission.
4. **No change of the terms.** The terms of this permission travel with the
   work. A distributor may not alter them.

---

## 5. The revocation of the permission

Section 7 of the AGPL gives every recipient of a copy of the work the right
to remove this additional permission from that copy. Accordingly:

1. **Per copy.** Any recipient of a copy of the covered work may remove this
   permission from that copy. The copy then travels under the terms of the
   AGPL alone.
2. **Per contributor.** A copyright holder may withdraw the consent on which
   this permission rests. From the moment of the withdrawal, this permission
   no longer covers the contributions of that holder, and the work as
   distributed from the repository no longer carries it with respect to those
   contributions.
3. **The work as distributed.** Removing the permission from a covered work
   is permitted by section 7 of the License, but the work as distributed from
   this repository carries it.
4. **No retroactive effect on other copies.** The withdrawal of one holder
   does not change the terms under which copies that were already conveyed
   and that carry the permission were conveyed.

---

## 6. The copyright holders and the date of the grant

A §7 additional permission can only be granted by the copyright holders.
The grant therefore names them.

| Copyright holder                                        | Scope of the grant                   | Date of the grant                                                           |
| ------------------------------------------------------- | ------------------------------------ | --------------------------------------------------------------------------- |
| Volker Kowarsch (`mazer666`) — the owner of the project | The whole work                       | 2027-01-02, by the owner decision recorded in ADR-0007                      |
| Every further contributor of the repository             | The contributions of the contributor | The date of the consent recorded in [`CONTRIBUTING.md`](../CONTRIBUTING.md) |

**The condition of the publication.** This permission may only be published —
and the work may only be conveyed through an app-store distribution service —
once **every** copyright holder has consented to it. The consent of the
holders named above is a **prerequisite for the first TestFlight upload**, not
follow-up work. Until the last consent is recorded, the work is distributed
under the terms of the AGPL alone, and no app-store build is lawful.

The consents given so far are recorded in the pull requests and in
[`CONTRIBUTING.md`](../CONTRIBUTING.md).

---

## 7. The relation to the licence of the work

This permission is an addition under §7 of the AGPL-3.0-or-later. The work
itself keeps its licence:

- The work is licensed under **AGPL-3.0-or-later**.
- This permission adds one distribution channel to the set of channels the
  licence allows.
- Nothing else about the work changes. The core is not relicensed, not
  dual-licensed and not made available under a weaker licence. The web
  application remains the primary and the fallback channel of the product and
  is unaffected by this document.

---

## 8. Where the terms are found

Section 7 of the AGPL requires a statement in the source files or a notice
indicating where the applicable terms can be found. The terms are found here:

- **This document:** [`LICENSES/APP-STORE-EXCEPTION.md`](APP-STORE-EXCEPTION.md)
- **The licence of the work:** [`LICENSE`](../LICENSE) and [`LICENSE.md`](../LICENSE.md)
- **The reasoning and the sources:** [`docs/licensing/APPLE-LICENSING.md`](../docs/licensing/APPLE-LICENSING.md)
- **The decision:** [`docs/adr/ADR-0007-apple-distribution-and-licensing-strategy.md`](../docs/adr/ADR-0007-apple-distribution-and-licensing-strategy.md)
- **The consent of the contributors:** [`CONTRIBUTING.md`](../CONTRIBUTING.md)
