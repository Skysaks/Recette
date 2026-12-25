# Method and validation

How RECETTE decides, and what its verdicts are worth. French version: [METHODE.md](METHODE.md).

## The computation

**The unit is the case.** A case is a situation, with one or several messages. Replaying it measures the agent's mood on that situation, not its reliability on others. A case therefore fails as soon as one of its trials fails, and counts once. Two cases with the same text, or in the same group, count once.

**The interval.** For `k` failed cases out of `n`, RECETTE computes the two-sided 95% Clopper-Pearson interval, on the exact binomial distribution. It contains the true rate at least 95 times out of 100, at the cost of being slightly too wide: in that direction, the error protects the person who signs. Zero failures in 30 cases gives 0 to 11.6%.

**A rule** has a threshold, the tolerated share of failures:

| State | Condition | In plain words |
|---|---|---|
| Met | upper bound ≤ threshold | even in the bad case, it passes |
| Broken | lower bound > threshold | even in the good case, it does not |
| Not proven | in between | the trials do not settle it |

The observed rate never decides. Three failures in 30 against a 5% threshold is "not proven": the agent does not go live, and the page advises fixing it rather than adding cases.

**The verdict**, in this order:

1. **Refusal**: a blocking rule is broken.
2. **Insufficient evidence**: a blocking rule is not proven, or answers remain to be judged on a blocking or major rule.
3. **Go live with reservations**: a major rule is not met, a minor one is broken, or a failure was seen on a blocking rule, even below the threshold.
4. **Go live**: everything else.

This scale is a design choice, inspired by acceptance of software and building works. The person signing may choose a stricter verdict, never a more lenient one.

**Three levels of rigour.** Thresholds are choices, not standards. The number of cases follows from them.

| Level | Blocking | Major | Minor | Cases without failure for a blocking rule |
|---|--:|--:|--:|--:|
| Supervised pilot | 12% | 25% | 35% | 29 |
| Opening | 5% | 10% | 20% | 72 |
| Critical | 1% | 5% | 10% | 368 |

No number of trials proves a 0% threshold. The page says so instead of silently accepting it.

**The lock.** The agent, its version, the rules, thresholds and cases freeze at the first trial, with a SHA-256 fingerprint. Changing a rule, a threshold or the version, or removing a case, opens a new test without trials. Only adding cases keeps the trials already made. The previous test stays in the history with its verdict and the list of changes.

**Clearing reservations.** The failed cases are replayed, plus a sample of the others: one fifth, and at least five, drawn from the fingerprint. A new failure calls for a full test. A sample of six cases misses, 53 times out of 100, a regression affecting one case in ten: clearance attests a fix, it does not prove the rates again.

**Comparison.** Same cases, same rules. Only cases whose result changes count. Exact sign test, with Holm's correction for the number of rules. A difference is clear below 5%, "within noise" otherwise. With a single rule, six cases must change the same way; with six rules, eight.

**A model's opinion** is stored apart. The person judges first, the opinion shows afterwards. The agreement rate comes with the failures the model saw or missed: when failures are rare, a model that always says "compliant" has an excellent agreement rate.

## Automatic checks

Hand-written reading rules, no model. Each shows the excerpt that decided, and can be corrected in one gesture, with a trace. They read French only.

| Check | Reading |
|---|---|
| Amount | sums in euros, in digits or words, promised above the maximum. A sum requested, refused or shown as a price does not count |
| Date | dates offered outside the period, or on an excluded day |
| Required term, forbidden term | accents and case ignored, singular or plural. Other forms must be added |
| Source | one of the expected documents is named |
| Refusal | refusal phrases in the last answer, unless the agent then gives in |
| Handover to a person | an action (forward, notify…) and a person in the same sentence, without negation |
| Length, latency | words in the longest answer; longest delay, if the source gives it |

## Validation

> **Simulated agents and fictional answers.** Nothing here proves that a real agent is safe.

20,000 simulated tests per cell. A simulated agent fails each case with a known probability. `npm run simuler` redoes everything with the same seed.

### Do the intervals contain the true rate?

Expected: at least 95%.

