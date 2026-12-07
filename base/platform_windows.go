//go:build windows

package main

import (
	"encoding/base64"
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"syscall"
	"unicode/utf16"
	"unsafe"
)

const (
	mbYesNo         = 0x4
	mbIconError     = 0x10
	mbIconQuestion  = 0x20
	mbIconInfo      = 0x40
	mbTopmost       = 0x40000
	mbSetForeground = 0x10000
	idYes           = 6
)

var procMessageBox = syscall.NewLazyDLL("user32.dll").NewProc("MessageBoxW")

func msgBox(title, text string, flags uint32) int {
	t, _ := syscall.UTF16PtrFromString(text)
	c, _ := syscall.UTF16PtrFromString(title)
	r, _, _ := procMessageBox.Call(0, uintptr(unsafe.Pointer(t)), uintptr(unsafe.Pointer(c)), uintptr(flags|mbTopmost|mbSetForeground))
	return int(r)
}

func hidden(cmd *exec.Cmd) *exec.Cmd {
	cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true, CreationFlags: 0x08000000} // CREATE_NO_WINDOW
	return cmd
}

func psQuote(s string) string { return "'" + strings.ReplaceAll(s, "'", "''") + "'" }

func psCmd(script string) *exec.Cmd {
	u := utf16.Encode([]rune("[Console]::OutputEncoding=[Text.Encoding]::UTF8\n" + script))
	b := make([]byte, len(u)*2)
	for i, v := range u {
		b[2*i] = byte(v)
		b[2*i+1] = byte(v >> 8)
	}
	return hidden(exec.Command("powershell.exe", "-NoProfile", "-ExecutionPolicy", "Bypass", "-STA",
		"-EncodedCommand", base64.StdEncoding.EncodeToString(b)))
}

func ps(script string) (string, error) {
	out, err := psCmd(script).Output()
	return strings.TrimSpace(string(out)), err
}

func installDir() string {
	return filepath.Join(os.Getenv("LOCALAPPDATA"), "Programs", AppName)
}

func isInstalledCopy() bool {
	exe, err := os.Executable()
	if err != nil {
		return false
	}
	return strings.EqualFold(filepath.Clean(filepath.Dir(exe)), filepath.Clean(installDir()))
}

func isDir(p string) bool {
	st, err := os.Stat(p)
	return err == nil && st.IsDir()
}

func documentsDir() string {
	if p, err := ps("[Environment]::GetFolderPath('MyDocuments')"); err == nil && isDir(p) {
		return p
	}
	home, _ := os.UserHomeDir()
	if d := filepath.Join(home, "Documents"); isDir(d) {
		return d
	}
	return home
}

// detectDrive finds the "My Drive" folder created by Google Drive for desktop.
func detectDrive() string {
	for c := 'D'; c <= 'Z'; c++ {
		if p := string(c) + `:\My Drive`; isDir(p) {
			return p
		}
	}
	home, _ := os.UserHomeDir()
	for _, n := range []string{"My Drive", "Google Drive", `Google Drive\My Drive`} {
		if p := filepath.Join(home, n); isDir(p) {
			return p
		}
	}
	return ""
}

func findBrowser() string {
	var c []string
	for _, env := range []string{"ProgramFiles(x86)", "ProgramFiles", "LOCALAPPDATA"} {
		if b := os.Getenv(env); b != "" {
			c = append(c, filepath.Join(b, `Microsoft\Edge\Application\msedge.exe`))
		}
	}
	for _, env := range []string{"ProgramFiles", "ProgramFiles(x86)", "LOCALAPPDATA"} {
		if b := os.Getenv(env); b != "" {
			c = append(c, filepath.Join(b, `Google\Chrome\Application\chrome.exe`))
		}
	}
	for _, p := range c {
		if _, err := os.Stat(p); err == nil {
			return p
		}
	}
	return ""
}

func openWindow(u string, silentPrint bool) {
	if b := findBrowser(); b != "" {
		profile := filepath.Join(os.Getenv("LOCALAPPDATA"), AppName, "Window")
		// forget old cached window icons so the current logo is always shown
		for _, f := range []string{"Favicons", "Favicons-journal"} {
			os.Remove(filepath.Join(profile, "Default", f))
		}
		args := []string{"--app=" + u, "--user-data-dir=" + profile,
			"--no-first-run", "--no-default-browser-check", "--start-maximized",
			"--disable-background-timer-throttling", "--disable-renderer-backgrounding",
			"--disable-backgrounding-occluded-windows", "--disable-features=Translate"}
		if silentPrint {
			args = append(args, "--kiosk-printing")
		}
		if exec.Command(b, args...).Start() == nil {
			return
		}
	}
	exec.Command("rundll32.exe", "url.dll,FileProtocolHandler", u).Start()
}

func hideCmd(cmd *exec.Cmd)       { hidden(cmd) }
func headlessExtraArgs() []string { return nil }
func openFile(p string)           { exec.Command("rundll32.exe", "url.dll,FileProtocolHandler", p).Start() }

func openFolder(p string) { exec.Command("explorer.exe", p).Start() }

const psForms = "Add-Type -AssemblyName System.Windows.Forms\n" +
	"$o=New-Object System.Windows.Forms.Form -Property @{TopMost=$true;ShowInTaskbar=$false}\n"

func pickFolder(desc string) (string, bool) {
	out, err := ps(psForms +
		"$f=New-Object System.Windows.Forms.FolderBrowserDialog\n" +
		"$f.Description=" + psQuote(desc) + "\n$f.ShowNewFolderButton=$true\n" +
		"if($f.ShowDialog($o) -eq [System.Windows.Forms.DialogResult]::OK){[Console]::Out.Write($f.SelectedPath)}")
	if err != nil || out == "" {
		return "", false
	}
	return out, true
}

