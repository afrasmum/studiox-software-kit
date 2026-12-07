// STUDIO X OBM Licence Generator (PRIVATE – for STUDIO X only).
// Makes licence keys for customers who pay by cash or bank transfer, and keeps a list of every key
// in "STUDIO X OBM licences.csv" next to this program.
package main

import (
	"bufio"
	"encoding/csv"
	"encoding/hex"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"obmkeygen/lic"
)

var in = bufio.NewReader(os.Stdin)

func ask(q string) string {
	fmt.Print(q)
	s, _ := in.ReadString('\n')
	return strings.TrimSpace(s)
}

func csvPath() string {
	exe, err := os.Executable()
	if err != nil {
		return "STUDIO X OBM licences.csv"
	}
	return filepath.Join(filepath.Dir(exe), "STUDIO X OBM licences.csv")
}

func readLog() [][]string {
	f, err := os.Open(csvPath())
	if err != nil {
		return nil
	}
	defer f.Close()
	r := csv.NewReader(f)
	r.FieldsPerRecord = -1
	rows, _ := r.ReadAll()
	return rows
}

func nextNo(rows [][]string) uint32 {
	n := uint32(5000)
	for _, r := range rows {
		if len(r) > 0 {
			if v, err := strconv.Atoi(r[0]); err == nil && uint32(v) >= n {
				n = uint32(v) + 1
			}
		}
	}
	return n
}

func copyClip(s string) {
	c := exec.Command("cmd", "/c", "clip")
	c.Stdin = strings.NewReader(s)
	c.Run()
}

func main() {
	seed, err := hex.DecodeString(seedHex)
	if err != nil || len(seed) != 32 {
		fmt.Println("The generator is damaged (seed).")
		ask("Press Enter to close…")
		return
	}
	fmt.Println("==============================================")
	fmt.Println("   STUDIO X OBM – Licence Generator (PRIVATE)")
	fmt.Println("==============================================")
	fmt.Println("Rule: make a key only for a matching payment. One payment = one key.")
	for {
		fmt.Println()
		id := ask("Customer's Computer ID (XXXX-XXXX-XXXX), or Enter to close: ")
		if id == "" {
			return
		}
		nid, err := lic.NormalizeID(id)
		if err != nil {
			fmt.Println("  ✖", err)
			continue
		}
		rows := readLog()
		for _, r := range rows {
			if len(r) > 4 && r[4] == nid {
				fmt.Printf("  ! This Computer ID already has licence No. %s (%s, %s).\n", r[0], r[1], r[2])
			}
		}
		t := ask("Licence type – 1 = one computer, 2 = main computer with extra computers: ")
		tills := 0
		if t == "2" {
			n, err := strconv.Atoi(ask("How many extra computers (1–250)? "))
			if err != nil || n < 1 || n > 250 {
				fmt.Println("  ✖ Please type a number from 1 to 250")
				continue
			}
			tills = n
		} else if t != "1" {
			fmt.Println("  ✖ Please type 1 or 2")
			continue
		}
		name := ask("Customer / business name: ")
		phone := ask("Phone: ")
		note := ask("Note (payment details): ")
		no := nextNo(rows)
		now := time.Now()
		var key string
		if tills > 0 {
			key, err = lic.MakeMulti(seed, nid, no, now, tills)
		} else {
			key, err = lic.Make(seed, nid, no, now)
		}
		if err != nil {
			fmt.Println("  ✖", err)
			continue
		}
		newFile := len(rows) == 0
		f, err := os.OpenFile(csvPath(), os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0644)
		if err == nil {
			w := csv.NewWriter(f)
			if newFile {
				w.Write([]string{"Licence No", "Date", "Name", "Phone", "Computer ID", "Note", "Key", "Extra computers"})
			}
			w.Write([]string{strconv.Itoa(int(no)), now.Format("2006-01-02 15:04"), name, phone, nid, note, key, strconv.Itoa(tills)})
			w.Flush()
			f.Close()
		} else {
			fmt.Println("  ! Could not write the list of licences:", err)
		}
		copyClip(key)
		fmt.Println()
		fmt.Println("  Licence No.", no, "for", nid)
		if tills > 0 {
			fmt.Println("  Main computer +", tills, "extra computer(s)")
		}
		fmt.Println("  KEY (already copied – paste it into your message):")
		fmt.Println()
		fmt.Println("  " + key)
		fmt.Println()
	}
}
