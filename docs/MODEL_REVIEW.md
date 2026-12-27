# Prediction Lab model review

## Why the first model scored 0.0298

The archived [original test matrix](metrics-v1.json) has 4,903 class-0 observations out of 5,045. Class 0 means more than 48 dataset steps from failure. Predicting a nonzero class on one of these is a false alarm. Predicting class 0 on classes 1–4 is a miss. Predicting the wrong nonzero window is a timing error, counted by macro F1.

The old classifier chose class 4 on 4,691 records, including 4,551 class-0 vehicles. Across all four alert classes it produced 4,579 false alarms. Class 1 was never predicted and classes 1–3 had zero true positives. Five-class macro F1 gives each class the same weight. The class-0 F1 was about 0.124 and the class-4 F1 about 0.025. Their sum divided by five explains the reported score.

The original selector minimized challenge cost only. In the upstream cost matrix predicting 0 for an actual 4 costs 500, versus 10 for the reverse. In a two-class illustration, a class-4 score above 10/510 already favors 4 over 0. The real decoder uses all five scores. The estimator's outputs are uncalibrated and training selects snapshots around failure windows, while evaluation uses a vehicle's final readout. Validation compares the same logistic estimator's native and minimum-cost decisions to isolate the decoder effect.

## Protocol fixed before evaluation

- Preserve upstream snapshot and censoring logic. Exclude vehicle ID from every estimator, including both CatBoost stages. Verify no vehicle appears in two splits.
- Fit upstream logistic regression, random forest, CatBoost and two-stage CatBoost. Keep the original model parameters and validation early stopping. Forest fitting uses two workers. Retain the reactive threshold diagnostic proxy separately.
- Compare each native decision with expected-cost decoding where supported. Also sweep a single fault-score cutoff from 0.01 to 0.99 in steps of 0.01. Below the cutoff return 0, otherwise choose the largest score among classes 1–4. Two-stage scores combine the fault detector with conditional window scores.
- Select on the 5,046 validation vehicles only. Maximize macro F1 subject to a **5% false-alarm ceiling** on class 0, using lower mean cost then lower false-alarm rate as tie-breakers. This is a portfolio operating assumption, not an industry standard. Show the best eligible cutoff per family alongside native and cost policies.
- Evaluate the locked winner against the original test split. This split was previously reported for v1, so this is a retrospective comparison, not independent prospective evidence. Validation is reused for early stopping and policy selection. Rare classes make the resulting estimates uncertain. Costs and missed failures must be interpreted alongside alarm reductions.

## Reproduce and recover

Run `scripts/train` with the original v3 CSVs and the existing local environment. The feature table and each fitted estimator are stored separately in signed, atomic checkpoints under artifacts/checkpoints. Re-running resumes completed stages. The comparison checks data hashes against the original run, uses the explicit winner in the upstream comparison function and reloads the signed candidate to check schema and offline parity before replacing replay.bin. For an intentional clean retrain move the checkpoint directory aside. After a successful train restart ML. The original local model is backed up in artifacts/previous.bin. Restore it by copying it to artifacts/replay.bin and restarting ML with the same credentials.

## Validation diagnosis

The v2 logistic refit alone produced 2,866 false alarms among 4,910 validation negatives with its native decision and 4,572 with minimum-cost decoding. Macro F1 dropped from 0.123034 to 0.036575 while mean cost improved from 12.845224 to 9.385256. A cutoff as high as 0.99 still exceeded the false-alarm limit. This is evidence that changing the decision rule alone does not fully address the problem.

Nonzero classes represented 8,305 of 31,850 training snapshots, versus 136 of 5,046 validation vehicles. For class 0 the median logistic nonzero score shifted from 0.180 in training to 0.792 in validation. The median class-0 history grew from 28 to 34 observations. These are descriptive checks on non-equivalent samples. They indicate a generalization gap without establishing a single causal feature. All scores are uncalibrated.

## Verified revision 2

Among policies meeting the 5% validation ceiling, the random forest with a 0.65 cutoff scored 0.211128 macro F1. Two-stage CatBoost scored 0.211096 and single-stage CatBoost scored 0.210953 at a 0.76 cutoff. Logistic regression did not qualify. The margin of 0.000032 over two-stage CatBoost is too small to infer reliable superiority. See the [full validation results and locked test evaluation](metrics.json).

| Official test split | Original logistic | Selected forest |
|---|---:|---:|
| Macro F1 | 0.029836 | 0.199451 |
| False alarms among 4,903 negatives | 4,579 | 61 |
| Missed cases among 142 positives | 2 | 135 |
| Fault recall | 98.59% | 4.93% |
| Mean challenge cost | 9.311992 | 10.828741 |

The increase mostly comes from recognizing class 0. Of the seven failures flagged, only one was assigned the correct window. Always predicting class 0 would score about 0.1971 macro F1 on these labels. The forest is the selected research comparison, with inadequate sensitivity for maintenance decisions. Any new objective should include a minimum fault recall and be independently evaluated on new data.
