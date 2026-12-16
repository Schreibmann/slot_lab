package emulator_test

import (
	"fmt"
	"testing"

	"slotlab/internal/app/catalog"
	"slotlab/internal/app/emulator"
	"slotlab/internal/domain/authoring"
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
	if sess2.BiggestWin.Cmp(mathcore.Zero()) < 0 {
		t.Fatalf("biggest_win negative: %s", sess2.BiggestWin)
	}
	dto := svc.SessionDTO(sess2)
	if dto["biggest_win"] == "" {
		t.Fatal("biggest_win missing from DTO")
	}
}

func TestAdjustStakeUpdatesSession(t *testing.T) {
	cat, err := catalog.DefaultCatalog()
	if err != nil {
		t.Fatal(err)
	}
	svc := emulator.NewService(mathcore.MustRat(1000, 1), cat)
	sess, _, err := svc.CreateSession(cat[0].VersionID)
	if err != nil {
		t.Fatal(err)
	}
	before := sess.StakePerSpin
	up, err := svc.AdjustStake(sess.ID, 1)
	if err != nil {
		t.Fatal(err)
	}
	if up.StakePerSpin.Cmp(before) <= 0 {
		t.Fatalf("stake after up %s want > %s", up.StakePerSpin, before)
	}
	down, err := svc.AdjustStake(sess.ID, -1)
	if err != nil {
		t.Fatal(err)
	}
	if down.StakePerSpin.Cmp(before) != 0 {
		t.Fatalf("stake after down %s want %s", down.StakePerSpin, before)
	}
	same, err := svc.AdjustStake(sess.ID, -1)
	if err != nil {
		t.Fatal(err)
	}
	if same.StakePerSpin.Cmp(before) != 0 {
		t.Fatalf("payline min stake moved: %s", same.StakePerSpin)
	}
	if _, err := svc.AdjustStake(sess.ID, 0); err != domem.ErrInvalidStake {
		t.Fatalf("invalid direction err=%v", err)
	}
	dto := svc.SessionDTO(up)
	if dto["stake_step"] == "" || dto["min_stake"] == "" {
		t.Fatalf("stake limits missing: %v", dto)
	}
}

func TestBiggestWinTracksMaxPayout(t *testing.T) {
	cat, err := catalog.DefaultCatalog()
	if err != nil {
		t.Fatal(err)
	}
	svc := emulator.NewService(mathcore.MustRat(10000, 1), cat)
	sess, _, err := svc.CreateSession(cat[0].VersionID)
	if err != nil {
		t.Fatal(err)
	}
	if sess.BiggestWin.Cmp(mathcore.Zero()) != 0 || sess.BiggestWinRoundID != "" {
		t.Fatalf("initial biggest win should be zero: %+v", sess)
	}

	prev := mathcore.Zero()
	var round domem.RoundView
	for i := 0; i < 12; i++ {
		sess, round, err = svc.Spin(sess.ID, fmt.Sprintf("bw-%d", i))
		if err != nil {
			t.Fatal(err)
		}
		if sess.BiggestWin.Cmp(prev) < 0 {
			t.Fatalf("biggest win shrank: %s < %s", sess.BiggestWin, prev)
		}
		prev = sess.BiggestWin
		if sess.BiggestWinRoundID == "" {
			t.Fatal("biggest_win_round_id empty after spin")
		}
		if round.ID == sess.BiggestWinRoundID && sess.BiggestWin.Display(4) != round.TotalPayout {
			t.Fatalf("biggest win mismatch: sess=%s round=%s", sess.BiggestWin.Display(4), round.TotalPayout)
		}
	}

	rounds, err := svc.ListRounds(sess.ID)
	if err != nil {
		t.Fatal(err)
	}
	found := false
	for _, r := range rounds {
		if r.ID == sess.BiggestWinRoundID {
			found = true
			if r.TotalPayout != sess.BiggestWin.Display(4) {
				t.Fatalf("stored biggest round payout %s != %s", r.TotalPayout, sess.BiggestWin.Display(4))
			}
		}
	}
	if !found {
		t.Fatalf("biggest_win_round_id %s not in history", sess.BiggestWinRoundID)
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
	if sess.Kind != domem.SessionKindStandard {
		t.Fatalf("kind=%s", sess.Kind)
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

func TestCreatePreviewSession(t *testing.T) {
	cat, err := catalog.DefaultCatalog()
	if err != nil {
		t.Fatal(err)
	}
	preview := emulator.PreviewEntry{
		SnapshotID:       "snap-preview-1",
		DraftID:          "draft-1",
		ModelID:          "model-1",
		Label:            "test preview",
		DraftRevision:    2,
		ProfileID:        cat[0].ProfileID,
		Mode:             cat[0].Mode,
		Geometry:         cat[0].Geometry,
		Definition:       cat[0].Definition,
		ContentHash:      "hash-preview",
		ValidationID:     "val-1",
		ValidationStatus: authoring.ValidationPassed,
	}
	svc := emulator.NewServiceWithPreviews(mathcore.MustRat(1000, 1), cat, []emulator.PreviewEntry{preview})

	listed := svc.ListPreviews()
	if len(listed) != 1 || listed[0].SnapshotID != preview.SnapshotID {
		t.Fatalf("previews=%+v", listed)
	}

	sess, ledger, err := svc.CreatePreviewSession(preview.SnapshotID)
	if err != nil {
		t.Fatal(err)
	}
	if sess.Kind != domem.SessionKindPreview {
		t.Fatalf("kind=%s", sess.Kind)
	}
	if sess.SnapshotID != preview.SnapshotID || sess.DraftRevision != 2 {
		t.Fatalf("pin mismatch: %+v", sess)
	}
	if sess.ModelVersionID != "" {
		t.Fatalf("preview must not pin published version: %s", sess.ModelVersionID)
	}
	if len(ledger) != 1 || ledger[0].Type != domem.LedgerInitialGrant {
		t.Fatalf("ledger=%+v", ledger)
	}
	dto := svc.SessionDTO(sess)
	if dto["kind"] != "PREVIEW" || dto["snapshot_id"] != string(preview.SnapshotID) {
		t.Fatalf("dto=%v", dto)
	}

	_, _, err = svc.Spin(sess.ID, "preview-spin")
	if err != nil {
		t.Fatal(err)
	}
}

func TestCreatePreviewSessionRequiresValidation(t *testing.T) {
	cat, err := catalog.DefaultCatalog()
	if err != nil {
		t.Fatal(err)
	}
	preview := emulator.PreviewEntry{
		SnapshotID:       "snap-bad",
		Definition:       cat[0].Definition,
		ValidationStatus: authoring.ValidationFailed,
	}
	svc := emulator.NewServiceWithPreviews(mathcore.MustRat(1000, 1), cat, []emulator.PreviewEntry{preview})
	_, _, err = svc.CreatePreviewSession(preview.SnapshotID)
	if err != domem.ErrPreviewNotValidated {
		t.Fatalf("err=%v", err)
	}
}
