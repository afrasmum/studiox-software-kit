// Multi-computer version.
//
// One computer (the "main computer") keeps the shop data. Other computers ("tills")
// connect to it over the shop's network (LAN). A till's own STUDIO X OBM window talks
// to its local program as usual; the local program passes data calls on to the main
// computer and keeps printing, PDFs and file dialogs on the till.
//
//   - The main computer listens on TCP port 47243 for tills, and answers on UDP port
//     47243 when a till looks for main computers ("auto-discovery").
//   - A till joins with a 6-digit pairing PIN shown on the main computer and then uses
//     its own secret token.
//   - If the main computer is briefly unreachable, a till keeps its changes in
//     outbox.jsonl and sends them, in order, as soon as the connection is back.
//   - How many tills may connect comes from the multi-computer licence key.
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
	"math/big"
	"net"
	"net/http"
	"os"
	"path"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"

	"studioxobm/lic"
)

// TillInfo is a till paired with this main computer.
type TillInfo struct {
	ID         string `json:"id"`
	Station    int    `json:"station"`
	Computer   string `json:"computer"`
	ComputerID string `json:"computerId"`
	Token      string `json:"token"`
	PairedAt   string `json:"pairedAt"`
	Version    string `json:"version,omitempty"`
}

func lanPort() int { return envInt("SXOBM_LAN_PORT", 47243) }

var (
	lanMu      sync.Mutex
	lanSrv     *http.Server
	lanUDP     *net.UDPConn
	pairPIN    string
	pairExp    time.Time
	pairTries  int
	seenMu     sync.Mutex
	tillSeen   = map[string]time.Time{} // till id → last request
	upMu       sync.Mutex
	upInf      *lic.Info // Store edition: the verified multi-computer upgrade key
	outboxMu   sync.Mutex
	mainOK     = true // till: was the last call to the main computer successful?
	mainOKMu   sync.Mutex
	lanDial    = (&net.Dialer{Timeout: 3 * time.Second}).DialContext
	lanClient  = &http.Client{Timeout: 60 * time.Second, Transport: &http.Transport{Proxy: nil, DialContext: lanDial, MaxIdleConnsPerHost: 4}}
	waitClient = &http.Client{Timeout: 40 * time.Second, Transport: &http.Transport{Proxy: nil, DialContext: lanDial, MaxIdleConnsPerHost: 4}}
)

/* ---------------- licence for tills ---------------- */

func checkUpgrade() {
	cfgMu.Lock()
	k := cfg.UpgradeKey
	cfgMu.Unlock()
	var inf *lic.Info
	if k != "" {
		if i, err := lic.Verify(licPub(), computerID(), k); err == nil && i.Tills > 0 {
			inf = &i
		}
	}
	upMu.Lock()
	upInf = inf
	upMu.Unlock()
}

// allowedTills is how many tills may connect to this main computer.
func allowedTills() int {
	n := 0
	if inf := licenceInfo(); inf != nil {
		n = inf.Tills
	}
	upMu.Lock()
	if upInf != nil && upInf.Tills > n {
		n = upInf.Tills
	}
	upMu.Unlock()
	if g := gumroadTills(); g > n {
		n = g
	}
	return n
}

func isTill() bool {
	cfgMu.Lock()
	defer cfgMu.Unlock()
	return cfg.Mode == "till" && cfg.TillToken != ""
}

func station() int {
	cfgMu.Lock()
	defer cfgMu.Unlock()
	if cfg.Mode == "till" && cfg.Station > 1 {
		return cfg.Station
	}
	return 1
}

func randHex(n int) string {
	b := make([]byte, n)
	rand.Read(b)
	return hex.EncodeToString(b)
}

func randPIN() string {
	n, _ := rand.Int(rand.Reader, big.NewInt(900000))
	return strconv.FormatInt(n.Int64()+100000, 10)
}

func shopID() string {
	cfgMu.Lock()
	defer cfgMu.Unlock()
	if cfg.ShopID == "" {
		cfg.ShopID = randHex(8)
		saveConfigLocked()
	}
	return cfg.ShopID
}

