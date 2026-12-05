# Mathematical Core Phase 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a pure Go `internal/mathcore` package that implements exact rational arithmetic, reference reel-strip generation, visible-grid construction, Paylines/All Ways evaluation, Wild/Scatter/Free Spins, and paid-round aggregation for the specified 3×5 and 3×3 models — with unit, property, and golden tests and zero HTTP/PostgreSQL dependencies.

**Architecture:** Hexagonal modular monolith per `docs/superpowers/specs/2026-12-04-slot-lab-system-design.md`. Phase 1 creates only `backend/` Go module scaffolding and `internal/mathcore`. The play path accepts explicit stop indices (no Philox adapter in Phase 1). No API, DB, or frontend.

**Tech Stack:** Go 1.22+, stdlib (`math/big`, `crypto/sha256`, `testing`), optional `testing/quick` for property tests. No third-party math libraries.

## Global Constraints

- Mathematical Core MUST NOT import HTTP, PostgreSQL, UI, or job packages.
- Binary floating point MUST NOT be used for payout-critical amounts or probabilities (`math/big.Rat` only).
- Geometry notation is `reel_count × visible_row_count` (`3×5`, `3×3`).
- Same evaluator serves interactive play, exact analysis, and future Monte Carlo.
- Reference strip SHA-256 checksums in `docs/specs/models/COMMON_MATHEMATICAL_RULES.md` are release gates.
- Do not install packages outside the Go stdlib for Phase 1 (user constraint: never install anything beyond what `go mod init` / stdlib requires).
- No TypeScript `any`; no Go type assertions that bypass domain types — prefer typed conversions and explicit constructors.
- Normative specs: `docs/specs/05_MATHEMATICAL_CORE_CONTRACT.md`, `docs/specs/models/COMMON_MATHEMATICAL_RULES.md`, `docs/specs/models/MODEL_3X5_*.md`, `docs/specs/models/MODEL_3X3_*.md`, `docs/specs/13_TESTING_AND_ACCEPTANCE.md`.

## File map (Phase 1)

| Path | Responsibility |
|---|---|
| `backend/go.mod` | Module `slotlab` |
| `backend/internal/mathcore/rat.go` | Exact rational helpers wrapping `math/big.Rat` |
| `backend/internal/mathcore/symbol.go` | Symbol IDs and roles |
| `backend/internal/mathcore/mulberry32.go` | Strip-builder PRNG |
| `backend/internal/mathcore/strips.go` | Reference strip generation + checksum |
| `backend/internal/mathcore/geometry.go` | Geometry, grid, stop→window |
| `backend/internal/mathcore/paytable.go` | Standard + Scatter award tables |
| `backend/internal/mathcore/paylines.go` | Canonical payline sets + line evaluator |
| `backend/internal/mathcore/allways.go` | All Ways enumeration + evaluator |
| `backend/internal/mathcore/scatter.go` | Scatter count / awards / FS grant |
| `backend/internal/mathcore/features.go` | Free Spins state machine |
| `backend/internal/mathcore/spin.go` | Single physical spin evaluation |
| `backend/internal/mathcore/round.go` | Paid-round aggregation |
| `backend/internal/mathcore/definition.go` | Minimal in-memory model definition + validate |
| `backend/internal/mathcore/capabilities.go` | Engine capability / version constants |
| `backend/internal/mathcore/errors.go` | Typed core errors |
| `backend/internal/mathcore/*_test.go` | Unit / property / golden tests |
| `backend/internal/mathcore/testdata/` | Reserved; Phase 1 goldens are inline in `*_test.go` |

---

### Task 1: Go module and rational arithmetic

**Files:**
- Create: `backend/go.mod`
- Create: `backend/internal/mathcore/rat.go`
- Create: `backend/internal/mathcore/rat_test.go`
- Create: `backend/internal/mathcore/errors.go`

**Interfaces:**
- Consumes: nothing
- Produces: `type Rat struct` wrapping normalized `*big.Rat`; `MustRat(num, den int64) Rat`; `NewRat(num, den int64) (Rat, error)`; methods `Add`, `Mul`, `Quo`, `Cmp`, `Sign`, `IsZero`, `String`, `FloatString` (display only)

- [ ] **Step 1: Initialize the Go module**

```bash
cd backend
go mod init slotlab
```

Expected: `go.mod` contains `module slotlab`.

- [ ] **Step 2: Write failing rational tests**

