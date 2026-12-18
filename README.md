# PRD Assessment Agent

A web app where five AI agents validate and verify a Product Requirements Document (PRD). Paste or upload a PRD to get a readiness verdict, section scores and a prioritized list of fixes.

## Setup

You need [Node.js](https://nodejs.org) 22 or later.

1. Install the packages: `npm install`
2. Get a free API key from [Google AI Studio](https://aistudio.google.com).
3. Copy and paste the key in `.env.local` after `GEMINI_API_KEY=`.
4. Start the app: `npm run dev`
5. Open http://localhost:3000

The key stays on the server. Never share `.env.local`.

### Optional settings

Add these lines to `.env.local` to use other Gemini models, then restart `npm run dev`:

```
GEMINI_MODEL=gemini-3.8-flash
GEMINI_FALLBACK_MODEL=gemini-3.5-flash-lite
```

The values above are the defaults. The fallback model is used when the main one is rate-limited, overloaded or not available for your key.

## Using the app

1. **Add a PRD.** Paste it, or upload a PDF, DOCX, TXT or MD file. An uploaded file is turned into text in the editor, so you can check it first. **Load flawed sample** and **Load strong sample** fill in a test PRD.
2. **Assess it.** The agent list shows each agent as Waiting, Checking, Done or Failed, and why it is waiting when Gemini is busy.
3. **Read the report.** At the top are the verdict, the overall score and the reasons for the verdict. Below them are five tabs:
   - **Findings**, filtered by severity or agent
   - **Section scores**
   - **Rewrites**, before and after
   - **Feature map**, with the four validation ratings
   - **Conflicts**
4. **Fix and repeat.** **Edit PRD** goes back to the editor, and **View last report** returns to the report without a new run. If an agent failed, **Retry unfinished agents** runs only the missing ones.
5. **Keep it.** **Download Markdown** saves the report as a `.md` file. **Print or save PDF** prints all five tabs, in black on white, without the browser's date, title or URL on the pages.
6. **Find it later.** **History** in the header lists the last 20 reports, with their verdict and score. Open one, or delete it.

## How it works

| Agent | Checks |
|---|---|
| Completeness | Nine core sections, edge cases, user journeys |
| Consistency | Contradictions between sections |
| Ambiguity | Vague claims, goals without targets, missing acceptance criteria, with rewrites |
| Value | Each feature against a user pain and a business goal, feature creep, solution-first bias |
| Lead Reviewer | Merges duplicates, rejects weak findings, sets the priority and writes the summary |

1. The first four agents run two at a time, to stay within the free Gemini limits.
2. Code checks that every quote really appears in the PRD, and removes findings whose quotes do not.
3. The Lead Reviewer makes the final list.
4. Code, not AI, calculates the scores and the verdict.

### Scoring

- **Section score:** content rating (0 to 4) × 25, minus 25 per Critical finding, 15 per High, 7 per Medium and 3 per Low. The minimum is 0.
- **Overall score:** weighted average. Problem Statement, User Stories, Functional Scope and Success Metrics count 15% each. The other five sections count 8% each.

| Verdict | Rule |
|---|---|
| Major Gaps / Re-scope Required | Score below 50, or two or more Critical findings, or no problem statement |
| Ready for Engineering Handoff | Score 80 or more, no Critical or High findings, and no missing section |
| Needs Product Refinement | Everything else |

The ratings and severities come from AI, so the score of the same PRD can vary a little between runs.

## Where things are

- `lib/agents/`: the instructions of each agent
- `lib/orchestrator.ts`: runs the agents and builds the report
- `lib/scoring.ts`: scores and verdict rules
- `lib/quotes.ts`: the quote check
- `lib/gemini.ts`: Gemini calls, retries and the fallback model
- `lib/extract.ts`: reads text from uploaded files
- `lib/export.ts`: the Markdown report
- `lib/history.ts`: saving reports in the browser
- `app/api/analyze/` and `app/api/extract/`: the server endpoints
- `components/`: the screens
- `samples/flawed-prd.md`: a weak PRD for a university library portal, with planted defects
- `samples/good-prd.md`: a strong PRD for a class-change alert app
- `tests/`: automated tests

## Checks

`npm test`, `npm run typecheck`, `npm run lint` and `npm run build`. None of them needs an API key.

## Limits

- Files up to 4 MB, text from 50 words to 100,000 characters. Scanned PDFs have no text to read.
- Google may use text sent through the free tier to improve its products. Do not submit confidential PRDs.
- Reports are saved only in this browser, never on the server. History keeps the last 20; when a new one is added, the oldest is removed. Another browser or device cannot see them, and clearing the browser's site data deletes them.
- **Free-tier limits.** One report makes 5 Gemini requests, and the free tier allows only a small number of requests per model. When the main model's limit is used up, the app switches to the fallback model. When that one is overloaded, the agents wait and retry, so a run takes longer, and an agent can fail. If this happens:
  - wait and use **Retry unfinished agents**, or
  - set a different `GEMINI_MODEL`, or
  - turn on billing in Google AI Studio.
  You can see your current limits in AI Studio.
