# LNA public UI rework tracker

Swiss Modernism 2.0 is the public site’s visual system. Use one sans-serif type family, aligned content, deep teal, restrained color, and shared spacing and controls. Soft elevation identifies a card or layer. Keep navigation and student decision flows direct. Give the Hero, About, mentors, and IRGP stories room for authentic imagery and expressive typography.

## Progress

| Step | Rework | Status |
| --- | --- | --- |
| 01 | Shared design foundation | Implemented locally. Antigravity review pending. |
| 02 | Header and navigation | Queued |
| 03 | Homepage Hero | Queued |
| 04 | Partners | Queued |
| 05 | Homepage course listings | Queued |
| 06 | Homepage mentor gallery | Queued |
| 07 | IRGP stories and testimonials | Queued |
| 08 | Internship section | Allowance First design implemented. Four local Chromium viewports passed. |
| 09 | Contact | Queued |
| 10 | Footer | Queued |
| 11 | Course detail and curriculum | Queued |
| 12 | Mentor profile pages | Queued |
| 13 | About | Queued |
| 14 | News archive and article | Queued |
| 15 | Policy pages | Queued |
| 16 | Enrollment | Queued |
| 17 | Payment, confirmation, and receipts | Queued |
| 18 | Application status | Queued |
| 19 | Loading, empty, and error states | Queued |

A final check covers shared navigation and the complete public enrollment journey. Step 01 consolidates the existing Internship design into shared variables. Its current appearance is the reference for the audit. See `src/styles/public-ui-foundation.css` for heading, space, control, teal, and elevation tokens. Payment and enrollment business flows are outside this visual work.

Step 01 local baseline captured in Chromium at all four widths. Horizontal overflow checks passed at each width, and the mobile and tablet carousel controls met the 44 px target. Token synchronization and eight focused tests passed. Antigravity review is pending.

## Antigravity capture and review

Use the running local site at 100% browser zoom, from the same page state at each width. Capture the entire changed section. For autoplay sections, keep the same centered card across viewports. Include the open mobile menu, dialog, or form state in separate captures whenever the step changes it.

| Viewport | CSS size |
| --- | --- |
| Mobile | 390 × 844 |
| Tablet | 768 × 1024 |
| Desktop | 1366 × 900 |
| Wide desktop | 2560 × 1440 |

Save captures to `step-NN/` with names such as `01-mobile-390x844.png` and `01-wide-2560x1440.png`. In the review, record the local URL, branch or commit, capture date, and result for each viewport. Check document overflow, readable type and wrapping, grid alignment, focus visibility, and touch targets. Record any issues by viewport, then repeat the same captures after any fix. Mark the step verified after the four captures have been reviewed.

### Step 01 capture request

> Open the local LNA site at `http://localhost:3000/#internships` (use the port printed by the dev server if it differs). Capture the complete Internship section at the four viewport sizes above. Center Chaldal and pause the carousel before capturing. Keep the section title, full card, and controls in the frame. Check that the page has no horizontal overflow, the touch controls measure at least 44 × 44 CSS pixels, the card details remain legible, and the laptop and wide layouts keep their intended alignment. Return the four screenshots with a brief pass/fail note for each width.