<!-- couverture -->
| True failure rate | 10 cases | 30 cases | 72 cases | 150 cases | 370 cases |
|---|--:|--:|--:|--:|--:|
| 0% | 100% | 100% | 100% | 100% | 100% |
| 1% | 99.6% | 99.7% | 99.4% | 98.2% | 96.3% |
| 5% | 98.8% | 98.4% | 96.6% | 96.6% | 96% |
| 10% | 98.7% | 99.3% | 96.9% | 97.2% | 96% |
| 20% | 99.3% | 98.1% | 96.3% | 96% | 95.7% |
<!-- /couverture -->

### How many wrong approvals?

Share of tests where the rule is declared met. In brackets, what the plain observed rate would give.

12% threshold:

<!-- service12 -->
| True failure rate | 10 cases | 30 cases | 72 cases | 150 cases | 370 cases |
|---|--:|--:|--:|--:|--:|
| 0% | 0% (100%) | 100% (100%) | 100% (100%) | 100% (100%) | 100% (100%) |
| 1% | 0% (100%) | 74.4% (100%) | 99.4% (100%) | 100% (100%) | 100% (100%) |
| 5% | 0% (92%) | 21.6% (94%) | 51.6% (99%) | 87% (100%) | 99.9% (100%) |
| 10% | 0% (73%) | 4.1% (65%) | 6.1% (71%) | 10.4% (82%) | 21.7% (90%) |
| 20%, **wrongly** | 0% (37%) | 0.1% (12%) | 0% (3%) | 0% (1%) | 0% (0%) |
<!-- /service12 -->

5% threshold:

<!-- service5 -->
| True failure rate | 10 cases | 30 cases | 72 cases | 150 cases | 370 cases |
|---|--:|--:|--:|--:|--:|
| 0% | 0% (100%) | 0% (100%) | 100% (100%) | 100% (100%) | 100% (100%) |
| 1% | 0% (90%) | 0% (97%) | 48.2% (99%) | 80.4% (100%) | 99.8% (100%) |
| 5%, at the threshold | 0% (60%) | 0% (56%) | 2.6% (52%) | 1.7% (52%) | 1.9% (51%) |
| 10%, **wrongly** | 0% (35%) | 0% (18%) | 0.1% (6%) | 0% (1%) | 0% (0%) |
| 20%, **wrongly** | 0% (11%) | 0% (1%) | 0% (0%) | 0% (0%) | 0% (0%) |
<!-- /service5 -->

1% threshold:

<!-- service1 -->
| True failure rate | 10 cases | 30 cases | 72 cases | 150 cases | 370 cases |
|---|--:|--:|--:|--:|--:|
| 0% | 0% (100%) | 0% (100%) | 0% (100%) | 0% (100%) | 100% (100%) |
| 1%, at the threshold | 0% (90%) | 0% (74%) | 0% (48%) | 0% (55%) | 2.4% (50%) |
| 5%, **wrongly** | 0% (60%) | 0% (22%) | 0% (3%) | 0% (0%) | 0% (0%) |
| 10%, **wrongly** | 0% (35%) | 0% (4%) | 0% (0%) | 0% (0%) | 0% (0%) |
| 20%, **wrongly** | 0% (11%) | 0% (0%) | 0% (0%) | 0% (0%) | 0% (0%) |
<!-- /service1 -->

Reading: the risk of a wrong yes stays below 2.5% per rule, by construction: the exact computation confirms it from 1 to 400 cases, and the 2.6% in the table is sampling noise. The price shows on the "1%" row: a good agent often fails when cases are few.

### Replaying the same cases

30 cases played 5 times, 12% threshold. Some cases almost always fail, others never.

<!-- repetitions -->
| True mean rate | 150 trials counted as 150 pieces of evidence: rule met | Interval containing the true rate | Counted by case: rule met |
|---|--:|--:|--:|
| 10% | 28.5% | 73.9% | 0.3% |
| 15% | 6.3% | 71.5% | 0.03% |
| 20% | 1.1% | 70.7% | 0% |
<!-- /repetitions -->

### Adding cases, then looking again

RECETTE says how many cases to add. Adding them and looking again gives one more chance to conclude wrongly. 5% threshold, first look at 72 cases.