// localIPs lists this computer's IPv4 addresses on the shop network.
func localIPs() []string {
	var out []string
	ifs, _ := net.Interfaces()
	for _, i := range ifs {
		if i.Flags&net.FlagUp == 0 || i.Flags&net.FlagLoopback != 0 {
			continue
		}
		addrs, _ := i.Addrs()
		for _, a := range addrs {
			if n, ok := a.(*net.IPNet); ok {
				if ip4 := n.IP.To4(); ip4 != nil && !ip4.IsLinkLocalUnicast() {
					out = append(out, ip4.String())
				}
			}
		}
	}
	return out
}

func broadcastAddrs() []string {
	out := []string{"255.255.255.255"}
	ifs, _ := net.Interfaces()
	for _, i := range ifs {
		if i.Flags&net.FlagUp == 0 || i.Flags&net.FlagLoopback != 0 || i.Flags&net.FlagBroadcast == 0 {
			continue
		}
		addrs, _ := i.Addrs()
		for _, a := range addrs {
			if n, ok := a.(*net.IPNet); ok {
				if ip4 := n.IP.To4(); ip4 != nil && len(n.Mask) >= 4 {
					m := n.Mask[len(n.Mask)-4:]
					b := net.IPv4(ip4[0]|^m[0], ip4[1]|^m[1], ip4[2]|^m[2], ip4[3]|^m[3])
					out = append(out, b.String())
				}
			}
		}
	}
	return out
}

/* ---------------- main computer: LAN server ---------------- */

// startLAN opens the main computer to tills (when sharing is on and the licence allows tills).
func startLAN() error {
	lanMu.Lock()
	defer lanMu.Unlock()
	if lanSrv != nil {
		return nil
	}
	ln, err := net.Listen("tcp", fmt.Sprintf(":%d", lanPort()))
	if err != nil {
		return fmt.Errorf("The network port %d is in use by another program", lanPort())
	}
	lanSrv = &http.Server{Handler: lanRoutes(), ReadHeaderTimeout: 15 * time.Second}
	go lanSrv.Serve(ln)
	if u, err := net.ListenUDP("udp4", &net.UDPAddr{Port: lanPort()}); err == nil {
		lanUDP = u
		go discoveryResponder(u)
	}
	return nil
}

func stopLAN() {
	lanMu.Lock()
	defer lanMu.Unlock()
	if lanSrv != nil {
		lanSrv.Close()
		lanSrv = nil
	}
	if lanUDP != nil {
		lanUDP.Close()
		lanUDP = nil
	}
}

func lanRunning() bool {
	lanMu.Lock()
	defer lanMu.Unlock()
	return lanSrv != nil
}

func syncLANState() error {
	cfgMu.Lock()
	share := cfg.Share && cfg.Mode != "till"
	cfgMu.Unlock()
	if share && allowedTills() > 0 {
		return startLAN()
	}
	stopLAN()
	return nil
}

type discoveryReply struct {
	App      string `json:"app"`
	ID       string `json:"id"`
	Shop     string `json:"shop"`
	Computer string `json:"computer"`
	Port     int    `json:"port"`
	Version  string `json:"version"`
	Addr     string `json:"addr,omitempty"`
}

func discoveryResponder(u *net.UDPConn) {
	buf := make([]byte, 512)
	for {
		n, from, err := u.ReadFromUDP(buf)
		if err != nil {
			return
		}
		if !bytes.HasPrefix(buf[:n], []byte("SXOBM-FIND")) {
			continue
		}
		b, _ := json.Marshal(discoveryReply{App: "sxpos", ID: shopID(), Shop: store.ShopName(), Computer: hostName(), Port: lanPort(), Version: Version})
		u.WriteToUDP(b, from)
	}
}

func findTill(token string) *TillInfo {
	if token == "" {
		return nil
	}
	cfgMu.Lock()
	defer cfgMu.Unlock()
	for i := range cfg.Tills {
		if cfg.Tills[i].Token == token {
			t := cfg.Tills[i]
			return &t
		}
	}
	return nil
}

