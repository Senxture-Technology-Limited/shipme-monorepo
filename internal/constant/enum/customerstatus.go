package enum

type CustomerStatus string

var (
	CustomerStatusWin CustomerStatus = "win"
)

var (
	_CustomerStatusMap = map[CustomerStatus]bool{
		CustomerStatusWin: true,
	}
)

func (enum CustomerStatus) IsValid() bool {
	return _CustomerStatusMap[enum]
}
