package diff
import (
 "io"
 "strings"
 "testing"
)
func TestBenchmarkKeepMultiFileSections(t *testing.T) {
 sections:=[]string{}
 for _,name:=range []string{"alpha.txt","beta.txt","gamma.txt","delta.txt"}{
 sections=append(sections,"diff --git a/"+name+" b/"+name+"\n--- /dev/null\n+++ b/"+name+"\n@@ -0,0 +1 @@\n+"+name+"\n")
 }
 raw:=strings.Join(sections,"")
 reader,err:=filterDiff(strings.NewReader(raw),[]string{"*.not-matching"})
 if err!=nil {t.Fatal(err)}
 got,err:=io.ReadAll(reader);if err!=nil {t.Fatal(err)}
 if string(got)!=raw {t.Fatalf("non-matching exclude damaged section boundaries: got %d bytes want %d",len(got),len(raw))}
}
