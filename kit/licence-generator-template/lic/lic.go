// Package lic holds the licence-key format shared by STUDIO X OBM and its key generator.
//
// A Computer ID is 12 characters (XXXX-XXXX-XXXX): 11 come from a hash of the
// Windows machine GUID, the 12th is a check character that catches typing mistakes.
// A licence key is an Ed25519 signature over that Computer ID plus a small payload
// (licence number and issue date). Only the generator holds the private key, so
// keys cannot be made without it, and a key only works on the computer it was made for.
package lic

import (
	"crypto/ed25519"
	"crypto/sha256"
	"encoding/binary"
	"errors"
	"strings"
	"time"
)

const alphabet = "0123456789ABCDEFGHJKMNPQRSTVWXYZ" // Crockford base32 (no I, L, O, U)

var epoch = time.Date(2024, 1, 1, 0, 0, 0, 0, time.UTC)

// Info is what a licence key carries.
type Info struct {
	No     uint32 `json:"no"`
	Issued string `json:"issued"`          // YYYY-MM-DD
	Tills  int    `json:"tills,omitempty"` // multi-computer keys: how many extra computers (tills) may connect
}

func val(c byte) int {
	switch c {
	case 'O':
		c = '0'
	case 'I', 'L':
		c = '1'
	}
	return strings.IndexByte(alphabet, c)
}

// clean upper-cases s and keeps only base32 characters (dashes, spaces and new lines are dropped).
func clean(s string) string {
	s = strings.ToUpper(s)
	var b strings.Builder
	for i := 0; i < len(s); i++ {
		if v := val(s[i]); v >= 0 {
			b.WriteByte(alphabet[v])
		}
	}
	return b.String()
}

func check(s string) byte {
	sum := 0
	for i := 0; i < len(s); i++ {
		sum += (i + 1) * val(s[i])
	}
	return alphabet[sum%32]
}

// ComputerID turns a machine identifier into a 12-character Computer ID.
func ComputerID(machine string) string {
	h := sha256.Sum256([]byte("SXPOS|machine|" + strings.ToLower(strings.TrimSpace(machine))))
	raw := encode(h[:8])[:11]
	id := raw + string(check(raw))
	return id[:4] + "-" + id[4:8] + "-" + id[8:]
}

// NormalizeID checks a typed Computer ID and returns it in XXXX-XXXX-XXXX form.
func NormalizeID(s string) (string, error) {
	c := clean(s)
	if len(c) != 12 {
		return "", errors.New("a Computer ID has 12 letters/numbers (XXXX-XXXX-XXXX)")
	}
	if check(c[:11]) != c[11] {
		return "", errors.New("this Computer ID has a typing mistake – please check it again")
	}
	return c[:4] + "-" + c[4:8] + "-" + c[8:], nil
}

func message(id string, payload []byte) []byte {
	return append([]byte("SXOBM1|"+clean(id)+"|"), payload...)
}

// Make creates a licence key for a Computer ID.
func Make(seed []byte, id string, no uint32, issued time.Time) (string, error) {
	return make1(seed, id, no, issued, 0)
}

// MakeMulti creates a multi-computer key for the main computer's Computer ID. It is a
// full licence for that computer and also lets `tills` extra computers connect to it.
func MakeMulti(seed []byte, id string, no uint32, issued time.Time, tills int) (string, error) {
	if tills < 1 || tills > 250 {
		return "", errors.New("the number of tills must be between 1 and 250")
	}
	return make1(seed, id, no, issued, tills)
}

func make1(seed []byte, id string, no uint32, issued time.Time, tills int) (string, error) {
	nid, err := NormalizeID(id)
	if err != nil {
		return "", err
	}
	p := make([]byte, 7)
	p[0] = 1
	if tills > 0 { // version 2 payload: one more byte for the number of tills
		p = make([]byte, 8)
		p[0] = 2
		p[7] = byte(tills)
	}
	binary.BigEndian.PutUint32(p[1:5], no)
	binary.BigEndian.PutUint16(p[5:7], uint16(issued.UTC().Sub(epoch).Hours()/24))
	sig := ed25519.Sign(ed25519.NewKeyFromSeed(seed), message(nid, p))
	k := encode(append(p, sig...))
	var b strings.Builder
	for i := 0; i < len(k); i += 6 {
		if i > 0 {
			b.WriteByte('-')
		}
		e := i + 6
		if e > len(k) {
			e = len(k)
		}
		b.WriteString(k[i:e])
	}
	return b.String(), nil
}

// Verify checks a licence key against a Computer ID.
func Verify(pub ed25519.PublicKey, id, key string) (Info, error) {
	raw, ok := decode(clean(key))
	pl := 0
	if ok && len(raw) == 7+ed25519.SignatureSize && raw[0] == 1 {
		pl = 7
	} else if ok && len(raw) == 8+ed25519.SignatureSize && raw[0] == 2 {
		pl = 8
	}
	if pl == 0 {
		return Info{}, errors.New("This licence key is not complete. Please copy the whole key and try again.")
	}
	p, sig := raw[:pl], raw[pl:]
	if !ed25519.Verify(pub, message(id, p), sig) {
		return Info{}, errors.New("This licence key is not for this computer, or it has a mistake.")
	}
	d := epoch.AddDate(0, 0, int(binary.BigEndian.Uint16(p[5:7])))
	inf := Info{No: binary.BigEndian.Uint32(p[1:5]), Issued: d.Format("2006-01-02")}
	if pl == 8 {
		inf.Tills = int(p[7])
	}
	return inf, nil
}

func encode(b []byte) string {
	var out strings.Builder
	var acc uint32
	bits := 0
	for _, x := range b {
		acc = acc<<8 | uint32(x)
		bits += 8
		for bits >= 5 {
			bits -= 5
			out.WriteByte(alphabet[(acc>>bits)&31])
		}
	}
	if bits > 0 {
		out.WriteByte(alphabet[(acc<<(5-bits))&31])
	}
	return out.String()
}

func decode(s string) ([]byte, bool) {
	var out []byte
	var acc uint32
	bits := 0
	for i := 0; i < len(s); i++ {
		v := val(s[i])
		if v < 0 {
			return nil, false
		}
		acc = acc<<5 | uint32(v)
		bits += 5
		if bits >= 8 {
			bits -= 8
			out = append(out, byte(acc>>bits))
		}
	}
	return out, true
}
