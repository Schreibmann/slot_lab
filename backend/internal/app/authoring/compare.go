package authoring

import (
	"encoding/json"
	"fmt"

	"slotlab/internal/domain/authoring"
)

type CompareResult struct {
	LeftID      string            `json:"left_id"`
	RightID     string            `json:"right_id"`
	LeftHash    string            `json:"left_content_hash"`
	RightHash   string            `json:"right_content_hash"`
	SameModel   bool              `json:"same_model"`
	SameHash    bool              `json:"same_content_hash"`
	Deltas      map[string]string `json:"deltas"`
	LeftMetrics json.RawMessage   `json:"left_metrics"`
	RightMetrics json.RawMessage  `json:"right_metrics"`
}

// CompareAnalysisReports diffs presentation metrics between two immutable reports.
func (s *Service) CompareAnalysisReports(leftID, rightID authoring.AnalysisReportID) (CompareResult, error) {
	left, err := s.store.GetAnalysisReport(leftID)
	if err != nil {
		return CompareResult{}, err
	}
	right, err := s.store.GetAnalysisReport(rightID)
	if err != nil {
		return CompareResult{}, err
	}
	var lm, rm map[string]json.RawMessage
	if err := json.Unmarshal(left.MetricsJSON, &lm); err != nil {
		return CompareResult{}, fmt.Errorf("%w: left metrics", authoring.ErrInvariant)
	}
	if err := json.Unmarshal(right.MetricsJSON, &rm); err != nil {
		return CompareResult{}, fmt.Errorf("%w: right metrics", authoring.ErrInvariant)
	}
	keys := []string{
		"theoretical_rtp_scaled",
		"raw_rtp",
		"standard_hit_prob",
		"scatter_trigger_prob",
		"any_base_hit_prob",
		"base_return_mean_x",
		"base_return_std_dev_x",
		"base_return_coef_of_variation",
		"zero_payout_prob",
		"max_base_return_x",
	}
	deltas := make(map[string]string, len(keys))
	for _, k := range keys {
		lv := string(lm[k])
		rv := string(rm[k])
		if lv == rv {
			deltas[k] = "equal"
		} else {
			deltas[k] = lv + " -> " + rv
		}
	}
	return CompareResult{
		LeftID:       string(left.ID),
		RightID:      string(right.ID),
		LeftHash:     left.ContentHash,
		RightHash:    right.ContentHash,
		SameModel:    left.ModelID == right.ModelID,
		SameHash:     left.ContentHash == right.ContentHash,
		Deltas:       deltas,
		LeftMetrics:  left.MetricsJSON,
		RightMetrics: right.MetricsJSON,
	}, nil
}
