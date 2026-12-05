---
document_id: SLOT-LAB-RNG-AND-REPRODUCIBILITY
document_version: 1.0.0
project: SLOT-LAB
language: en
status: design-baseline
normative: true
scope: random-number-generation-and-replay
---

# RNG and Reproducibility Contract

## 1. Purpose

This document defines random-number responsibilities for interactive emulation and mathematical experiments. It separates unpredictability for normal gameplay from deterministic reproducibility for tests and simulations.

## 2. Two distinct RNG modes

### 2.1 Runtime gameplay RNG

Interactive emulator sessions use an operating-system-backed cryptographically secure random source exposed by the Go runtime environment (for example, `crypto/rand`).

Requirements:

- the source MUST be suitable for cryptographic randomness;
- bounded integer selection MUST be unbiased;
- the RNG MUST be injected at the application/core boundary;
- no global shared mutable PRNG state may be used;
- the client MUST NOT choose or submit official reel stops;
- runtime seeds or secret internal RNG state MUST NOT be exposed to the client;
- failures of the secure random source MUST fail the spin safely rather than falling back to a weaker source.

The fact that SLOT LAB uses virtual credits does not justify using `Math.random`, timestamp-derived seeds, or a predictable global generator for official outcomes.

### 2.2 Deterministic experiment RNG

Experiments, exhaustive test fixtures, and reproducibility workflows require a deterministic generator with an explicit algorithm identifier and version.

The experiment seed may be supplied by the user or generated securely by the server. It MUST be stored with the experiment parameters. A generated seed MUST be returned in the experiment metadata so the experiment can be repeated; it is not a gameplay secret.

The deterministic algorithm is fixed for the initial design baseline as `PHILOX4X32_10_V1`, a counter-based generator. It MUST be implemented or pinned in a way that does not change silently with Go toolchain upgrades. Reliance on an unspecified standard-library PRNG sequence is prohibited.

## 3. Parallel reproducibility

A simulation result MUST NOT depend on the number of worker goroutines, job scheduling order, or the order in which chunks complete.

The preferred contract is a counter-based or random-access deterministic stream. Random values are derived from stable coordinates such as:

- experiment seed;
- trial index;
- physical spin index within the trial;
- reel index or draw domain;
- retry counter used by unbiased bounded-integer selection.

This permits each trial to be assigned to any worker while preserving its random sequence. The initial `PHILOX4X32_10_V1` implementation MUST use coordinate-addressed draws and MUST NOT use stateful per-worker stream splitting. Therefore, a trial's result is independent of chunk size, worker count, worker scheduling, and completion order.

## 4. Deterministic algorithm: PHILOX4X32_10_V1

The initial deterministic experiment RNG is **Philox4x32-10**.

- algorithm ID: `PHILOX4X32_10_V1`;
- counter width: four unsigned 32-bit words;
- key width: two unsigned 32-bit words;
- rounds: 10;
- multiplication arithmetic: unsigned 32-bit inputs, full unsigned 64-bit product, high and low 32-bit halves retained;
- integer overflow: modulo `2^32` for key increments and word operations;
- output: four unsigned 32-bit words per counter/key pair.

Round constants:

```text
M0 = 0xD2511F53
M1 = 0xCD9E8D57
W0 = 0x9E3779B9
W1 = 0xBB67AE85
```

For each round, let `(hi0, lo0) = M0 * counter[0]` and `(hi1, lo1) = M1 * counter[2]`. The next counter is:

```text
counter'[0] = hi1 XOR counter[1] XOR key[0]
counter'[1] = lo1
counter'[2] = hi0 XOR counter[3] XOR key[1]
counter'[3] = lo0
```

After each round except the final round, advance the key:

```text
key[0] = key[0] + W0  (mod 2^32)
key[1] = key[1] + W1  (mod 2^32)
```

The 64-bit experiment seed is split into the two key words as `key[0] = seed AND 0xFFFFFFFF` (low word) and `key[1] = (seed >> 32) AND 0xFFFFFFFF` (high word). The counter layout is:

| Counter word | Meaning |
|---|---|
| `counter[0]` | low 32 bits of zero-based paid-round trial index |
| `counter[1]` | high 32 bits of zero-based paid-round trial index |
| `counter[2]` | zero-based physical spin index within the paid round (`0` is the base spin) |
| `counter[3]` | `(draw_domain_id << 24) OR (draw_ordinal << 16) OR rejection_attempt` |

`draw_domain_id` and `draw_ordinal` are each stable 8-bit unsigned values. The initial domain IDs are `1` for reel 0 stop, `2` for reel 1 stop, and `3` for reel 2 stop; the initial ordinal is `0`. Future random feature choices require new domain IDs and/or ordinals; they must never reuse an existing coordinate with different semantics. `rejection_attempt` starts at zero and increases only when bounded-integer rejection sampling rejects an output. A model requiring more than 256 random draws in one domain during one physical spin is unsupported by this counter schema and requires a new RNG-coordinate version.

For an initial `3`-reel model, one stop draw is independently addressed by its reel domain. The first output word (`output[0]`) is used for bounded selection. Additional lanes are not substituted ad hoc; a new mapping/version must be specified before using them.

