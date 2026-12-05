package mathcore

import "errors"

var (
	ErrZeroDenominator = errors.New("mathcore: zero denominator")
	ErrInvalidStop     = errors.New("mathcore: invalid stop index")
	ErrInvalidGeometry = errors.New("mathcore: invalid geometry")
	ErrUnsupported     = errors.New("mathcore: unsupported capability")
	ErrInvariant       = errors.New("mathcore: invariant violation")
)