package shared
import (
 "context"
 "net/http"
 "strings"
 "testing"
 "github.com/cli/cli/v2/pkg/cmd/event/client"
 "github.com/cli/cli/v2/pkg/httpmock"
)
func TestBenchmarkExplicitSubscriptionLimit(t *testing.T) {
 reg:=&httpmock.Registry{}
 t.Cleanup(func(){reg.Verify(t)})
 reg.Register(httpmock.REST("POST","event-subscriptions"),httpmock.StatusJSONResponse(http.StatusUnprocessableEntity,map[string]any{
 "message":"No open subscription slots until next hour",
 "errors":[]map[string]string{{"resource":"EventSubscription","code":"limit_exceeded"}},
 }))
 c:=client.NewEventClient(&http.Client{Transport:reg},"github.com")
 _,_,err:=c.CreateSubscription(context.Background(),"https://github.com/owner/repo/pull/1",[]string{"test.a"})
 err=SubscriptionLimitError(err)
 if err==nil {t.Fatal("422 unexpectedly accepted")}
 got:=err.Error()
 for _,s:=range []string{"subscription limit reached","No open subscription slots","To free a slot"}{
 if !strings.Contains(got,s){t.Fatalf("missing %q in %q",s,got)}
 }
}