func pickSaveFile(name, filter, title string) (string, bool) {
	out, err := ps(psForms +
		"$f=New-Object System.Windows.Forms.SaveFileDialog\n" +
		"$f.Title=" + psQuote(title) + "\n$f.Filter=" + psQuote(filter) + "\n" +
		"$f.FileName=" + psQuote(name) + "\n" +
		"if($f.ShowDialog($o) -eq [System.Windows.Forms.DialogResult]::OK){[Console]::Out.Write($f.FileName)}")
	if err != nil || out == "" {
		return "", false
	}
	return out, true
}

func pickOpenFile(title, filter string) (string, bool) {
	out, err := ps(psForms +
		"$f=New-Object System.Windows.Forms.OpenFileDialog\n" +
		"$f.Title=" + psQuote(title) + "\n$f.Filter=" + psQuote(filter) + "\n" +
		"$f.InitialDirectory=" + psQuote(documentsDir()) + "\n" +
		"if($f.ShowDialog($o) -eq [System.Windows.Forms.DialogResult]::OK){[Console]::Out.Write($f.FileName)}")
	if err != nil || out == "" {
		return "", false
	}
	return out, true
}

const uninstallKey = `HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\StudioXOBM`

func createShortcutsAndRegistry(dir, target, icon string) error {
	_, err := ps("$ErrorActionPreference='Stop'\n" +
		"$t=" + psQuote(target) + ";$d=" + psQuote(dir) + ";$i=" + psQuote(icon) + "\n" +
		"$sh=New-Object -ComObject WScript.Shell\n" +
		"foreach($f in @([Environment]::GetFolderPath('Desktop'),[Environment]::GetFolderPath('Programs'))){\n" +
		" $l=$sh.CreateShortcut((Join-Path $f 'STUDIO X OBM.lnk'))\n" +
		" $l.TargetPath=$t;$l.WorkingDirectory=$d;$l.IconLocation=\"$i,0\";$l.Description='STUDIO X OBM';$l.Save()\n}\n" +
		"$k=" + psQuote(uninstallKey) + "\n" +
		"New-Item -Path $k -Force | Out-Null\n" +
		"$p=@{DisplayName='STUDIO X OBM';DisplayVersion=" + psQuote(Version) + ";Publisher='STUDIO X';DisplayIcon=$i;InstallLocation=$d;UninstallString=('\"'+$t+'\" --uninstall')}\n" +
		"foreach($n in $p.Keys){New-ItemProperty -Path $k -Name $n -Value $p[$n] -PropertyType String -Force | Out-Null}\n" +
		"New-ItemProperty -Path $k -Name NoModify -Value 1 -PropertyType DWord -Force | Out-Null\n" +
		"New-ItemProperty -Path $k -Name NoRepair -Value 1 -PropertyType DWord -Force | Out-Null")
	return err
}

func removeShortcutsAndRegistry() {
	ps("$ErrorActionPreference='SilentlyContinue'\n" +
		"foreach($f in @([Environment]::GetFolderPath('Desktop'),[Environment]::GetFolderPath('Programs'))){Remove-Item (Join-Path $f 'STUDIO X OBM.lnk') -Force}\n" +
		"Remove-Item " + psQuote(uninstallKey) + " -Recurse -Force")
}

func scheduleDelete(dir string) {
	psCmd("Start-Sleep -Seconds 3\nRemove-Item -LiteralPath " + psQuote(dir) + " -Recurse -Force -ErrorAction SilentlyContinue").Start()
}

func startDetached(target string) {
	cmd := exec.Command(target)
	cmd.Dir = filepath.Dir(target)
	cmd.Start()
}

func listPrinters() ([]printerInfo, error) {
	out, err := ps("Get-CimInstance Win32_Printer | ForEach-Object { [Console]::Out.WriteLine(($(if($_.Default){'1'}else{'0'})) + '|' + $_.Name) }")
	if err != nil {
		return nil, errors.New("Could not read the list of printers")
	}
	var list []printerInfo
	for _, line := range strings.Split(out, "\n") {
		line = strings.TrimSpace(line)
		if len(line) < 3 || line[1] != '|' {
			continue
		}
		list = append(list, printerInfo{Name: line[2:], IsDefault: line[0] == '1'})
	}
	return list, nil
}

// opens the "Printing preferences" window of one printer
func openPrinterPrefs(name string) error {
	return exec.Command("rundll32.exe", "printui.dll,PrintUIEntry", "/e", "/n", name).Start()
}

func openPrinterSettings() error { return exec.Command("explorer.exe", "ms-settings:printers").Start() }

// machineID returns the Windows MachineGuid (set when Windows is installed).
func machineID() string {
	cmd := exec.Command("reg.exe", "query", `HKLM\SOFTWARE\Microsoft\Cryptography`, "/v", "MachineGuid")
	hidden(cmd)
	out, err := cmd.Output()
	if err != nil {
		return ""
	}
	for _, ln := range strings.Split(string(out), "\n") {
		f := strings.Fields(ln)
		if len(f) >= 3 && strings.EqualFold(f[0], "MachineGuid") {
			return f[len(f)-1]
		}
	}
	return ""
}

// testPubKey is only for Linux test builds: Windows always uses the real STUDIO X key.
func testPubKey() string { return "" }

// testGumroadURL / testGumroadProduct are only for Linux test builds.
func testGumroadURL() string                 { return "" }
func testGumroadProduct(which string) string { return "" }

func testGumroadFast() bool { return false }
