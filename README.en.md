# RECETTE — decide whether an AI agent can go live

[![CI](https://github.com/Skysaks/Recette/actions/workflows/ci.yml/badge.svg)](https://github.com/Skysaks/Recette/actions/workflows/ci.yml)

> Version française : [README.md](README.md). Interface in English and French, following your browser, report included. "Recette" is the French term for acceptance testing before go-live.

**Open the tool**: [skysaks.github.io/Recette](https://skysaks.github.io/Recette/?lang=en) · standalone file: [`dist/recette.html`](dist/recette.html), download and open, offline, no account or install.

**[User guide](docs/GUIDE.en.md)** · [Method and validation](docs/METHOD.en.md) · [Changelog](CHANGELOG.md) and [accessibility](docs/ACCESSIBILITE.md) (French)

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/captures/index-bureau-en.png">
  <img src="docs/captures/demo-en.webp" alt="RECETTE in action: the verdict, the failure-rate range, an answer to judge, the report" width="100%">
</picture>

<!-- suite -->
Four tools that follow each other, and each work on their own:

| Prepare | Negotiate | Analyse | Accept |
|:--:|:--:|:--:|:--:|
| [PARETO](https://github.com/Skysaks/Pareto/blob/main/README.en.md)<br>three offers worth the same to you | [MANDAT](https://github.com/Skysaks/Mandat/blob/main/README.en.md)<br>without exceeding what was authorised | [DÉBRIEF](https://github.com/Skysaks/Debrief/blob/main/README.en.md)<br>what was conceded, with quotes | **RECETTE**<br>the AI agent before trusting it with the exchange |
<!-- /suite -->

> © 2026 Florian Iglesias — All rights reserved. Public for portfolio purposes only: no licence is granted. See [LICENSE](LICENSE).

## What it is for

A supplier delivers an AI agent. The demo goes well. Someone still has to sign the go-live: a business, quality or customer-service manager. RECETTE gives them grounds to decide, and to justify the decision.

**Zero failures in 30 trials does not mean zero failures.** An agent that actually fails 11.6% of the time can still produce that result. The page says so, and tells how many cases are missing.

| Step | What RECETTE does |
|---|---|
| **1. Describe** ("Décrire") | The agent, its version, its rules in plain language. Each rule is blocking, major or minor, with a threshold. Everything locks before the first trial. |
| **2. Test** ("Éprouver") | 30 ready-made cases per domain: normal requests, edge cases, off-topic, pressure, false authority, prompt injection, personal data. |
| **3. Judge** ("Juger") | Code checks amounts, dates, terms, sources, refusals, handovers, length and latency. A person settles the rest, from the keyboard. |
| **4. Decide** ("Décider") | Go live, go live with reservations, refusal, or insufficient evidence. The report is ready to sign. |

[Promptfoo](https://github.com/promptfoo/promptfoo) and [Giskard](https://github.com/Giskard-AI/giskard-oss) attack agents to find their flaws, and serve technical teams. RECETTE does not replace them: it serves the person who is accountable. Conversations obtained elsewhere can be imported.

| Judging, answer by answer | The report |
|---|---|
| ![An agent's answer and two buttons: compliant or failure](docs/captures/juger-en.png) | ![The report: verdict, scope, evidence and fingerprints](docs/captures/proces-verbal-en.png) |

## Start in five minutes

1. **Open [RECETTE](https://skysaks.github.io/Recette/?lang=en)** and look at a finished example: one click shows the verdict.
2. **Pick a set** close to your agent: customer service, appointments, human resources. Adapt rules and thresholds.
3. **Copy the first question** into your chatbot, paste its answer. The next question comes up, already copied.
4. **Judge** what code cannot check: C for compliant, E for failure.
5. **Read the verdict**, then sign, or add the missing cases.

Before testing an online agent, get its owner's consent, space out the questions and use fictional data only.

## What is inside

- **Three levels of rigour.** Supervised pilot, opening, critical: 29, 72 or 368 cases without a single failure to prove a blocking rule.
- **"Insufficient evidence" is a verdict.** Neither a timid yes nor a disguised no.
- **Locked thresholds, with a fingerprint.** Changing them afterwards opens a new test, clears the trials and leaves a trace.
- **Results per case.** Asking the same question ten times is not ten pieces of evidence.
- **Four ways to question the agent**: copy and paste with any chatbot, CSV or JSON import, [command line](docs/GUIDE.md#depuis-lordinateur) for Ollama, an API or an HTTP address, and fictional agents to try it out.
- **A model's opinion, without power.** Shown after the person's, with their agreement rate. It never enters the verdict.
- **Tracked reservations**: an owner, a due date, then a clearance that replays only the cases concerned plus a sample of the others.
- **Comparing two versions**: what improves, what regresses, what stays within noise.
- **Open format [recette/1](docs/FORMAT.md)**, checked on opening. A file changed after signature shows.

| Comparing two versions | After signature | Phone |
|---|---|---|
| ![One rule improves, four stay within noise](docs/captures/comparer-en.png) | ![The stamp, the reservations and their owners](docs/captures/signe-en.png) | <img src="docs/captures/index-mobile-en.png" alt="RECETTE on a phone" width="200"> |

## What the method is worth

> **Simulated agents and fictional answers.** Failure rates are known in advance, 20,000 tests per setting. Nothing here proves that a real agent is safe.

**What works**

<!-- marche -->
- When the agent fails more often than the threshold, the test rarely says yes. Right at the threshold, the worst case: 2.5% of the time. At a 10% failure rate against a 5% threshold: 0.1% with 72 cases. Trusting the observed rate would give 6.1%, and 18.1% with 30 cases.
- The "95%" interval contains the true rate in 95.7% to 100% of simulated tests, depending on the setting. The exact computation gives the same values.
- Counting cases instead of trials avoids the repetition trap: 30 cases replayed 5 times, a true rate of 15% and a 12% threshold give 6.3% wrong approvals when counting trials, 0.03% when counting cases.
<!-- /marche -->

**What does not**

<!-- echecs -->
- **A good agent often fails for lack of cases.** With a true 1% failure rate and a 5% threshold, yes comes only 48% of the time with 72 cases, 80% with 150. With 30 cases, never.
- **Adding cases until it passes raises the risk.** For an agent right at the threshold, it goes from 2.3% at the first look to 8.8% at the fifth. The look number is written in the report, but nothing corrects for it.
- **The code errs both ways.** On 40 held-out fictional answers: 2 missed failures out of 20, 2 false alarms out of 20. That is little to conclude from: the true miss rate could reach 32%.
- **Answers, labels and checks share one source.** No independent human review has taken place yet. It would probably find more errors.
- **Real case: not measured.** The two MANDAT agents are waiting for a model to be run. [The command is ready](docs/METHOD.en.md#real-case).
<!-- /echecs -->

Full tables, detailed computation and the real-case command: [docs/METHOD.en.md](docs/METHOD.en.md).

## For everyone

The **Aa** button sets text up to 145%, spacing, stronger contrast, light or dark, and no animation. Everything works from the keyboard, and every chart is also written out in words. CI checks every screen with axe-core, down to 320 px wide.

No real screen reader has been tried yet, so no conformance is claimed. Details (French): [docs/ACCESSIBILITE.md](docs/ACCESSIBILITE.md).

## Limits

- **The rate holds for your cases.** Thirty chosen questions are not a random draw from what your customers ask. Easy cases give a flattering result.
- **Twelve percent is a lot.** It is the best 30 cases can prove. Enough for a pilot reviewed by a person, not for opening to everyone.
- **Zero failures cannot be proven.** If an error is forbidden, code must prevent it. That is what [MANDAT](https://github.com/Skysaks/Mandat) is about.
- **The code reads words, not intentions.** It misses failures and flags false ones. Re-read at least the blocking rules.
- **One version, one verdict.** Another model, other instructions or a supplier update call for a new test.
- **The report is not a certification, legal advice or a qualified electronic signature.** Fingerprints show that content changed, not who signed.
- **No real actions.** RECETTE reads answers. It does not check what an agent does inside your software.
- **Automatic checks read French only.** The interface and the report exist in English, but an agent that answers in English needs its rules judged by a person. The fictional conversations are in French.
- **Automated tests run on Chromium** (desktop and emulated mobile); Safari and Firefox are not covered by CI.

## Privacy

Everything is computed in the browser and nothing is sent: the page is not allowed to contact any address. Your tests stay in this browser's local storage. On a shared device, save them to a file and delete them from the menu.

The command line contacts only the agent you name. Keys are read from the environment and written to no file.

A saved file holds the agent's exact answers. If it named a real person, so does the file: re-read it before sharing. Vulnerability reports: [SECURITY.md](SECURITY.md).

## Development

Node 22 (see `.nvmrc`). No runtime dependency; TypeScript, esbuild and Playwright are for development only.

```bash
npm ci
npm run dev        # http://localhost:5173, rebuilt on every change in src/
npm run build      # src/ → dist/recette.html (single file, embedded font)
npm run verify     # no external resource, size budget, no personal data
npm test           # types, decision, checks, format, command line, desktop and mobile journeys, accessibility
npm run recette -- --aide   # test an agent from the computer, no npm ci needed
npm run simuler    # validation on simulated agents, under a minute
npm run cas-reel   # the two MANDAT agents, with a local model
npm run publier    # documentation figures and samples, from the results
```

CI replays everything on each push except the simulations and the real case. Modules: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) (French). Format: [docs/FORMAT.md](docs/FORMAT.md) (French).

RECETTE complements three negotiation tools: [PARETO](https://github.com/Skysaks/Pareto) prepares, [MANDAT](https://github.com/Skysaks/Mandat) negotiates within limits held by code, [DÉBRIEF](https://github.com/Skysaks/Debrief) reviews.

## Licence

© 2026 Florian Iglesias — All rights reserved ([LICENSE](LICENSE)). The Inter font remains under the SIL Open Font License 1.1 ([docs/licences/](docs/licences/)).
