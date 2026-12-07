package lic

import (
	"crypto/ed25519"
	"strings"
	"testing"
	"time"
)

func TestRoundTrip(t *testing.T) {
	pub, priv, _ := ed25519.GenerateKey(nil)
	seed := priv.Seed()
	id := ComputerID("8f3c1a2b-0000-4444-aaaa-1234567890ab")
	if _, err := NormalizeID(strings.ToLower(strings.ReplaceAll(id, "-", " "))); err != nil {
		t.Fatal(err)
	}
	k, err := Make(seed, id, 1001, time.Date(2026, 10, 27, 0, 0, 0, 0, time.UTC))
	if err != nil {
		t.Fatal(err)
	}
	t.Log(id, len(k), k)
	inf, err := Verify(pub, id, strings.ToLower(k)+"\n")
	if err != nil || inf.No != 1001 || inf.Issued != "2026-10-27" {
		t.Fatal(inf, err)
	}
	other := ComputerID("another-machine")
	if _, err := Verify(pub, other, k); err == nil {
		t.Fatal("key worked on other computer")
	}
	bad := []byte(k)
	if bad[10] == 'A' {
		bad[10] = 'B'
	} else {
		bad[10] = 'A'
	}
	if _, err := Verify(pub, id, string(bad)); err == nil {
		t.Fatal("tampered key accepted")
	}
	// one typo in the Computer ID is caught
	b := []byte(id)
	if b[2] == '7' {
		b[2] = '8'
	} else {
		b[2] = '7'
	}
	if _, err := NormalizeID(string(b)); err == nil {
		t.Fatal("typo not caught")
	}
	// multi-computer key
	mk, err := MakeMulti(seed, id, 1002, time.Date(2026, 10, 27, 0, 0, 0, 0, time.UTC), 3)
	if err != nil {
		t.Fatal(err)
	}
	t.Log(len(mk), mk)
	mi, err := Verify(pub, id, mk)
	if err != nil || mi.Tills != 3 || mi.No != 1002 {
		t.Fatal(mi, err)
	}
	if _, err := Verify(pub, other, mk); err == nil {
		t.Fatal("multi key worked on other computer")
	}
	// the till count cannot be changed without breaking the signature
	rawk, _ := decode(clean(mk))
	rawk[7] = 9
	if _, err := Verify(pub, id, encode(rawk)); err == nil {
		t.Fatal("changed till count accepted")
	}
}