```go
package mathcore_test

import (
	"testing"

	"slotlab/internal/mathcore"
)

func TestRatAddMulExact(t *testing.T) {
	a := mathcore.MustRat(1, 5)  // 0.2
	b := mathcore.MustRat(1, 4)  // 0.25
	sum := a.Add(b)
	if sum.Cmp(mathcore.MustRat(9, 20)) != 0 {
		t.Fatalf("got %s want 9/20", sum)
	}
	prod := a.Mul(mathcore.MustRat(25, 1))
	if prod.Cmp(mathcore.MustRat(5, 1)) != 0 {
		t.Fatalf("got %s want 5", prod)
	}
}

func TestRatRejectsZeroDenominator(t *testing.T) {
	_, err := mathcore.NewRat(1, 0)
	if err == nil {
		t.Fatal("expected error")
	}
}

func TestRatNormalizes(t *testing.T) {
	r := mathcore.MustRat(2, 4)
	if r.String() != "1/2" {
		t.Fatalf("got %s", r.String())
	}
}
```

- [ ] **Step 3: Run tests to verify they fail**

```bash
cd backend
go test ./internal/mathcore -run TestRat -v
```

Expected: FAIL (package or symbols undefined).

- [ ] **Step 4: Implement `errors.go` and `rat.go`**

```go
package mathcore

import "errors"

var (
	ErrZeroDenominator = errors.New("mathcore: zero denominator")
	ErrInvalidStop     = errors.New("mathcore: invalid stop index")
	ErrInvalidGeometry = errors.New("mathcore: invalid geometry")
	ErrUnsupported     = errors.New("mathcore: unsupported capability")
	ErrInvariant       = errors.New("mathcore: invariant violation")
)
```

```go
package mathcore

import (
	"fmt"
	"math/big"
)

type Rat struct {
	r *big.Rat
}

func NewRat(num, den int64) (Rat, error) {
	if den == 0 {
		return Rat{}, ErrZeroDenominator
	}
	out := new(big.Rat).SetFrac64(num, den)
	return Rat{r: out}, nil
}

func MustRat(num, den int64) Rat {
	out, err := NewRat(num, den)
	if err != nil {
		panic(err)
	}
	return out
}

func (a Rat) clone() Rat {
	return Rat{r: new(big.Rat).Set(a.r)}
}

func (a Rat) Add(b Rat) Rat {
	return Rat{r: new(big.Rat).Add(a.r, b.r)}
}

func (a Rat) Mul(b Rat) Rat {
	return Rat{r: new(big.Rat).Mul(a.r, b.r)}
}

func (a Rat) Quo(b Rat) (Rat, error) {
	if b.r.Sign() == 0 {
		return Rat{}, ErrZeroDenominator
	}
	return Rat{r: new(big.Rat).Quo(a.r, b.r)}, nil
}

func (a Rat) Cmp(b Rat) int { return a.r.Cmp(b.r) }
func (a Rat) Sign() int     { return a.r.Sign() }
func (a Rat) IsZero() bool  { return a.r.Sign() == 0 }
func (a Rat) String() string {
	return a.r.RatString()
}
func (a Rat) FloatString(prec int) string {
	return a.r.FloatString(prec)
}

func (a Rat) RatCopy() *big.Rat {
	return new(big.Rat).Set(a.r)
}

func RatFromBig(r *big.Rat) Rat {
	if r == nil {
		return MustRat(0, 1)
	}
	return Rat{r: new(big.Rat).Set(r)}
}

func Zero() Rat { return MustRat(0, 1) }
func One() Rat  { return MustRat(1, 1) }

func (a Rat) Format() string {
	return fmt.Sprintf("%s", a.String())
}
```

- [ ] **Step 5: Run tests to verify they pass**

```bash
cd backend
go test ./internal/mathcore -run TestRat -v
```

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add backend/go.mod backend/internal/mathcore/rat.go backend/internal/mathcore/rat_test.go backend/internal/mathcore/errors.go
git commit -m "feat(mathcore): add exact rational arithmetic primitives"
```

---

### Task 2: Symbols, Mulberry32, and reference reel strips

**Files:**
- Create: `backend/internal/mathcore/symbol.go`
- Create: `backend/internal/mathcore/mulberry32.go`
- Create: `backend/internal/mathcore/strips.go`
- Create: `backend/internal/mathcore/strips_test.go`

**Interfaces:**
- Consumes: nothing from Task 1 except package
- Produces: `type Symbol string`; constants; `BuildReferenceStrips() ([3][]Symbol, error)`; `StripSHA256(strip []Symbol) string`

- [ ] **Step 1: Write failing strip checksum test**

```go
package mathcore_test

import (
	"testing"

	"slotlab/internal/mathcore"
)

