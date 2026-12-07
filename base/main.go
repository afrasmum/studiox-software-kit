// STUDIO X OBM — desktop launcher, data storage, backups, PDF export and installer.
package main

import (
	"archive/zip"
	"bytes"
	"compress/gzip"
	"context"
	"crypto/ed25519"
	"crypto/rand"
	"crypto/sha256"
	"embed"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"mime"
	"net"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"os/signal"
	"path"
	"path/filepath"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"sync"
	"syscall"
	"time"

	"studioxobm/lic"
)

//go:embed web
var webFS embed.FS

const (
	AppName          = "STUDIO X OBM"
	Version          = "1.0.0"
	ExeName          = "StudioXOBM.exe"
	BackupFolderName = "STUDIO X OBM Backups"
)

type Config struct {
	AutoDir     string `json:"autoDir"`
	DriveDir    string `json:"driveDir"`
	LastAuto    string `json:"lastAuto"`
	LastDrive   string `json:"lastDrive"`
	LastCopy    string `json:"lastCopy"`
	SilentPrint bool   `json:"silentPrint"`
	ActivatedAt string `json:"activatedAt,omitempty"`
	LicenceKey  string `json:"licenceKey,omitempty"`

	// licences bought on Gumroad (see gumroad.go)
	Gumroad   *GumroadLic `json:"gumroad,omitempty"`
	GumroadUp *GumroadLic `json:"gumroadUpgrade,omitempty"`

	// multi-computer, main computer
	Share      bool       `json:"share,omitempty"`      // tills may connect
	UpgradeKey string     `json:"upgradeKey,omitempty"` // Store edition: multi-computer key
	ShopID     string     `json:"shopId,omitempty"`     // identifies this main computer on the network
	Tills      []TillInfo `json:"tills,omitempty"`

	// multi-computer, till
	Mode      string `json:"mode,omitempty"` // "till" when connected to a main computer
	MainAddr  string `json:"mainAddr,omitempty"`
	MainID    string `json:"mainId,omitempty"`
	MainName  string `json:"mainName,omitempty"`
	ShopName  string `json:"shopName,omitempty"`
	TillToken string `json:"tillToken,omitempty"`
	Station   int    `json:"station,omitempty"`
}

/* ---------------- licence ---------------- */

// Public half of the STUDIO X licence signing key. Keys are made with the separate
// Licence Generator, which holds the private half.
// supportEmail is shown in messages (the screens use DEV.email in web/js/about.js).
const supportEmail = "studioxpos@gmail.com"

const licPubHex = "6c128395b5aa03b579c8d4bd9778b8422fbd2d133c41383d7d5f78aad1211a4a"

var (
	licMu  sync.Mutex
	licInf *lic.Info
	compID string
)

func hostName() string { h, _ := os.Hostname(); return h }
func computerID() string {
	licMu.Lock()
	defer licMu.Unlock()
	if compID == "" {
		m := machineID()
		if m == "" {
			m = "host:" + hostName()
		}
		compID = lic.ComputerID(m)
	}
	return compID
}
func licPub() ed25519.PublicKey {
	h := licPubHex
	if t := testPubKey(); t != "" { // only in test builds for Linux, never on Windows
		h = t
	}
	b, _ := hex.DecodeString(h)
	return ed25519.PublicKey(b)
}

// checkLicence verifies the saved key against this computer (called at start-up).
func checkLicence() {
	cfgMu.Lock()
	k := cfg.LicenceKey
	cfgMu.Unlock()
	id := computerID()
	licMu.Lock()
	defer licMu.Unlock()
	licInf = nil
	if k != "" {
		if inf, err := lic.Verify(licPub(), id, k); err == nil {
			licInf = &inf
		}
	}
}
func isActivated() bool {
	if StoreEdition || isTill() { // a till is covered by the main computer's licence
		return true
	}
	licMu.Lock()
	ok := licInf != nil
	licMu.Unlock()
	return ok || gumroadActive()
}
func licenceInfo() *lic.Info {
	licMu.Lock()
	defer licMu.Unlock()
	return licInf
}

var (
	dataDir  string
	fileMu   sync.Mutex
	cfgMu    sync.Mutex
	cfg      Config
	token    string
	pingMu   sync.Mutex
	lastPing time.Time
	quitCh   = make(chan struct{}, 1)
	pdfMu    sync.Mutex

	errNeedFolder = errors.New("need folder")
	dataLoadErr   error
	imgNameRe     = regexp.MustCompile(`^[a-f0-9]{8,64}\.(jpg|png)$`)
)

func main() {
	args := os.Args[1:]
	if StoreEdition {
		runApp() // the Microsoft Store installs, updates and removes the app
		return
	}
	if hasArg(args, "--uninstall") {
		uninstall()
		return
	}
	if !isInstalledCopy() && !hasArg(args, "--portable") {
		runInstaller()
		return
	}
	runApp()
}

func hasArg(a []string, s string) bool {
	for _, x := range a {
		if strings.EqualFold(x, s) {
			return true
		}
	}
	return false
}

// Port is the app's local web server port (SXOBM_PORT changes it, for testing only).
var Port = envInt("SXOBM_PORT", 47242)

func envInt(name string, def int) int {
	if v, err := strconv.Atoi(os.Getenv(name)); err == nil && v > 0 {
		return v
	}
	return def
}

func addr() string   { return fmt.Sprintf("127.0.0.1:%d", Port) }
func appURL() string { return "http://" + addr() + "/" }

/* ---------------- paths & config ---------------- */

func initPaths() {
	base, err := os.UserConfigDir()
	if err != nil {
		base, _ = os.UserHomeDir()
	}
	dataDir = filepath.Join(base, AppName)
	if v := os.Getenv("SXOBM_DATA_DIR"); v != "" {
		dataDir = v
	}
	os.MkdirAll(filepath.Join(dataDir, "images"), 0755)
}
func dataFile() string { return filepath.Join(dataDir, "data.json") }
func cfgFile() string  { return filepath.Join(dataDir, "config.json") }
func keyFile() string  { return filepath.Join(dataDir, "instance.key") }
func imgDir() string   { return filepath.Join(dataDir, "images") }
func nowStr() string   { return time.Now().Format(time.RFC3339) }

func loadConfig() {
	cfgMu.Lock()
	defer cfgMu.Unlock()
	if b, err := os.ReadFile(cfgFile()); err == nil {
		json.Unmarshal(b, &cfg)
	}
	if cfg.AutoDir == "" {
		cfg.AutoDir = filepath.Join(documentsDir(), BackupFolderName)
	}
	if cfg.DriveDir == "" {
		if d := detectDrive(); d != "" {
			cfg.DriveDir = filepath.Join(d, BackupFolderName)
		}
	}
	saveConfigLocked()
}

