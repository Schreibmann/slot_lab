package rng

import (
	"crypto/rand"
	"encoding/binary"
	"fmt"
)

// DrawUniform returns an unbiased integer in [0, n).
func DrawUniform(n int) (int, error) {
	if n <= 0 {
		return 0, fmt.Errorf("rng: n must be positive")
	}
	if n == 1 {
		return 0, nil
	}
	max := uint64(^uint32(0)) + 1 // 2^32
	limit := (max / uint64(n)) * uint64(n)
	var buf [4]byte
	for {
		if _, err := rand.Read(buf[:]); err != nil {
			return 0, err
		}
		x := uint64(binary.BigEndian.Uint32(buf[:]))
		if x < limit {
			return int(x % uint64(n)), nil
		}
	}
}

func DrawReelStops(stripLen int) ([3]int, error) {
	var out [3]int
	for i := 0; i < 3; i++ {
		v, err := DrawUniform(stripLen)
		if err != nil {
			return out, err
		}
		out[i] = v
	}
	return out, nil
}
