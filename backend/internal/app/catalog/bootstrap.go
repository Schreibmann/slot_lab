package catalog

import (
	"fmt"

	appauth "slotlab/internal/app/authoring"
	"slotlab/internal/app/emulator"
	"slotlab/internal/domain/authoring"
	"slotlab/internal/mathcore"
)

func Reference3x5Paylines() (emulator.CatalogEntry, error) {
	strips, err := mathcore.BuildReferenceStrips()
	if err != nil {
		return emulator.CatalogEntry{}, err
	}
	// payout_scale from MODEL_3X5 ≈ 2.6706518965135917
	scale := mathcore.MustRat(26706518965135917, 10000000000000000)
	def := mathcore.ModelDefinition{
		SchemaVersion: "1",
		ProfileID:     "slot-lab-3x5-paylines-25-v1",
		Geometry:      mathcore.Geo3x5(),
		Mode:          mathcore.EvalPaylines,
		Strips:        strips,
		Lines:         mathcore.Paylines3x5(),
		PayoutScale:   scale,
		Capabilities: []string{
			mathcore.CapCircularStrips,
			mathcore.CapPaylines,
			mathcore.CapWild,
			mathcore.CapScatter,
			mathcore.CapFreeSpins,
			mathcore.CapExactRational,
		},
	}
	if err := def.Validate(); err != nil {
		return emulator.CatalogEntry{}, err
	}
	raw, err := appauth.EncodeModelDefinition(def)
	if err != nil {
		return emulator.CatalogEntry{}, err
	}
	hash := authoring.CanonicalHash(raw)
	return emulator.CatalogEntry{
		VersionID:   authoring.VersionID("ref-3x5-paylines-v1"),
		ModelID:     authoring.ModelID("ref-3x5"),
		Label:       "Reference 3×5 Paylines 25",
		ProfileID:   def.ProfileID,
		Mode:        def.Mode,
		Geometry:    def.Geometry,
		Definition:  def,
		ContentHash: hash,
	}, nil
}

func Reference3x5AllWays() (emulator.CatalogEntry, error) {
	base, err := Reference3x5Paylines()
	if err != nil {
		return emulator.CatalogEntry{}, err
	}
	def := base.Definition
	def.Mode = mathcore.EvalAllWays
	def.Lines = nil
	def.ProfileID = "slot-lab-3x5-all-ways-125-v1"
	if err := def.Validate(); err != nil {
		return emulator.CatalogEntry{}, err
	}
	raw, err := appauth.EncodeModelDefinition(def)
	if err != nil {
		return emulator.CatalogEntry{}, err
	}
	return emulator.CatalogEntry{
		VersionID:   authoring.VersionID("ref-3x5-allways-v1"),
		ModelID:     authoring.ModelID("ref-3x5"),
		Label:       "Reference 3×5 All Ways 125",
		ProfileID:   def.ProfileID,
		Mode:        def.Mode,
		Geometry:    def.Geometry,
		Definition:  def,
		ContentHash: authoring.CanonicalHash(raw),
	}, nil
}

func catalogEntryFromDef(versionID, modelID, label string, def mathcore.ModelDefinition) (emulator.CatalogEntry, error) {
	if err := def.Validate(); err != nil {
		return emulator.CatalogEntry{}, err
	}
	raw, err := appauth.EncodeModelDefinition(def)
	if err != nil {
		return emulator.CatalogEntry{}, err
	}
	return emulator.CatalogEntry{
		VersionID:   authoring.VersionID(versionID),
		ModelID:     authoring.ModelID(modelID),
		Label:       label,
		ProfileID:   def.ProfileID,
		Mode:        def.Mode,
		Geometry:    def.Geometry,
		Definition:  def,
		ContentHash: authoring.CanonicalHash(raw),
	}, nil
}

func Reference3x3PaylinesCatalog() (emulator.CatalogEntry, error) {
	def, err := Reference3x3Paylines()
	if err != nil {
		return emulator.CatalogEntry{}, err
	}
	return catalogEntryFromDef("ref-3x3-paylines-v1", "ref-3x3", "Reference 3×3 Paylines 9", def)
}

func Reference3x3AllWaysCatalog() (emulator.CatalogEntry, error) {
	def, err := Reference3x3AllWays()
	if err != nil {
		return emulator.CatalogEntry{}, err
	}
	return catalogEntryFromDef("ref-3x3-allways-v1", "ref-3x3", "Reference 3×3 All Ways 27", def)
}

func DefaultCatalog() ([]emulator.CatalogEntry, error) {
	a, err := Reference3x5Paylines()
	if err != nil {
		return nil, fmt.Errorf("paylines catalog: %w", err)
	}
	b, err := Reference3x5AllWays()
	if err != nil {
		return nil, fmt.Errorf("allways catalog: %w", err)
	}
	c, err := Reference3x3PaylinesCatalog()
	if err != nil {
		return nil, fmt.Errorf("3x3 paylines catalog: %w", err)
	}
	d, err := Reference3x3AllWaysCatalog()
	if err != nil {
		return nil, fmt.Errorf("3x3 allways catalog: %w", err)
	}
	return []emulator.CatalogEntry{a, b, c, d}, nil
}