func TestReferenceStripChecksums(t *testing.T) {
	strips, err := mathcore.BuildReferenceStrips()
	if err != nil {
		t.Fatal(err)
	}
	want := [3]string{
		"4655916426930fb72b536b1fa52b168b59594a0315b6e29e971b4dfa44af03b9",
		"627460acead9473f252ec075063b100993aadb743ed45016a4a8d1b46a4ee55b",
		"58c8580a90f3331ebca1e52ed3da245c7df21631cd9dde7b580995b0e9a8a84f",
	}
	for i := 0; i < 3; i++ {
		if len(strips[i]) != 100 {
			t.Fatalf("reel %d len=%d", i+1, len(strips[i]))
		}
		got := mathcore.StripSHA256(strips[i])
		if got != want[i] {
			t.Fatalf("reel %d checksum got %s want %s", i+1, got, want[i])
		}
	}
}
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd backend
go test ./internal/mathcore -run TestReferenceStripChecksums -v
```

Expected: FAIL.

- [ ] **Step 3: Implement symbols, Mulberry32, and strip builder**

Follow `docs/specs/models/COMMON_MATHEMATICAL_RULES.md` §4.1 exactly:

- append order: CHERRY, LEMON, GRAPE, BELL, CLOVER, SEVEN, WILD, SCATTER
- weights per reel as in the table
- seed state `2`, shared across reels
- Fisher–Yates descending with `floor(nextUint32 / 2^32 * (i+1))`

```go
package mathcore

type Symbol string

const (
	SymbolCherry  Symbol = "CHERRY"
	SymbolLemon   Symbol = "LEMON"
	SymbolGrape   Symbol = "GRAPE"
	SymbolBell    Symbol = "BELL"
	SymbolClover  Symbol = "CLOVER"
	SymbolSeven   Symbol = "SEVEN"
	SymbolWild    Symbol = "WILD"
	SymbolScatter Symbol = "SCATTER"
)

var SymbolAppendOrder = []Symbol{
	SymbolCherry, SymbolLemon, SymbolGrape, SymbolBell,
	SymbolClover, SymbolSeven, SymbolWild, SymbolScatter,
}

var ReferenceWeights = [3][8]int{
	{24, 19, 15, 13, 11, 9, 6, 3},
	{20, 18, 16, 14, 12, 10, 6, 4},
	{18, 18, 15, 15, 12, 11, 7, 4},
}
```

```go
package mathcore

type mulberry32 struct {
	state uint32
}

func newMulberry32(seed uint32) *mulberry32 {
	return &mulberry32{state: seed}
}

func (m *mulberry32) nextUint32() uint32 {
	m.state = m.state + 0x6D2B79F5
	t := m.state
	t = imul32(t^(t>>15), t|1)
	t ^= t + imul32(t^(t>>7), t|61)
	return t ^ (t >> 14)
}

func imul32(a, b uint32) uint32 {
	return uint32(int32(a) * int32(b))
}

func (m *mulberry32) nextInt(maxExclusive int) int {
	// floor(nextUint32 / 2^32 * maxExclusive)
	v := m.nextUint32()
	return int((uint64(v) * uint64(maxExclusive)) >> 32)
}
```

```go
package mathcore

import (
	"crypto/sha256"
	"encoding/hex"
	"strings"
)

func BuildReferenceStrips() ([3][]Symbol, error) {
	var out [3][]Symbol
	rng := newMulberry32(2)
	for reel := 0; reel < 3; reel++ {
		strip := make([]Symbol, 0, 100)
		for si, sym := range SymbolAppendOrder {
			for n := 0; n < ReferenceWeights[reel][si]; n++ {
				strip = append(strip, sym)
			}
		}
		if len(strip) != 100 {
			return out, ErrInvariant
		}
		for i := 99; i >= 1; i-- {
			j := rng.nextInt(i + 1)
			strip[i], strip[j] = strip[j], strip[i]
		}
		out[reel] = strip
	}
	return out, nil
}

func StripSHA256(strip []Symbol) string {
	parts := make([]string, len(strip))
	for i, s := range strip {
		parts[i] = string(s)
	}
	sum := sha256.Sum256([]byte(strings.Join(parts, ",")))
	return hex.EncodeToString(sum[:])
}
```

- [ ] **Step 4: Run checksum test**

```bash
cd backend
go test ./internal/mathcore -run TestReferenceStripChecksums -v
```

Expected: PASS. If FAIL, fix Mulberry32/`imul`/Fisher–Yates until checksums match — do not proceed with mismatched strips.

- [ ] **Step 5: Commit**

```bash
git add backend/internal/mathcore/symbol.go backend/internal/mathcore/mulberry32.go backend/internal/mathcore/strips.go backend/internal/mathcore/strips_test.go
git commit -m "feat(mathcore): generate reference reel strips with checksum gates"
```

---

### Task 3: Geometry and visible-grid construction

**Files:**
- Create: `backend/internal/mathcore/geometry.go`
- Create: `backend/internal/mathcore/geometry_test.go`

**Interfaces:**
- Consumes: `Symbol`, strips
- Produces: `type Geometry struct { ReelCount, VisibleRows int }`; `Geo3x5`, `Geo3x3`; `BuildVisibleGrid(strips [3][]Symbol, stops [3]int, geo Geometry) ([][]Symbol, error)` with `grid[reel][row]`

- [ ] **Step 1: Write failing grid tests**

```go
func TestBuildVisibleGridCircular(t *testing.T) {
	strips, err := mathcore.BuildReferenceStrips()
	if err != nil {
		t.Fatal(err)
	}
	geo := mathcore.Geo3x5()
	grid, err := mathcore.BuildVisibleGrid(strips, [3]int{98, 0, 50}, geo)
	if err != nil {
		t.Fatal(err)
	}
	if len(grid) != 3 || len(grid[0]) != 5 {
		t.Fatalf("bad dims")
	}
	// consecutive circular: stop 98 => indices 98,99,0,1,2 on reel 0
	wantIdx := []int{98, 99, 0, 1, 2}
	for row, idx := range wantIdx {
		if grid[0][row] != strips[0][idx] {
			t.Fatalf("row %d got %s want %s", row, grid[0][row], strips[0][idx])
		}
	}
}

