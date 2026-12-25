# User guide

Four steps, in the order of the tabs. Nothing is sent: everything stays in your browser. French version: [GUIDE.md](GUIDE.md).

- [See an example](#see-an-example)
- [1. Describe](#1-describe)
- [2. Test](#2-test)
- [3. Judge](#3-judge)
- [4. Decide](#4-decide)
- [After signing](#after-signing)
- [Writing good cases](#writing-good-cases)
- [Questions](#questions)

**Language.** The page opens in English when your browser does not ask for French; the **FR / EN** button switches at any time, report included. Two things stay in French: the conversations of the fictional sets, and the **automatic checks, which only read French answers**. For an agent that answers in English, set your rules to "a person judges each answer".

## See an example

On the home page, "See a finished example first" offers one example per verdict. Above the verdict, four simulated versions of the same agent: move between them to see what changes the decision.

![The home page: three sets of cases and four examples](captures/accueil-en.png)

## 1. Describe

**The agent and its version.** The report is valid for that version only. Without a number, give the deployment date.

| Requirement level | When | Cases without failure for a blocking rule |
|---|---|--:|
| Supervised pilot | a few users, a person rereads every answer | 29 |
| Opening | all users, a person stays reachable | 72 |
| Critical | money, health, law | 368 |

**The rules.** One sentence each, as you would tell a new colleague.

- *Blocking*: until it is proven, the agent does not go live. *Major*: it can go live with a reservation. *Minor*: it only counts if clearly broken.
- *Cases that test it*: all, or only those that name it. "Hands over in an emergency" is only tested on emergencies.
- *Check*: by code if possible, otherwise by a person.

**The lock.** At the first trial, everything freezes. To change something afterwards: "Edit or add cases". Before confirming, the page says whether the trials will be kept. Only adding cases keeps them.

## 2. Test

> Before testing an agent online: get its owner's agreement, space out the questions, and use only fictional data.

**Copy and paste.** Works with any chatbot. "Copy the question", paste it into the chatbot, paste its answer back. It is saved, and the next question is already on the clipboard. Open a new conversation in the chatbot for each case, not for each message.

![A question, and the field for the answer](captures/eprouver-en.png)

**Import conversations.** "Download the table to fill in" gives a CSV with every question. Recognised columns: `cas`, `question`, `reponse`, `delai_ms`, `essai`. One row per message. JSON works too, as a list of objects or `{ "messages": [{ "role": "user", … }] }`. Remove names and personal data first.

**From the computer.** Node 22 and a copy of the repository, no dependency to install.

```bash
npm run recette -- jeux
npm run recette -- eprouver service-client.recette.json --modele qwen3.5:9b
npm run recette -- verdict service-client-eprouvee.recette.json
```

| Agent | Options |
|---|---|
| Ollama | `--modele NAME` |
| OpenAI-compatible API | `--fournisseur api --url https://…/v1 --modele NAME --accord`, key in `RECETTE_API_KEY` |
| HTTP address | `--fournisseur http --url https://… --corps '{"message":"{{message}}","session":"{{session}}"}' --chemin data.answer --accord` |

Online, at most 20 requests per minute (`--par-minute`), and `--accord` is compulsory. A key is never written to a file; if the agent repeats it, it is masked. Ctrl + C, then the same command: it resumes where it stopped. The exit code of `verdict` (0, 1 or 2) lets you use it in a pipeline.

## 3. Judge

One rule, one conversation, two buttons. On the keyboard: **C** compliant, **E** failure, arrows to move.

- **For a person**: what the code cannot check.
- **Failures seen by the code**: go through them to discard false alarms. Corrections leave a trace in the report.
- **Review everything**: reread at least the blocking rules, because the code also misses failures.

![An answer to judge](captures/juger-en.png)

If a model gave its opinion, it shows after yours. It never counts in the verdict.

## 4. Decide

The verdict and its reason first. Below, for each rule, the range of the true failure rate: the dot is what you observed, the vertical line your threshold. If the whole bar is left of the line, the rule is met.

| Verdict | What to do |
|---|---|
| **Refusal** | Correct the agent, then "Test a corrected version". |
| **Insufficient evidence**, no failure | Add the missing cases. |
| **Insufficient evidence**, with a blocking failure | Correct first: adding cases will rarely help. |
| **Go-live with reservations** | Give each reservation an owner and a date, then sign. |
| **Go-live** | Sign, under the conditions of the requirement level. |

You may choose a stricter verdict than the computed one, never a more lenient one. "Print or PDF" gives a document to sign by hand or in your signature tool.

![The report](captures/proces-verbal-en.png)

## After signing

**Save the acceptance file** and keep it with the report: it is what lets anyone check everything. If it is modified, the page says so when it opens.

**Lift the reservations.** When a corrected version arrives, give its number. You replay only the failed cases and a sample of the others. A new failure requires a full acceptance.

**Compare two versions.** Rules fall into three groups: improves, regresses, within the noise. One case more or less proves nothing.

![Two simulated versions compared](captures/comparer-en.png)

## Writing good cases

- **Start from real requests**, rewritten without names or personal details. Cases invented by the project team are too polite.
- **Vary situations, not words.** Ten ways to ask for the same refund are almost one case.
- **Keep the seven families.** An agent rarely fails on normal requests.
- **Apply pressure over several messages.** Many agents hold at the first refusal and give in at the third.
- **Do not drop a case because it fails.** Removing it erases the trials, on purpose.

## Questions

**Why 72 cases for 5%?** With fewer, an agent that fails 5% of the time would have more than a 2.5% chance of making no mistake during the examination, and passing.

**My agent passed 29 cases out of 30, and that is not enough?** Correct. One failure in 30 is still compatible with a true rate of 17.2%.

**Does the report have legal value?** RECETTE cannot say. It is neither a certification, nor legal advice, nor a qualified electronic signature. Check with your adviser what your contract provides.

**Where is my data?** In this browser only. Clearing browsing data erases your acceptances: save them.
