package mathcore

type mulberry32 struct {
	state uint32
}

func newMulberry32(seed uint32) *mulberry32 {
	return &mulberry32{state: seed}
}

func (m *mulberry32) nextUint32() uint32 {
	m.state = m.state + 0x6D2B79F5
	t := m.state
	t = imul32(t^(t>>15), t|1)
	t ^= t + imul32(t^(t>>7), t|61)
	return t ^ (t >> 14)
}

func imul32(a, b uint32) uint32 {
	return uint32(int32(a) * int32(b))
}

func (m *mulberry32) nextInt(maxExclusive int) int {
	v := m.nextUint32()
	return int((uint64(v) * uint64(maxExclusive)) >> 32)
}