func TestBuildVisibleGridRejectsBadStop(t *testing.T) {
	strips, _ := mathcore.BuildReferenceStrips()
	_, err := mathcore.BuildVisibleGrid(strips, [3]int{100, 0, 0}, mathcore.Geo3x5())
	if err == nil {
		t.Fatal("expected error")
	}
}
```

- [ ] **Step 2: Run tests — expect FAIL**

```bash
cd backend
go test ./internal/mathcore -run TestBuildVisibleGrid -v
```

- [ ] **Step 3: Implement geometry**

```go
package mathcore

type Geometry struct {
	ReelCount   int
	VisibleRows int
}

func Geo3x5() Geometry { return Geometry{ReelCount: 3, VisibleRows: 5} }
func Geo3x3() Geometry { return Geometry{ReelCount: 3, VisibleRows: 3} }

func BuildVisibleGrid(strips [3][]Symbol, stops [3]int, geo Geometry) ([][]Symbol, error) {
	if geo.ReelCount != 3 {
		return nil, ErrInvalidGeometry
	}
	grid := make([][]Symbol, geo.ReelCount)
	for r := 0; r < geo.ReelCount; r++ {
		strip := strips[r]
		n := len(strip)
		if n == 0 {
			return nil, ErrInvariant
		}
		if stops[r] < 0 || stops[r] >= n {
			return nil, ErrInvalidStop
		}
		col := make([]Symbol, geo.VisibleRows)
		for y := 0; y < geo.VisibleRows; y++ {
			col[y] = strip[(stops[r]+y)%n]
		}
		grid[r] = col
	}
	return grid, nil
}
```

- [ ] **Step 4: Run tests — expect PASS**

```bash
cd backend
go test ./internal/mathcore -run TestBuildVisibleGrid -v
```

- [ ] **Step 5: Commit**

```bash
git add backend/internal/mathcore/geometry.go backend/internal/mathcore/geometry_test.go
git commit -m "feat(mathcore): build circular visible grids from reel stops"
```

---

### Task 4: Paytable, line match, and Paylines evaluator

**Files:**
- Create: `backend/internal/mathcore/paytable.go`
- Create: `backend/internal/mathcore/paylines.go`
- Create: `backend/internal/mathcore/paylines_test.go`

**Interfaces:**
- Consumes: `Symbol`, `Rat`, grid
- Produces: `StandardMultiplier(Symbol) Rat`; `Paylines3x5() [][3]int`; `Paylines3x3() [][3]int`; `EvaluatePaylines(grid, lines, betPerLine, payoutScale Rat) ([]StandardWin, Rat, error)`

`StandardWin` fields: `LineIndex int`, `Rows [3]int`, `Symbol Symbol`, `Multiplier Rat`, `Award Rat`.

Wild rules from common math: substitute regulars only; three WILDs pay WILD; single best award per line; three-of-three only.

- [ ] **Step 1: Write failing payline tests**

```go
func TestPaylines3x5CanonicalCount(t *testing.T) {
	lines := mathcore.Paylines3x5()
	if len(lines) != 25 {
		t.Fatalf("got %d", len(lines))
	}
	seen := map[[3]int]bool{}
	for _, l := range lines {
		if seen[l] {
			t.Fatalf("duplicate %v", l)
		}
		seen[l] = true
		for _, row := range l {
			if row < 0 || row > 4 {
				t.Fatalf("row out of range %v", l)
			}
		}
	}
	first := lines[0]
	if first != [3]int{0, 0, 0} {
		t.Fatalf("first line %v", first)
	}
}