func saveConfigLocked() {
	b, _ := json.MarshalIndent(cfg, "", "  ")
	writeAtomic(cfgFile(), b, false)
}

func withBackupFolder(p string) string {
	if strings.EqualFold(filepath.Base(p), BackupFolderName) {
		return p
	}
	return filepath.Join(p, BackupFolderName)
}

/* ---------------- file helpers ---------------- */

func copyFile(src, dst string) error {
	b, err := os.ReadFile(src)
	if err != nil {
		return err
	}
	return os.WriteFile(dst, b, 0644)
}

// writeAtomic writes to a temp file first, so a power cut never leaves a half-written file.
func writeAtomic(p string, b []byte, keepBak bool) error {
	tmp := p + ".tmp"
	f, err := os.Create(tmp)
	if err != nil {
		return err
	}
	if _, err = f.Write(b); err != nil {
		f.Close()
		return err
	}
	f.Sync()
	f.Close()
	if keepBak {
		if _, err := os.Stat(p); err == nil {
			copyFile(p, p+".bak")
		}
	}
	return os.Rename(tmp, p)
}

// readData returns the whole shop data in the data.json format (nil when there is none).
func readData() []byte { return store.Bytes() }

// writeData replaces the whole shop data (used by restore).
func writeData(b []byte) error { return store.ReplaceAll(b) }

/* ---------------- images ---------------- */

func listImages() []string {
	ents, _ := os.ReadDir(imgDir())
	var out []string
	for _, e := range ents {
		if !e.IsDir() && imgNameRe.MatchString(e.Name()) {
			out = append(out, e.Name())
		}
	}
	return out
}

// syncImages copies any image that is missing from dst (images never change once saved).
func syncImages(dst string) {
	imgs := listImages()
	if len(imgs) == 0 {
		return
	}
	os.MkdirAll(dst, 0755)
	for _, n := range imgs {
		t := filepath.Join(dst, n)
		if _, err := os.Stat(t); err == nil {
			continue
		}
		copyFile(filepath.Join(imgDir(), n), t)
	}
}

func importImagesFrom(src string) int {
	ents, err := os.ReadDir(src)
	if err != nil {
		return 0
	}
	n := 0
	for _, e := range ents {
		if e.IsDir() || !imgNameRe.MatchString(e.Name()) {
			continue
		}
		t := filepath.Join(imgDir(), e.Name())
		if _, err := os.Stat(t); err == nil {
			continue
		}
		if copyFile(filepath.Join(src, e.Name()), t) == nil {
			n++
		}
	}
	return n
}

/* ---------------- backups ---------------- */

func backupBytes() []byte {
	d := readData()
	if d == nil {
		return nil
	}
	var buf bytes.Buffer
	buf.WriteString(`{"app":"studiox-obm","version":2,"savedAt":"` + time.Now().UTC().Format(time.RFC3339) + `","data":`)
	buf.Write(d)
	buf.WriteString("}")
	return buf.Bytes()
}

func stamp() string { return time.Now().Format("2006-01-02_15-04") }

func writeBackupFile(dir, name string, b []byte) (string, error) {
	if err := os.MkdirAll(dir, 0755); err != nil {
		return "", err
	}
	p := filepath.Join(dir, name)
	if strings.HasSuffix(name, ".gz") {
		var z bytes.Buffer
		w, _ := gzip.NewWriterLevel(&z, gzip.BestSpeed)
		w.Write(b)
		w.Close()
		b = z.Bytes()
	}
	return p, writeAtomic(p, b, false)
}

// lastBackupHash avoids writing an hourly backup when nothing changed since the last one.
var lastBackupHash [32]byte

func prune(dir string, keep int) {
	ents, err := os.ReadDir(dir)
	if err != nil {
		return
	}
	var names []string
	for _, e := range ents {
		n := e.Name()
		if !e.IsDir() && strings.HasPrefix(n, "StudioXOBM_") && (strings.HasSuffix(n, ".json") || strings.HasSuffix(n, ".zip") || strings.HasSuffix(n, ".gz")) {
			names = append(names, n)
		}
	}
	sort.Strings(names)
	for len(names) > keep {
		os.Remove(filepath.Join(dir, names[0]))
		names = names[1:]
	}
}

// latestBackup finds the newest automatic backup file (Hourly or Daily).
func latestBackup() (string, time.Time) {
	cfgMu.Lock()
	dirs := []string{cfg.AutoDir, filepath.Join(documentsDir(), BackupFolderName)}
	cfgMu.Unlock()
	best, bt := "", time.Time{}
	for _, d := range dirs {
		for _, sub := range []string{"Hourly", "Daily"} {
			ents, _ := os.ReadDir(filepath.Join(d, sub))
			for _, e := range ents {
				n := e.Name()
				if e.IsDir() || !strings.HasPrefix(n, "StudioXOBM_") || !(strings.HasSuffix(n, ".gz") || strings.HasSuffix(n, ".json")) {
					continue
				}
				if fi, err := e.Info(); err == nil && fi.ModTime().After(bt) {
					best, bt = filepath.Join(d, sub, n), fi.ModTime()
				}
			}
		}
	}
	return best, bt
}

func doAutoBackup(force ...bool) (string, error) {
	b := backupBytes()
	if b == nil {
		return "", errors.New("There is no data to back up yet")
	}
	cfgMu.Lock()
	dir := cfg.AutoDir
	cfgMu.Unlock()
	// Backups are gzip-compressed (about 10 times smaller) and skipped when nothing changed.
	h := sha256.Sum256(b[bytes.Index(b, []byte(`"data":`)):])
	p := ""
	if h != lastBackupHash || len(force) > 0 {
		var err error
		p, err = writeBackupFile(filepath.Join(dir, "Hourly"), "StudioXOBM_"+stamp()+".json.gz", b)
		if err != nil {
			return "", fmt.Errorf("Could not save backup: %v", err)
		}
		writeBackupFile(filepath.Join(dir, "Daily"), "StudioXOBM_"+time.Now().Format("2006-01-02")+".json.gz", b)
		lastBackupHash = h
	}
	syncImages(filepath.Join(dir, "Images"))
	prune(filepath.Join(dir, "Hourly"), 168) // 7 days of hourly backups
	prune(filepath.Join(dir, "Daily"), 120)  // ~4 months of daily backups
	cfgMu.Lock()
	cfg.LastAuto = nowStr()
	saveConfigLocked()
	cfgMu.Unlock()
	return p, nil
}

