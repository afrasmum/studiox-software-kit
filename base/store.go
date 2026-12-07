// Record-level data store.
//
// The whole shop data lives in memory as raw JSON records. Each save from a window
// (or, in the multi-computer version, from a till) sends only the records that
// changed. Those changes are appended to a small journal file (changes.jsonl) and
// written into data.json now and then in the background ("compaction"), so a save
// takes milliseconds even when data.json is over 100 MB.
//
// data.json keeps exactly the same format as before (one JSON object holding every
// list), so backups, restore and older versions still understand it.
package main

import (
	"bufio"
	"bytes"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"math"
	"os"
	"path/filepath"
	"reflect"
	"sort"
	"strconv"
	"sync"
	"time"
)

// Kinds of top-level keys.
const (
	kTable = 't' // a list of records, each with an "id"
	kMap   = 'm' // an object whose values are records (attendance: date → marks)
	kDoc   = 'd' // a single value saved whole (settings, auth, dupIgnore)
)

// fixedKinds must match KIND_FIXED in web/js/sync.js.
var fixedKinds = map[string]byte{"settings": kDoc, "auth": kDoc, "dupIgnore": kDoc, "attendance": kMap}

type coll struct {
	total int                // bytes of all records (to size the output buffer)
	fps   map[string]float64 // cached fingerprints (see fingerprint)
	kind  byte
	order []string // tables and maps: ids in their saved order (may hold stale entries, see pos)
	pos   map[string]int
	recs  map[string]json.RawMessage
	doc   json.RawMessage
}

func newColl(kind byte) *coll {
	return &coll{kind: kind, pos: map[string]int{}, recs: map[string]json.RawMessage{}}
}

func (c *coll) put(id string, v json.RawMessage) {
	if c.kind == kDoc {
		c.doc = v
		return
	}
	old, ok := c.recs[id]
	if !ok {
		c.pos[id] = len(c.order)
		c.order = append(c.order, id)
	} else {
		c.total -= len(old) + 1
	}
	c.total += len(v) + 1
	c.recs[id] = v
	if c.fps != nil {
		delete(c.fps, id)
	}
}

func (c *coll) del(id string) bool {
	if c.kind == kDoc {
		return false
	}
	old, ok := c.recs[id]
	if !ok {
		return false
	}
	c.total -= len(old) + 1
	delete(c.recs, id)
	delete(c.pos, id)
	if len(c.order) > 64 && len(c.order) > 2*len(c.recs) {
		c.compactOrder()
	}
	return true
}

func (c *coll) compactOrder() {
	o := make([]string, 0, len(c.recs))
	for i, id := range c.order {
		if p, ok := c.pos[id]; ok && p == i {
			o = append(o, id)
		}
	}
	c.order = o
	for i, id := range o {
		c.pos[id] = i
	}
}

func (c *coll) get(id string) (json.RawMessage, bool) {
	if c.kind == kDoc {
		return c.doc, c.doc != nil
	}
	v, ok := c.recs[id]
	return v, ok
}

func (c *coll) size() int {
	if c.kind == kDoc {
		return len(c.doc) + 2
	}
	n := c.total + 2
	if c.kind == kMap {
		n += len(c.recs) * 24
	}
	return n
}

// fingerprint matches fp(JSON.stringify(record)) in web/js/sync.js for records written
// by the app (FNV-1a over UTF-16 code units, plus the length). Windows use these to
// know what was saved without working it out for every bill at start-up.
func fingerprint(b []byte) float64 {
	h := uint32(0x811c9dc5)
	n := 0
	for _, r := range string(b) {
		if r >= 0x10000 {
			r -= 0x10000
			h ^= uint32(0xD800 + (r >> 10))
			h *= 0x01000193
			h ^= uint32(0xDC00 + (r & 0x3FF))
			h *= 0x01000193
			n += 2
			continue
		}
		h ^= uint32(r)
		h *= 0x01000193
		n++
	}
	return float64(h) + float64(n%1048576)*4294967296
}

