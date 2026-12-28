# Prediction Lab model review

## TP3 · Historical Scania replay

**The trend ensemble reduced both error counts against TP2 on these historical splits. It still missed 132 of 142 test failures.** Use it for model comparison only. The simulator cannot supply the anonymous historical features.

| Decision | Validation false alarms / 4,910 | Validation misses / 136 | Test false alarms / 4,903 | Test misses / 142 | Test recall | Test macro F1 |
|---|---:|---:|---:|---:|---:|---:|
| TP3 trend ensemble | 49 | 122 | 45 | 132 | 7.04% | 0.214440 |
| TP2 random forest | 82 | 128 | 61 | 135 | 4.93% | 0.199451 |
| Reactive proxy | 4,910 | 0 | 4,903 | 0 | 100% | 0.004701 |
| Logistic regression | 4,579 | 0 | 4,581 | 2 | 98.59% | 0.029694 |
| Random forest | 4,886 | 0 | 4,851 | 0 | 100% | 0.008976 |
| CatBoost | 65 | 132 | 26 | 140 | 1.41% | 0.196653 |
| Two-stage CatBoost | 207 | 110 | 283 | 114 | 19.72% | 0.213319 |

The last five rows reproduce the [original upstream decisions](upstream-benchmark.json). The reactive proxy is a fitted diagnostic rule. Both upstream CatBoost variants use vehicle IDs. The upstream forest minimizes expected cost. TP2 uses a 0.65 fault-score cutoff. No upstream default reduced both errors against TP2. Two-stage CatBoost caught more failures at a cost of 238 more false alarms than TP3. Single-stage CatBoost produced 19 fewer false alarms but missed eight additional failures.

### Selection and deployment

1. Remove identifiers from learned features. Check that vehicle sets are disjoint. Reuse TP2's timing forest and compare the eleven original ID-free validation policies with five new detectors. Train the new detectors on the final eligible snapshot per training vehicle, respecting the upstream censoring rules.
2. Normalize the last values within each of six histogram groups. Fit a binary random forest and Extra Trees to the shares. Fit binary CatBoost to shares and 317 temporal features. These use the running counter resolution, elapsed steps, cumulative rates and changes over the last one and four readings. Missing numerical features are filled with zero after feature assembly. Resolution uses the observed prefix only.
3. Evaluate each detector and two blends. For each new policy, take the smallest thousandth above the first validation negative exceeding the 1% alarm budget. Require strictly fewer misses and false alarms than TP2 and at least its macro F1. Rank by fewest misses, then higher macro F1, lower mean challenge cost and lower false-positive rate. The 1% limit is a portfolio assumption.
4. The winner scored 0.233092 validation macro F1. It weights CatBoost at 50% and each histogram detector at 25%. Scores are uncalibrated. A score below 0.346 yields class 0. Otherwise choose the largest forest score among windows 1–4. The upstream comparison utility receives the supported TP2 forest predictions. TP3 results join by vehicle ID.
5. After validation selection, require a strict reduction in both test error counts against the reproduced TP2 matrix before replacing the local artifact. The first histogram-only blend at 0.298 produced 39 false alarms and 136 misses, failing this check. Temporal features were investigated after seeing that result. The test set was also used in earlier revisions. **These comparisons are retrospective.** Generalization requires a new independent cohort.

TP3 produced 55 alerts. Ten vehicles were within the failure window, and five were assigned the exact window, all class 4. Mean challenge cost decreased from 10.828741 to 10.481467. A gain of three detected cases is too small to conclude reliable improvement. See [all validation decisions and matrices](metrics.json) and the [previous report](metrics-v2.json).

### Reproduce and recover

Follow the [ML setup](ML.md). The signed checkpoints under `artifacts/checkpoints` allow `scripts/train` to resume. Training checks source hashes, validates the signed candidate and replays all 15 examples before replacing `artifacts/replay.bin`. Run `scripts/verify-model` for the API check. With the original files, run `( . scripts/env && FIXTURE_ONLY=1 .local/venv/bin/python -m ml.verify_analysis )` to reproduce validation selection and all three test matrices. Only aggregate metrics are published. This workspace retains a signed TP2 backup at `artifacts/replay-tp2.bin`. Restoring it requires the same local key and an ML service restart.

## Why the first model scored 0.0298

