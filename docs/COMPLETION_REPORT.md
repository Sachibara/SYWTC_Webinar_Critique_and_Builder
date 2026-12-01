# Completion report: Projects 4 & 5 (SYWTC client-facing agents)

_Prepared 12 Nov 2026, updated after pushing to Base44. This report only states what was actually run. Anything not run is marked as such._

## A. GitHub repository analysis

- Both repos are connected to their existing Base44 apps through Base44's GitHub integration (status *active*, push allowed, webhook active). Direct GitHub access from the build session was not available, so the repos were updated **through Base44**, which commits and pushes every saved file.
- Before the change, both repos held the earlier single-page drafts (`app.js`, `ui.js`, `style.css`, one `workspace` function). Those were replaced by the code below. The old versions remain in git history: P4 `a5020bd8`, P5 `8ad0ef6f`.
- Kept from the drafts: the Base44 template auth pages (Login, Register, MFA, etc.), `AGENTS.md`, `CLAUDE.md`, font licence files and P4's `User.jsonc`.
- Books and knowledge packs were **not** committed (`private_knowledge_packs/` and `*.knowledge.json` are git-ignored).

## B. Documents reviewed and how they were used

| Document | Reviewed | Used for |
|---|---|---|
| Brand Guide SYWTC 2023.pdf (4 pp.) | All pages, visually and as text, plus embedded font list | Design tokens in `tailwind.config.js` and `src/index.css`: Golden `#FFCD02`, Black, White; Big Shoulders Display Black uppercase headings; Poppins SemiBold uppercase wide-tracked subheads; Poppins Light/Regular body; Barlow secondary; golden-on-white/black and black-on-golden rounded buttons; outlined "SPEAK YOUR WAY TO CASH" pattern band; typographic wordmark |
| Speak Your Way To Cash (279 pp.) | Full text extracted. Ch. 7–9 (Assembly) read in full; all 18 chapters indexed | P4 methodology: package/proposal building, value-based pricing, "pricey opt-in", nothing "unlimited", selling is service, power seat. Retrieval corpus (P4) |
| Millions From The Stage (416 pp.) | Full text extracted. Ch. 2, 3 (STORY), 7, 12, 15, 16 and chapter summaries read in full; all 18 chapters indexed | P4: Six Elements of a Great Offer, naming, core promise, bonuses-per-objection, milestones, pricing formula, offer suite / North Star. P5: Theory of the Sale℠, Evidence Based Selling®, Psychology of Yes℠, 3-hour webinar blueprint, Conversion Talk℠ five elements, price-reveal psychology, ethics. Retrieval corpus (P4 + P5) |
| Planning call transcript (Ashley, 11 Nov) | Read in full | Requirements: virtual coach, talk or paste links, Muse-style simplicity, compliance focus, "fully operational", coaching in the founder's voice, scripts in the client's voice |
| Your Project 4/5 brief and master prompt | Read in full | Acceptance criteria and reporting format |

**Conflicts and gaps found**
1. In the brand guide, all three colour swatches list the same codes (`#ffcd02` / CMYK 0 20 93 0). Black and White were taken as `#000000` and `#FFFFFF`.
2. The brand guide's title reads "SPEAK YOU WAY TO CASH" (a typo). The logo text "SPEAK YOUR WAY TO CA$H" was used.
3. No logo files or patterns were supplied as images, so the wordmark and pattern are rebuilt in type and CSS.
4. Pitch transcripts (from Marvic) and founder YouTube transcripts were **not supplied**.

## C. Project 4 — Offer & Pricing Agent

| Requirement | Status | How it was verified |
|---|---|---|
| 4.1 Conversational discovery, one question at a time, voice or text | Implemented | Prompt rules covered by unit tests; voice uses the browser's Web Speech API (hidden where unsupported); UI screenshots |
| 4.2 Names for the offer and every component, with reasons; reject or refine | Implemented | Response schema, `name_options` de-duplication test, "Use this" flow in UI |
| 4.3 Trademark research (USPTO live, plus WIPO/EUIPO/CIPO links, date, conflicts, risk, disclaimer) | Implemented; **live call not verified** | Parser, risk and failure-path unit tests (7). Never says "available". The USPTO endpoint is undocumented, so it is configurable via `USPTO_TMSEARCH_URL` |
| 4.4 Book-grounded methodology (RAG, citations, confidential) | Implemented | Retrieval tests on the **real book pack**: pricing → MFTS Ch. 12; naming → Ch. 12; packages → SYWTC Ch. 8/9; webinars → MFTS Ch. 7. Admin-only RLS on the text |
| 4.5 Full offer recommendation, pricing math, tiers, messaging, trademark status; save / copy / export | Implemented | Pricing tests reproduce the book's example ($5,000 at 50% → $10,000). Deno handler test confirms below-floor prices are raised and warnings shown. Markdown export and print |

## D. Project 5 — Webinar Critique & Builder