// writeFingerprints writes [fp,fp,…] in the same order as writeTo writes the records.
func (c *coll) writeFingerprints(b *bytes.Buffer) {
	if c.fps == nil {
		c.fps = make(map[string]float64, len(c.recs))
	}
	b.WriteByte('[')
	first := true
	for i, id := range c.order {
		if p, ok := c.pos[id]; !ok || p != i {
			continue
		}
		f, ok := c.fps[id]
		if !ok {
			f = fingerprint(c.recs[id])
			c.fps[id] = f
		}
		if !first {
			b.WriteByte(',')
		}
		first = false
		b.WriteString(strconv.FormatFloat(f, 'f', -1, 64))
	}
	b.WriteByte(']')
}

func (c *coll) writeTo(b *bytes.Buffer) {
	switch c.kind {
	case kDoc:
		if c.doc == nil {
			b.WriteString("null")
		} else {
			b.Write(c.doc)
		}
	case kTable:
		b.WriteByte('[')
		first := true
		for i, id := range c.order {
			if p, ok := c.pos[id]; !ok || p != i {
				continue
			}
			if !first {
				b.WriteByte(',')
			}
			first = false
			b.Write(c.recs[id])
		}
		b.WriteByte(']')
	case kMap:
		b.WriteByte('{')
		first := true
		for i, id := range c.order {
			if p, ok := c.pos[id]; !ok || p != i {
				continue
			}
			if !first {
				b.WriteByte(',')
			}
			first = false
			k, _ := json.Marshal(id)
			b.Write(k)
			b.WriteByte(':')
			b.Write(c.recs[id])
		}
		b.WriteByte('}')
	}
}

// Op is one record change, as sent by a window and as kept in the journal.
type Op struct {
	C  string          `json:"c"`           // top-level key, e.g. "sales"
	K  string          `json:"k,omitempty"` // kind: "t", "m" or "d"
	ID string          `json:"id"`          // record id ("_" for a doc)
	V  json.RawMessage `json:"v,omitempty"` // new value (absent when deleted)
	B  json.RawMessage `json:"b,omitempty"` // the value the sender started from (for merging)
	D  int             `json:"d,omitempty"` // 1 = deleted
}

type ringEntry struct {
	seq    uint64
	key    string // c + "\x00" + id
	origin string
	merged bool
}

type lastInfo struct {
	origin string
	merged bool
}

// Store is the in-memory copy of the shop data.
type Store struct {
	mu        sync.Mutex
	cols      map[string]*coll
	keys      []string
	epoch     string // changes when the whole data is replaced (restore, erase)
	seq       uint64 // number of the last change
	ring      []ringEntry
	last      map[string]lastInfo
	jf        *os.File
	jsize     int64
	jcount    int
	wake      chan struct{} // closed and replaced on every change (for /api/sync/wait)
	compactMu sync.Mutex
	loaded    bool
}

var store = &Store{}

func journalFile() string { return dataFile() + ".journal" }
func epochFile() string   { return filepath.Join(dataDir, "epoch.txt") }

func newEpoch() string {
	b := make([]byte, 8)
	rand.Read(b)
	return hex.EncodeToString(b)
}

/* ---------------- fast JSON splitting ---------------- */

// skipValue returns the index just after the JSON value that starts at b[i] (after spaces).
func skipValue(b []byte, i int) (int, error) {
	i = skipWS(b, i)
	if i >= len(b) {
		return 0, errors.New("unexpected end")
	}
	switch b[i] {
	case '"':
		return skipString(b, i)
	case '{', '[':
		depth := 0
		for i < len(b) {
			switch b[i] {
			case '"':
				j, err := skipString(b, i)
				if err != nil {
					return 0, err
				}
				i = j
				continue
			case '{', '[':
				depth++
			case '}', ']':
				depth--
				if depth == 0 {
					return i + 1, nil
				}
			}
			i++
		}
		return 0, errors.New("unexpected end")
	default:
		for i < len(b) && !bytes.ContainsRune([]byte(",}] \t\r\n"), rune(b[i])) {
			i++
		}
		return i, nil
	}
}

func skipString(b []byte, i int) (int, error) {
	i++
	for i < len(b) {
		switch b[i] {
		case '\\':
			i += 2
			continue
		case '"':
			return i + 1, nil
		}
		i++
	}
	return 0, errors.New("unterminated string")
}

