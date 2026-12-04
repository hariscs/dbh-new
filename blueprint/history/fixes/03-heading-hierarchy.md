# Heading hierarchy sitewide

**Type:** Fix

## The problem

Audit of the 444 prerendered pages (production build, 2026-12-01): only 20 pages
have exactly one `<h1>` and no skipped levels. 403 pages have several `<h1>`s
and skips (h2->h4 950, h1->h3 271, h2->h6 67, h1->h6 62, h2->h5 2, h1->h5 1);
18 have no `<h1>`. The HeadingsMap extension flags all of it.

Causes, widest first:

- Shared chrome: mega-menu column titles (`h3`, `PrimaryNav.tsx`, twice per page),
  footer column titles (`h2`, `Footer.tsx`), exit popup title (`h2`).
- Facility cards block `f407a3e` copy-pasted into 42 files: 10 card titles as
  `h1` plus 3 `h2` labels per card (400 pages).
- Geo templates (`LocationServedUsa{Ca*,Fl*,Tn*,Ny}`, 22 files, 246 pages):
  counters `h3`, "Without/With treatment" `h4`, feature cards `h4`, staff
  names/roles `h2`.
- CRO1/CRO2 national templates (62 pages): `h6` eyebrow after the `h1`, author
  box `h6`/`h1`, testimonial names `h1`, roles `h2`.
- Blog/CRO1 family (`LocationServedUsaAlcohol`, 13 per-drug templates,
  `AlumniRehabProgram`, 67 pages): author box `h6`, "Table of Contents" `h4`.
- Hardcoded pages: Home (15 `h1`, hero is an `h2` pair), PrivacyPolicy (also
  `/terms-of-service`), ContactUs, MeetTheTeam, Elementor656, DrugIndex,
  ReviewUsCallSupportCenter, not-found (no `h1`), OurFacilities (2 `h1`),
  PpcMetaChatStandard, RehabAdmission, ClientOutcomesPageDev (skips).
- Not prerendered, check live: `Blogs.tsx` (12 `h1` in source), `AuthorDetail`,
  `facilityTemplate.ts`.

Out of scope (listed for WordPress, no code change): 47 bare `<h4>` under `<h2>`
in WordPress body HTML on 28 pages; escaped `&lt;p&gt;` inside geo card fields;
404/empty pages (`/our_locations/*`, `/location-served/usa/ca`,
`/location-served/usa/ca/northern`); `next.config.ts` redirects.

## The fix

Zero visual change. Each element keeps its look through an `as-hN` class where
N is its OLD level; every existing class stays.

- Real headings move to the correct level: `h4` under an `h2` becomes
  `h3 className="as-h4 ..."`.
- Text that is not a heading (menu/footer titles, counters, names, roles,
  labels, eyebrows, CTA lines, author box, popup title) becomes
  `p className="as-hN ..."`.
- Missing `h1`: promote the visible page title to `h1` with `as-h` of its old
  level. Never a hidden `h1`.
- `src/app/heading-levels.css` (imported in `layout.tsx` after `base.css`)
  reproduces the `base.css` tag rules (`h1..h6` weight 500, line-height 1.2,
  `margin-block: .5rem 1rem`, sizes 2.5/2/1.75/1.5/1.25/1rem) at specificity
  0,0,2 via `body :is(p, div, h1..h6):where(.as-hN)`: beats the 0,0,1 tag rules
  (`h2 {}`, `p {}`), loses to every Elementor class rule. The kit
  (`elementor-kit-7`, on a wrapper div) sets no heading typography.
- Tag-qualified rules that stop or start matching after a retag (e.g.
  `.diff_title h1.elementor-heading-title`, `.elementor-NNN .elementor-element-x h2`)
  get a scoped rule next to the component, no inline styles.

Must not change: computed font-size, weight, family, line-height,
letter-spacing, colour, text-transform, text-align, margins, padding, display,
and box size of every heading or `as-h*` element at 1440/1024/390px.

## Build steps

