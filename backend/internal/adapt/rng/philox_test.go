package rng_test

import (
	"testing"

	"slotlab/internal/adapt/rng"
)

func TestPhiloxCoreVector(t *testing.T) {
	out := rng.Philox4x32_10(
		[4]uint32{0, 0, 0, 0},
		[2]uint32{0, 0},
	)
	want := [4]uint32{0x6627E8D5, 0xE169C58D, 0xBC57AC4C, 0x9B00DBD8}
	if out != want {
		t.Fatalf("got %08X want %08X", out, want)
	}
}

func TestPhiloxProjectMappingVector(t *testing.T) {
	seed := uint64(1)
	key := rng.SeedToKey(seed)
	if key != [2]uint32{0x00000001, 0x00000000} {
		t.Fatalf("key=%08X", key)
	}
	counter := rng.TrialCounter(0, 0, 1, 0, 0)
	if counter != [4]uint32{0, 0, 0, 0x01000000} {
		t.Fatalf("counter=%08X", counter)
	}
	out := rng.Philox4x32_10(counter, key)
	if out[0] != 0x9F3F38EF {
		t.Fatalf("output[0]=%08X want 9F3F38EF", out[0])
	}
	got, err := rng.DrawUniformPhilox(seed, 0, 0, 1, 0, 100)
	if err != nil {
		t.Fatal(err)
	}
	if got != 87 {
		t.Fatalf("bounded=%d want 87", got)
	}
}

func TestDrawReelStopsPhiloxDeterministic(t *testing.T) {
	a, err := rng.DrawReelStopsPhilox(42, 7, 0, 100)
	if err != nil {
		t.Fatal(err)
	}
	b, err := rng.DrawReelStopsPhilox(42, 7, 0, 100)
	if err != nil {
		t.Fatal(err)
	}
	if a != b {
		t.Fatalf("not deterministic: %v vs %v", a, b)
	}
	c, err := rng.DrawReelStopsPhilox(42, 8, 0, 100)
	if err != nil {
		t.Fatal(err)
	}
	if a == c {
		t.Fatalf("trial index ignored: %v", a)
	}
	for _, v := range a {
		if v < 0 || v >= 100 {
			t.Fatalf("out of range: %v", a)
		}
	}
}