func skipWS(b []byte, i int) int {
	for i < len(b) && (b[i] == ' ' || b[i] == '\n' || b[i] == '\r' || b[i] == '\t') {
		i++
	}
	return i
}

// splitObject calls fn for every key/value of a JSON object.
func splitObject(b []byte, fn func(k string, v []byte) error) error {
	i := skipWS(b, 0)
	if i >= len(b) || b[i] != '{' {
		return errors.New("not an object")
	}
	i = skipWS(b, i+1)
	if i < len(b) && b[i] == '}' {
		return nil
	}
	for i < len(b) {
		i = skipWS(b, i)
		if i >= len(b) || b[i] != '"' {
			return errors.New("bad key")
		}
		e, err := skipString(b, i)
		if err != nil {
			return err
		}
		var k string
		if err := json.Unmarshal(b[i:e], &k); err != nil {
			return err
		}
		i = skipWS(b, e)
		if i >= len(b) || b[i] != ':' {
			return errors.New("missing colon")
		}
		s := skipWS(b, i+1)
		ve, err := skipValue(b, s)
		if err != nil {
			return err
		}
		if err := fn(k, b[s:ve]); err != nil {
			return err
		}
		i = skipWS(b, ve)
		if i < len(b) && b[i] == ',' {
			i++
			continue
		}
		if i < len(b) && b[i] == '}' {
			return nil
		}
		return errors.New("bad object")
	}
	return errors.New("unexpected end")
}

// splitArray calls fn for every element of a JSON array.
func splitArray(b []byte, fn func(v []byte) error) error {
	i := skipWS(b, 0)
	if i >= len(b) || b[i] != '[' {
		return errors.New("not an array")
	}
	i = skipWS(b, i+1)
	if i < len(b) && b[i] == ']' {
		return nil
	}
	for i < len(b) {
		s := skipWS(b, i)
		e, err := skipValue(b, s)
		if err != nil {
			return err
		}
		if err := fn(b[s:e]); err != nil {
			return err
		}
		i = skipWS(b, e)
		if i < len(b) && b[i] == ',' {
			i++
			continue
		}
		if i < len(b) && b[i] == ']' {
			return nil
		}
		return errors.New("bad array")
	}
	return errors.New("unexpected end")
}

var idPrefix = []byte(`{"id":"`)
var idCounter uint64

// recordID finds a record's id. Records written by the app start with {"id":"…", so
// that is checked first; anything else is parsed properly.
func recordID(v []byte) (string, bool) {
	if bytes.HasPrefix(v, idPrefix) {
		rest := v[len(idPrefix):]
		if j := bytes.IndexByte(rest, '"'); j >= 0 && bytes.IndexByte(rest[:j], '\\') < 0 {
			return string(rest[:j]), true
		}
	}
	var p struct {
		ID json.RawMessage `json:"id"`
	}
	if json.Unmarshal(v, &p) != nil || len(p.ID) == 0 || string(p.ID) == "null" {
		return "", false
	}
	var s string
	if json.Unmarshal(p.ID, &s) == nil {
		return s, s != ""
	}
	return string(p.ID), true
}

// withID gives a record without an id one (old log entries and name history have none).
func withID(v []byte) ([]byte, string) {
	idCounter++
	id := "x" + strconv.FormatInt(time.Now().UnixNano(), 36) + strconv.FormatUint(idCounter, 36)
	t := bytes.TrimSpace(v)
	if len(t) < 2 || t[0] != '{' {
		return v, ""
	}
	inner := bytes.TrimSpace(t[1:])
	out := []byte(`{"id":"` + id + `"`)
	if len(inner) > 0 && inner[0] != '}' {
		out = append(out, ',')
	}
	return append(out, inner...), id
}

