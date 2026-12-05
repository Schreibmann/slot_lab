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