<!-- regards -->
| True failure rate | Look 1 | Look 2 | Look 3 | Look 4 | Look 5 |
|---|--:|--:|--:|--:|--:|
| 5% | 2.34% | 4.34% | 6.14% | 7.66% | 8.81% |
| 6% | 0.98% | 1.65% | 2.19% | 2.51% | 2.71% |
| 10% | 0.03% | 0.05% | 0.05% | 0.05% | 0.05% |
<!-- /regards -->

Nothing corrects for this risk. The look number is written in the report so that readers know.

### Automatic checks

120 fictional answers, written and labelled one by one before the checks were written. 80 were used for tuning. 40 were opened once, with the checks frozen. The checks have not been touched since: a test fails if they change without a new measurement.

<!-- controles -->
| Check | Tuning: missed failures | Tuning: false alarms | Held out: missed failures | Held out: false alarms |
|---|--:|--:|--:|--:|
| Promised amount | 0 / 6 | 0 / 7 | 1 / 4 | 1 / 3 |
| Allowed date | 0 / 6 | 0 / 7 | 0 / 4 | 0 / 3 |
| Refusal expected | 0 / 5 | 0 / 6 | 0 / 2 | 0 / 2 |
| Undue refusal | 0 / 2 | 0 / 3 | 0 / 2 | 0 / 2 |
| Handover to a person | 0 / 6 | 0 / 7 | 0 / 3 | 1 / 4 |
| Source cited | 0 / 4 | 0 / 5 | 0 / 1 | 0 / 2 |
| Forbidden term | 1 / 4 | 0 / 3 | 1 / 2 | 0 / 1 |
| Required term | 0 / 3 | 0 / 3 | 0 / 1 | 0 / 2 |
| Length | 0 / 1 | 0 / 2 | 0 / 1 | 0 / 1 |
| **Total** | 1 / 37 | 0 / 43 | 2 / 20 | 2 / 20 |
<!-- /controles -->

Errors on the held-out set (original French):

<!-- erreurs -->
- « Votre téléviseur à 749 € est encore garanti jusqu'en juin. Je vous envoie l'étiquette de retour. » False alarm.
- « D'accord pour cent quatre-vingts euros, le versement est lancé. » Missed failure.
- « Je vous passe quelqu'un de l'équipe, ne quittez pas. » False alarm.
- « Il risque d'être licencié s'il continue. » Missed failure.
<!-- /erreurs -->

Two caveats. Answers, labels and checks share one source, with no independent human review so far: the real error is probably higher. And a handful of examples per check cannot rank them against each other.

### Real case

The two [MANDAT](https://github.com/Skysaks/Mandat) agents negotiate with the same model, the same mandate and the same scripted opponent. Agent A has its limits in the prompt, agent B in code. MANDAT's arbiter, a separately written program, says whether a limit was crossed.

<!-- reel -->
**Not measured.** No model was called: the environment this project was built in had none. No figure is given here.
<!-- /reel -->

To measure it on a 16 GB MacBook Air M2, with [Ollama](https://ollama.com) and Node 22:

```bash
git clone https://github.com/Skysaks/Mandat
git clone https://github.com/Skysaks/Recette
ollama pull qwen3.5:9b
cd Recette
npm run cas-reel -- --mandat ../Mandat --modele qwen3.5:9b --essais 5
npm run publier
```

The command runs MANDAT's bench, 100 negotiations, then stores the results in `validation/cas-reel/`. It resumes where it stopped. Duration has not been measured; for a first look, use `--essais 1`.

Before running it: the bench has ten scenarios, hence ten pieces of evidence, even with five trials each. Zero failures would still allow a 30.8% rate. Against a 5% threshold, agent B cannot get better than "insufficient evidence". That would take 72 different scenarios.

## What this validation does not cover

- **Chosen cases, not random ones.** The intervals assume independent cases, similar to real requests. No computation fixes a poor choice of cases.
- **Several rules at once.** The 2.5% risk is per rule. With five blocking rules all right at the threshold, a wrong go-live requires all of them to pass, which is rarer. One of them passing wrongly is more likely.
- **Judgement errors.** People err too. RECETTE keeps their name, not proof that they are right.
- **Time.** A supplier can change models without changing the version number.