func TestEvaluatePaylinesThreeCherries(t *testing.T) {
	grid := [][]mathcore.Symbol{
		{mathcore.SymbolCherry, mathcore.SymbolLemon, mathcore.SymbolLemon, mathcore.SymbolLemon, mathcore.SymbolLemon},
		{mathcore.SymbolCherry, mathcore.SymbolLemon, mathcore.SymbolLemon, mathcore.SymbolLemon, mathcore.SymbolLemon},
		{mathcore.SymbolCherry, mathcore.SymbolLemon, mathcore.SymbolLemon, mathcore.SymbolLemon, mathcore.SymbolLemon},
	}
	lines := [][3]int{{0, 0, 0}}
	wins, total, err := mathcore.EvaluatePaylines(
		grid, lines,
		mathcore.MustRat(1, 1),
		mathcore.MustRat(1, 1),
	)
	if err != nil {
		t.Fatal(err)
	}
	if len(wins) != 1 || wins[0].Symbol != mathcore.SymbolCherry {
		t.Fatalf("wins=%v", wins)
	}
	if total.Cmp(mathcore.MustRat(2, 1)) != 0 {
		t.Fatalf("total=%s", total)
	}
}

func TestEvaluatePaylinesWildSubstitution(t *testing.T) {
	grid := [][]mathcore.Symbol{
		{mathcore.SymbolSeven},
		{mathcore.SymbolWild},
		{mathcore.SymbolSeven},
	}
	// pad unused rows for 3x3-style single-row grid used with one line
	for r := 0; r < 3; r++ {
		for len(grid[r]) < 1 {
			grid[r] = append(grid[r], mathcore.SymbolLemon)
		}
	}
	wins, total, err := mathcore.EvaluatePaylines(
		grid, [][3]int{{0, 0, 0}},
		mathcore.MustRat(1, 1), mathcore.MustRat(1, 1),
	)
	if err != nil {
		t.Fatal(err)
	}
	if len(wins) != 1 || wins[0].Symbol != mathcore.SymbolSeven {
		t.Fatalf("wins=%v", wins)
	}
	if total.Cmp(mathcore.MustRat(10, 1)) != 0 {
		t.Fatalf("total=%s", total)
	}
}
```

Use a helper that builds full-height grids in the real test file so dimensions stay consistent with geometry.

- [ ] **Step 2: Run tests — expect FAIL**

```bash
cd backend
go test ./internal/mathcore -run "TestPaylines|TestEvaluatePaylines" -v
```

- [ ] **Step 3: Implement paytable + paylines**

Canonical 25 lines from `MODEL_3X5_THREE_REELS_FIVE_ROWS.md` §3.1. Canonical 9 lines from `MODEL_3X3_THREE_REELS_THREE_ROWS.md` (read file when implementing).

Match algorithm for cells `[c0,c1,c2]`:

1. If all three are WILD → award WILD 15×.
2. Otherwise determine candidate regular symbols: each cell must be that symbol or WILD; cell must not be SCATTER.
3. Among valid candidates, pick the one with highest multiplier; if none, no award.
4. `award = multiplier × betPerLine × payoutScale`.

- [ ] **Step 4: Run tests — expect PASS**

```bash
cd backend
go test ./internal/mathcore -run "TestPaylines|TestEvaluatePaylines" -v
```

- [ ] **Step 5: Commit**

```bash
git add backend/internal/mathcore/paytable.go backend/internal/mathcore/paylines.go backend/internal/mathcore/paylines_test.go
git commit -m "feat(mathcore): add paytable and paylines evaluator"
```

---

### Task 5: All Ways evaluator

**Files:**
- Create: `backend/internal/mathcore/allways.go`
- Create: `backend/internal/mathcore/allways_test.go`

**Interfaces:**
- Consumes: same match helper as paylines (extract `bestStandardAward(cells [3]Symbol) (Symbol, Rat, bool)` into `match.go` if not already shared)
- Produces: `EnumerateWays(rows int) [][3]int`; `EvaluateAllWays(grid, totalStake, payoutScale Rat) ([]StandardWin, Rat, error)`

- [ ] **Step 1: Write failing tests**

```go
func TestEnumerateWaysCounts(t *testing.T) {
	if len(mathcore.EnumerateWays(5)) != 125 {
		t.Fatal("3x5 ways")
	}
	if len(mathcore.EnumerateWays(3)) != 27 {
		t.Fatal("3x3 ways")
	}
	ways := mathcore.EnumerateWays(2)
	if ways[0] != [3]int{0, 0, 0} || ways[len(ways)-1] != [3]int{1, 1, 1} {
		t.Fatalf("lex order broken: first=%v last=%v", ways[0], ways[len(ways)-1])
	}
}

