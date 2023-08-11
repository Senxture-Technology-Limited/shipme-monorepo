package logger

import (
	"fmt"
	"time"
)

type Logger interface {
	Error(message string, args ...interface{})
}

type LoggerImpl struct{}

func New() Logger {
	return &LoggerImpl{}
}

func (logger LoggerImpl) Error(message string, args ...interface{}) {
	fmt.Printf("[ERROR] "+time.Now().Format("2006/01/02 - 15:04:05")+" | "+message+"\n", args...)
}
