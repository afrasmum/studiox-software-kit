package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"testing"
)

func newTestStore(t *testing.T) *Store {
	dataDir = t.TempDir()
	os.MkdirAll(filepath.Join(dataDir, "images"), 0755)
	s := &Store{}
	if err := s.Load(); err != nil {
		t.Fatal(err)
	}
	return s
}

func put(c, id, v, b string) Op {
	o := Op{C: c, ID: id, V: json.RawMessage(v)}
	if b != "" {
		o.B = json.RawMessage(b)
	}
	return o
}

func TestMergeStock(t *testing.T) {
	s := newTestStore(t)
	ep, _ := s.Seq()
	s.Sync(SyncReq{CID: "a", Epoch: ep, Ops: []Op{put("products", "p1", `{"id":"p1","name":"Rice","stock":10,"price":5}`, "")}})
	// two tills both start from stock 10
	s.Sync(SyncReq{CID: "a", Epoch: ep, Ops: []Op{put("products", "p1", `{"id":"p1","name":"Rice","stock":9,"price":5}`, `{"id":"p1","name":"Rice","stock":10,"price":5}`)}})
	r, _ := s.Sync(SyncReq{CID: "b", Epoch: ep, Ops: []Op{put("products", "p1", `{"id":"p1","name":"Rice","stock":9,"price":6}`, `{"id":"p1","name":"Rice","stock":10,"price":5}`)}})
	v, _ := s.cols["products"].get("p1")
	var p map[string]any
	json.Unmarshal(v, &p)
	if p["stock"].(float64) != 8 || p["price"].(float64) != 6 {
		t.Fatalf("merge wrong: %s", v)
	}
	if len(r.Ops) != 1 { // b must get the merged record back
		t.Fatalf("b did not get the merged record: %+v", r.Ops)
	}
	// counters: both tills increase different keys, and the same key twice
	s.Sync(SyncReq{CID: "a", Epoch: ep, Ops: []Op{{C: "settings", ID: "_", V: json.RawMessage(`{"counters":{"INV":1}}`)}}})
	s.Sync(SyncReq{CID: "a", Epoch: ep, Ops: []Op{{C: "settings", ID: "_", V: json.RawMessage(`{"counters":{"INV":2}}`), B: json.RawMessage(`{"counters":{"INV":1}}`)}}})
	s.Sync(SyncReq{CID: "b", Epoch: ep, Ops: []Op{{C: "settings", ID: "_", V: json.RawMessage(`{"counters":{"INV":1,"INV2":1}}`), B: json.RawMessage(`{"counters":{"INV":1}}`)}}})
	d, _ := s.cols["settings"].get("_")
	if string(d) != `{"counters":{"INV":2,"INV2":1}}` {
		t.Fatalf("settings merge wrong: %s", d)
	}
}

func TestJournalAndCompact(t *testing.T) {
	s := newTestStore(t)
	ep, _ := s.Seq()
	for i := 0; i < 50; i++ {
		id := "s" + string(rune('a'+i%26)) + string(rune('a'+i/26))
		s.Sync(SyncReq{CID: "a", Epoch: ep, Ops: []Op{put("sales", id, `{"id":"`+id+`","n":1,"t":"ශ්‍රී 🛒 \u2028"}`, "")}})
	}
	s.Sync(SyncReq{CID: "a", Epoch: ep, Ops: []Op{{C: "sales", ID: "sbb", D: 1}}})
	want := string(s.Bytes())
	s.Close()
	// reload from journal only
	s2 := &Store{}
	if err := s2.Load(); err != nil {
		t.Fatal(err)
	}
	if string(s2.Bytes()) != want {
		t.Fatal("journal replay differs")
	}
	if err := s2.Compact(); err != nil {
		t.Fatal(err)
	}
	_, seq := s2.Seq()
	s2.Close()
	s3 := &Store{}
	s3.Load()
	if string(s3.Bytes()) != want {
		t.Fatal("after compaction differs")
	}
	if _, q := s3.Seq(); q != seq {
		t.Fatalf("seq lost: %d vs %d", q, seq)
	}
	// a damaged data.json falls back to the older copy plus the journals
	s3.Sync(SyncReq{CID: "a", Epoch: ep, Ops: []Op{put("sales", "late", `{"id":"late"}`, "")}})
	s3.Compact()
	want = string(s3.Bytes())
	s3.Close()
	os.WriteFile(dataFile(), []byte(`{"sales":[{"id":`), 0644)
	s4 := &Store{}
	if err := s4.Load(); err != nil {
		t.Fatal(err)
	}
	if string(s4.Bytes()) != want {
		t.Fatalf("fallback differs:\n%s\n%s", s4.Bytes(), want)
	}
}
