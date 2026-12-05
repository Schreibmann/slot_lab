package httpapi

import (
	"encoding/json"
	"net/http"

	"github.com/go-chi/chi/v5"

	"slotlab/internal/app/emulator"
	"slotlab/internal/app/simulation"
	"slotlab/internal/domain/authoring"
)

func (s *Server) registerSimulationRoutes(r chi.Router) {
	r.Post("/api/v1/simulations", s.runSimulation)
}

func (s *Server) findCatalog(versionID authoring.VersionID) (emulator.CatalogEntry, bool) {
	for _, e := range s.emu.ListCatalog() {
		if e.VersionID == versionID {
			return e, true
		}
	}
	return emulator.CatalogEntry{}, false
}

type simulationReq struct {
	VersionID  string `json:"version_id"`
	Seed       uint64 `json:"seed"`
	StartIndex uint64 `json:"start_index"`
	TrialCount int64  `json:"trial_count"`
}

type simulationResp struct {
	AlgorithmID   string `json:"algorithm_id"`
	VersionID     string `json:"version_id"`
	Seed          uint64 `json:"seed"`
	StartIndex    uint64 `json:"start_index"`
	TrialCount    int64  `json:"trial_count"`
	MeanReturnX   string `json:"mean_return_x"`
	HitRate       string `json:"hit_rate"`
	HitCount      int64  `json:"hit_count"`
	TotalStakeSum string `json:"total_stake_sum"`
	TotalPaySum   string `json:"total_pay_sum"`
}

func (s *Server) runSimulation(w http.ResponseWriter, r *http.Request) {
	var req simulationReq
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.VersionID == "" || req.TrialCount <= 0 {
		writeErr(w, http.StatusBadRequest, "version_id and positive trial_count required")
		return
	}
	if req.TrialCount > 100_000 {
		writeErr(w, http.StatusBadRequest, "trial_count max 100000 for sync endpoint")
		return
	}
	entry, ok := s.findCatalog(authoring.VersionID(req.VersionID))
	if !ok {
		writeErr(w, http.StatusNotFound, "catalog version not found")
		return
	}
	summary, err := simulation.RunTrials(entry.Definition, req.Seed, req.StartIndex, req.TrialCount)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, simulationResp{
		AlgorithmID:   summary.AlgorithmID,
		VersionID:     req.VersionID,
		Seed:          summary.Seed,
		StartIndex:    req.StartIndex,
		TrialCount:    summary.TrialCount,
		MeanReturnX:   summary.MeanReturnX.Display(8),
		HitRate:       summary.HitRate.Display(8),
		HitCount:      summary.HitCount,
		TotalStakeSum: summary.TotalStakeSum.Display(4),
		TotalPaySum:   summary.TotalPaySum.Display(4),
	})
}
