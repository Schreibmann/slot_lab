package rng

import (
	"fmt"
)

const (
	AlgorithmPhilox4x32_10_V1 = "PHILOX4X32_10_V1"

	philoxM0 uint32 = 0xD2511F53
	philoxM1 uint32 = 0xCD9E8D57
	philoxW0 uint32 = 0x9E3779B9
	philoxW1 uint32 = 0xBB67AE85

	DomainReel0 uint8 = 1
	DomainReel1 uint8 = 2
	DomainReel2 uint8 = 3
)

// Philox4x32_10 runs one Philox4x32-10 round stack and returns four uint32 words.
func Philox4x32_10(counter [4]uint32, key [2]uint32) [4]uint32 {
	c := counter
	k := key
	for round := 0; round < 10; round++ {
		prod0 := uint64(philoxM0) * uint64(c[0])
		prod1 := uint64(philoxM1) * uint64(c[2])
		hi0 := uint32(prod0 >> 32)
		lo0 := uint32(prod0)
		hi1 := uint32(prod1 >> 32)
		lo1 := uint32(prod1)

		next := [4]uint32{
			hi1 ^ c[1] ^ k[0],
			lo1,
			hi0 ^ c[3] ^ k[1],
			lo0,
		}
		c = next
		if round < 9 {
			k[0] += philoxW0
			k[1] += philoxW1
		}
	}
	return c
}

// SeedToKey splits a 64-bit experiment seed into Philox key words (low, high).
func SeedToKey(seed uint64) [2]uint32 {
	return [2]uint32{
		uint32(seed & 0xFFFFFFFF),
		uint32((seed >> 32) & 0xFFFFFFFF),
	}
}

// TrialCounter builds the PHILOX4X32_10_V1 counter for one coordinate-addressed draw.
func TrialCounter(trialIndex uint64, physicalSpinIndex uint32, domainID, drawOrdinal, rejectionAttempt uint8) [4]uint32 {
	return [4]uint32{
		uint32(trialIndex & 0xFFFFFFFF),
		uint32((trialIndex >> 32) & 0xFFFFFFFF),
		physicalSpinIndex,
		(uint32(domainID) << 24) | (uint32(drawOrdinal) << 16) | uint32(rejectionAttempt),
	}
}

// DrawUniformPhilox returns an unbiased integer in [0, n) using PHILOX4X32_10_V1.
// rejectionAttempt advances only on rejected samples; exhaustion of the 16-bit field is an error.
func DrawUniformPhilox(seed uint64, trialIndex uint64, physicalSpinIndex uint32, domainID, drawOrdinal uint8, n int) (int, error) {
	if n <= 0 {
		return 0, fmt.Errorf("rng: n must be positive")
	}
	if n == 1 {
		return 0, nil
	}
	if uint64(n) > 1<<32 {
		return 0, fmt.Errorf("rng: n exceeds 2^32")
	}
	key := SeedToKey(seed)
	max := uint64(1) << 32
	limit := (max / uint64(n)) * uint64(n)
	for attempt := 0; attempt <= 0xFFFF; attempt++ {
		counter := TrialCounter(trialIndex, physicalSpinIndex, domainID, drawOrdinal, uint8(attempt))
		out := Philox4x32_10(counter, key)
		x := uint64(out[0])
		if x < limit {
			return int(x % uint64(n)), nil
		}
	}
	return 0, fmt.Errorf("rng: rejection attempts exhausted")
}

// DrawReelStopsPhilox draws three reel stops for one physical spin using domains 1..3.
func DrawReelStopsPhilox(seed uint64, trialIndex uint64, physicalSpinIndex uint32, stripLen int) ([3]int, error) {
	var out [3]int
	domains := [3]uint8{DomainReel0, DomainReel1, DomainReel2}
	for i := 0; i < 3; i++ {
		v, err := DrawUniformPhilox(seed, trialIndex, physicalSpinIndex, domains[i], 0, stripLen)
		if err != nil {
			return out, err
		}
		out[i] = v
	}
	return out, nil
}