func autoBackupIfDue() {
	if isTill() { // backups are made on the main computer
		return
	}
	cfgMu.Lock()
	la := cfg.LastAuto
	cfgMu.Unlock()
	t, err := time.Parse(time.RFC3339, la)
	if err != nil || time.Since(t) >= time.Hour {
		doAutoBackup()
	}
}

func backupLoop() {
	for {
		time.Sleep(time.Minute)
		autoBackupIfDue()
		if store.needsCompact() {
			store.Compact()
		}
	}
}

func doDriveBackup() (string, error) {
	cfgMu.Lock()
	dir := cfg.DriveDir
	cfgMu.Unlock()
	if dir == "" {
		if d := detectDrive(); d != "" {
			dir = filepath.Join(d, BackupFolderName)
			cfgMu.Lock()
			cfg.DriveDir = dir
			saveConfigLocked()
			cfgMu.Unlock()
		}
	}
	if dir == "" {
		return "", errNeedFolder
	}
	if _, err := os.Stat(filepath.Dir(dir)); err != nil {
		return "", fmt.Errorf("Google Drive folder is not available (%s). Is Google Drive for desktop running?", filepath.Dir(dir))
	}
	b := backupBytes()
	if b == nil {
		return "", errors.New("There is no data to back up yet")
	}
	p, err := writeBackupFile(dir, "StudioXOBM_"+stamp()+".json.gz", b)
	if err != nil {
		return "", fmt.Errorf("Could not save to Google Drive: %v", err)
	}
	syncImages(filepath.Join(dir, "Images"))
	prune(dir, 60)
	cfgMu.Lock()
	cfg.LastDrive = nowStr()
	saveConfigLocked()
	cfgMu.Unlock()
	return p, nil
}

// zipBackup makes one file containing the data and every product image (for USB drives).
func zipBackup() ([]byte, error) {
	b := backupBytes()
	if b == nil {
		return nil, errors.New("There is no data to back up yet")
	}
	var buf bytes.Buffer
	zw := zip.NewWriter(&buf)
	w, err := zw.Create("data.json")
	if err != nil {
		return nil, err
	}
	w.Write(b)
	for _, n := range listImages() {
		ib, err := os.ReadFile(filepath.Join(imgDir(), n))
		if err != nil {
			continue
		}
		hw, err := zw.CreateHeader(&zip.FileHeader{Name: "images/" + n, Method: zip.Store})
		if err != nil {
			continue
		}
		hw.Write(ib)
	}
	if err := zw.Close(); err != nil {
		return nil, err
	}
	return buf.Bytes(), nil
}

// extractData accepts the backup wrapper {"app":"studiox-obm","data":{...}} or a raw data object.
func extractData(b []byte) ([]byte, string, error) {
	var w struct {
		App     string          `json:"app"`
		SavedAt string          `json:"savedAt"`
		Data    json.RawMessage `json:"data"`
	}
	if err := json.Unmarshal(b, &w); err != nil {
		return nil, "", errors.New("This is not a valid STUDIO X OBM backup file")
	}
	if w.App == "studiox-obm" && len(w.Data) > 0 {
		return w.Data, w.SavedAt, nil
	}
	var probe map[string]json.RawMessage
	json.Unmarshal(b, &probe)
	if _, ok := probe["products"]; ok || probe["users"] != nil || probe["settings"] != nil {
		return b, "", nil
	}
	return nil, "", errors.New("This is not a valid STUDIO X OBM backup file")
}

func restoreFrom(p string) (string, int, error) {
	raw, err := os.ReadFile(p)
	if err != nil {
		return "", 0, err
	}
	var data []byte
	var savedAt string
	imgs := 0
	if strings.HasSuffix(strings.ToLower(p), ".zip") {
		zr, err := zip.NewReader(bytes.NewReader(raw), int64(len(raw)))
		if err != nil {
			return "", 0, errors.New("This zip file could not be opened")
		}
		for _, f := range zr.File {
			rc, err := f.Open()
			if err != nil {
				continue
			}
			fb, _ := io.ReadAll(io.LimitReader(rc, 800<<20))
			rc.Close()
			name := path.Base(f.Name)
			if f.Name == "data.json" {
				data, savedAt, err = extractData(fb)
				if err != nil {
					return "", 0, err
				}
			} else if strings.HasPrefix(f.Name, "images/") && imgNameRe.MatchString(name) {
				if os.WriteFile(filepath.Join(imgDir(), name), fb, 0644) == nil {
					imgs++
				}
			}
		}
		if data == nil {
			return "", 0, errors.New("This zip file is not a STUDIO X OBM backup")
		}
	} else {
		if strings.HasSuffix(strings.ToLower(p), ".gz") {
			zr, err := gzip.NewReader(bytes.NewReader(raw))
			if err != nil {
				return "", 0, errors.New("This backup file is damaged")
			}
			raw, err = io.ReadAll(io.LimitReader(zr, 2<<30))
			if err != nil {
				return "", 0, errors.New("This backup file is damaged")
			}
		}
		data, savedAt, err = extractData(raw)
		if err != nil {
			return "", 0, err
		}
		// Hourly/Daily backups keep images in a sibling "Images" folder.
		dir := filepath.Dir(p)
		for _, c := range []string{filepath.Join(dir, "Images"), filepath.Join(filepath.Dir(dir), "Images")} {
			imgs += importImagesFrom(c)
		}
	}
	if !json.Valid(data) {
		return "", 0, errors.New("The backup file is damaged")
	}
	if err := writeData(data); err != nil {
		return "", 0, err
	}
	return savedAt, imgs, nil
}

/* ---------------- PDF export ---------------- */

func makePDF(html []byte) ([]byte, error) {
	pdfMu.Lock()
	defer pdfMu.Unlock()
	br := findBrowser()
	if br == "" {
		return nil, errors.New("Microsoft Edge or Google Chrome is needed to make PDF files")
	}
	tmp, err := os.MkdirTemp("", "sxpos-pdf-")
	if err != nil {
		return nil, err
	}
	defer os.RemoveAll(tmp)
	in := filepath.Join(tmp, "report.html")
	out := filepath.Join(tmp, "report.pdf")
	if err := os.WriteFile(in, html, 0644); err != nil {
		return nil, err
	}
	ctx, cancel := context.WithTimeout(context.Background(), 90*time.Second)
	defer cancel()
	u := url.URL{Scheme: "file", Path: filepath.ToSlash(in)}
	if !strings.HasPrefix(u.Path, "/") {
		u.Path = "/" + u.Path
	}
	args := append([]string{"--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
		"--no-pdf-header-footer", "--print-to-pdf-no-header", "--user-data-dir=" + filepath.Join(tmp, "profile"),
		"--print-to-pdf=" + out}, headlessExtraArgs()...)
	args = append(args, u.String())
	cmd := exec.CommandContext(ctx, br, args...)
	hideCmd(cmd)
	cmd.Run()
	b, err := os.ReadFile(out)
	if err != nil || len(b) < 100 {
		return nil, errors.New("The PDF could not be created")
	}
	return b, nil
}