| Requirement | Status | How it was verified |
|---|---|---|
| 5.1 YouTube / Vimeo / Zoom links, plus upload or transcript alternatives | Implemented; **live providers not verified** | URL detection (9 cases), YouTube caption, Vimeo track, Supadata fallback and AssemblyAI flows tested with mocked network. Zoom share links give clear upload instructions |
| 5.2 Transcription with timestamps; long recordings | Implemented | VTT/SRT/json3 parsing tests. Map/reduce critique runs one part per call with a progress bar; Deno test runs a 2-part map and then the reduce |
| 5.3 Full critique across 13 areas, with evidence, why it matters, fixes and rewrites | Implemented | Schema covers every area in the brief; score normalisation test; report UI screenshot |
| 5.4 Grounded in MFTS and company transcripts; admin-updatable | Implemented; **company transcripts not loaded (not supplied)** | Retrieval tests: pitch → Ch. 16, story → Ch. 3, webinar → Ch. 7. Deno test confirms book [S#] and exemplar [E#] are injected. Knowledge Library takes TXT, VTT and SRT |
| 5.5 Founder coaching voice | **Partial** | Voice profile is built from the founder's first-person writing in both books plus the planning call. The YouTube library was **not** analysed (not available). Admins can add transcripts, which prompts then use. No voice cloning; the app never claims to be the founder |
| 5.6 Client's own voice for scripts, kept separate | Implemented | Voice profile from description, samples and links. Tests confirm client-voice prompts and the ban on founder catchphrases |
| 5.7 Builder: 18 sections, revise one section, version restore | Implemented | Deno test confirms a single section changes and the prior version is kept |

## E. Base44 integration

| | Project 4 | Project 5 |
|---|---|---|
| Base44 app (existing, no duplicate created) | SYWTC Offer and Pricing Agent · `6af2ef909d3d08a022aca75a` | SYWTC Webinar Critique and Builder · `6af2ef8f9ec23fb154bbad0b` |
| Connected repo | `J-Work0516/SYWTC-Offer-and-Pricing-Agent` | `J-Work0516/SYWTC-Webinar-Critique-and-Builder` |
| Entities | OfferProject, KnowledgeSource, KnowledgeChunk (+ existing User) | WebinarProject, WebinarTranscript, ClientVoiceProfile, KnowledgeSource, KnowledgeChunk |
| Functions deployed | offerCoach, trademarkSearch, knowledgeAdmin | transcribeRecording, webinarCritique, webinarCoach, writeSection, voiceProfile, knowledgeAdmin |
| Old draft removed | `workspace` function and root JS/CSS files | `workspace` function, root JS/CSS files, `TranscriptJob` entity (file still to delete — see DEPLOYMENT.md) |
| Published | Yes, 12 Nov 2026, from source (git) | Yes, 12 Nov 2026 |
| Published URL | https://sywtc-offer-and-pricing-agent-22aca75a.base44.app | https://sywtc-webinar-critique-and-builder-54bbad0b.base44.app |
| Visibility | Private, login required (Google), invite-only | Private, login required (Google), invite-only |

How this was verified: Base44 API responses (function list, entity schemas, deploy result, GitHub connection) and read-back of selected files from the app source. The published pages could not be opened from the build session (network policy), so **the live UI was not viewed** — open each URL once to confirm.

## F. Testing (actually run in the build session)

| Check | Project 4 | Project 5 |
|---|---|---|
| Unit tests (Vitest) | **30 / 30 pass**, including 4 grounding checks on the real book pack | **41 / 41 pass**, including 3 grounding checks |
| Function handler tests (Deno, mocked SDK) | **3 / 3 pass** | **8 / 8 pass** |
| Type-check of functions against the real SDK types (`deno check`) | 3 / 3 clean | 6 / 6 clean |
| ESLint, 0 warnings | pass | pass |
| Production build | pass | pass |
| `base44/` schema validation | pass | pass |
| UI render (mock data, desktop + 390 px mobile) | no runtime errors, no horizontal scroll | no runtime errors, no horizontal scroll after a header fix |

**Bugs the tests caught and that were fixed:**
- Trademark Nice classes "IC 041" didn't match "41", which under-rated risk.
- The company pitch-exemplar search was too narrow to match real transcripts.
- The mobile header overflowed.

## G. Missing items and blockers

- **Admin action needed:** upload the knowledge packs in each app's Knowledge library. Until then, answers use the built-in methodology summary without book citations.
- **Needs approval (cost):** AssemblyAI key for media uploads; optionally Supadata.
- **Content missing:** Marvic's pitch transcripts (50–100 wanted) and founder YouTube transcripts.
- **Not verified live:** USPTO search from Base44's servers, YouTube/Vimeo caption fetching from Base44's servers, InvokeLLM output quality and tone, RLS behaviour with two real accounts. Run the acceptance tests in `DEPLOYMENT.md`.
- **Cleanup:** delete `base44/entities/TranscriptJob.jsonc` in the P5 editor.
- **Legal:** trademark output is preliminary only; have counsel review the disclaimer, Terms and Privacy wording before wider launch.

## H. Final status

- **Project 4 — Offer & Pricing Agent: PARTIALLY COMPLETE.** Code is in the existing Base44 app and GitHub repo, functions deployed, app published with login required. Knowledge pack upload and live acceptance tests remain.
- **Project 5 — Webinar Critique & Builder: PARTIALLY COMPLETE.** Same as P4, plus company transcripts and founder voice data are missing, and paid transcription keys await approval.
