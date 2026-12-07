//go:build !windows

// Stand-ins used only for testing on non-Windows machines.
package main

import (
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
)

const (
	mbYesNo, mbIconError, mbIconQuestion, mbIconInfo = 4, 0x10, 0x20, 0x40
	idYes                                            = 6
)

func msgBox(title, text string, flags uint32) int { fmt.Println("[msgbox]", title, text); return idYes }
func installDir() string                          { return filepath.Join(os.TempDir(), "sxpos-install") }
func isInstalledCopy() bool                       { return true }
func documentsDir() string                        { h, _ := os.UserHomeDir(); return filepath.Join(h, "Documents") }
func detectDrive() string                         { return os.Getenv("SXOBM_TEST_DRIVE") }
func openWindow(u string, silent bool)            { fmt.Println("[window]", u, silent) }
func openFolder(p string)                         { fmt.Println("[open folder]", p) }
func openFile(p string)                           { fmt.Println("[open file]", p) }
func findBrowser() string                         { return os.Getenv("SXOBM_TEST_BROWSER") }
func hideCmd(cmd *exec.Cmd)                       {}
func headlessExtraArgs() []string                 { return []string{"--no-sandbox"} }
func pickFolder(desc string) (string, bool) {
	p := os.Getenv("SXOBM_TEST_PICK")
	return p, p != ""
}
func pickSaveFile(name, filter, title string) (string, bool) {
	p := os.Getenv("SXOBM_TEST_PICK")
	if p == "" {
		return "", false
	}
	return filepath.Join(p, name), true
}
func pickOpenFile(title, filter string) (string, bool) {
	p := os.Getenv("SXOBM_TEST_OPEN")
	if b, err := os.ReadFile(p + ".path"); err == nil {
		p = string(b)
	}
	return p, p != ""
}
func createShortcutsAndRegistry(dir, target, icon string) error { return nil }
func removeShortcutsAndRegistry()                               {}
func scheduleDelete(dir string)                                 {}
func startDetached(target string)                               {}
func listPrinters() ([]printerInfo, error) {
	return []printerInfo{{Name: "RP425(ZPL 203DPI)", IsDefault: true}, {Name: "Receipt Printer 80mm"}}, nil
}
func openPrinterPrefs(name string) error { fmt.Println("[printer prefs]", name); return nil }
func openPrinterSettings() error         { fmt.Println("[printer settings]"); return nil }
func machineID() string {
	if v := os.Getenv("SXOBM_TEST_MACHINE"); v != "" {
		return v
	}
	return ""
}

// testPubKey lets tests use their own licence keys (Linux test builds only).
func testPubKey() string { return os.Getenv("SXOBM_TEST_PUBKEY") }

// Test-only Gumroad server and product IDs (Linux test builds only).
func testGumroadURL() string { return os.Getenv("SXOBM_TEST_GUMROAD") }
func testGumroadProduct(which string) string {
	return os.Getenv("SXOBM_TEST_GUMROAD_" + strings.ToUpper(which))
}

func testGumroadFast() bool { return os.Getenv("SXOBM_TEST_GUMROAD_FAST") != "" }
