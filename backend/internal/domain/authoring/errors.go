package authoring

import "errors"

var (
	ErrNotFound          = errors.New("authoring: not found")
	ErrRevisionConflict  = errors.New("authoring: revision conflict")
	ErrInvalidTransition = errors.New("authoring: invalid transition")
	ErrStaleValidation   = errors.New("authoring: stale validation")
	ErrValidationFailed  = errors.New("authoring: validation failed")
	ErrInvariant         = errors.New("authoring: invariant violation")
)