The archived [original test matrix](metrics-v1.json) has 4,903 class-0 observations out of 5,045. Class 0 means more than 48 dataset steps from failure. Predicting a nonzero class on one of these is a false alarm. Predicting class 0 on classes 1–4 is a miss. Predicting the wrong nonzero window is a timing error, counted by macro F1.

The old classifier chose class 4 on 4,691 records, including 4,551 class-0 vehicles. Across all four alert classes it produced 4,579 false alarms. Class 1 was never predicted and classes 1–3 had zero true positives. Five-class macro F1 gives each class the same weight. The class-0 F1 was about 0.124 and the class-4 F1 about 0.025. Their sum divided by five explains the reported score.

The original selector minimized challenge cost only. In the upstream cost matrix predicting 0 for an actual 4 costs 500, versus 10 for the reverse. In a two-class illustration, a class-4 score above 10/510 already favors 4 over 0. The real decoder uses all five scores. The estimator's outputs are uncalibrated and training selects snapshots around failure windows, while evaluation uses a vehicle's final readout. Validation compares the same logistic estimator's native and minimum-cost decisions to isolate the decoder effect.

## Archived TP2 selection protocol

- Preserve upstream snapshot and censoring logic. Exclude vehicle ID from every estimator, including both CatBoost stages. Verify no vehicle appears in two splits.
- Fit upstream logistic regression, random forest, CatBoost and two-stage CatBoost. Keep the original model parameters and validation early stopping. Forest fitting uses two workers. Retain the reactive threshold diagnostic proxy separately.
- Compare each native decision with expected-cost decoding where supported. Also sweep a single fault-score cutoff from 0.01 to 0.99 in steps of 0.01. Below the cutoff return 0, otherwise choose the largest score among classes 1–4. Two-stage scores combine the fault detector with conditional window scores.
- Select on the 5,046 validation vehicles only. Maximize macro F1 subject to a **5% false-alarm ceiling** on class 0, using lower mean cost then lower false-alarm rate as tie-breakers. This is a portfolio operating assumption, not an industry standard. Show the best eligible cutoff per family alongside native and cost policies.
- Evaluate the locked winner against the original test split. This split was previously reported for v1, so this is a retrospective comparison, not independent prospective evidence. Validation is reused for early stopping and policy selection. Rare classes make the resulting estimates uncertain. Costs and missed failures must be interpreted alongside alarm reductions.

## Validation diagnosis

The v2 logistic refit alone produced 2,866 false alarms among 4,910 validation negatives with its native decision and 4,572 with minimum-cost decoding. Macro F1 dropped from 0.123034 to 0.036575 while mean cost improved from 12.845224 to 9.385256. A cutoff as high as 0.99 still exceeded the false-alarm limit. This is evidence that changing the decision rule alone does not fully address the problem.

Nonzero classes represented 8,305 of 31,850 training snapshots, versus 136 of 5,046 validation vehicles. For class 0 the median logistic nonzero score shifted from 0.180 in training to 0.792 in validation. The median class-0 history grew from 28 to 34 observations. These are descriptive checks on non-equivalent samples. They indicate a generalization gap without establishing a single causal feature. All scores are uncalibrated.

## Verified revision 2

Among policies meeting the 5% validation ceiling, the random forest with a 0.65 cutoff scored 0.211128 macro F1. Two-stage CatBoost scored 0.211096 and single-stage CatBoost scored 0.210953 at a 0.76 cutoff. Logistic regression did not qualify. The margin of 0.000032 over two-stage CatBoost is too small to infer reliable superiority. See the [full validation results and locked test evaluation](metrics-v2.json).

| Official test split | Original logistic | Selected forest |
|---|---:|---:|
| Macro F1 | 0.029836 | 0.199451 |
| False alarms among 4,903 negatives | 4,579 | 61 |
| Missed cases among 142 positives | 2 | 135 |
| Fault recall | 98.59% | 4.93% |
| Mean challenge cost | 9.311992 | 10.828741 |

The increase mostly comes from recognizing class 0. Of the seven failures flagged, only one was assigned the correct window. Always predicting class 0 would score about 0.1971 macro F1 on these labels. The forest was the TP2 research comparison, with inadequate sensitivity for maintenance decisions. Any new objective should include a minimum fault recall and be independently evaluated on new data.
