# Deployment runbook: GitHub ↔ Base44 (Projects 4 & 5)

_Updated 12 Nov 2026 after the code was pushed into the existing Base44 apps._

| | Project 4 | Project 5 |
|---|---|---|
| Base44 app (existing, not a new app) | SYWTC Offer and Pricing Agent · `6af2ef909d3d08a022aca75a` | SYWTC Webinar Critique and Builder · `6af2ef8f9ec23fb154bbad0b` |
| GitHub repo (connected, auto-push on) | `J-Work0516/SYWTC-Offer-and-Pricing-Agent` | `J-Work0516/SYWTC-Webinar-Critique-and-Builder` |
| Published URL (login required) | https://sywtc-offer-and-pricing-agent-22aca75a.base44.app | https://sywtc-webinar-critique-and-builder-54bbad0b.base44.app |
| Functions | offerCoach, trademarkSearch, knowledgeAdmin | transcribeRecording, webinarCritique, webinarCoach, writeSection, voiceProfile, knowledgeAdmin |
| Secrets | `USPTO_TMSEARCH_URL` (optional) | `ASSEMBLYAI_API_KEY` (uploads, paid — needs approval), `SUPADATA_API_KEY` (optional, paid), `VIMEO_ACCESS_TOKEN` (optional) |
| Knowledge pack | `offer-pricing-books.json` | `webinar-books.json` + pitch transcripts + founder voice transcripts |

## How changes flow

Base44 is the source of truth. Saving a file in Base44 (editor, API or CLI) commits it and pushes to the GitHub repo above. Edits made directly on GitHub can be pulled in with **GitHub → Sync** in the Base44 editor. Work on `main` only.

Restore points from before this change: P4 git commit `a5020bd8`, P5 git commit `8ad0ef6f` (both in GitHub history).

## Remaining steps (need a signed-in admin)

1. **Load the knowledge base.** Build the packs with `tools/build_packs.py` (see README). Never commit them. Sign in to each app as an admin, open **Knowledge library**, then **Upload a knowledge pack**. For P5, also add Marvic's pitch transcripts and founder YouTube transcripts (type *Founder voice reference*).
2. **Secrets (optional).** Base44 → app → Settings → Secrets. Only add paid keys (AssemblyAI, Supadata) after spend is approved. Without them, P5 still works with YouTube/Vimeo captions, uploaded .vtt/.srt/.txt files and pasted transcripts.
3. **Invite users.** Both apps are private (login required, Google sign-in, invite-only). Invite clients from the Base44 dashboard → Users.
4. **One-time cleanup (P5).** `base44/entities/TranscriptJob.jsonc` is left over from the old draft. The entity itself was removed from Base44, but the API can't delete the file. Delete it in the Base44 editor's file tree (or on GitHub, then Sync) so a future CLI deploy doesn't recreate it.

## Acceptance tests (record results in COMPLETION_REPORT.md)

Project 4:
1. Describe an offer → the coach asks one question at a time.
2. Names are proposed for the offer and each component.
3. Pricing shows the minimum viable price and value anchor; tiers below the floor are raised.
4. **Check trademark** returns a live USPTO record with a date, or "verification pending" with manual links.
5. Citations show "Millions From The Stage — Chapter 12" (after the pack is loaded).
6. Copy, download and print work.
7. A second client account can't open the first client's project.

Project 5:
1. A public YouTube link with captions gives a timestamped transcript.
2. A public Vimeo link with captions gives a transcript.
3. A Zoom share link shows upload instructions; uploading a Zoom .vtt works instantly.
4. M4A upload works only once `ASSEMBLYAI_API_KEY` is set.
5. Critique shows a progress bar, then a 13-area report with timestamps, quotes and rewrites.
6. Builder: chat drafts sections; **Rewrite** changes one section only; **Restore** brings back the previous version.
7. A voice profile changes the script style; no SYWTC catchphrases in client scripts.
8. A private video gives a friendly error, never an invented transcript.

Check function logs afterwards (Base44 dashboard → Logs).