- [x] Step 1 - `heading-levels.css` + import in `layout.tsx`.
      Done when: a `p.as-hN` and an `hN` side by side in the running app have
      identical computed styles for N=1..6; tsc passes.
- [x] Step 2 - Shared chrome: `PrimaryNav.tsx` column titles, `Footer.tsx`
      column titles, `ExitIntentPopup.tsx` title -> `p.as-hN`; same for the
      header/footer copies inside `layouts/Layout.tsx`, `Layout-7.tsx`,
      `Layout-13.tsx`.
- [x] Step 3 - Facility cards block in the 41 files: titles `h3.as-h1`,
      labels `p.as-h2`.
- [x] Step 4 - Geo templates (22 files): counters `p.as-h3`, feature cards
      `h3.as-h4`, stat numbers `p.as-h2`, stat labels `p.as-h4`, staff
      name/role `p.as-h2`.
- [x] Step 5 - CRO1 and CRO2 national templates, plus `LocationServedUsa`
      (the fallback template, same blocks): eyebrow and author box
      `p.as-h6`, TOC title `p.as-h4`, testimonial names `p.as-h1`, roles
      `p.as-h2`.
- [x] Step 6 - Blog/CRO1 family (14 files): title `h1.as-h2`, post date
      `p.as-h2`, author box `p.as-h6`, sidebar "Recent Articles" `p.as-h3`
      and items `p.as-h4`, TOC title `p.as-h4`.
- [x] Step 7 - Home: hero pair (desktop/mobile copies, one hidden per
      breakpoint) both `h1.as-h2` by owner decision; staff `p.as-h2`;
      `.diff_title` slides `h3.as-h1` with the two `.diff_title h1...`
      selectors in `src/app/page.css` moved to `h3`.
- [x] Step 8 - PrivacyPolicy (`/privacy-policy`, `/terms-of-service`): hero
      pair both `h1.as-h2` (same decision as Home), testimonial names
      `p.as-h1`, roles `p.as-h2`.
- [x] Step 9 - Remaining hardcoded pages and not-found: page titles promoted
      to `h1.as-h2` (ContactUs, MeetTheTeam, Elementor656, DrugIndex,
      ReviewUs, not-found); OurFacilities second `h1` -> `h2.as-h1`; labels,
      badges, names, roles and steps -> `p.as-hN` (MeetTheTeam `AuthorCard`,
      PpcMetaChatStandard, RehabAdmission, ClientOutcomesPageDev, ReviewUs).
      Two name-margin rules in `meet-the-team/page.css` retargeted `h3` -> `p`.
- [x] Step 10 - Dynamic routes: Blogs (card titles `h3.as-h1`, empty spacer
      `h3` -> `div.as-h3`, scoped `5ef77ba h1` rule -> `h3`), AuthorDetail
      (first/last name `p.as-h2`; marketing feature cards `h3.as-h4`),
      facility template (title `h1.as-h2`, "Our Gallery" `p.as-h1` because
      it sits above the title and an `h2` there preceded the `h1`, location
      label `p.as-h3`).
- [x] Step 11 - Full build, re-audit, WordPress/redirect/404 residual list.

## Result

Re-audit of the production build (2026-12-01): 441 of 498 prerendered pages
clean (start: 20 of 444). No remaining issue comes from code.

| Cause | Pages | Notes |
|---|---|---|
| WordPress body content | 44 | listed below |
| Hero pair, 2 `h1` by owner decision | 3 | `/`, `/privacy-policy`, `/terms-of-service`; one copy is hidden per breakpoint |
| 404 (WordPress returns null) | 10 | `/our_locations/*` |
| Redirect sources | 0 | the 12 redirected `/location-served/usa/*` stubs now render clean too |

Live (not prerendered) samples are clean: `/blogs/`, `/authors/*`, `/facility/*`.

Side finding, not a heading issue: 154 geo pages show a literal `<p>` in
feature-card text because the WordPress field value contains escaped HTML.

