# CitizenDesk design system

The palette below is fixed by the group. Tokens live in `app/globals.css` under `@theme`; use the
token class (right-hand column) in components, never the raw hex.

## How the pages are built

- **Typeface:** Public Sans (a face drawn for government services), one family, weights 400 / 600 / 700.
  Sentence case everywhere.
- **Page background:** `linear-gradient(145deg, #EFF6F2 0%, #DCEBE3 100%)`, fixed.
- **Auth pages (`/login`, `/signup`):** one frame (`bg-frame`, 28px radius, frame shadow) holding
  the form on the left and the timeline card on the right. The timeline card carries the four
  questions CitizenDesk answers. Inner radius = outer radius − padding (28 − 12 = 16).
- **Signed-in pages:** `.page-shell` + sticky translucent header + `.page-main` (centred 1132px
  column). Use `.page-eyebrow` and `.page-lead` for section intros; `.directory-hero` for the
  directory landing band. Choice options use `.choice-card` or the same border/surface tokens.
- **Dashboard:** no sidebar until there is more than one destination. The greeting is the `h1`;
  the line under it states the one fact that matters for that role. Panels (`.panel`) sit on a
  3- or 12-column grid with a 16px gutter.
- **Timeline card** (`.timeline-card`): `linear-gradient(110deg, #115D3E, #1A7B53)`. Used for
  progress through stages (registration review now; application stages later). Done step
  `bg-step-done`, current step white, upcoming step `bg-white/[0.13]`.
- **Colour budget:** green fills only on the primary action, the timeline card and selected
  states. Everything else is the light surfaces and dark-green text.
- **Radii:** frame 28, cards and panels 16, choice cards 14, inputs and buttons 12, small buttons 10.
- **Motion:** feedback only. Buttons press to `scale: 0.96` over 150ms; inputs and choices
  transition border and background over 150ms. Nothing animates on page load.
- **Data honesty:** dashboards show real rows and real counts. Zero is printed as 0, a missing
  value as an em dash, and an empty panel says what will appear there. No sample numbers.

## Accessibility notes

- Smallest text colour allowed on light surfaces is `text-secondary` (#557568, 5.3:1).
  `text-muted` (#668074) is for 18px+ text only. `#8AA095` and lighter are decorative only.
- Focus: 2px `#239463` outline on every focusable element; inputs also get the focus ring.
- `--color-danger` (#A12A1D) and `--color-danger-surface` are additions for error messages; the
  group palette has no error colour.
- Known gap: the fixed input border (#D5E3DB) is below 3:1 against the input background. Inputs
  rely on their label and fill to be found. Raise it with the group before launch.

## Primary green palette

| Usage | Value | Token class |
|---|---|---|
| Primary action | `#146D48` | `primary` |
| Primary action hover | `#0F5D3C` | `primary-hover` |
| Brand green | `#16744B` | `brand` |
| Selected state | `#168253` | `selected` |
| Accent green | `#178053` | `accent` |
| Verified green | `#188056` | `verified` |
| Information green | `#158155` | `info` |
| Discount green | `#158253` | `discount` |
| Focus green | `#239463` | `focus` |
| Timeline dark | `#115D3E` | `timeline-dark` |
| Timeline light | `#1A7B53` | `timeline-light` |
| Completed step | `#65A888` | `step-done` |

## Dark green text palette

| Usage | Value | Token class |
|---|---|---|
| Main body text | `#173B2E` | `ink` |
| Primary headings | `#123B2B` | `heading` |
| Brand text | `#143D2D` | `brand-ink` |
| Total text | `#163F2E` | `total-ink` |
| Strong informational text | `#27533F` | `strong` |
| Field labels | `#294F3E` | `label` |
| Item labels | `#315544` | `item` |
| Icon/navigation text | `#315645` | `nav` |
| Choice text | `#345545` | `choice` |
| Supporting dark text | `#264C3B` | `support` |
| Notice text | `#456758` | `notice-ink` |
| Secondary action text | `#557568` | `secondary` |

## Muted text palette

| Usage | Value | Token class |
|---|---|---|
| Intro text | `#668074` | `muted` |
| Choice description | `#758C80` | `choice-desc` |
| Supporting copy | `#758D81` | `support-copy` |
| Input suffix | `#7C9287` | `suffix` |
| Item description | `#8A9D94` | `item-desc` |
| Fine print | `#8AA095` | `fine` |
| Inactive step | `#91A69B` | `inactive` |
| Disabled radio | `#B2C5BB` | `disabled` |
| Timeline eyebrow | `#B9D9CA` | `timeline-eyebrow` |
| Timeline detail | `#CCE1D7` | `timeline-detail` |

## Light green surface palette

| Usage | Value | Token class |
|---|---|---|
| Main canvas | `#E8F1EC` | `canvas` |
| Main frame | `#FBFDFB` | `frame` |
| Input background | `#F8FBF9` | `input` |
| Notice background | `#EDF7F1` | `notice` |
| Selected choice background | `#F1F8F4` | `selected-surface` |
| Total background | `#F0F7F3` | `total` |
| Protection note background | `#F7FBF8` | `protect` |
| Icon hover background | `#EDF5F0` | `hover` |
| Exemption/accent background | `#E4F2EA` | `accent-surface` |
| Success ring | `#E8F5ED` | `success-ring` |
| Shield background | `#DFF0E6` | `shield` |
| Ambient green | `#C2E1D0` | `ambient` (text selection) |
| Ambient border | `#D2E7DB` | `ambient-border` |
| Background gradient start | `#EFF6F2` | `page-start` |
| Background gradient end | `#DCEBE3` | `page-end` |

## Borders and dividers

| Usage | Value | Token class |
|---|---|---|
| Header border | `#E1ECE6` | `line-header` |
| Card divider | `#E2ECE6` | `line-divider` |
| Card border | `#DCE8E1` | `line` |
| Input border | `#D5E3DB` | `line-input` |
| Choice border | `#D6E4DC` | `line-choice` |
| Language control border | `#D8E7DF` | `line-lang` |
| Step divider | `#D9E6DF` | `line-step-soft` |
| Protection border | `#D9EADF` | `line-protect` |
| Step circle border | `#CFDED6` | `line-step` |
| Light item divider | `#EDF2EF` | `line-item` |

## Shadows and transparent colours

| Usage | Value | Token |
|---|---|---|
| Frame shadow | `rgba(25, 65, 48, 0.18)` + `rgba(25, 65, 48, 0.08)` | `shadow-frame` |
| Card shadow | `rgba(23, 76, 53, 0.045)` | `shadow-card` |
| Button shadow | `rgba(20, 109, 72, 0.18)` | `shadow-button` |
| Timeline shadow | `rgba(17, 93, 62, 0.16)` | `shadow-timeline` |
| Focus ring | `rgba(35, 148, 99, 0.10)` | on `.field-input:focus` |
| Timeline translucent elements | `rgba(255, 255, 255, 0.13)` | `bg-white/[0.13]` |
| Ambient highlight | `rgba(149, 207, 177, 0.35)` | unused so far |
| Translucent white surface | `rgba(255, 255, 255, 0.85)` | unused so far |

Rows with no token class are part of the palette but not used by a component yet. Add the token
to `app/globals.css` when you first need one.
