package emulator_test

import (
	"testing"

	"slotlab/internal/app/catalog"
	"slotlab/internal/app/emulator"
	domem "slotlab/internal/domain/emulator"
	"slotlab/internal/mathcore"
)

func TestSpinUpdatesBalanceAndLedger(t *testing.T) {
	cat, err := catalog.DefaultCatalog()
	if err != nil {
		t.Fatal(err)
	}
	svc := emulator.NewService(mathcore.MustRat(1000, 1), cat)
	sess, ledger, err := svc.CreateSession(cat[0].VersionID)
	if err != nil {
		t.Fatal(err)
	}
	if len(ledger) != 1 || ledger[0].Type != domem.LedgerInitialGrant {
		t.Fatalf("expected initial grant ledger, got %+v", ledger)
	}
	before := sess.Balance
	sess2, round, err := svc.Spin(sess.ID, "spin-1")
	if err != nil {
		t.Fatal(err)
	}
	if sess2.RoundCount != 1 {
		t.Fatalf("rounds=%d", sess2.RoundCount)
	}
	if round.ID == "" || round.Idempotency != "spin-1" {
		t.Fatalf("round meta missing: %+v", round)
	}
	if round.PaidStake == "" || round.Base.SpinPayout == "" {
		t.Fatal("empty round view")
	}
	expected := before.Add(sess.StakePerSpin.Mul(mathcore.MustRat(-1, 1)))
	if sess2.Balance.Cmp(expected) < 0 {
		t.Fatalf("balance %s below before-stake %s", sess2.Balance, expected)
	}

	entries, err := svc.ListLedger(sess.ID)
	if err != nil {
		t.Fatal(err)
	}
	if len(entries) != 3 {
		t.Fatalf("ledger len=%d want 3", len(entries))
	}
	if entries[1].Type != domem.LedgerStakeDebit || entries[2].Type != domem.LedgerPayoutCredit {
		t.Fatalf("unexpected ledger types: %+v", entries)
	}
	if entries[1].RoundID != round.ID || entries[2].RoundID != round.ID {
		t.Fatalf("ledger round id mismatch")
	}

	rounds, err := svc.ListRounds(sess.ID)
	if err != nil {
		t.Fatal(err)
	}
	if len(rounds) != 1 || rounds[0].ID != round.ID {
		t.Fatalf("rounds=%+v", rounds)
	}
}

func TestSpinIdempotency(t *testing.T) {
	cat, err := catalog.DefaultCatalog()
	if err != nil {
		t.Fatal(err)
	}
	svc := emulator.NewService(mathcore.MustRat(1000, 1), cat)
	sess, _, err := svc.CreateSession(cat[0].VersionID)
	if err != nil {
		t.Fatal(err)
	}
	sess1, round1, err := svc.Spin(sess.ID, "same-key")
	if err != nil {
		t.Fatal(err)
	}
	sess2, round2, err := svc.Spin(sess.ID, "same-key")
	if err != nil {
		t.Fatal(err)
	}
	if sess1.RoundCount != 1 || sess2.RoundCount != 1 {
		t.Fatalf("round_count mutated on replay: %d %d", sess1.RoundCount, sess2.RoundCount)
	}
	if sess1.Balance.Cmp(sess2.Balance) != 0 {
		t.Fatalf("balance changed on replay: %s vs %s", sess1.Balance, sess2.Balance)
	}
	if round1.ID != round2.ID || round1.TotalPayout != round2.TotalPayout {
		t.Fatalf("round replay mismatch: %+v vs %+v", round1, round2)
	}
	entries, err := svc.ListLedger(sess.ID)
	if err != nil {
		t.Fatal(err)
	}
	if len(entries) != 3 {
		t.Fatalf("ledger grew on idempotent replay: %d", len(entries))
	}
}