### 4.1 Unbiased mapping to a bounded range

For `n` in `[1, 2^32]`, calculate:

```text
limit = floor(2^32 / n) * n
```

Generate `x = output[0]`. If `x >= limit`, increment `rejection_attempt` and generate again. Otherwise return `x mod n`.

The retry counter is bounded by the 16-bit field. Exhaustion is an explicit RNG error and MUST NOT fall back to biased modulo reduction.

### 4.2 Reference test vector

The implementation MUST pass this standard core vector before the trial-coordinate mapping tests are accepted:

```yaml
algorithm: PHILOX4X32_10_V1
counter: [0x00000000, 0x00000000, 0x00000000, 0x00000000]
key: [0x00000000, 0x00000000]
output: [0x6627E8D5, 0xE169C58D, 0xBC57AC4C, 0x9B00DBD8]
```

The project must also maintain golden vectors for seed-to-key expansion, trial/spin/domain counter construction, and bounded outputs for the model's actual stop range.

A project mapping vector is:

```yaml
algorithm: PHILOX4X32_10_V1
seed_u64: 1
trial_index: 0
physical_spin_index: 0
draw_domain_id: 1
draw_ordinal: 0
rejection_attempt: 0
counter: [0x00000000, 0x00000000, 0x00000000, 0x01000000]
key: [0x00000001, 0x00000000]
output_word_0: 0x9F3F38EF
bounded_range: 100
bounded_result: 87
```

## 5. Algorithm registry

Every deterministic RNG algorithm MUST have:

- stable algorithm ID;
- algorithm version;
- precise integer-width and overflow semantics;
- byte order and counter/key interpretation;
- bounded-integer mapping rule;
- test vectors;
- known-good statistical test evidence;
- deprecation/migration policy.

`PHILOX4X32_10_V1` is the required algorithm for the initial release. Any future algorithm requires a new registry entry, explicit compatibility tests, and an Architecture Decision Log entry. Once used by a saved experiment, the exact algorithm/version MUST remain addressable.

## 6. Unbiased bounded integer selection

Given a random source that produces uniformly distributed unsigned `w`-bit values, selecting an integer in `[0, n)` MUST use an unbiased mapping.

The implementation SHOULD use rejection sampling:

1. calculate the largest accepted range that is an exact multiple of `n`;
2. draw an unsigned value;
3. reject values outside that range;
4. return the accepted value modulo `n`.

The exact algorithm and arithmetic width MUST be consistent across platforms. Naive modulo of the full random domain is prohibited when it introduces bias. The `PHILOX4X32_10_V1` procedure in Section 4.1 is normative for the initial deterministic experiment RNG.

## 7. Random-stream domain separation

Different purposes MUST use distinct stream domains:

- gameplay reel-stop selection;
- deterministic Monte Carlo trials;
- test fixtures;
- design-time reel-strip construction;
- randomized property tests.

A design-time seed used to build a fixed reel strip is not the runtime seed used to select reel stops. The finalized strip sequence, not merely its builder seed and weight counts, is probability-affecting model data.

## 8. What must be persisted

For every experiment, persist:

- RNG mode (`DETERMINISTIC` or `SECURE_RUNTIME` where applicable);
- algorithm ID and version;
- seed or seed reference for deterministic runs;
- counter/stream derivation version;
- trial count and trial-index range;
- model snapshot hash;
- engine build/version;
- simulation partitioning metadata only if the algorithm depends on it.

For every gameplay physical spin, persist enough outcome evidence to explain and replay the recorded result:

- model version and definition hash;
- reel stop indices or other selected probability-source outcome;
- visible grid;
- RNG algorithm/version identifier;
- engine version;
- outcome sequence/index.

The actual secure runtime seed or internal entropy state MUST NOT be stored in plaintext or exposed. A recorded outcome is replayed from its outcome evidence. Re-generating it from secure entropy is neither required nor expected.

## 9. Replay semantics

The system must distinguish:

1. **Outcome replay:** render and re-evaluate a previously persisted outcome using its stored stop evidence and pinned model version.
2. **Deterministic experiment rerun:** rerun a simulation from its recorded seed, algorithm, model snapshot, and experiment parameters.
3. **Runtime RNG regeneration:** not supported for secure gameplay outcomes unless a separately approved secure audit mechanism is introduced.

Outcome replay MUST NOT create a new paid round or alter any virtual balance.

## 10. RNG health and failure handling

A runtime RNG failure MUST stop outcome generation and return an operational error. It MUST NOT trigger fallback to a predictable PRNG.

The application SHOULD expose metrics for RNG call failures and latency, without logging random values or sensitive internal state.

## 11. Acceptance criteria

- [ ] Runtime gameplay uses an OS-backed cryptographically secure source.
- [ ] Bounded integer generation is unbiased.
- [ ] Simulations use a versioned deterministic RNG.
- [ ] Parallel execution is reproducible independent of worker count, or the partition dependence is explicitly recorded.
- [ ] Every experiment records its seed and algorithm version.
- [ ] Gameplay records persist outcome evidence but not secret entropy state.
- [ ] RNG algorithms have deterministic test vectors.
- [ ] RNG failure never causes a silent insecure fallback.
