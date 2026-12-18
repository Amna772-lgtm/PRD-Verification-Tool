# PRD Assessment Agent

A web app where five AI agents validate and verify a Product Requirements Document (PRD). Paste or upload a PRD to get a readiness verdict, section scores and a prioritized list of fixes.

## Setup

You need [Node.js](https://nodejs.org) 22 or later.

1. Install the packages: `npm install`
2. Get a free API key from [Google AI Studio](https://aistudio.google.com).
3. Copy `.env.example` to `.env.local` and paste the key after `GEMINI_API_KEY=`.
4. Start the app: `npm run dev`
5. Open http://localhost:3000

The key stays on the server. Never share `.env.local`.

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
- `samples/`: one flawed and one strong PRD

## Checks

`npm test`, `npm run typecheck`, `npm run lint` and `npm run build`. None of them needs an API key.

## Limits

- Files up to 4 MB, text from 50 words to 100,000 characters. Scanned PDFs have no text to read.
- Google may use text sent through the free tier to improve its products. Do not submit confidential PRDs.
- The report is not saved. Download it before closing the page.