/* ---------------- app server ---------------- */

func runApp() {
	initPaths()
	ln, err := net.Listen("tcp", addr())
	if err != nil {
		// Already running: just open another window onto it.
		openWindow(appURL(), false)
		return
	}
	loadConfig()
	checkLicence()
	checkUpgrade()
	tb := make([]byte, 16)
	rand.Read(tb)
	token = hex.EncodeToString(tb)
	os.WriteFile(keyFile(), []byte(token), 0600)
	if err := store.Load(); err != nil {
		dataLoadErr = err
	}
	go autoBackupIfDue() // in the background, so the window opens straight away

	srv := &http.Server{Handler: routes()}
	go srv.Serve(ln)
	go backupLoop()
	go outboxLoop()
	go gumroadLoop()
	syncLANState()
	go func() { // Ctrl+C / termination: close cleanly like a closed window
		sig := make(chan os.Signal, 1)
		signal.Notify(sig, os.Interrupt, syscall.SIGTERM)
		<-sig
		select {
		case quitCh <- struct{}{}:
		default:
		}
	}()
	cfgMu.Lock()
	silent := cfg.SilentPrint
	cfgMu.Unlock()
	openWindow(appURL(), silent)
	waitForExit()
	stopLAN()
	if !isTill() {
		doAutoBackup()
	}
	store.Compact()
	store.Close()
	os.Remove(keyFile())
	srv.Close()
}

// The window pings every 15s. When the window is closed the pings stop and the app exits.
func waitForExit() {
	start := time.Now()
	prev := time.Now().Round(0) // wall clock, so a sleeping computer is noticed
	for {
		select {
		case <-quitCh:
			return
		case <-time.After(5 * time.Second):
		}
		if now := time.Now().Round(0); now.Sub(prev) > 30*time.Second {
			// The computer was asleep: give the window time to reconnect.
			pingMu.Lock()
			lastPing = time.Now()
			pingMu.Unlock()
		}
		prev = time.Now().Round(0)
		pingMu.Lock()
		lp := lastPing
		pingMu.Unlock()
		if lp.IsZero() {
			if time.Since(start) > 3*time.Minute {
				return
			}
			continue
		}
		if time.Since(lp) > 3*time.Minute {
			return
		}
	}
}

type handlerFn func(r *http.Request) (any, error)

// rawJSON is an answer that is already JSON text.
type rawJSON []byte

type printerInfo struct {
	Name      string `json:"name"`
	IsDefault bool   `json:"isDefault"`
}

// API calls that work before the program is activated (only what the activation and About screens need).
var openBeforeActivation = map[string]bool{"/api/ping": true, "/api/activate": true, "/api/backup/info": true, "/api/shutdown": true,
	"/api/lan/discover": true, "/api/lan/pair": true}

// API calls a till answers itself; the other data calls are passed to the main computer
// and backups are made on the main computer only.
var tillBlocked = map[string]bool{"/api/data": true, "/api/backup/now": true, "/api/backup/drive": true, "/api/backup/choose-drive": true,
	"/api/backup/choose-auto": true, "/api/backup/copy": true, "/api/backup/restore": true, "/api/backup/restore-latest": true,
	"/api/lan/share": true, "/api/lan/pin": true, "/api/lan/remove": true}

