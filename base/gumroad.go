// Activation with a Gumroad licence key.
//
// Customers who buy on Gumroad get a licence key from Gumroad (8-8-8-8 hex characters).
// They paste it on the activation screen; the program checks it once with Gumroad
// over the internet and then works offline. Keys made with the STUDIO X Licence
// Generator keep working too (for cash / bank-transfer sales).
//
//   - Each Gumroad key may activate gumroadMaxUses computers (a reinstall of Windows
//     gives a new Computer ID, so 2 allows one reinstall without help).
//   - The activation is tied to this computer's Computer ID, so copying the program's
//     files to another computer does not copy the licence.
//   - When the computer is online, the key is checked again about every 3 weeks. If the
//     purchase was refunded, charged back or disputed, or the seller disabled the key in
//     Gumroad, the licence stops. Without internet nothing changes.
//   - The multi-computer upgrade is a separate Gumroad product; the number of tills is
//     read from the purchase's variant (e.g. "3 tills").
package main

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"time"
)

// Gumroad product IDs (Gumroad → Products → your product → Share → "Product ID" /
// license key settings). Empty means that product is not set up yet.
const (
	gumroadMainProductID    = "mTfGeRyMmrpx9ct8vXjQug==" // STUDIO X OBM – licence for one computer
	gumroadUpgradeProductID = ""                         // STUDIO X OBM – multi-computer upgrade (variants: "2 tills", "3 tills" …)
	gumroadMaxUses          = 2
	gumroadRecheckDays      = 21
)

var (
	gumroadKeyRe = regexp.MustCompile(`^[0-9A-Fa-f]{8}-[0-9A-Fa-f]{8}-[0-9A-Fa-f]{8}-[0-9A-Fa-f]{8}$`)
	gumroadHTTP  = &http.Client{Timeout: 20 * time.Second}
	grMu         sync.Mutex
)

// GumroadLic is a Gumroad licence activated on this computer (kept in config.json).
type GumroadLic struct {
	Key       string `json:"key"`
	ProductID string `json:"productId"`
	Computer  string `json:"computer"` // Computer ID it was activated on
	Tills     int    `json:"tills,omitempty"`
	Email     string `json:"email,omitempty"`
	SaleID    string `json:"saleId,omitempty"`
	Activated string `json:"activated"`
	Checked   string `json:"checked"`           // last successful check with Gumroad
	Revoked   string `json:"revoked,omitempty"` // why it stopped (refund, disabled …)
}

func isGumroadKey(k string) bool { return gumroadKeyRe.MatchString(strings.TrimSpace(k)) }

func gumroadURL() string {
	if u := testGumroadURL(); u != "" { // Linux test builds only
		return u
	}
	return "https://api.gumroad.com/v2/licenses/verify"
}

func gumroadMainID() string {
	if v := testGumroadProduct("main"); v != "" {
		return v
	}
	return gumroadMainProductID
}

func gumroadUpgradeID() string {
	if v := testGumroadProduct("upgrade"); v != "" {
		return v
	}
	return gumroadUpgradeProductID
}

type grPurchase struct {
	SaleID       string `json:"sale_id"`
	Email        string `json:"email"`
	Refunded     bool   `json:"refunded"`
	Chargebacked bool   `json:"chargebacked"`
	Disputed     bool   `json:"disputed"`
	DisputeWon   bool   `json:"dispute_won"`
	Variants     string `json:"variants"`
	Test         bool   `json:"test"`
}

type grResp struct {
	Success  bool       `json:"success"`
	Message  string     `json:"message"`
	Uses     int        `json:"uses"`
	Purchase grPurchase `json:"purchase"`
}

// errGumroadOffline means Gumroad could not be reached (no internet, Gumroad down).
var errGumroadOffline = errors.New("Could not reach Gumroad to check the licence key. Please connect this computer to the internet and try again (it is needed only for activation).")

