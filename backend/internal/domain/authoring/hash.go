package authoring

import (
	"crypto/sha256"
	"encoding/hex"
)

// CanonicalHash returns SHA-256 hex digest of the provided canonical definition bytes.
// Callers must supply a deterministic serialization; this function does not re-encode JSON.
func CanonicalHash(definition []byte) string {
	sum := sha256.Sum256(definition)
	return hex.EncodeToString(sum[:])
}