func routes() http.Handler {
	mux := http.NewServeMux()
	sub, _ := fs.Sub(webFS, "web")

	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		p := strings.TrimPrefix(path.Clean(r.URL.Path), "/")
		if p == "" || p == "index.html" {
			page, _ := fs.ReadFile(sub, "index.html")
			boot := fmt.Sprintf(`window.POS_TOKEN=%q;window.POS_VERSION=%q;window.POS_APP=%q;`, token, Version, AppName)
			page = bytes.Replace(page, []byte("/*__POS_BOOT__*/"), []byte(boot), 1)
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			w.Header().Set("Cache-Control", "no-store")
			w.Write(page)
			return
		}
		if p == "favicon.ico" {
			p = "icon.ico"
		}
		b, err := fs.ReadFile(sub, p)
		if err != nil {
			http.NotFound(w, r)
			return
		}
		ct := mime.TypeByExtension(path.Ext(p))
		if ct == "" {
			ct = "application/octet-stream"
		}
		w.Header().Set("Content-Type", ct)
		w.Header().Set("Cache-Control", "no-store")
		w.Write(b)
	})
	mux.HandleFunc("/img/", func(w http.ResponseWriter, r *http.Request) {
		n := path.Base(r.URL.Path)
		if !imgNameRe.MatchString(n) {
			http.NotFound(w, r)
			return
		}
		var b []byte
		var err error
		if isTill() {
			b, err = tillImage(n)
		} else {
			b, err = os.ReadFile(filepath.Join(imgDir(), n))
		}
		if err != nil {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Content-Type", mime.TypeByExtension(path.Ext(n)))
		w.Header().Set("Cache-Control", "max-age=31536000, immutable")
		w.Write(b)
	})

	api := func(p string, h handlerFn) {
		mux.HandleFunc(p, func(w http.ResponseWriter, r *http.Request) {
			if token == "" || r.Header.Get("X-Token") != token {
				http.Error(w, "forbidden", http.StatusForbidden)
				return
			}
			if tillBlocked[p] && isTill() {
				w.Header().Set("Content-Type", "application/json")
				w.WriteHeader(http.StatusForbidden)
				json.NewEncoder(w).Encode(map[string]string{"error": "This is an extra computer. Backups and these settings are on the main computer."})
				return
			}
			if !openBeforeActivation[p] && !isActivated() {
				w.Header().Set("Content-Type", "application/json")
				w.WriteHeader(http.StatusForbidden)
				json.NewEncoder(w).Encode(map[string]string{"error": "STUDIO X OBM is not activated"})
				return
			}
			res, err := h(r)
			w.Header().Set("Content-Type", "application/json")
			w.Header().Set("Cache-Control", "no-store")
			if err != nil {
				w.WriteHeader(http.StatusInternalServerError)
				json.NewEncoder(w).Encode(map[string]string{"error": err.Error()})
				return
			}
			if raw, ok := res.(rawJSON); ok { // big answers (the shop data) are sent as they are
				w.Write(raw)
				return
			}
			json.NewEncoder(w).Encode(res)
		})
	}
	api("/api/activate", func(r *http.Request) (any, error) {
		var req struct {
			Key string `json:"key"`
		}
		json.NewDecoder(io.LimitReader(r.Body, 4096)).Decode(&req)
		if strings.TrimSpace(req.Key) == "" {
			return nil, errors.New("Please paste your licence key")
		}
		if isGumroadKey(req.Key) { // bought on Gumroad: checked online once
			g, err := gumroadActivate(req.Key, false)
			if err != nil {
				return nil, err
			}
			return map[string]any{"ok": true, "activatedAt": g.Activated, "gumroad": gumroadInfo()}, nil
		}
		inf, err := lic.Verify(licPub(), computerID(), req.Key)
		if err != nil {
			time.Sleep(700 * time.Millisecond) // slow down guessing
			return nil, err
		}
		cfgMu.Lock()
		cfg.LicenceKey = strings.TrimSpace(req.Key)
		cfg.ActivatedAt = nowStr()
		saveConfigLocked()
		at := cfg.ActivatedAt
		cfgMu.Unlock()
		licMu.Lock()
		licInf = &inf
		licMu.Unlock()
		if inf.Tills > 0 { // a multi-computer key: offer sharing straight away
			cfgMu.Lock()
			cfg.Share = true
			saveConfigLocked()
			cfgMu.Unlock()
			syncLANState()
		}
		return map[string]any{"ok": true, "activatedAt": at, "licence": inf}, nil
	})
	setLast := func(field *string) {
		cfgMu.Lock()
		*field = nowStr()
		saveConfigLocked()
		cfgMu.Unlock()
	}

	api("/api/ping", func(r *http.Request) (any, error) {
		pingMu.Lock()
		lastPing = time.Now()
		pingMu.Unlock()
		return map[string]bool{"ok": true}, nil
	})
	api("/api/data", func(r *http.Request) (any, error) {
		if r.Method == http.MethodPost { // replace everything (kept for compatibility)
			b, err := io.ReadAll(io.LimitReader(r.Body, 1<<30))
			if err != nil {
				return nil, err
			}
			if !json.Valid(b) {
				return nil, errors.New("invalid data")
			}
			if err := writeData(b); err != nil {
				return nil, fmt.Errorf("Could not save data: %v", err)
			}
			return map[string]bool{"ok": true}, nil
		}
		d := readData()
		if d == nil {
			return nil, nil
		}
		return rawJSON(d), nil
	})
	// /api/load: everything a window needs when it opens.
	api("/api/load", func(r *http.Request) (any, error) {
		if isTill() {
			outboxMu.Lock() // waiting changes go first, so the data loaded includes them
			_, ferr := flushOutboxLocked()
			outboxMu.Unlock()
			if ferr != nil {
				return nil, ferr
			}
			b, _, err := mainJSON(lanClient, "GET", "/lan/load", nil)
			if err != nil {
				return nil, err
			}
			return rawJSON(b), nil
		}
		if !store.isLoaded() {
			if dataLoadErr != nil {
				return nil, fmt.Errorf("Your business data file could not be read (%v). Please restore a backup in Settings → Backup & restore.", dataLoadErr)
			}
			return nil, errNotLoaded
		}
		return rawJSON(store.LoadPayload()), nil
	})
	// /api/sync: save the records that changed and get changes made elsewhere.
	api("/api/sync", func(r *http.Request) (any, error) {
		if isTill() {
			b, err := io.ReadAll(io.LimitReader(r.Body, 1<<30))
			if err != nil {
				return nil, err
			}
			return tillSync(b)
		}
		var req SyncReq
		if err := json.NewDecoder(io.LimitReader(r.Body, 1<<30)).Decode(&req); err != nil {
			return nil, fmt.Errorf("Could not save data: %v", err)
		}
		return store.Sync(req)
	})
	// /api/sync/wait: answers as soon as something changes (or after 25 seconds).
	api("/api/sync/wait", func(r *http.Request) (any, error) {
		if isTill() {
			b, _, err := mainJSON(waitClient, "GET", "/lan/sync/wait?"+r.URL.RawQuery, nil)
			if err != nil {
				time.Sleep(2 * time.Second)
				return nil, err
			}
			var m map[string]any
			json.Unmarshal(b, &m)
			if m == nil {
				m = map[string]any{}
			}
			m["queued"] = outboxCount()
			return m, nil
		}
		since, _ := strconv.ParseUint(r.URL.Query().Get("since"), 10, 64)
		e, q := store.Wait(r.URL.Query().Get("epoch"), since, 25*time.Second)
		return map[string]any{"epoch": e, "seq": q}, nil
	})
	api("/api/image", func(r *http.Request) (any, error) {
		b, err := io.ReadAll(io.LimitReader(r.Body, 8<<20))
		if err != nil {
			return nil, err
		}
		if isTill() { // pictures are kept on the main computer
			out, _, err := mainJSON(lanClient, "POST", "/lan/image", b)
			if err != nil {
				return nil, err
			}
			var res map[string]string
			json.Unmarshal(out, &res)
			if n := res["id"]; imgNameRe.MatchString(n) {
				os.WriteFile(filepath.Join(imgDir(), n), b, 0644)
			}
			return res, nil
		}
		name, err := saveImage(b)
		if err != nil {
			return nil, err
		}
		return map[string]string{"id": name}, nil
	})
	api("/api/pdf", func(r *http.Request) (any, error) {
		var req struct {
			HTML     string `json:"html"`
			Filename string `json:"filename"`
		}
		if err := json.NewDecoder(io.LimitReader(r.Body, 200<<20)).Decode(&req); err != nil {
			return nil, err
		}
		pdf, err := makePDF([]byte(req.HTML))
		if err != nil {
			return nil, err
		}
		name := strings.Map(func(c rune) rune {
			if strings.ContainsRune(`\/:*?"<>|`, c) {
				return '-'
			}
			return c
		}, req.Filename)
		if !strings.HasSuffix(strings.ToLower(name), ".pdf") {
			name += ".pdf"
		}
		p, ok := pickSaveFile(name, "PDF file (*.pdf)|*.pdf", "Save PDF report")
		if !ok {
			return map[string]bool{"cancelled": true}, nil
		}
		if !strings.HasSuffix(strings.ToLower(p), ".pdf") {
			p += ".pdf"
		}
		if err := os.WriteFile(p, pdf, 0644); err != nil {
			return nil, fmt.Errorf("Could not save PDF: %v", err)
		}
		openFile(p)
		return map[string]string{"path": p}, nil
	})
	api("/api/backup/info", func(r *http.Request) (any, error) {
		inf := licenceInfo()
		cid := computerID()
		tills := allowedTills()
		till := isTill()
		queued := 0
		if till {
			queued = outboxCount()
		}
		mainOKMu.Lock()
		mok := mainOK
		mainOKMu.Unlock()
		cfgMu.Lock()
		defer cfgMu.Unlock()
		mode, st := "", 1
		if till {
			mode, st = "till", cfg.Station
		} else if cfg.Share && tills > 0 {
			mode = "main"
		}
		return map[string]any{
			"appName": AppName, "computerId": cid, "licence": inf,
			"autoDir": cfg.AutoDir, "driveDir": cfg.DriveDir, "lastAuto": cfg.LastAuto,
			"lastDrive": cfg.LastDrive, "lastCopy": cfg.LastCopy, "dataDir": dataDir, "version": Version,
			"silentPrint": cfg.SilentPrint, "images": len(listImages()),
			"activated": StoreEdition || inf != nil || till || gumroadValid(cfg.Gumroad), "gumroad": gumroadInfoLocked(), "edition": map[bool]string{true: "store", false: "direct"}[StoreEdition], "activatedAt": cfg.ActivatedAt, "computer": hostName(),
			"mode": mode, "station": st, "tillsAllowed": tills, "queued": queued, "mainOK": mok,
			"mainName": cfg.MainName, "mainAddr": cfg.MainAddr, "tillShop": cfg.ShopName, "upgradeKey": cfg.UpgradeKey != "",
		}, nil
	})
	api("/api/config", func(r *http.Request) (any, error) {
		var req struct {
			SilentPrint *bool `json:"silentPrint"`
		}
		json.NewDecoder(r.Body).Decode(&req)
		cfgMu.Lock()
		defer cfgMu.Unlock()
		if req.SilentPrint != nil {
			cfg.SilentPrint = *req.SilentPrint
		}
		saveConfigLocked()
		return map[string]bool{"ok": true}, nil
	})
	api("/api/backup/now", func(r *http.Request) (any, error) {
		p, err := doAutoBackup(true)
		return map[string]string{"path": p}, err
	})
	api("/api/backup/drive", func(r *http.Request) (any, error) {
		p, err := doDriveBackup()
		if err == errNeedFolder {
			return map[string]bool{"needFolder": true}, nil
		}
		return map[string]string{"path": p}, err
	})
	api("/api/backup/choose-drive", func(r *http.Request) (any, error) {
		p, ok := pickFolder(`Choose your Google Drive folder (usually "My Drive" on drive G:)`)
		if !ok {
			return map[string]bool{"cancelled": true}, nil
		}
		cfgMu.Lock()
		cfg.DriveDir = withBackupFolder(p)
		saveConfigLocked()
		cfgMu.Unlock()
		return map[string]string{"dir": cfg.DriveDir}, nil
	})
	api("/api/backup/choose-auto", func(r *http.Request) (any, error) {
		p, ok := pickFolder("Choose where automatic backups should be saved")
		if !ok {
			return map[string]bool{"cancelled": true}, nil
		}
		cfgMu.Lock()
		cfg.AutoDir = withBackupFolder(p)
		saveConfigLocked()
		cfgMu.Unlock()
		_, err := doAutoBackup(true)
		return map[string]string{"dir": cfg.AutoDir}, err
	})
	api("/api/backup/copy", func(r *http.Request) (any, error) {
		b, err := zipBackup()
		if err != nil {
			return nil, err
		}
		p, ok := pickSaveFile("StudioXOBM_backup_"+stamp()+".zip", "Backup file (*.zip)|*.zip", "Save STUDIO X OBM backup")
		if !ok {
			return map[string]bool{"cancelled": true}, nil
		}
		if !strings.HasSuffix(strings.ToLower(p), ".zip") {
			p += ".zip"
		}
		if err := writeAtomic(p, b, false); err != nil {
			return nil, fmt.Errorf("Could not save backup: %v", err)
		}
		setLast(&cfg.LastCopy)
		return map[string]string{"path": p}, nil
	})
	api("/api/backup/restore", func(r *http.Request) (any, error) {
		p, ok := pickOpenFile("Choose a STUDIO X OBM backup file", "Backup files (*.zip;*.json;*.gz)|*.zip;*.json;*.gz")
		if !ok {
			return map[string]bool{"cancelled": true}, nil
		}
		doAutoBackup() // safety copy of the current data before replacing it
		savedAt, imgs, err := restoreFrom(p)
		if err != nil {
			return nil, err
		}
		return map[string]any{"ok": true, "savedAt": savedAt, "images": imgs, "file": filepath.Base(p)}, nil
	})
	// After a reinstall (or a new computer) the data folder is empty, but the automatic
	// backups in Documents are still there: offer to bring the newest one back.
	api("/api/backup/latest", func(r *http.Request) (any, error) {
		p, t := latestBackup()
		if p == "" {
			return map[string]any{"found": false}, nil
		}
		return map[string]any{"found": true, "file": filepath.Base(p), "at": t.Format("2006-01-02T15:04:05")}, nil
	})
	api("/api/backup/restore-latest", func(r *http.Request) (any, error) {
		if store.HasUsers() {
			return nil, errors.New("This computer already has business data. Use Settings → Backup & restore instead.")
		}
		p, _ := latestBackup()
		if p == "" {
			return nil, errors.New("No backup was found")
		}
		savedAt, imgs, err := restoreFrom(p)
		if err != nil {
			return nil, err
		}
		return map[string]any{"ok": true, "savedAt": savedAt, "images": imgs, "file": filepath.Base(p)}, nil
	})
	api("/api/update", func(r *http.Request) (any, error) {
		if StoreEdition {
			return nil, errors.New("Updates come automatically from the Microsoft Store")
		}
		p, ok := pickOpenFile("Choose the new STUDIO X OBM Setup file", "Setup file (*.exe)|*.exe")
		if !ok {
			return map[string]bool{"cancelled": true}, nil
		}
		b, err := os.ReadFile(p)
		if err != nil {
			return nil, fmt.Errorf("Could not read the file: %v", err)
		}
		if len(b) < 1<<20 || !bytes.HasPrefix(b, []byte("MZ")) || !bytes.Contains(b, []byte("STUDIO X OBM Setup")) {
			return nil, errors.New("This is not a STUDIO X OBM Setup file")
		}
		doAutoBackup() // safety copy before updating
		tmp, err := os.MkdirTemp("", "sxpos-update-")
		if err != nil {
			return nil, err
		}
		t := filepath.Join(tmp, "StudioXOBM-Setup.exe")
		if err := os.WriteFile(t, b, 0755); err != nil {
			return nil, err
		}
		startDetached(t)
		return map[string]bool{"ok": true}, nil
	})
	/* ---- spreadsheets (import orders, courier sheets; export lists and reports) ---- */
	api("/api/sheet/parse", func(r *http.Request) (any, error) {
		b, err := io.ReadAll(io.LimitReader(r.Body, 120<<20))
		if err != nil {
			return nil, err
		}
		sh, err := parseSheetFile(r.URL.Query().Get("name"), b)
		if err != nil {
			return nil, err
		}
		return map[string]any{"sheets": sh}, nil
	})
	api("/api/sheet/save", func(r *http.Request) (any, error) {
		var req struct {
			Filename string  `json:"filename"`
			Format   string  `json:"format"`
			Sheets   []Sheet `json:"sheets"`
			NoOpen   bool    `json:"noOpen"`
		}
		if err := json.NewDecoder(io.LimitReader(r.Body, 300<<20)).Decode(&req); err != nil {
			return nil, err
		}
		if len(req.Sheets) == 0 {
			return nil, errors.New("Nothing to export")
		}
		name := strings.Map(func(c rune) rune {
			if strings.ContainsRune(`\/:*?"<>|`, c) {
				return '-'
			}
			return c
		}, strings.TrimSpace(req.Filename))
		if name == "" {
			name = "Export"
		}
		var data []byte
		var ext, filter string
		if req.Format == "csv" {
			data, ext, filter = buildCSV(req.Sheets[0]), ".csv", "CSV file (*.csv)|*.csv"
		} else {
			b, err := buildXLSX(req.Sheets)
			if err != nil {
				return nil, err
			}
			data, ext, filter = b, ".xlsx", "Excel workbook (*.xlsx)|*.xlsx"
		}
		if !strings.HasSuffix(strings.ToLower(name), ext) {
			name += ext
		}
		p, ok := pickSaveFile(name, filter, "Save "+strings.TrimPrefix(ext, ".")+" file")
		if !ok {
			return map[string]bool{"cancelled": true}, nil
		}
		if !strings.HasSuffix(strings.ToLower(p), ext) {
			p += ext
		}
		if err := writeAtomic(p, data, false); err != nil {
			return nil, fmt.Errorf("Could not save the file: %v (is it open in Excel?)", err)
		}
		if !req.NoOpen {
			openFile(p)
		}
		return map[string]string{"path": p}, nil
	})
	// open a web link (WhatsApp, Messenger, courier tracking …) in the normal browser or app
	api("/api/openurl", func(r *http.Request) (any, error) {
		var req struct {
			URL string `json:"url"`
		}
		json.NewDecoder(io.LimitReader(r.Body, 64<<10)).Decode(&req)
		u, err := url.Parse(strings.TrimSpace(req.URL))
		if err != nil || u.Host == "" && u.Scheme != "viber" && u.Scheme != "tel" {
			return nil, errors.New("This link is not valid")
		}
		switch u.Scheme {
		case "https", "http", "viber", "tel":
		default:
			return nil, errors.New("This link is not valid")
		}
		openFile(u.String())
		return map[string]bool{"ok": true}, nil
	})
	api("/api/printers", func(r *http.Request) (any, error) {
		list, err := listPrinters()
		if err != nil {
			return nil, err
		}
		return map[string]any{"printers": list}, nil
	})
	api("/api/printers/prefs", func(r *http.Request) (any, error) {
		var req struct {
			Name string `json:"name"`
		}
		json.NewDecoder(io.LimitReader(r.Body, 4096)).Decode(&req)
		list, _ := listPrinters()
		ok := false
		for _, p := range list {
			if p.Name == req.Name {
				ok = true
			}
		}
		if !ok {
			return nil, errors.New("Printer not found")
		}
		return map[string]bool{"ok": true}, openPrinterPrefs(req.Name)
	})
	api("/api/printers/windows", func(r *http.Request) (any, error) {
		return map[string]bool{"ok": true}, openPrinterSettings()
	})
	api("/api/open", func(r *http.Request) (any, error) {
		cfgMu.Lock()
		dir := map[string]string{"auto": cfg.AutoDir, "drive": cfg.DriveDir, "data": dataDir}[r.URL.Query().Get("which")]
		cfgMu.Unlock()
		if dir == "" {
			return nil, errors.New("Folder not set")
		}
		os.MkdirAll(dir, 0755)
		openFolder(dir)
		return map[string]bool{"ok": true}, nil
	})
	/* ---- multi-computer ---- */
	api("/api/upgrade", func(r *http.Request) (any, error) {
		var req struct {
			Key string `json:"key"`
		}
		json.NewDecoder(io.LimitReader(r.Body, 4096)).Decode(&req)
		k := strings.TrimSpace(req.Key)
		if k == "" {
			return nil, errors.New("Please paste the multi-computer key")
		}
		if isGumroadKey(k) { // the multi-computer upgrade bought on Gumroad
			if !isActivated() {
				return nil, errors.New("Please activate STUDIO X OBM first")
			}
			g, err := gumroadActivate(k, true)
			if err != nil {
				return nil, err
			}
			err = syncLANState()
			return map[string]any{"ok": true, "tills": g.Tills}, err
		}
		inf, err := lic.Verify(licPub(), computerID(), k)
		if err != nil {
			time.Sleep(700 * time.Millisecond)
			return nil, err
		}
		if inf.Tills < 1 {
			return nil, errors.New("This is a normal licence key, not a multi-computer key")
		}
		cfgMu.Lock()
		if StoreEdition {
			cfg.UpgradeKey = k
		} else { // the multi-computer key is also the full licence for this computer
			cfg.LicenceKey = k
			if cfg.ActivatedAt == "" {
				cfg.ActivatedAt = nowStr()
			}
		}
		cfg.Share = true
		saveConfigLocked()
		cfgMu.Unlock()
		checkLicence()
		checkUpgrade()
		err = syncLANState()
		return map[string]any{"ok": true, "tills": inf.Tills, "licence": inf}, err
	})
	api("/api/lan/status", func(r *http.Request) (any, error) { return lanStatus(), nil })
	api("/api/lan/share", func(r *http.Request) (any, error) {
		var req struct {
			On bool `json:"on"`
		}
		json.NewDecoder(io.LimitReader(r.Body, 4096)).Decode(&req)
		if req.On && allowedTills() < 1 {
			return nil, errors.New("A multi-computer key is needed first")
		}
		cfgMu.Lock()
		cfg.Share = req.On
		saveConfigLocked()
		cfgMu.Unlock()
		if err := syncLANState(); err != nil {
			return nil, err
		}
		return lanStatus(), nil
	})
	api("/api/lan/pin", func(r *http.Request) (any, error) {
		if !lanRunning() {
			return nil, errors.New("Turn on sharing first")
		}
		shopID()
		lanMu.Lock()
		pairPIN, pairExp, pairTries = randPIN(), time.Now().Add(10*time.Minute), 0
		lanMu.Unlock()
		return lanStatus(), nil
	})
	api("/api/lan/remove", func(r *http.Request) (any, error) {
		var req struct {
			ID string `json:"id"`
		}
		json.NewDecoder(io.LimitReader(r.Body, 4096)).Decode(&req)
		cfgMu.Lock()
		out := cfg.Tills[:0]
		for _, t := range cfg.Tills {
			if t.ID != req.ID {
				out = append(out, t)
			}
		}
		cfg.Tills = out
		saveConfigLocked()
		cfgMu.Unlock()
		return lanStatus(), nil
	})
	api("/api/lan/discover", func(r *http.Request) (any, error) {
		return map[string]any{"found": discover(1500*time.Millisecond, ""), "ips": localIPs()}, nil
	})
	api("/api/lan/pair", func(r *http.Request) (any, error) {
		var req struct {
			Addr string `json:"addr"`
			PIN  string `json:"pin"`
		}
		json.NewDecoder(io.LimitReader(r.Body, 4096)).Decode(&req)
		return pairWithMain(req.Addr, req.PIN)
	})
	api("/api/lan/leave", func(r *http.Request) (any, error) {
		if !isTill() {
			return nil, errors.New("This computer is not an extra computer")
		}
		if n := outboxCount(); n > 0 {
			return nil, fmt.Errorf("%d change(s) have not reached the main computer yet. Connect to the main computer first, then try again.", n)
		}
		leaveMain()
		return map[string]bool{"ok": true}, nil
	})
	api("/api/shutdown", func(r *http.Request) (any, error) {
		select {
		case quitCh <- struct{}{}:
		default:
		}
		return map[string]bool{"ok": true}, nil
	})

	// Only accept requests addressed to this app (blocks DNS-rebinding tricks).
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Host != addr() && r.Host != fmt.Sprintf("localhost:%d", Port) {
			http.Error(w, "forbidden", http.StatusForbidden)
			return
		}
		mux.ServeHTTP(w, r)
	})
}