// parseData turns the bytes of data.json into collections.
func parseData(b []byte) (map[string]*coll, []string, error) {
	cols := map[string]*coll{}
	var keys []string
	err := splitObject(b, func(k string, v []byte) error {
		keys = append(keys, k)
		v = append([]byte(nil), v...) // own copy, so the file buffer can be freed
		kind, fixed := fixedKinds[k]
		t := skipWS(v, 0)
		if !fixed {
			kind = kDoc
			if t < len(v) && v[t] == '[' {
				kind = kTable
			}
		}
		if kind == kMap && (t >= len(v) || v[t] != '{') {
			kind = kDoc
		}
		c := newColl(kind)
		switch kind {
		case kDoc:
			c.doc = v
		case kMap:
			if err := splitObject(v, func(id string, rv []byte) error { c.put(id, rv); return nil }); err != nil {
				return fmt.Errorf("%s: %v", k, err)
			}
		case kTable:
			var elems [][]byte
			ok := true
			if err := splitArray(v, func(rv []byte) error {
				if len(rv) == 0 || rv[0] != '{' {
					ok = false
				}
				elems = append(elems, rv)
				return nil
			}); err != nil {
				return fmt.Errorf("%s: %v", k, err)
			}
			if !ok { // a list of plain values: keep it whole
				c = newColl(kDoc)
				c.doc = v
				break
			}
			for _, rv := range elems {
				id, ok := recordID(rv)
				if !ok {
					rv, id = withID(rv)
				}
				if _, dup := c.recs[id]; dup { // never lose a record because of a repeated id
					rv, id = withID(bytes.Replace(rv, []byte(`"id":`), []byte(`"oldId":`), 1))
				}
				c.put(id, rv)
			}
		}
		cols[k] = c
		return nil
	})
	return cols, keys, err
}

/* ---------------- load, journal, compaction ---------------- */

func (s *Store) reset() {
	s.cols = map[string]*coll{}
	s.keys = nil
	s.ring = nil
	s.last = map[string]lastInfo{}
	if s.wake == nil {
		s.wake = make(chan struct{})
	}
}

// Load reads data.json and replays the journal. It is called once at start-up.
func (s *Store) Load() error {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.reset()
	loadedBase := false
	var lastErr error
	for i, p := range []string{dataFile(), dataFile() + ".bak"} {
		b, err := os.ReadFile(p)
		if err != nil || len(bytes.TrimSpace(b)) == 0 {
			continue
		}
		cols, keys, err := parseData(b)
		if err != nil {
			lastErr = fmt.Errorf("%s: %v", p, err)
			continue
		}
		s.cols, s.keys = cols, keys
		loadedBase = true
		if i == 1 { // data.json was damaged: the older copy needs the older journal too
			s.replay(journalFile() + ".prev")
		}
		break
	}
	if !loadedBase && lastErr != nil {
		if _, err := os.Stat(journalFile()); err != nil {
			return lastErr
		}
	}
	s.replay(journalFile() + ".old")
	s.replay(journalFile())
	// epoch.txt holds "<epoch> <seq>": the change counter carries on after a restart,
	// so tills that stay open keep working.
	if e, err := os.ReadFile(epochFile()); err == nil && len(bytes.Fields(e)) > 0 {
		f := bytes.Fields(e)
		s.epoch = string(f[0])
		if len(f) > 1 {
			if q, err := strconv.ParseUint(string(f[1]), 10, 64); err == nil && q > s.seq {
				s.seq = q
			}
		}
	} else {
		s.epoch = newEpoch()
		s.saveEpochLocked()
	}
	f, err := os.OpenFile(journalFile(), os.O_CREATE|os.O_WRONLY|os.O_APPEND, 0644)
	if err != nil {
		return err
	}
	s.jf = f
	if st, err := f.Stat(); err == nil {
		s.jsize = st.Size()
	}
	s.loaded = true
	return nil
}

type journalLine struct {
	S   uint64 `json:"s"`
	O   string `json:"o"`
	T   string `json:"t,omitempty"`
	M   []int  `json:"m,omitempty"` // positions of ops that were merged
	Ops []Op   `json:"ops"`
}

func (s *Store) replay(p string) {
	f, err := os.Open(p)
	if err != nil {
		return
	}
	defer f.Close()
	r := bufio.NewReaderSize(f, 1<<20)
	for {
		line, err := r.ReadBytes('\n')
		if len(bytes.TrimSpace(line)) > 0 {
			var jl journalLine
			if json.Unmarshal(line, &jl) == nil { // a half-written last line (power cut) is skipped
				merged := map[int]bool{}
				for _, m := range jl.M {
					merged[m] = true
				}
				for i, op := range jl.Ops {
					s.applyRaw(op)
					s.note(jl.S, op, jl.O, merged[i])
				}
				if jl.S > s.seq {
					s.seq = jl.S
				}
				s.jcount++
			}
		}
		if err != nil {
			return
		}
	}
}