// gumroadVerify asks Gumroad about a key. The bool tells whether Gumroad gave a
// definite answer (true) or could not be reached / answered with a server error.
func gumroadVerify(productID, key string, increment bool) (grResp, bool, error) {
	form := url.Values{"product_id": {productID}, "license_key": {strings.TrimSpace(key)}, "increment_uses_count": {strconv.FormatBool(increment)}}
	resp, err := gumroadHTTP.PostForm(gumroadURL(), form)
	if err != nil {
		return grResp{}, false, errGumroadOffline
	}
	defer resp.Body.Close()
	b, _ := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	var r grResp
	if json.Unmarshal(b, &r) != nil || resp.StatusCode >= 500 {
		return grResp{}, false, errGumroadOffline
	}
	if !r.Success {
		m := r.Message
		if m == "" {
			m = "That licence key does not exist"
		}
		return r, true, errors.New(m)
	}
	return r, true, nil
}

// purchaseProblem says why a purchase can no longer be used ("" when it is fine).
func purchaseProblem(p grPurchase) string {
	switch {
	case p.Refunded:
		return "this purchase was refunded"
	case p.Chargebacked:
		return "this payment was charged back"
	case p.Disputed && !p.DisputeWon:
		return "this payment is disputed"
	}
	return ""
}

// tillsFromVariant reads the number of tills from a variant like "(3 tills)".
func tillsFromVariant(v string) int {
	m := regexp.MustCompile(`(\d+)`).FindString(v)
	n, _ := strconv.Atoi(m)
	if n > 250 {
		n = 250
	}
	return n
}

// gumroadActivate checks a key with Gumroad and activates it on this computer.
// upgrade = the key is for the multi-computer upgrade product.
func gumroadActivate(key string, upgrade bool) (*GumroadLic, error) {
	grMu.Lock()
	defer grMu.Unlock()
	key = strings.TrimSpace(key)
	pid := gumroadMainID()
	what := "STUDIO X OBM licence"
	if upgrade {
		pid = gumroadUpgradeID()
		what = "multi-computer upgrade"
	}
	if pid == "" {
		return nil, fmt.Errorf("Activation with a Gumroad key is not available yet for the %s. Please contact STUDIO X (%s).", what, supportEmail)
	}
	cid := computerID()
	// Already active here with this key (e.g. the program was reinstalled): don't use up an activation.
	cfgMu.Lock()
	old := cfg.Gumroad
	if upgrade {
		old = cfg.GumroadUp
	}
	cfgMu.Unlock()
	same := old != nil && strings.EqualFold(old.Key, key) && old.Computer == cid && old.Revoked == ""

	r, sure, err := gumroadVerify(pid, key, false)
	if err != nil {
		if !sure {
			return nil, err
		}
		if !upgrade && gumroadUpgradeID() != "" { // pasted on the wrong screen?
			if _, ok, e := gumroadVerify(gumroadUpgradeID(), key, false); ok && e == nil {
				return nil, errors.New("This is the key for the multi-computer upgrade. Activate STUDIO X OBM with its licence key first, then enter this key in Settings → Multi-computer.")
			}
		}
		return nil, fmt.Errorf("Gumroad says: %s. Please check that you copied the whole key.", strings.TrimSuffix(err.Error(), "."))
	}
	if p := purchaseProblem(r.Purchase); p != "" {
		return nil, fmt.Errorf("This licence key cannot be used: %s.", p)
	}
	if !same {
		if r.Uses >= gumroadMaxUses {
			return nil, fmt.Errorf("This licence key has already been activated on %d computers. If you changed or reinstalled your computer, please contact STUDIO X (%s) with your Gumroad receipt.", gumroadMaxUses, supportEmail)
		}
		if r2, sure2, err2 := gumroadVerify(pid, key, true); err2 == nil {
			r = r2
		} else if !sure2 {
			return nil, err2
		}
	}
	gl := &GumroadLic{Key: key, ProductID: pid, Computer: cid, Email: r.Purchase.Email, SaleID: r.Purchase.SaleID, Activated: nowStr(), Checked: nowStr()}
	if same {
		gl.Activated = old.Activated
	}
	if upgrade {
		gl.Tills = tillsFromVariant(r.Purchase.Variants)
		if gl.Tills < 1 {
			gl.Tills = 1
		}
	}
	cfgMu.Lock()
	if upgrade {
		cfg.GumroadUp = gl
		cfg.Share = true
	} else {
		cfg.Gumroad = gl
		if cfg.ActivatedAt == "" || !same {
			cfg.ActivatedAt = nowStr()
		}
	}
	saveConfigLocked()
	cfgMu.Unlock()
	return gl, nil
}

