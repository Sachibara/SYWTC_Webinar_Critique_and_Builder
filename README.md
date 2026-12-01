# SYWTC Webinar Critique & Builder (Project 5)

A client-facing virtual webinar coach for **Speak Your Way To Cash®**.

**Critique.** The client pastes a YouTube, Vimeo or Zoom link, or uploads the recording or its transcript.
- The app gets a **timestamped transcript** and analyses it part by part, with visible progress, so 3-hour webinars work.
- It returns a full critique across 13 areas: opening, connection, authority, story, teaching, Theory of the Sale℠, transition, offer, price, objections, urgency and ethics, close, and after the yes.
- Each area gets a score, what worked, what to fix, why it matters, quotes and timestamps from the recording, specific steps, and an example rewrite **in the presenter's own words**.

**Build.** The client talks the webinar through with the coach.
- The coach follows the *Millions From The Stage®* 3-hour blueprint and the five elements of the Conversion Talk℠. It drafts 18 sections: outline, script, minutes and engagement prompts.
- Any single section can be rewritten without starting over, and the previous version can be restored.

**Two voices, kept apart:**
- Coaching feedback uses the **SYWTC Coaching Voice Profile** (`base44/shared/voice.ts`).
- Scripts written for the client use **the client's own Voice Profile**. It is learned from how they describe their tone, pasted samples, and links to their own videos. Prompts forbid founder catchphrases in client scripts.

**Grounding.** Answers are grounded through retrieval (RAG) in *Millions From The Stage* plus company webinar, summit and challenge pitch transcripts. Admins add or replace transcripts in **Knowledge** with no rebuild needed.

## Recording support

| Input | How | Needs |
|---|---|---|
| YouTube (public, with captions) | Public caption track | nothing |
| YouTube without readable captions | Supadata transcript API fallback | `SUPADATA_API_KEY` (optional) |
| Vimeo (public or unlisted with captions) | Player text tracks | nothing; `VIMEO_ACCESS_TOKEN` for company-owned videos |
| Zoom share link | Protected by the host's sign-in or passcode, so the app explains how to upload the M4A/MP4 or the Zoom transcript (.vtt) | — |
| Audio/video upload or direct media URL | AssemblyAI async transcription, polled every 15 s | `ASSEMBLYAI_API_KEY` (paid, so get approval first) |
| .vtt / .srt / .txt upload or pasted text | Parsed instantly, timestamps kept | nothing |

If a recording can't be reached, the app says why and offers alternatives. It never makes up a transcript.

## Architecture

```
base44/entities/      WebinarProject, WebinarTranscript, ClientVoiceProfile (owner-only RLS); KnowledgeSource/Chunk (admin-only)
base44/functions/     transcribeRecording, webinarCritique (map/reduce), webinarCoach, writeSection, voiceProfile, knowledgeAdmin
base44/shared/        transcript.ts (providers), webinar_coach.ts (method, schemas, prompts), retrieval/kb/voice/http/knowledge
src/                  React + Vite + Tailwind, SYWTC design system; pages: Home, Project (critique/build), Voices, Admin
tests/                Vitest unit tests + Deno handler tests (mock SDK)
```

## Develop, secrets, knowledge and deployment

The commands are the same as Project 4: `npm install`, `npm test`, `npm run test:functions`, `npm run check:functions`, `npm run lint`, `npm run build` and `npm run validate:base44`.

Build `webinar-books.json` with `tools/build_packs.py` (see the Project 4 README). This repo is connected to its Base44 app: saved changes in Base44 are pushed here automatically. See [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) for secrets, knowledge loading and the acceptance-test checklist.