func kindOf(op Op) byte {
	if k, ok := fixedKinds[op.C]; ok {
		return k
	}
	if len(op.K) == 1 {
		return op.K[0]
	}
	return kTable
}

// applyRaw stores an op's value without merging (journal replay, final values).
func (s *Store) applyRaw(op Op) {
	c := s.cols[op.C]
	k := kindOf(op)
	if c != nil && c.kind != k && op.D == 1 {
		return
	}
	if c == nil || c.kind != k { // new key (or one saved in an old shape): start it fresh
		if c == nil {
			s.keys = append(s.keys, op.C)
		}
		c = newColl(k)
		s.cols[op.C] = c
	}
	if op.D == 1 {
		c.del(op.ID)
	} else {
		c.put(op.ID, op.V)
	}
}

func (s *Store) note(seq uint64, op Op, origin string, merged bool) {
	key := op.C + "\x00" + op.ID
	s.ring = append(s.ring, ringEntry{seq: seq, key: key, origin: origin, merged: merged})
	s.last[key] = lastInfo{origin: origin, merged: merged}
	if len(s.ring) > 200000 {
		s.ring = append([]ringEntry(nil), s.ring[100000:]...)
	}
}

// ringStart is the oldest change a window can still catch up from.
func (s *Store) ringStart() uint64 {
	if len(s.ring) == 0 {
		return s.seq
	}
	return s.ring[0].seq - 1
}

// Serialize writes the whole data as one JSON object (the data.json format).
func (s *Store) serializeLocked() []byte {
	n := 16
	for _, c := range s.cols {
		n += c.size() + 32
	}
	var b bytes.Buffer
	b.Grow(n)
	b.WriteByte('{')
	first := true
	for _, k := range s.keys {
		c := s.cols[k]
		if c == nil {
			continue
		}
		if !first {
			b.WriteByte(',')
		}
		first = false
		kb, _ := json.Marshal(k)
		b.Write(kb)
		b.WriteByte(':')
		c.writeTo(&b)
	}
	b.WriteByte('}')
	return b.Bytes()
}

func (s *Store) Bytes() []byte {
	s.mu.Lock()
	defer s.mu.Unlock()
	if !s.hasData() {
		return nil
	}
	return s.serializeLocked()
}

func (s *Store) hasData() bool { return len(s.keys) > 0 }

// HasUsers tells whether a shop has been set up here.
func (s *Store) HasUsers() bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	c := s.cols["users"]
	return c != nil && len(c.recs) > 0
}

func (s *Store) Kinds() map[string]string {
	s.mu.Lock()
	defer s.mu.Unlock()
	m := map[string]string{}
	for k, c := range s.cols {
		m[k] = string(c.kind)
	}
	return m
}

// LoadPayload is what a window downloads when it opens.
func (s *Store) LoadPayload() []byte {
	s.mu.Lock()
	defer s.mu.Unlock()
	kinds := map[string]string{}
	for k, c := range s.cols {
		kinds[k] = string(c.kind)
	}
	kb, _ := json.Marshal(kinds)
	var b bytes.Buffer
	b.WriteString(`{"epoch":"` + s.epoch + `","seq":` + strconv.FormatUint(s.seq, 10) + `,"kinds":`)
	b.Write(kb)
	// fingerprints of long lists (see fingerprint)
	b.WriteString(`,"fps":{`)
	first := true
	for _, k := range s.keys {
		c := s.cols[k]
		if c == nil || c.kind != kTable || len(c.recs) <= 5000 {
			continue
		}
		if !first {
			b.WriteByte(',')
		}
		first = false
		kb, _ := json.Marshal(k)
		b.Write(kb)
		b.WriteByte(':')
		c.writeFingerprints(&b)
	}
	b.WriteString(`}`)
	b.WriteString(`,"data":`)
	if s.hasData() {
		b.Write(s.serializeLocked())
	} else {
		b.WriteString("null")
	}
	b.WriteByte('}')
	return b.Bytes()
}