func TestEvaluateAllWaysBetPerWay(t *testing.T) {
	// Construct a 3x3 grid where only way [0,0,0] is three CHERRY; others do not pay.
	// totalStake=27, ways=27 => betPerWay=1; cherry 2x => award 2.
	// (Fill concrete grid in implementation.)
}
```

- [ ] **Step 2: Run — expect FAIL**

```bash
cd backend
go test ./internal/mathcore -run "TestEnumerateWays|TestEvaluateAllWays" -v
```

- [ ] **Step 3: Implement lexicographic enumeration and evaluation**

```text
betPerWay = totalStake / (rows^3)
wayAward = multiplier × betPerWay × payoutScale
```

Do not expand ways into synthetic payline storage as the only representation — iterate tuples directly.

- [ ] **Step 4: Run — expect PASS**

- [ ] **Step 5: Commit**

```bash
git add backend/internal/mathcore/allways.go backend/internal/mathcore/allways_test.go backend/internal/mathcore/match.go
git commit -m "feat(mathcore): add All Ways enumeration and evaluator"
```

---

### Task 6: Scatter awards and Free Spins state machine

**Files:**
- Create: `backend/internal/mathcore/scatter.go`
- Create: `backend/internal/mathcore/features.go`
- Create: `backend/internal/mathcore/scatter_features_test.go`

**Interfaces:**
- Produces: `CountScatter(grid [][]Symbol) int`; `ScatterOutcome(count int, totalStake, payoutScale Rat, grantFreeSpins bool) (award Rat, freeSpins int)`; `type FeatureState struct { Remaining int; Phase string }`; `AdvanceAfterBase(...)`; `AdvanceAfterFreeSpin(...)`

Threshold table:

| count | award × totalStake | FS |
|---:|---:|---:|
| 0–2 | 0 | 0 |
| 3 | 2 | 8 |
| 4 | 8 | 12 |
| ≥5 | 30 | 20 |

Rules: FS granted only on base spin; Scatter during FS pays but does not grant FS; FS standard wins use 2× multiplier; Scatter during FS does not get 2×.

- [ ] **Step 1: Write failing tests covering count, thresholds, no-retrigger**

```go
func TestScatterThresholds(t *testing.T) {
	cases := []struct {
		n, fs int
		mult  int64
	}{
		{0, 0, 0}, {2, 0, 0}, {3, 8, 2}, {4, 12, 8}, {5, 20, 30}, {7, 20, 30},
	}
	stake := mathcore.MustRat(10, 1)
	scale := mathcore.MustRat(1, 1)
	for _, tc := range cases {
		award, fs := mathcore.ScatterOutcome(tc.n, stake, scale, true)
		if fs != tc.fs {
			t.Fatalf("n=%d fs=%d want %d", tc.n, fs, tc.fs)
		}
		want := mathcore.MustRat(tc.mult*10, 1)
		if award.Cmp(want) != 0 {
			t.Fatalf("n=%d award=%s want %s", tc.n, award, want)
		}
	}
}

func TestScatterDuringFreeSpinsNoRetrigger(t *testing.T) {
	award, fs := mathcore.ScatterOutcome(5, mathcore.MustRat(10, 1), mathcore.MustRat(1, 1), false)
	if fs != 0 {
		t.Fatalf("fs=%d", fs)
	}
	if award.Cmp(mathcore.MustRat(300, 1)) != 0 {
		t.Fatalf("award=%s", award)
	}
}
```

- [ ] **Step 2: Run — expect FAIL**

- [ ] **Step 3: Implement scatter + feature state**

- [ ] **Step 4: Run — expect PASS**

- [ ] **Step 5: Commit**

```bash
git add backend/internal/mathcore/scatter.go backend/internal/mathcore/features.go backend/internal/mathcore/scatter_features_test.go
git commit -m "feat(mathcore): add Scatter awards and Free Spins state machine"
```

---

### Task 7: Physical spin and paid-round aggregation

**Files:**
- Create: `backend/internal/mathcore/spin.go`
- Create: `backend/internal/mathcore/round.go`
- Create: `backend/internal/mathcore/spin_round_test.go`
- Create: `backend/internal/mathcore/definition.go`
- Create: `backend/internal/mathcore/capabilities.go`

**Interfaces:**
- Produces:

```go
type EvalMode string // "PAYLINES" | "ALL_WAYS"

type StakeContext struct {
	TotalStake  Rat
	BetPerLine  Rat // PAYLINES
	PayoutScale Rat
	Mode        EvalMode
	Lines       [][3]int // PAYLINES
}

type SpinResult struct {
	Stops          [3]int
	Grid           [][]Symbol
	StandardWins   []StandardWin
	StandardTotal  Rat
	ScatterCount   int
	ScatterAward   Rat
	FreeSpinsGrant int
	SpinPayout     Rat
	Phase          string // "BASE" | "FREE_SPIN"
}

type RoundResult struct {
	PaidStake     Rat
	Base          SpinResult
	BonusSpins    []SpinResult
	TotalPayout   Rat
	NetResult     Rat
}

