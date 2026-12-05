---
document_id: SLOT-LAB-ANALYTICS-AND-STATISTICAL-CONTRACT
document_version: 1.0.0
project: SLOT-LAB
language: en
status: design-baseline
normative: true
scope: mathematical-metrics-and-statistical-reporting
---

# Analytics and Statistical Contract

## 1. Purpose

This document defines the meaning, calculation boundaries, and reporting requirements for model metrics shown in Math Lab. A metric without a documented definition and method label MUST NOT be displayed as an authoritative model characteristic.

## 2. Evidence classes

Every reported metric MUST identify its evidence class:

- `EXACT_ANALYTICAL`: derived by exhaustive enumeration, exact probability calculation, or an exact finite-state solution under stated assumptions;
- `APPROX_ANALYTICAL`: derived by a documented approximation;
- `MONTE_CARLO_ESTIMATE`: estimated from sampled simulated outcomes;
- `OBSERVED_SESSION`: measured from a finite emulator session;
- `NOT_AVAILABLE`: not computed or unsupported.

The UI and exported reports MUST distinguish a theoretical value from a sample estimate and an observed session result.

## 3. RTP definition

For a model, define one paid round as one paid base spin plus all feature spins triggered by it.

The theoretical RTP is:

\[
RTP = \frac{E[TotalRoundPayout]}{E[PaidRoundStake]}
\]

For a fixed stake per round, this is equivalent to expected total round payout divided by the paid stake. Free Spins contribute payout to the numerator and add no paid stake to the denominator.

For a simulation containing `N` paid rounds:

\[
RTP_{sample} = \frac{\sum_{i=1}^{N} TotalRoundPayout_i}{\sum_{i=1}^{N} PaidRoundStake_i}
\]

The denominator MUST NOT include free spins as additional paid stakes unless the model explicitly charges for them (the current reference models do not).

### 3.1 RTP components

Where applicable, report separately:

- base-spin standard payout contribution;
- base-spin Scatter payout contribution;
- Free Spin standard payout contribution;
- Free Spin Scatter payout contribution;
- other feature payout contribution;
- total RTP.

Component contributions MUST reconcile to the total RTP under the same stake denominator.

### 3.2 Target RTP

`target_rtp` is a design constraint. It is not the achieved theoretical RTP, a promise of session return, or a guarantee for finite samples.

The product MUST display target, theoretical, and empirical RTP as separate fields. A profile MUST NOT be labelled `96% RTP` solely because its target is 96%.

## 4. Hit frequency

At least two hit-rate metrics must be distinguished:

- **Base-spin hit frequency:** probability that the paid base grid produces one or more awards or an explicitly defined feature trigger, according to the selected metric policy.
- **Paid-round hit frequency:** fraction/probability of paid rounds with total payout greater than zero, including any bonus outcomes triggered by the round.

A third metric MAY be shown:

- **Net-positive round frequency:** probability that total payout exceeds the paid stake.

The report must state which awards count as a hit. It must not use the unqualified label `hit rate` when the selected definition is ambiguous.

## 5. Bonus metrics

Report as applicable:

- probability of triggering each feature on a paid base spin;
- expected number of Free Spins per paid round;
- probability of entering a bonus state;
- expected bonus payout per paid round;
- average payout conditional on triggering a feature;
- feature retrigger probability, if supported;
- feature termination distribution and maximum allowed length.

For non-retriggerable Free Spins, the total number of feature spins is bounded by the initial trigger award. For retriggerable models, exact analysis must account for the complete transition process or clearly identify an approximation.

## 6. Volatility and return distribution

The primary comparable volatility statistic SHOULD be the standard deviation of the paid-round return ratio:

\[
X_i = \frac{TotalRoundPayout_i}{PaidRoundStake_i}
\]

\[
\sigma_X = \sqrt{E[X^2] - E[X]^2}
\]

The report MAY also include variance, coefficient of variation, standard deviation of net return, or other statistics, but their definitions must be stated.