/* ---------------- install / uninstall ---------------- */

func portBusy() bool {
	c, err := net.DialTimeout("tcp", addr(), 500*time.Millisecond)
	if err == nil {
		c.Close()
		return true
	}
	return false
}

// stopRunning asks a running copy of the app to save, back up and close.
func stopRunning() bool {
	if !portBusy() {
		return true
	}
	k, _ := os.ReadFile(keyFile())
	client := &http.Client{Timeout: 5 * time.Second, Transport: &http.Transport{Proxy: nil}}
	req, _ := http.NewRequest("POST", appURL()+"api/shutdown", nil)
	req.Header.Set("X-Token", strings.TrimSpace(string(k)))
	if resp, err := client.Do(req); err == nil {
		resp.Body.Close()
	}
	for i := 0; i < 60; i++ {
		if !portBusy() {
			time.Sleep(1500 * time.Millisecond) // let it finish its final backup and exit
			return true
		}
		time.Sleep(250 * time.Millisecond)
	}
	return false
}

func runInstaller() {
	initPaths()
	dir := installDir()
	target := filepath.Join(dir, ExeName)
	_, statErr := os.Stat(target)
	update := statErr == nil

	q := "Install STUDIO X OBM on this computer?\n\nA shortcut will be added to your Desktop and Start menu.\n\nBy installing, you agree to the STUDIO X OBM Licence Agreement and Privacy Policy (shown in the program under About)."
	if update {
		q = "STUDIO X OBM is already installed.\n\nUpdate it to version " + Version + "?\n\nYour business data will be kept safe."
	}
	if msgBox(AppName+" Setup", q, mbYesNo|mbIconQuestion) != idYes {
		return
	}
	if !stopRunning() {
		msgBox(AppName+" Setup", "STUDIO X OBM is still running.\n\nPlease close its window, wait one minute, then run Setup again.", mbIconError)
		return
	}
	self, err := os.Executable()
	var b []byte
	if err == nil {
		b, err = os.ReadFile(self)
	}
	if err == nil {
		err = os.MkdirAll(dir, 0755)
	}
	if err == nil {
		for i := 0; i < 40; i++ {
			err = os.WriteFile(target+".new", b, 0755)
			if err == nil {
				err = os.Rename(target+".new", target)
			}
			if err == nil {
				break
			}
			time.Sleep(250 * time.Millisecond)
		}
	}
	if err != nil {
		msgBox(AppName+" Setup", "Installation failed:\n\n"+err.Error(), mbIconError)
		return
	}
	icon := filepath.Join(dir, "icon.ico")
	ico, _ := webFS.ReadFile("web/icon.ico")
	os.WriteFile(icon, ico, 0644)
	if err := createShortcutsAndRegistry(dir, target, icon); err != nil {
		msgBox(AppName+" Setup", "STUDIO X OBM was installed, but the Desktop shortcut could not be created.\n\nYou can open it from:\n"+target, mbIconInfo)
	} else if update {
		msgBox(AppName+" Setup", "STUDIO X OBM was updated to version "+Version+".", mbIconInfo)
	} else {
		msgBox(AppName+" Setup", "STUDIO X OBM is installed!\n\nYou can open it any time from the \"STUDIO X OBM\" icon on your Desktop.", mbIconInfo)
	}
	startDetached(target)
}

func uninstall() {
	initPaths()
	if msgBox(AppName, "Remove STUDIO X OBM from this computer?\n\nYour business data and backups will NOT be deleted.", mbYesNo|mbIconQuestion) != idYes {
		return
	}
	stopRunning()
	removeShortcutsAndRegistry()
	scheduleDelete(installDir())
	msgBox(AppName, "STUDIO X OBM has been removed.\n\nYour business data is still saved in:\n"+dataDir+"\n\nIf you install STUDIO X OBM again, all your data will come back.", mbIconInfo)
}
