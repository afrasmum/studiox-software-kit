// Test-only licence keys: go run . pub | go run . key <computer-id> <tills>
package main

import (
	"crypto/ed25519"
	"encoding/hex"
	"fmt"
	"os"
	"strconv"
	"time"

	"studioxobm/lic"
)

var seed = []byte("studio-x-obm-TEST-ONLY-seed-0001")

func main() {
	priv := ed25519.NewKeyFromSeed(seed)
	if os.Args[1] == "pub" {
		fmt.Println(hex.EncodeToString(priv.Public().(ed25519.PublicKey)))
		return
	}
	if os.Args[1] == "id" {
		fmt.Println(lic.ComputerID(os.Args[2]))
		return
	}
	n, _ := strconv.Atoi(os.Args[3])
	var k string
	var err error
	if n > 0 {
		k, err = lic.MakeMulti(seed, os.Args[2], 7001, time.Now(), n)
	} else {
		k, err = lic.Make(seed, os.Args[2], 7000, time.Now())
	}
	if err != nil {
		panic(err)
	}
	fmt.Println(k)
}