### WordPress headings to fix

| Page | Heading to fix in WordPress |
|---|---|
| /location-served/usa/adderall-addiction-treatment/blue-adderall-risks-withdrawal | h2->h4 "Is Adderall addictive?"; h2->h4 "How long does Adderall withdrawal last?" |
| /location-served/usa/adderall-addiction-treatment/how-long-in-your-system | h2->h4 "Is Adderall addictive?"; h2->h4 "How long does Adderall withdrawal last?" |
| /location-served/usa/adderall-addiction-treatment/withdrawal | h2->h4 "Is Adderall addictive?"; h2->h4 "How long does Adderall withdrawal last?"; h2->h4 "Can you stop taking Adderall cold turkey?" |
| /location-served/usa/adhd | h2->h4 "What does ADHD stand for?"; h2->h4 "Inattentive symptoms" |
| /location-served/usa/agoraphobia-disorder-treatment | h2->h4 "CBT (cognitive behavioral therapy)" |
| /location-served/usa/alcohol/how-long-in-your-system | h2->h4 "Factors that affect alcohol metabolism" |
| /location-served/usa/anavar-oxandrolone | h2->h4 "Risks for Women" |
| /location-served/usa/antisocial-personality | h2->h4 "Psychotherapy" |
| /location-served/usa/ativan-lorazepam/withdrawal | h2->h4 "How long does it take lorazepam to get out of your system?"; h2->h4 "Days 1 to 3" |
| /location-served/usa/avoidant-personality-disorder-treatment | h2->h4 "Avoidant personality disorder medication" |
| /location-served/usa/benzodiazepines-addiction-treatment/withdrawal | h2->h4 "First few days after stopping a benzo" |
| /location-served/usa/borderline-personality-disorder | h2->h4 "How It Affects Daily Life"; h2->h4 "Common symptoms of BPD include:"; h2->h4 "Risk Factors for Borderline Personality Disorder"; h2->h4 "Psychotherapy" |
| /location-served/usa/brief-psychotic-disorder-treatment | h2->h4 "Brief reactive psychosis – With a marked stressor"; h2->h4 "Can extreme stress cause psychosis?" |
| /location-served/usa/cannabis-addiction-treatment/withdrawal | h2->h4 "How common are marijuana withdrawals?" |
| /location-served/usa/delusional-disorder-treatment | h2->h4 "What are the signs and symptoms of delusional disorder?" |
| /location-served/usa/dissociative-identity | h2->h4 "How Rare is DID?" |
| /location-served/usa/family | h2->h4 "Behavioral Family Counseling"; h2->h4 "Emotional Reinforcement in Early Sobriety"; h2->h4 "The enabler"; h2->h4 "Hereditary Risk in Substance Use" |
| /location-served/usa/fentanyl-addiction-treatment/addiction | h1->h3 "The “fenty fold” isn’t just a meme. It’s someone’s reality." |
| /location-served/usa/fentanyl-addiction-treatment/fenty-fold | h1->h3 "The “fenty fold” isn’t just a meme. It’s someone’s reality." |
| /location-served/usa/fentanyl-addiction-treatment/withdrawal | h1->h3 "The “fenty fold” isn’t just a meme. It’s someone’s reality." |
| /location-served/usa/heroin-addiction-treatment | h2->h4 "Heroin Overdose and Polysubstance Use"; h2->h4 "FDA-Approved Medications to Treat Heroin Addiction" |
| /location-served/usa/histrionic-personality-disorder-treatment | h2->h4 "Excessive Emotional Reactions"; h2->h4 "1. Family History and Genetics"; h2->h4 "Clinical Interview"; h2->h4 "Psychotherapy" |
| /location-served/usa/kratom-addiction-treatment/addiction | h2->h4 "Can you withdraw from kratom?"; h2->h4 "How long does it take to detox from kratom fully?"; h2->h4 "How bad is kratom withdrawal?" |
| /location-served/usa/kratom-addiction-treatment/withdrawal | h2->h4 "Can you withdraw from kratom?"; h2->h4 "How long does it take to detox from kratom fully?" |
| /location-served/usa/lisdexamfetamine-vyvanse/withdrawal | h2->h4 "What happens if you stop taking Vyvanse suddenly?" |
| /location-served/usa/lsd/addiction | extra h1 "LSD Addiction: Causes, Effects, and Treatment Options" (x2) |
| /location-served/usa/lsd/ingredients | h2->h4 "Common Forms of LSD"; h2->h4 "Psychological and Physical Risks" |
| /location-served/usa/major-depressive-disorder-treatment | h2->h4 "Genetic and Family History Factors"; h2->h4 "Physical Exams to Rule Out Other Causes"; h2->h4 "Cognitive Behavioral Therapy (CBT)" |
| /location-served/usa/mat-therapy | h2->h4 "Definition and Core Purpose of MAT"; h2->h4 "Common Side Effects of Alcohol MAT Medications"; h2->h4 "Comparing Opioid MAT Options"; h2->h4 "Federal Laws Supporting Coverage (MHPAEA, ACA)" |
| /location-served/usa/medical-detox | h2->h4 "1. Alcohol"; h2->h4 "Methadone" |
| /location-served/usa/meth-addiction-treatment/addiction | h2->h4 "What does meth do to people after treatment begins?"; h2->h4 "Days 1 to 3 (onset phase)" |
| /location-served/usa/meth-addiction-treatment/withdrawal | h2->h4 "Days 1 to 3 (onset phase)" |
| /location-served/usa/mood-disorder-treatment | h2->h4 "Major Depressive Disorder (MDD)" |
| /location-served/usa/narcissistic-personality-disorder-treatment | h2->h4 "What is NPD in terms of gender breakdown?" |
| /location-served/usa/paraphrenia-treatment | h2->h4 "Neurological and brain changes"; h2->h4 "Paranoid delusions" |
| /location-served/usa/personality-disorder | h2->h4 "Cluster A personality disorders" |
| /location-served/usa/premenstrual-dysphoric-disorder | h2->h4 "Understanding Diagnostic Criteria"; h2->h4 "First-Line Medications: SSRIs"; h2->h4 "Early Recognition and Symptom Tracking" |
| /location-served/usa/psychotic-disorder-treatment | h2->h4 "Schizophrenia" |
| /location-served/usa/schizophrenia | h2->h4 "Schizophrenia Medication" |
| /location-served/usa/seasonal-affective-disorder-treatment | h2->h4 "Emotional Symptoms"; h2->h4 "Mood Diaries and Seasonal Pattern Tracking"; h2->h4 "Psychotherapy for SAD" |
| /location-served/usa/substance-induced-psychotic-disorder-treatment | h2->h4 "What drugs cause paranoia most often?" |
| /location-served/usa/vs/dextroamphetamine-vs-adderall | h2->h4 "Dexedrine for Narcolepsy"; h2->h4 "Dexedrine Side Effects" |
| /location-served/usa/zoloft/how-long-in-your-system | h2->h4 "Urine Test" |
| /oxycontin-addiction-treatment/addiction | extra h1 starting "OxyContin Addiction: Comprehensive Outline of Oxycodone Use and" |


Each step: `npx tsc --noEmit`, plus a style diff of 0 at 1440/1024/390px on a
representative page per touched template (baseline captured before the edit).
Style diffs run against `next start -p 3100` on a production build, not
`next dev`: dev compiles every heavy template route into one process and dies at
the 8 GB heap limit. WordPress-fed related-page cards (`.cards-wrapper`) are
excluded from the diff because their titles rotate between ISR renders.

## Verify

1. `npx tsc --noEmit` and `pnpm build` pass.
2. Re-audit: every page whose headings come from code has 1 `h1` and 0 skips.
3. Style diff 0 on a representative page of every touched template at all 3 widths.
4. Residual issues listed by cause (WordPress content with URLs, redirects, 404s).
