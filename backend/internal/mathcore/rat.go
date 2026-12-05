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

func (a Rat) Sub(b Rat) Rat {
	return Rat{r: new(big.Rat).Sub(a.r, b.r)}
}

func (a Rat) Mul(b Rat) Rat {
	return Rat{r: new(big.Rat).Mul(a.r, b.r)}
}

func (a Rat) Float64() float64 {
	f, _ := a.r.Float64()
	return f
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

// Display formats a presentation decimal for UI/API. Exact value remains in String()/RatCopy.
func (a Rat) Display(prec int) string {
	if prec < 0 {
		prec = 0
	}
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

// ParseRat parses an exact rational string as produced by String()/RatString.
func ParseRat(s string) (Rat, error) {
	if s == "" {
		return Zero(), nil
	}
	r := new(big.Rat)
	if _, ok := r.SetString(s); !ok {
		return Rat{}, fmt.Errorf("%w: invalid rational %q", ErrInvariant, s)
	}
	return Rat{r: r}, nil
}

func (a Rat) Format() string {
	return fmt.Sprintf("%s", a.String())
}