func EvaluateSpin(strips [3][]Symbol, stops [3]int, geo Geometry, stake StakeContext, phase string) (SpinResult, error)
func PlayPaidRound(strips [3][]Symbol, geo Geometry, stake StakeContext, stopsSeq [][3]int) (RoundResult, error)
```

`PlayPaidRound` consumes an explicit stop sequence: index 0 = base; subsequent entries = Free Spins in order. Length must equal `1 + grantedFS` (or function returns error). This keeps the core RNG-free while enabling deterministic tests.

For FREE_SPIN phase: multiply standard totals by 2; Scatter without FS grant.

- [ ] **Step 1: Write failing round test**

```go
func TestPaidRoundIncludesFreeSpinsWithoutExtraStake(t *testing.T) {
	strips, err := mathcore.BuildReferenceStrips()
	if err != nil {
		t.Fatal(err)
	}
	// Find one stop triplet whose 3x5 window yields scatterCount >= 3, then
	// supply exactly 1+grant stop triplets to PlayPaidRound.
	var base [3]int
	var grant int
	found := false
	for s0 := 0; s0 < 100 && !found; s0++ {
		for s1 := 0; s1 < 100 && !found; s1++ {
			for s2 := 0; s2 < 100 && !found; s2++ {
				grid, err := mathcore.BuildVisibleGrid(strips, [3]int{s0, s1, s2}, mathcore.Geo3x5())
				if err != nil {
					t.Fatal(err)
				}
				c := mathcore.CountScatter(grid)
				if c >= 3 {
					_, grant = mathcore.ScatterOutcome(c, mathcore.MustRat(25, 1), mathcore.MustRat(1, 1), true)
					base = [3]int{s0, s1, s2}
					found = true
				}
			}
		}
	}
	if !found {
		t.Fatal("no scatter trigger stops found")
	}
	seq := make([][3]int, 1+grant)
	seq[0] = base
	for i := 1; i < len(seq); i++ {
		seq[i] = [3]int{i % 100, (i * 3) % 100, (i * 7) % 100}
	}
	stake := mathcore.StakeContext{
		TotalStake:  mathcore.MustRat(25, 1),
		BetPerLine:  mathcore.MustRat(1, 1),
		PayoutScale: mathcore.MustRat(1, 1),
		Mode:        mathcore.EvalPaylines,
		Lines:       mathcore.Paylines3x5(),
	}
	round, err := mathcore.PlayPaidRound(strips, mathcore.Geo3x5(), stake, seq)
	if err != nil {
		t.Fatal(err)
	}
	if len(round.BonusSpins) != grant {
		t.Fatalf("bonus=%d want %d", len(round.BonusSpins), grant)
	}
	sum := round.Base.SpinPayout
	for _, b := range round.BonusSpins {
		sum = sum.Add(b.SpinPayout)
	}
	if round.TotalPayout.Cmp(sum) != 0 {
		t.Fatalf("total %s != sum %s", round.TotalPayout, sum)
	}
	if round.PaidStake.Cmp(mathcore.MustRat(25, 1)) != 0 {
		t.Fatalf("paid stake changed: %s", round.PaidStake)
	}
}
```

Also test: `SpinPayout == StandardTotal + ScatterAward` under exact `Rat` equality.

- [ ] **Step 2: Run — expect FAIL**

- [ ] **Step 3: Implement spin + round + minimal `ModelDefinition` struct**

```go
type ModelDefinition struct {
	SchemaVersion string
	ProfileID     string
	Geometry      Geometry
	Mode          EvalMode
	Strips        [3][]Symbol
	Lines         [][3]int
	PayoutScale   Rat
	Capabilities  []string
}

func (d ModelDefinition) Validate() error { /* geometry, strip lens 100, checksums optional flag, mode/lines consistency */ }