// Compact writes data.json from memory and starts a new journal.
func (s *Store) Compact() error {
	s.compactMu.Lock()
	defer s.compactMu.Unlock()
	s.mu.Lock()
	if !s.loaded {
		s.mu.Unlock()
		return nil
	}
	_, oldErr := os.Stat(journalFile() + ".old")
	if s.jsize == 0 && oldErr != nil {
		s.mu.Unlock()
		return nil
	}
	b := s.serializeLocked()
	// Move the journal's changes into journal.old (added to any left over from an
	// interrupted compaction) and start a fresh journal for the changes from now on.
	if err := appendFile(journalFile()+".old", journalFile()); err != nil {
		s.mu.Unlock()
		return err
	}
	s.jf.Close()
	f, err := os.OpenFile(journalFile(), os.O_CREATE|os.O_WRONLY|os.O_TRUNC, 0644)
	if err != nil {
		s.mu.Unlock()
		return err
	}
	s.jf, s.jsize, s.jcount = f, 0, 0
	s.saveEpochLocked()
	s.mu.Unlock()

	fileMu.Lock()
	defer fileMu.Unlock()
	tmp := dataFile() + ".tmp"
	if err := writeFileSync(tmp, b); err != nil {
		return err
	}
	if _, err := os.Stat(dataFile()); err == nil {
		os.Remove(dataFile() + ".bak")
		os.Rename(dataFile(), dataFile()+".bak")
	}
	if err := os.Rename(tmp, dataFile()); err != nil {
		return err
	}
	os.Remove(journalFile() + ".prev")
	os.Rename(journalFile()+".old", journalFile()+".prev")
	return nil
}

// appendFile adds the contents of src to the end of dst (made if missing) and syncs it.
func appendFile(dst, src string) error {
	in, err := os.Open(src)
	if err != nil {
		if os.IsNotExist(err) {
			return nil
		}
		return err
	}
	defer in.Close()
	out, err := os.OpenFile(dst, os.O_CREATE|os.O_WRONLY|os.O_APPEND, 0644)
	if err != nil {
		return err
	}
	if _, err := io.Copy(out, in); err != nil {
		out.Close()
		return err
	}
	if err := out.Sync(); err != nil {
		out.Close()
		return err
	}
	return out.Close()
}

func (s *Store) needsCompact() bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.jsize > 16<<20 || s.jcount > 5000
}

func writeFileSync(p string, b []byte) error {
	f, err := os.Create(p)
	if err != nil {
		return err
	}
	if _, err := f.Write(b); err != nil {
		f.Close()
		return err
	}
	if err := f.Sync(); err != nil {
		f.Close()
		return err
	}
	return f.Close()
}

// ReplaceAll swaps in completely new data (restore from a backup, or a whole-file save).
func (s *Store) ReplaceAll(b []byte) error {
	cols, keys, err := parseData(b)
	if err != nil {
		return errors.New("The backup file is damaged")
	}
	s.compactMu.Lock()
	defer s.compactMu.Unlock()
	s.mu.Lock()
	defer s.mu.Unlock()
	fileMu.Lock()
	err = writeAtomic(dataFile(), b, true)
	fileMu.Unlock()
	if err != nil {
		return err
	}
	if s.jf != nil {
		s.jf.Close()
	}
	os.Remove(journalFile() + ".old")
	os.Remove(journalFile() + ".prev")
	f, err := os.OpenFile(journalFile(), os.O_CREATE|os.O_WRONLY|os.O_TRUNC, 0644)
	if err != nil {
		return err
	}
	s.reset()
	s.cols, s.keys = cols, keys
	s.jf, s.jsize, s.jcount = f, 0, 0
	s.epoch = newEpoch()
	s.seq++
	s.saveEpochLocked()
	s.loaded = true
	s.wakeLocked()
	return nil
}

func (s *Store) saveEpochLocked() {
	writeAtomic(epochFile(), []byte(s.epoch+" "+strconv.FormatUint(s.seq, 10)), false)
}

func (s *Store) wakeLocked() {
	close(s.wake)
	s.wake = make(chan struct{})
}

/* ---------------- sync ---------------- */

type SyncReq struct {
	CID   string `json:"cid"`
	Epoch string `json:"epoch"`
	Since uint64 `json:"since"`
	Ops   []Op   `json:"ops"`
}

