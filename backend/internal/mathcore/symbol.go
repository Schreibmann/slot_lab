package mathcore

type Symbol string

const (
	SymbolCherry  Symbol = "CHERRY"
	SymbolLemon   Symbol = "LEMON"
	SymbolGrape   Symbol = "GRAPE"
	SymbolBell    Symbol = "BELL"
	SymbolClover  Symbol = "CLOVER"
	SymbolSeven   Symbol = "SEVEN"
	SymbolWild    Symbol = "WILD"
	SymbolScatter Symbol = "SCATTER"
)

var SymbolAppendOrder = []Symbol{
	SymbolCherry, SymbolLemon, SymbolGrape, SymbolBell,
	SymbolClover, SymbolSeven, SymbolWild, SymbolScatter,
}

var ReferenceWeights = [3][8]int{
	{24, 19, 15, 13, 11, 9, 6, 3},
	{20, 18, 16, 14, 12, 10, 6, 4},
	{18, 18, 15, 15, 12, 11, 7, 4},
}