const (
	EngineBuild = "slotlab-mathcore-0.1.0"
	CapCircularStrips = "circular_reel_strips"
	CapPaylines = "paylines"
	CapAllWays = "all_ways"
	CapWild = "wild_substitution"
	CapScatter = "scatter_awards"
	CapFreeSpins = "free_spins_non_retrigger"
	CapExactRational = "exact_rational_payouts"
)
```

- [ ] **Step 4: Run — expect PASS**

```bash
cd backend
go test ./internal/mathcore -run "TestPaidRound|TestEvaluateSpin|TestModelDefinition" -v
```

- [ ] **Step 5: Commit**

```bash
git add backend/internal/mathcore/spin.go backend/internal/mathcore/round.go backend/internal/mathcore/definition.go backend/internal/mathcore/capabilities.go backend/internal/mathcore/spin_round_test.go
git commit -m "feat(mathcore): evaluate spins and aggregate paid rounds"
```

---

### Task 8: Golden / property tests against reference fixtures

**Files:**
- Create: `backend/internal/mathcore/golden_3x5_test.go`
- Create: `backend/internal/mathcore/property_test.go`

**Interfaces:**
- Consumes: full core
- Produces: release-gate tests (no new production API)

- [ ] **Step 1: Write Scatter-distribution golden test (exhaustive 1e6)**

```go
func TestExactScatterDistribution3x5(t *testing.T) {
	if testing.Short() {
		t.Skip("exhaustive 1e6")
	}
	strips, err := mathcore.BuildReferenceStrips()
	if err != nil {
		t.Fatal(err)
	}
	geo := mathcore.Geo3x5()
	var hist [6]int
	for s0 := 0; s0 < 100; s0++ {
		for s1 := 0; s1 < 100; s1++ {
			for s2 := 0; s2 < 100; s2++ {
				grid, err := mathcore.BuildVisibleGrid(strips, [3]int{s0, s1, s2}, geo)
				if err != nil {
					t.Fatal(err)
				}
				c := mathcore.CountScatter(grid)
				if c > 5 {
					t.Fatalf("scatter %d > 5", c)
				}
				hist[c]++
			}
		}
	}
	want := [6]int{592620, 289200, 96500, 19100, 2400, 180}
	for i := 0; i < 6; i++ {
		if hist[i] != want[i] {
			t.Fatalf("count %d got %d want %d", i, hist[i], want[i])
		}
	}
}
```

- [ ] **Step 2: Run short tests first, then exhaustive**

```bash
cd backend
go test ./internal/mathcore -short -count=1
go test ./internal/mathcore -run TestExactScatterDistribution3x5 -count=1 -timeout 30m
```

Expected: PASS. This is a correctness gate before trusting RTP constants.

- [ ] **Step 3: Add property tests**

```go
func TestGridDimensionsProperty(t *testing.T) {
	strips, _ := mathcore.BuildReferenceStrips()
	for _, geo := range []mathcore.Geometry{mathcore.Geo3x5(), mathcore.Geo3x3()} {
		for trial := 0; trial < 200; trial++ {
			stops := [3]int{trial % 100, (trial * 3) % 100, (trial * 7) % 100}
			grid, err := mathcore.BuildVisibleGrid(strips, stops, geo)
			if err != nil {
				t.Fatal(err)
			}
			if len(grid) != 3 || len(grid[0]) != geo.VisibleRows {
				t.Fatal("dims")
			}
		}
	}
}

func TestPayoutComponentsSum(t *testing.T) {
	// For random valid stops, EvaluateSpin payout == standard+scatter under Rat.Cmp
}
```

- [ ] **Step 4: Optional hit-rate smoke (may be slow)**

Mirror §8 of 3×5 model for Paylines hit probability `0.689927` only if Task 7 APIs make base-hit detection easy; otherwise defer full RTP enumeration to Phase 3 and keep Scatter distribution + unit tests as Phase 1 gates.

- [ ] **Step 5: Run full package tests**

```bash
cd backend
go test ./internal/mathcore -short -count=1
```

Expected: all non-exhaustive tests PASS.

- [ ] **Step 6: Commit**

```bash
git add backend/internal/mathcore/golden_3x5_test.go backend/internal/mathcore/property_test.go
git commit -m "test(mathcore): add golden Scatter distribution and property tests"
```

---

## Phase 1 exit criteria

- [ ] `mathcore` has no imports of HTTP/DB/UI/job packages
- [ ] Reference strip checksums match COMMON_MATHEMATICAL_RULES
- [ ] Paylines (25/9) and All Ways (125/27) evaluate with Wild precedence
- [ ] Scatter thresholds and non-retriggering Free Spins behave per common rules
- [ ] Paid-round totals equal component sums under exact `Rat` arithmetic
- [ ] Exhaustive 3×5 Scatter histogram matches the published table
- [ ] `go test ./internal/mathcore -short` passes

## Spec coverage self-check

| Spec requirement | Task |
|---|---|
| Exact rational payouts | Task 1, 7 |
| Circular strips + checksums | Task 2 |
| Stop→grid mapping | Task 3 |
| Paylines + Wild | Task 4 |
| All Ways | Task 5 |
| Scatter + Free Spins | Task 6 |
| Paid-round aggregation | Task 7 |
| Golden / property tests | Task 8 |
| Core independent of HTTP/PG | All tasks |
| Exact RTP enumeration / calibration reports | Deferred to Phase 3 (analysis jobs) |

## Out of scope (later phases)

- PostgreSQL, Model Builder persistence, publication
- Philox Monte Carlo jobs (Phase 4) — optional Philox unit can land early but is not required to close Phase 1
- Emulator sessions / ledger (Phase 5)
- React UI (Phase 6)
- `ModelExecutionPlan` integer hot path (optimize only after reference parity exists)