type SyncResp struct {
	Epoch  string `json:"epoch"`
	Seq    uint64 `json:"seq"`
	Resync bool   `json:"resync,omitempty"`
	Ops    []Op   `json:"ops"`
}

var errNotLoaded = errors.New("The shop data is not loaded yet")

// Sync applies a window's changes (merging them with changes made elsewhere) and
// returns everything the window has not seen yet.
func (s *Store) Sync(req SyncReq) (SyncResp, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if !s.loaded {
		return SyncResp{}, errNotLoaded
	}
	if req.Epoch != s.epoch {
		return SyncResp{Epoch: s.epoch, Seq: s.seq, Resync: true}, nil
	}
	if len(req.Ops) > 0 {
		jl := journalLine{S: s.seq + 1, O: req.CID, T: time.Now().Format("2006-01-02T15:04:05")}
		changed := false
		for _, op := range req.Ops {
			if op.C == "" || (op.ID == "" && kindOf(op) != kDoc) {
				continue
			}
			if kindOf(op) == kDoc {
				op.ID = "_"
			}
			final, merged, skip := s.resolve(op)
			if skip {
				continue
			}
			final.B = nil
			if len(op.K) == 1 {
				final.K = op.K
			}
			if merged {
				jl.M = append(jl.M, len(jl.Ops))
			}
			jl.Ops = append(jl.Ops, final)
			changed = true
		}
		if changed {
			line, err := json.Marshal(jl)
			if err != nil {
				return SyncResp{}, err
			}
			line = append(line, '\n')
			if _, err := s.jf.Write(line); err != nil {
				s.jf.Truncate(s.jsize) // never leave half a line (e.g. disk full) in front of the next save
				return SyncResp{}, fmt.Errorf("Could not save data: %v", err)
			}
			if err := s.jf.Sync(); err != nil {
				s.jf.Truncate(s.jsize)
				return SyncResp{}, fmt.Errorf("Could not save data: %v", err)
			}
			s.jsize += int64(len(line))
			s.jcount++
			s.seq = jl.S
			merged := map[int]bool{}
			for _, m := range jl.M {
				merged[m] = true
			}
			for i, op := range jl.Ops {
				s.applyRaw(op)
				s.note(jl.S, op, req.CID, merged[i])
			}
			s.wakeLocked()
		}
	}
	resp := SyncResp{Epoch: s.epoch, Seq: s.seq, Ops: []Op{}}
	if req.Since < s.ringStart() {
		resp.Resync = true
		return resp, nil
	}
	if req.Since < s.seq {
		// find the first ring entry after `since` (the ring is sorted by seq)
		i := sort.Search(len(s.ring), func(i int) bool { return s.ring[i].seq > req.Since })
		seen := map[string]bool{}
		for ; i < len(s.ring); i++ {
			e := s.ring[i]
			if seen[e.key] {
				continue
			}
			seen[e.key] = true
			li := s.last[e.key]
			if li.origin == req.CID && !li.merged {
				continue // the window already has this exact value
			}
			c, id := splitKey(e.key)
			col := s.cols[c]
			if col == nil {
				continue
			}
			if v, ok := col.get(id); ok {
				resp.Ops = append(resp.Ops, Op{C: c, K: string(col.kind), ID: id, V: v})
			} else {
				resp.Ops = append(resp.Ops, Op{C: c, K: string(col.kind), ID: id, D: 1})
			}
		}
	}
	return resp, nil
}

func splitKey(k string) (string, string) {
	i := bytes.IndexByte([]byte(k), 0)
	return k[:i], k[i+1:]
}

