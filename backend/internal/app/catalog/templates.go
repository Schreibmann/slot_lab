package catalog

import (
	"fmt"

	appauth "slotlab/internal/app/authoring"
	"slotlab/internal/domain/authoring"
	"slotlab/internal/mathcore"
)

// Template is a built-in immutable starting definition for Model Builder drafts.
type Template struct {
	ID          string
	Label       string
	ProfileID   string
	Mode        mathcore.EvalMode
	Geometry    mathcore.Geometry
	Definition  mathcore.ModelDefinition
	ContentHash string
	Raw         []byte
}

func payoutScale3x3() (mathcore.Rat, error) {
	q := mathcore.MustRat(207992, 1000000)
	s := mathcore.MustRat(15372, 1000000)
	f := mathcore.MustRat(51008, 1000000)
	raw := q.Add(s).Add(f.Mul(q.Mul(mathcore.MustRat(2, 1)).Add(s)))
	return mathcore.MustRat(96, 100).Quo(raw)
}

func Reference3x3Paylines() (mathcore.ModelDefinition, error) {
	strips, err := mathcore.BuildReferenceStrips()
	if err != nil {
		return mathcore.ModelDefinition{}, err
	}
	scale, err := payoutScale3x3()
	if err != nil {
		return mathcore.ModelDefinition{}, err
	}
	def := mathcore.ModelDefinition{
		SchemaVersion: "1",
		ProfileID:     "slot-lab-3x3-paylines-9-v1",
		Geometry:      mathcore.Geo3x3(),
		Mode:          mathcore.EvalPaylines,
		Strips:        strips,
		Lines:         mathcore.Paylines3x3(),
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
		return mathcore.ModelDefinition{}, err
	}
	return def, nil
}

func Reference3x3AllWays() (mathcore.ModelDefinition, error) {
	base, err := Reference3x3Paylines()
	if err != nil {
		return mathcore.ModelDefinition{}, err
	}
	def := base
	def.Mode = mathcore.EvalAllWays
	def.Lines = nil
	def.ProfileID = "slot-lab-3x3-all-ways-27-v1"
	def.Capabilities = []string{
		mathcore.CapCircularStrips,
		mathcore.CapAllWays,
		mathcore.CapWild,
		mathcore.CapScatter,
		mathcore.CapFreeSpins,
		mathcore.CapExactRational,
	}
	if err := def.Validate(); err != nil {
		return mathcore.ModelDefinition{}, err
	}
	return def, nil
}

func templateFromDef(id, label string, def mathcore.ModelDefinition) (Template, error) {
	raw, err := appauth.EncodeModelDefinition(def)
	if err != nil {
		return Template{}, err
	}
	return Template{
		ID:          id,
		Label:       label,
		ProfileID:   def.ProfileID,
		Mode:        def.Mode,
		Geometry:    def.Geometry,
		Definition:  def,
		ContentHash: authoring.CanonicalHash(raw),
		Raw:         raw,
	}, nil
}

// BuiltinTemplates returns the immutable built-in Model Builder templates.
func BuiltinTemplates() ([]Template, error) {
	pay3x5, err := Reference3x5Paylines()
	if err != nil {
		return nil, err
	}
	ways3x5, err := Reference3x5AllWays()
	if err != nil {
		return nil, err
	}
	pay3x3, err := Reference3x3Paylines()
	if err != nil {
		return nil, err
	}
	ways3x3, err := Reference3x3AllWays()
	if err != nil {
		return nil, err
	}

	t1, err := templateFromDef("tmpl-3x5-paylines", "Template · 3×5 Paylines 25", pay3x5.Definition)
	if err != nil {
		return nil, err
	}
	t2, err := templateFromDef("tmpl-3x5-allways", "Template · 3×5 All Ways 125", ways3x5.Definition)
	if err != nil {
		return nil, err
	}
	t3, err := templateFromDef("tmpl-3x3-paylines", "Template · 3×3 Paylines 9", pay3x3)
	if err != nil {
		return nil, err
	}
	t4, err := templateFromDef("tmpl-3x3-allways", "Template · 3×3 All Ways 27", ways3x3)
	if err != nil {
		return nil, err
	}
	return []Template{t1, t2, t3, t4}, nil
}

func TemplateByID(id string) (Template, error) {
	items, err := BuiltinTemplates()
	if err != nil {
		return Template{}, err
	}
	for _, t := range items {
		if t.ID == id {
			return t, nil
		}
	}
	return Template{}, fmt.Errorf("%w: template %s", authoring.ErrNotFound, id)
}