The categorical labels `LOW`, `MEDIUM`, `HIGH`, and `EXTREME` are not universal mathematical facts. If shown, they MUST be derived from documented project thresholds or explicitly marked as qualitative design intent.

## 7. Distribution and tail metrics

Where supported, report:

- payout percentiles (for example P50, P90, P95, P99, P99.9);
- maximum observed payout and theoretical maximum, separately;
- payout frequency by ranges;
- zero-payout round frequency;
- longest observed losing/no-win streak with a precise definition;
- conditional payout distribution given a hit;
- tail-event frequency above declared thresholds.

The maximum payout observed in a finite simulation MUST NOT be described as the theoretical maximum. A theoretical maximum can be reported only when a finite upper bound is proven from the model definition.

## 8. Exact analytical computation

The exact-analysis engine SHOULD use the smallest exhaustive state space that preserves the actual model semantics.

For the current three-reel reference models with three independent reel stops and 100 positions per reel, the base stop space contains `100^3 = 1,000,000` equally likely stop triplets. Exact metrics must use the actual circular strips and visible windows. Visible cells on the same reel are not independent samples.

Exact analysis may be extended to bounded feature states by enumerating the relevant transition outcomes or solving a finite-state expectation. An exact calculation MUST state its assumptions and covered metric set.

If exact analysis is not supported for a requested feature or metric, return `NOT_AVAILABLE` or a clearly labelled approximation. Do not silently substitute a simulation estimate for an exact request.

## 9. Monte Carlo confidence and limitations

Every Monte Carlo report MUST include:

- sample size;
- seed and RNG algorithm/version;
- model snapshot hash;
- engine version;
- run date/time;
- estimated metric;
- uncertainty method and confidence level;
- confidence interval or an explicit reason it is unavailable;
- warnings for rare-event or heavy-tail limitations.

The system SHOULD estimate uncertainty using independent replications or batch means. A naive normal confidence interval may be misleading for extremely heavy-tailed payout distributions; the method and assumptions must be visible.

For rare jackpots, the number of observed jackpot events and their estimated event frequency MUST be reported. A small or zero event count does not prove that the event probability is zero.

A Monte Carlo estimate that is close to target RTP does not prove theoretical RTP. A finite sample that is far from target RTP does not, by itself, prove the model is incorrect.

## 10. Calibration contract

Calibration is a model-authoring operation, not a runtime adjustment.

If all relevant awards are multiplied by one scalar `k`, and the unscaled expected return is `R`, the candidate scale for target `T` is:

\[
k = T/R
\]

This formula is valid only when payout is linear in `k` and the probability distribution is unaffected by the scale. The calibrator MUST verify these preconditions.

The calibrated definition must be saved as a new draft revision or immutable candidate snapshot. It must then be independently revalidated. Calibration MUST NOT change probabilities based on previous sessions or live results.

## 11. Report metadata

Every analytical report must identify:

- model ID and immutable version or snapshot hash;
- model schema version;
- mathematical engine version/build;
- analysis algorithm/version;
- evidence class for each metric;
- exact/approximate coverage and assumptions;
- stake basis;
- sample size and RNG metadata when sampled;
- timestamp and report ID.

## 12. Acceptance criteria

- [ ] RTP includes all payouts in the paid round and only paid stake in the denominator.
- [ ] Target, theoretical, empirical, and observed RTP are distinct.
- [ ] Hit frequency definitions are explicit.
- [ ] Bonus frequency and contribution are separately reportable.
- [ ] Volatility uses a defined return variable.
- [ ] Observed maximum and theoretical maximum are distinct.
- [ ] Monte Carlo reports include seed, sample size, algorithm, and uncertainty metadata.
- [ ] Rare-event limitations are surfaced.
- [ ] Exact analysis is never silently replaced with approximation.
- [ ] Calibration is fixed, versioned, and independent of gameplay history.