func lanRoutes() http.Handler {
	mux := http.NewServeMux()
	jsonOut := func(w http.ResponseWriter, code int, v any) {
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		w.WriteHeader(code)
		if raw, ok := v.(rawJSON); ok {
			w.Write(raw)
			return
		}
		json.NewEncoder(w).Encode(v)
	}
	fail := func(w http.ResponseWriter, code int, msg string) { jsonOut(w, code, map[string]string{"error": msg}) }

	mux.HandleFunc("/lan/pair", func(w http.ResponseWriter, r *http.Request) {
		var req struct {
			PIN        string `json:"pin"`
			ComputerID string `json:"computerId"`
			Computer   string `json:"computer"`
			Version    string `json:"version"`
		}
		json.NewDecoder(io.LimitReader(r.Body, 8192)).Decode(&req)
		lanMu.Lock()
		ok := pairPIN != "" && time.Now().Before(pairExp) && strings.TrimSpace(req.PIN) == pairPIN
		if !ok && pairPIN != "" {
			pairTries++
			if pairTries >= 5 { // too many wrong tries: the PIN stops working
				pairPIN = ""
			}
		}
		if ok {
			pairPIN = "" // a PIN works once
		}
		lanMu.Unlock()
		if !ok {
			time.Sleep(800 * time.Millisecond)
			fail(w, http.StatusForbidden, "The PIN is not correct or has expired. Make a new PIN on the main computer (Settings → Multi-computer → Make a PIN).")
			return
		}
		if req.ComputerID == "" {
			fail(w, http.StatusBadRequest, "Missing computer ID")
			return
		}
		allowed := allowedTills() // before cfgMu: it reads the config itself
		cfgMu.Lock()
		var t *TillInfo
		used := map[int]bool{1: true}
		for i := range cfg.Tills {
			used[cfg.Tills[i].Station] = true
			if cfg.Tills[i].ComputerID == req.ComputerID {
				t = &cfg.Tills[i]
			}
		}
		if t == nil {
			if len(cfg.Tills) >= allowed {
				cfgMu.Unlock()
				fail(w, http.StatusForbidden, fmt.Sprintf("This licence allows %d extra computer(s), and all are in use. Remove one on the main computer, or contact STUDIO X for more.", allowed))
				return
			}
			st := 2
			for used[st] {
				st++
			}
			cfg.Tills = append(cfg.Tills, TillInfo{ID: randHex(6), Station: st, ComputerID: req.ComputerID})
			t = &cfg.Tills[len(cfg.Tills)-1]
		}
		t.Computer = req.Computer
		t.Token = randHex(24)
		t.PairedAt = nowStr()
		t.Version = req.Version
		res := map[string]any{"token": t.Token, "station": t.Station, "tillId": t.ID, "shop": store.ShopName(), "mainId": cfg.ShopID, "mainComputer": hostName(), "version": Version}
		saveConfigLocked()
		cfgMu.Unlock()
		jsonOut(w, http.StatusOK, res)
	})

	authed := func(p string, h func(w http.ResponseWriter, r *http.Request, t *TillInfo)) {
		mux.HandleFunc(p, func(w http.ResponseWriter, r *http.Request) {
			t := findTill(r.Header.Get("X-Till-Token"))
			if t == nil {
				fail(w, http.StatusUnauthorized, "This computer is not connected to this main computer any more. Connect it again (Settings → Multi-computer).")
				return
			}
			seenMu.Lock()
			tillSeen[t.ID] = time.Now()
			seenMu.Unlock()
			h(w, r, t)
		})
	}
	authed("/lan/hello", func(w http.ResponseWriter, r *http.Request, t *TillInfo) {
		jsonOut(w, 200, map[string]any{"ok": true, "shop": store.ShopName(), "station": t.Station, "version": Version, "mainComputer": hostName()})
	})
	authed("/lan/load", func(w http.ResponseWriter, r *http.Request, t *TillInfo) {
		if !store.isLoaded() {
			fail(w, 503, "The business data is not loaded on the main computer")
			return
		}
		jsonOut(w, 200, rawJSON(store.LoadPayload()))
	})
	authed("/lan/sync", func(w http.ResponseWriter, r *http.Request, t *TillInfo) {
		var req SyncReq
		if err := json.NewDecoder(io.LimitReader(r.Body, 1<<30)).Decode(&req); err != nil {
			fail(w, 400, "Could not read the changes: "+err.Error())
			return
		}
		res, err := store.Sync(req)
		if err != nil {
			fail(w, 500, err.Error())
			return
		}
		jsonOut(w, 200, res)
	})
	authed("/lan/sync/wait", func(w http.ResponseWriter, r *http.Request, t *TillInfo) {
		since, _ := strconv.ParseUint(r.URL.Query().Get("since"), 10, 64)
		e, q := store.Wait(r.URL.Query().Get("epoch"), since, 25*time.Second)
		jsonOut(w, 200, map[string]any{"epoch": e, "seq": q})
	})
	authed("/lan/image", func(w http.ResponseWriter, r *http.Request, t *TillInfo) {
		b, err := io.ReadAll(io.LimitReader(r.Body, 8<<20))
		if err != nil {
			fail(w, 400, err.Error())
			return
		}
		name, err := saveImage(b)
		if err != nil {
			fail(w, 400, err.Error())
			return
		}
		jsonOut(w, 200, map[string]string{"id": name})
	})
	authed("/lan/img/", func(w http.ResponseWriter, r *http.Request, t *TillInfo) {
		n := path.Base(r.URL.Path)
		if !imgNameRe.MatchString(n) {
			http.NotFound(w, r)
			return
		}
		b, err := os.ReadFile(filepath.Join(imgDir(), n))
		if err != nil {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Content-Type", "application/octet-stream")
		w.Write(b)
	})
	return mux
}

// saveImage stores a JPG or PNG under a random name and returns the name.
func saveImage(b []byte) (string, error) {
	ext := ""
	switch {
	case bytes.HasPrefix(b, []byte{0xFF, 0xD8, 0xFF}):
		ext = ".jpg"
	case bytes.HasPrefix(b, []byte("\x89PNG")):
		ext = ".png"
	default:
		return "", errors.New("Please choose a JPG or PNG picture")
	}
	name := randHex(12) + ext
	if err := os.WriteFile(filepath.Join(imgDir(), name), b, 0644); err != nil {
		return "", err
	}
	return name, nil
}

// lanStatus is shown on the main computer's Settings → Multi-computer page.
func lanStatus() map[string]any {
	cfgMu.Lock()
	tills := append([]TillInfo(nil), cfg.Tills...)
	share := cfg.Share
	upKey := cfg.UpgradeKey != ""
	cfgMu.Unlock()
	sort.Slice(tills, func(i, j int) bool { return tills[i].Station < tills[j].Station })
	var list []map[string]any
	seenMu.Lock()
	for _, t := range tills {
		ls := tillSeen[t.ID]
		m := map[string]any{"id": t.ID, "station": t.Station, "computer": t.Computer, "pairedAt": t.PairedAt, "version": t.Version, "online": !ls.IsZero() && time.Since(ls) < 60*time.Second}
		if !ls.IsZero() {
			m["lastSeen"] = ls.Format("2006-01-02T15:04:05")
		}
		list = append(list, m)
	}
	seenMu.Unlock()
	lanMu.Lock()
	pin, exp := pairPIN, pairExp
	lanMu.Unlock()
	res := map[string]any{"allowed": allowedTills(), "used": len(tills), "share": share, "running": lanRunning(), "tills": list,
		"ips": localIPs(), "port": lanPort(), "computer": hostName(), "computerId": computerID(), "upgradeKey": upKey}
	if pin != "" && time.Now().Before(exp) {
		res["pin"] = pin
		res["pinExpires"] = exp.Format("2006-01-02T15:04:05")
	}
	return res
}

/* ---------------- till: talking to the main computer ---------------- */

func tillCfg() (addr, token, mainID string) {
	cfgMu.Lock()
	defer cfgMu.Unlock()
	return cfg.MainAddr, cfg.TillToken, cfg.MainID
}

func setMainOK(ok bool) {
	mainOKMu.Lock()
	mainOK = ok
	mainOKMu.Unlock()
}

// errMainUnreachable means the network call did not reach the main computer at all.
type errMainUnreachable struct{ err error }

func (e errMainUnreachable) Error() string {
	cfgMu.Lock()
	n := cfg.MainName
	cfgMu.Unlock()
	if n == "" {
		n = "the main computer"
	}
	return "Cannot reach " + n + ". Please check that it is switched on, connected to the network and that STUDIO X OBM is open on it."
}

// mainDo sends a request to the main computer. If the main computer cannot be reached
// it looks for it again on the network (its address may have changed) and retries once.
func mainDo(c *http.Client, method, p string, body []byte) (*http.Response, error) {
	for attempt := 0; attempt < 2; attempt++ {
		addr, token, mainID := tillCfg()
		var rd io.Reader
		if body != nil {
			rd = bytes.NewReader(body)
		}
		req, _ := http.NewRequest(method, "http://"+addr+p, rd)
		req.Header.Set("X-Till-Token", token)
		req.Header.Set("X-Till-Version", Version)
		if body != nil {
			req.Header.Set("Content-Type", "application/json")
		}
		resp, err := c.Do(req)
		if err == nil {
			setMainOK(true)
			return resp, nil
		}
		if attempt == 0 && mainID != "" {
			if found := discover(1200*time.Millisecond, mainID); len(found) > 0 && found[0].Addr != addr {
				cfgMu.Lock()
				cfg.MainAddr = found[0].Addr
				saveConfigLocked()
				cfgMu.Unlock()
				continue
			}
		}
		setMainOK(false)
		return nil, errMainUnreachable{err}
	}
	setMainOK(false)
	return nil, errMainUnreachable{}
}

// mainJSON calls the main computer and returns the answer's bytes (or its error message).
func mainJSON(c *http.Client, method, p string, body []byte) ([]byte, int, error) {
	resp, err := mainDo(c, method, p, body)
	if err != nil {
		return nil, 0, err
	}
	defer resp.Body.Close()
	b, err := io.ReadAll(resp.Body)
	if err != nil {
		setMainOK(false)
		return nil, 0, errMainUnreachable{err}
	}
	if resp.StatusCode != 200 {
		var e struct {
			Error string `json:"error"`
		}
		json.Unmarshal(b, &e)
		if e.Error == "" {
			e.Error = fmt.Sprintf("The main computer answered with error %d", resp.StatusCode)
		}
		return nil, resp.StatusCode, errors.New(e.Error)
	}
	return b, 200, nil
}

// discover looks for main computers on the shop network. With wantID it stops at that one.
func discover(wait time.Duration, wantID string) []discoveryReply {
	u, err := net.ListenUDP("udp4", &net.UDPAddr{})
	if err != nil {
		return nil
	}
	defer u.Close()
	for _, b := range broadcastAddrs() {
		u.WriteToUDP([]byte("SXOBM-FIND"), &net.UDPAddr{IP: net.ParseIP(b), Port: lanPort()})
	}
	// testing on one machine: also ask this computer directly
	u.WriteToUDP([]byte("SXOBM-FIND"), &net.UDPAddr{IP: net.IPv4(127, 0, 0, 1), Port: lanPort()})
	var out []discoveryReply
	seen := map[string]bool{}
	deadline := time.Now().Add(wait)
	buf := make([]byte, 2048)
	for time.Now().Before(deadline) {
		u.SetReadDeadline(deadline)
		n, from, err := u.ReadFromUDP(buf)
		if err != nil {
			break
		}
		var d discoveryReply
		if json.Unmarshal(buf[:n], &d) != nil || d.App != "sxpos" || d.ID == "" {
			continue
		}
		d.Addr = net.JoinHostPort(from.IP.String(), strconv.Itoa(d.Port))
		if seen[d.ID] {
			continue
		}
		seen[d.ID] = true
		if d.ID == shopIDIfMain() {
			continue // this computer itself
		}
		out = append(out, d)
		if wantID != "" && d.ID == wantID {
			return []discoveryReply{d}
		}
	}
	if wantID != "" {
		return nil
	}
	return out
}

func shopIDIfMain() string {
	cfgMu.Lock()
	defer cfgMu.Unlock()
	if cfg.Mode == "till" {
		return ""
	}
	return cfg.ShopID
}

// pairWithMain joins this computer to a main computer as a till.
func pairWithMain(addr, pin string) (map[string]any, error) {
	addr = strings.TrimSpace(addr)
	if addr == "" {
		return nil, errors.New("Please choose or type the main computer")
	}
	if !strings.Contains(addr, ":") {
		addr = net.JoinHostPort(addr, strconv.Itoa(lanPort()))
	}
	body, _ := json.Marshal(map[string]string{"pin": pin, "computerId": computerID(), "computer": hostName(), "version": Version})
	req, _ := http.NewRequest("POST", "http://"+addr+"/lan/pair", bytes.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	resp, err := lanClient.Do(req)
	if err != nil {
		return nil, fmt.Errorf("Could not reach the main computer at %s. Check the address, and that STUDIO X OBM is open there with multi-computer sharing turned on.", addr)
	}
	defer resp.Body.Close()
	var r struct {
		Error        string `json:"error"`
		Token        string `json:"token"`
		Station      int    `json:"station"`
		Shop         string `json:"shop"`
		MainID       string `json:"mainId"`
		MainComputer string `json:"mainComputer"`
		Version      string `json:"version"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&r); err != nil {
		return nil, errors.New("This address is not a STUDIO X OBM main computer")
	}
	if resp.StatusCode != 200 || r.Token == "" {
		if r.Error == "" {
			r.Error = "The main computer did not accept this computer"
		}
		return nil, errors.New(r.Error)
	}
	cfgMu.Lock()
	cfg.Mode = "till"
	cfg.MainAddr = addr
	cfg.MainID = r.MainID
	cfg.MainName = r.MainComputer
	cfg.ShopName = r.Shop
	cfg.TillToken = r.Token
	cfg.Station = r.Station
	cfg.Share = false
	saveConfigLocked()
	cfgMu.Unlock()
	stopLAN()
	return map[string]any{"ok": true, "station": r.Station, "shop": r.Shop, "mainVersion": r.Version}, nil
}

func leaveMain() {
	cfgMu.Lock()
	cfg.Mode, cfg.MainAddr, cfg.MainID, cfg.MainName, cfg.ShopName, cfg.TillToken, cfg.Station = "", "", "", "", "", "", 0
	saveConfigLocked()
	cfgMu.Unlock()
}

/* ---------------- till: outbox for changes made while the main computer is unreachable ---------------- */

func outboxFile() string { return filepath.Join(dataDir, "outbox.jsonl") }

func outboxLines() [][]byte {
	b, err := os.ReadFile(outboxFile())
	if err != nil {
		return nil
	}
	var out [][]byte
	sc := bufio.NewScanner(bytes.NewReader(b))
	sc.Buffer(make([]byte, 1<<20), 1<<30)
	for sc.Scan() {
		if l := bytes.TrimSpace(sc.Bytes()); len(l) > 0 && json.Valid(l) {
			out = append(out, append([]byte(nil), l...))
		}
	}
	return out
}

func outboxCount() int {
	outboxMu.Lock()
	defer outboxMu.Unlock()
	return len(outboxLines())
}

func writeOutbox(lines [][]byte) error {
	if len(lines) == 0 {
		os.Remove(outboxFile())
		return nil
	}
	return writeAtomic(outboxFile(), append(bytes.Join(lines, []byte("\n")), '\n'), false)
}

// flushOutboxLocked sends waiting changes in order. It returns the main computer's
// answer to the last one sent.
func flushOutboxLocked() ([]byte, error) {
	lines := outboxLines()
	var last []byte
	for len(lines) > 0 {
		b, code, err := mainJSON(lanClient, "POST", "/lan/sync", lines[0])
		if err != nil {
			if _, ok := err.(errMainUnreachable); ok || code >= 500 {
				writeOutbox(lines)
				return nil, err
			}
			// refused for good (e.g. this till was removed): keep it aside, don't lose it
			keepAside(lines[0], err.Error())
		} else {
			var r SyncResp
			json.Unmarshal(b, &r)
			if r.Resync && r.Epoch != "" && !bytes.Contains(lines[0], []byte(`"epoch":"`+r.Epoch+`"`)) {
				// the main computer's data was replaced (a backup was restored) while these
				// changes waited: they no longer fit, so keep them in a file for STUDIO X support
				keepAside(lines[0], "main computer data was restored")
			}
			last = b
		}
		lines = lines[1:]
		writeOutbox(lines)
	}
	return last, nil
}

func keepAside(line []byte, why string) {
	f, err := os.OpenFile(filepath.Join(dataDir, "outbox-not-sent.jsonl"), os.O_CREATE|os.O_WRONLY|os.O_APPEND, 0644)
	if err != nil {
		return
	}
	defer f.Close()
	fmt.Fprintf(f, "# %s %s\n", time.Now().Format(time.RFC3339), why)
	f.Write(append(line, '\n'))
}

func outboxLoop() {
	for {
		time.Sleep(5 * time.Second)
		if !isTill() {
			continue
		}
		outboxMu.Lock()
		if len(outboxLines()) > 0 {
			flushOutboxLocked()
		}
		outboxMu.Unlock()
	}
}

// tillSync passes a window's save on to the main computer, or keeps it in the outbox.
func tillSync(body []byte) (any, error) {
	outboxMu.Lock()
	defer outboxMu.Unlock()
	if len(outboxLines()) > 0 { // older changes are waiting: they must go first
		var req SyncReq
		json.Unmarshal(body, &req)
		mainOKMu.Lock()
		down := !mainOK
		mainOKMu.Unlock()
		if down { // known to be unreachable: keep it straight away (the outbox loop keeps trying)
			if len(req.Ops) > 0 {
				if err := appendOutbox(body); err != nil {
					return nil, err
				}
				return queuedAnswer(req), nil
			}
			return nil, errMainUnreachable{}
		}
		if len(req.Ops) > 0 {
			if err := appendOutbox(body); err != nil {
				return nil, err
			}
		}
		last, err := flushOutboxLocked()
		if err != nil {
			return queuedAnswer(req), nil
		}
		if len(req.Ops) > 0 && last != nil {
			return rawJSON(last), nil
		}
	}
	b, _, err := mainJSON(lanClient, "POST", "/lan/sync", body)
	if err == nil {
		return rawJSON(b), nil
	}
	if _, ok := err.(errMainUnreachable); !ok {
		return nil, err
	}
	var req SyncReq
	json.Unmarshal(body, &req)
	if len(req.Ops) == 0 {
		return nil, err
	}
	if e := appendOutbox(body); e != nil {
		return nil, err
	}
	return queuedAnswer(req), nil
}

func queuedAnswer(req SyncReq) map[string]any {
	return map[string]any{"epoch": req.Epoch, "seq": req.Since, "ops": []Op{}, "queued": len(outboxLines())}
}

func appendOutbox(body []byte) error {
	f, err := os.OpenFile(outboxFile(), os.O_CREATE|os.O_WRONLY|os.O_APPEND, 0644)
	if err != nil {
		return err
	}
	line := append(bytes.ReplaceAll(bytes.TrimSpace(body), []byte("\n"), nil), '\n')
	if _, err := f.Write(line); err != nil {
		f.Close()
		return err
	}
	f.Sync()
	return f.Close()
}

// tillImage returns a product picture, from this till's copy or from the main computer.
func tillImage(n string) ([]byte, error) {
	p := filepath.Join(imgDir(), n)
	if b, err := os.ReadFile(p); err == nil {
		return b, nil
	}
	resp, err := mainDo(lanClient, "GET", "/lan/img/"+n, nil)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	if resp.StatusCode != 200 {
		return nil, errors.New("not found")
	}
	b, err := io.ReadAll(io.LimitReader(resp.Body, 16<<20))
	if err != nil {
		return nil, err
	}
	os.WriteFile(p, b, 0644) // pictures never change, so a copy can be kept
	return b, nil
}
