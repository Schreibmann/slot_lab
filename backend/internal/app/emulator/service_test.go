package emulator_test

import (
	"testing"

	"slotlab/internal/app/catalog"
	"slotlab/internal/app/emulator"
	"slotlab/internal/mathcore"
)

func TestSpinUpdatesBalance(t *testing.T) {
	cat, err := catalog.DefaultCatalog()
	if err != nil {
		t.Fatal(err)
	}
	svc := emulator.NewService(mathcore.MustRat(1000, 1), cat)
	sess, err := svc.CreateSession(cat[0].VersionID)
	if err != nil {
		t.Fatal(err)
	}
	before := sess.Balance
	sess2, round, err := svc.Spin(sess.ID)
	if err != nil {
		t.Fatal(err)
	}
	if sess2.RoundCount != 1 {
		t.Fatalf("rounds=%d", sess2.RoundCount)
	}
	if round.PaidStake == "" || round.Base.SpinPayout == "" {
		t.Fatal("empty round view")
	}
	expected := before.Add(sess.StakePerSpin.Mul(mathcore.MustRat(-1, 1)))
	// balance after = before - stake + payout; payout >= 0
	if sess2.Balance.Cmp(expected) < 0 {
		t.Fatalf("balance %s below before-stake %s", sess2.Balance, expected)
	}
}