// gumroadValid tells whether a stored Gumroad licence works on this computer.
func gumroadValid(g *GumroadLic) bool {
	return g != nil && g.Key != "" && g.Revoked == "" && g.Computer == computerID()
}

func gumroadActive() bool {
	cfgMu.Lock()
	g := cfg.Gumroad
	cfgMu.Unlock()
	return gumroadValid(g)
}

func gumroadTills() int {
	cfgMu.Lock()
	g := cfg.GumroadUp
	cfgMu.Unlock()
	if gumroadValid(g) {
		return g.Tills
	}
	return 0
}

// gumroadRecheck looks at the stored keys again when they are due. Only a definite
// answer from Gumroad (refunded, disabled, key unknown …) stops a licence.
func gumroadRecheck(force bool) {
	for _, upgrade := range []bool{false, true} {
		cfgMu.Lock()
		g := cfg.Gumroad
		if upgrade {
			g = cfg.GumroadUp
		}
		var c GumroadLic
		if g != nil {
			c = *g
		}
		cfgMu.Unlock()
		if !gumroadValid(&c) {
			continue
		}
		last, err := time.Parse(time.RFC3339, c.Checked)
		if !force && err == nil && time.Since(last) < gumroadRecheckDays*24*time.Hour {
			continue
		}
		r, sure, err := gumroadVerify(c.ProductID, c.Key, false)
		if !sure {
			continue // offline: try again later
		}
		why := ""
		if err != nil {
			why = err.Error()
		} else if p := purchaseProblem(r.Purchase); p != "" {
			why = p
		}
		cfgMu.Lock()
		cur := cfg.Gumroad
		if upgrade {
			cur = cfg.GumroadUp
		}
		if cur != nil && cur.Key == c.Key {
			if why != "" {
				cur.Revoked = why
			} else {
				cur.Checked = nowStr()
				if upgrade {
					if n := tillsFromVariant(r.Purchase.Variants); n > 0 {
						cur.Tills = n
					}
				}
			}
			saveConfigLocked()
		}
		cfgMu.Unlock()
		if why != "" && upgrade {
			syncLANState()
		}
	}
}

func gumroadLoop() {
	if testGumroadFast() { // Linux tests: check every few seconds
		for {
			time.Sleep(3 * time.Second)
			gumroadRecheck(true)
		}
	}
	time.Sleep(90 * time.Second) // let the program start first
	for {
		gumroadRecheck(false)
		time.Sleep(6 * time.Hour)
	}
}

// gumroadInfo is what the About and activation screens show.
func gumroadInfo() map[string]any {
	cfgMu.Lock()
	defer cfgMu.Unlock()
	return gumroadInfoLocked()
}

// gumroadInfoLocked is gumroadInfo for callers that already hold cfgMu.
func gumroadInfoLocked() map[string]any {
	out := map[string]any{"available": gumroadMainID() != "", "upgradeAvailable": gumroadUpgradeID() != "", "maxUses": gumroadMaxUses}
	show := func(g *GumroadLic) map[string]any {
		if g == nil {
			return nil
		}
		k := g.Key
		if len(k) > 8 {
			k = "…" + k[len(k)-8:]
		}
		return map[string]any{"key": k, "email": g.Email, "tills": g.Tills, "activated": g.Activated, "checked": g.Checked, "revoked": g.Revoked, "here": g.Computer == computerID()}
	}
	if m := show(cfg.Gumroad); m != nil {
		out["main"] = m
	}
	if m := show(cfg.GumroadUp); m != nil {
		out["upgrade"] = m
	}
	return out
}