// resolve works out the value to store for one op.
func (s *Store) resolve(op Op) (final Op, merged bool, skip bool) {
	c := s.cols[op.C]
	var cur json.RawMessage
	exists := false
	if c != nil {
		cur, exists = c.get(op.ID)
	}
	if op.D == 1 {
		return op, false, !exists
	}
	if len(op.V) == 0 || !json.Valid(op.V) {
		return op, false, true
	}
	if !exists || len(op.B) == 0 {
		if exists && bytes.Equal(cur, op.V) {
			return op, false, true // nothing new
		}
		return op, false, false // new record, or a list that is saved whole (last save wins)
	}
	if bytes.Equal(op.B, cur) { // nobody else changed it since the sender loaded it
		if bytes.Equal(cur, op.V) {
			return op, false, true
		}
		return op, false, false
	}
	// Someone else changed this record since the sender loaded it: merge field by field.
	var base, mine, theirs any
	if json.Unmarshal(op.B, &base) != nil || json.Unmarshal(op.V, &mine) != nil || json.Unmarshal(cur, &theirs) != nil {
		return op, false, false
	}
	m := merge3(base, mine, theirs, "", "")
	if reflect.DeepEqual(m, theirs) {
		return op, false, true
	}
	out, err := marshalNoEscape(m)
	if err != nil {
		return op, false, false
	}
	op.V = out
	return op, !reflect.DeepEqual(m, mine), false
}

type missing struct{}

// additive tells whether a number field counts things, so that changes made on two
// computers at the same time must both count (must match additive() in web/js/sync.js).
func additive(key, parent string) bool {
	return key == "stock" || key == "codeCounter" || parent == "counters" ||
		parent == "stock" || parent == "dmg" || parent == "ret" // stock per product variant
}

// merge3 combines my changes and their changes to a common starting value:
//   - a field only one side changed keeps that side's change;
//   - a counting field (stock, bill counters) both sides changed gets both changes:
//     stock 10 → 9 here and 10 → 8 there gives 7;
//   - anything else both sides changed takes my value (the newest save).
func merge3(base, mine, theirs any, key, parent string) any {
	if reflect.DeepEqual(mine, base) {
		return theirs
	}
	if reflect.DeepEqual(theirs, base) {
		return mine
	}
	bm, ok1 := base.(map[string]any)
	mm, ok2 := mine.(map[string]any)
	tm, ok3 := theirs.(map[string]any)
	if ok1 && ok2 && ok3 {
		out := map[string]any{}
		keys := map[string]bool{}
		for k := range bm {
			keys[k] = true
		}
		for k := range mm {
			keys[k] = true
		}
		for k := range tm {
			keys[k] = true
		}
		for k := range keys {
			v := merge3(getOr(bm, k), getOr(mm, k), getOr(tm, k), k, key)
			if _, gone := v.(missing); !gone {
				out[k] = v
			}
		}
		return out
	}
	bn, ok1 := base.(float64)
	mn, ok2 := mine.(float64)
	tn, ok3 := theirs.(float64)
	if ok1 && ok2 && ok3 && additive(key, parent) {
		return math.Round((tn+(mn-bn))*1e6) / 1e6
	}
	if _, ok := mine.(missing); ok && !ok3 { // removed here, changed there: keep their change
		return theirs
	}
	return mine
}

func getOr(m map[string]any, k string) any {
	if v, ok := m[k]; ok {
		return v
	}
	return missing{}
}

func marshalNoEscape(v any) ([]byte, error) {
	var b bytes.Buffer
	e := json.NewEncoder(&b)
	e.SetEscapeHTML(false)
	if err := e.Encode(v); err != nil {
		return nil, err
	}
	return bytes.TrimRight(b.Bytes(), "\n"), nil
}

// Wait blocks until there is a change after `since` (or the timeout passes).
func (s *Store) Wait(epoch string, since uint64, d time.Duration) (string, uint64) {
	s.mu.Lock()
	if s.epoch != epoch || s.seq > since {
		e, q := s.epoch, s.seq
		s.mu.Unlock()
		return e, q
	}
	ch := s.wake
	s.mu.Unlock()
	select {
	case <-ch:
	case <-time.After(d):
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.epoch, s.seq
}

// ShopName is the shop name from the settings (for tills looking for a main computer).
func (s *Store) ShopName() string {
	s.mu.Lock()
	defer s.mu.Unlock()
	c := s.cols["settings"]
	if c == nil || c.doc == nil {
		return ""
	}
	var st struct {
		ShopName string `json:"shopName"`
	}
	json.Unmarshal(c.doc, &st)
	return st.ShopName
}

func (s *Store) isLoaded() bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.loaded
}

func (s *Store) Close() {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.jf != nil {
		s.jf.Close()
		s.jf = nil
	}
	s.loaded = false
}

func (s *Store) Seq() (string, uint64) {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.epoch, s.seq
}
