package mathcore

type Geometry struct {
	ReelCount   int
	VisibleRows int
}

func Geo3x5() Geometry { return Geometry{ReelCount: 3, VisibleRows: 5} }
func Geo3x3() Geometry { return Geometry{ReelCount: 3, VisibleRows: 3} }

func BuildVisibleGrid(strips [3][]Symbol, stops [3]int, geo Geometry) ([][]Symbol, error) {
	if geo.ReelCount != 3 {
		return nil, ErrInvalidGeometry
	}
	grid := make([][]Symbol, geo.ReelCount)
	for r := 0; r < geo.ReelCount; r++ {
		strip := strips[r]
		n := len(strip)
		if n == 0 {
			return nil, ErrInvariant
		}
		if stops[r] < 0 || stops[r] >= n {
			return nil, ErrInvalidStop
		}
		col := make([]Symbol, geo.VisibleRows)
		for y := 0; y < geo.VisibleRows; y++ {
			col[y] = strip[(stops[r]+y)%n]
		}
		grid[r] = col
	}
	return grid, nil
}