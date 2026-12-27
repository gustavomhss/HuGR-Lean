package view
import (
 "bytes"
 "errors"
 "io"
 "strings"
 "testing"
)
func TestBenchmarkLongLogTail(t *testing.T) {
 body:="first\n"+strings.Repeat("x",70001)+"\nlast-visible\n"
 var got bytes.Buffer
 if err:=copyLogWithLinePrefix(&got,strings.NewReader(body),"job\tstep\t");err!=nil { t.Fatal(err) }
 want:="job\tstep\tfirst\njob\tstep\t"+strings.Repeat("x",70001)+"\njob\tstep\tlast-visible\n"
 if got.String()!=want { t.Fatalf("lost log content: bytes=%d want=%d; tail present=%v",got.Len(),len(want),strings.Contains(got.String(),"last-visible")) }
}
type benchmarkBrokenWriter struct{}
func (benchmarkBrokenWriter) Write([]byte)(int,error){return 0,io.ErrClosedPipe}
func TestBenchmarkLogWriteError(t *testing.T) {
 if err:=copyLogWithLinePrefix(benchmarkBrokenWriter{},strings.NewReader("marker\n"),"p\t");!errors.Is(err,io.ErrClosedPipe) {t.Fatalf("write error suppressed: %v",err)}
}
