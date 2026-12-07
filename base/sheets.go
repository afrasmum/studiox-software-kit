// Reading and writing spreadsheets (Excel .xlsx and .csv) without any extra library.
//
//   - POST /api/sheet/parse?name=file.xlsx  (body = the file) → {sheets:[{name, rows:[[...]]}]}
//     used to import orders and courier sheets (delivery statuses, COD payments).
//   - POST /api/sheet/save {filename, format, sheets} → asks where to save, writes the
//     file and opens it (reports and lists exported to Excel / CSV).
//
// Old binary .xls files cannot be read: the user is asked to save them as .xlsx in Excel.
package main

import (
	"archive/zip"
	"bytes"
	"encoding/csv"
	"encoding/xml"
	"errors"
	"fmt"
	"io"
	"math"
	"path"
	"regexp"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"
)

type Sheet struct {
	Name string     `json:"name"`
	Rows [][]string `json:"rows"`
	// for writing only: numbers stay numbers in Excel
	Num []bool `json:"num,omitempty"` // which columns are numbers (writing)
}

const maxSheetRows = 200000

func parseSheetFile(name string, b []byte) ([]Sheet, error) {
	if len(b) == 0 {
		return nil, errors.New("The file is empty")
	}
	if bytes.HasPrefix(b, []byte{0xD0, 0xCF, 0x11, 0xE0}) {
		return nil, errors.New("This is an old Excel file (.xls). Please open it in Excel, choose File → Save As → \"Excel Workbook (.xlsx)\", and import the new file.")
	}
	if bytes.HasPrefix(b, []byte("PK")) {
		return parseXLSX(b)
	}
	return parseCSV(name, b)
}

/* ---------------- CSV ---------------- */

func parseCSV(name string, b []byte) ([]Sheet, error) {
	b = bytes.TrimPrefix(b, []byte{0xEF, 0xBB, 0xBF})
	if !utf8.Valid(b) { // Excel on Windows may save CSV in the Windows-1252 code page
		r := make([]rune, 0, len(b))
		for _, c := range b {
			r = append(r, rune(c))
		}
		b = []byte(string(r))
	}
	first := string(b)
	if i := strings.IndexByte(first, '\n'); i >= 0 {
		first = first[:i]
	}
	delim := ','
	best := strings.Count(first, ",")
	for _, d := range []rune{';', '\t', '|'} {
		if n := strings.Count(first, string(d)); n > best {
			best, delim = n, d
		}
	}
	rd := csv.NewReader(bytes.NewReader(b))
	rd.Comma = delim
	rd.LazyQuotes = true
	rd.FieldsPerRecord = -1
	var rows [][]string
	for {
		rec, err := rd.Read()
		if err == io.EOF {
			break
		}
		if err != nil {
			return nil, fmt.Errorf("This file could not be read as CSV (%v)", err)
		}
		for i := range rec {
			rec[i] = strings.TrimSpace(rec[i])
		}
		rows = append(rows, rec)
		if len(rows) > maxSheetRows {
			return nil, errors.New("This file has too many rows (more than 200,000)")
		}
	}
	n := strings.TrimSuffix(path.Base(strings.ReplaceAll(name, "\\", "/")), path.Ext(name))
	if n == "" || n == "." {
		n = "Sheet1"
	}
	return []Sheet{{Name: n, Rows: trimRows(rows)}}, nil
}

func trimRows(rows [][]string) [][]string {
	out := rows[:0]
	for _, r := range rows {
		last := -1
		for i, c := range r {
			if strings.TrimSpace(c) != "" {
				last = i
			}
		}
		if last < 0 {
			out = append(out, []string{})
			continue
		}
		out = append(out, r[:last+1])
	}
	for len(out) > 0 && len(out[len(out)-1]) == 0 { // drop empty rows at the end
		out = out[:len(out)-1]
	}
	return out
}

/* ---------------- XLSX reading ---------------- */

type xRel struct {
	ID     string `xml:"Id,attr"`
	Target string `xml:"Target,attr"`
}

func zipRead(z *zip.Reader, name string) []byte {
	name = strings.TrimPrefix(name, "/")
	for _, f := range z.File {
		if strings.EqualFold(f.Name, name) {
			rc, err := f.Open()
			if err != nil {
				return nil
			}
			b, _ := io.ReadAll(io.LimitReader(rc, 400<<20))
			rc.Close()
			return b
		}
	}
	return nil
}

// textOf collects all <t> text inside an element (shared strings and inline strings with formatting runs).
func textOf(d *xml.Decoder, start xml.StartElement) string {
	var sb strings.Builder
	depth, inT, inRPh := 0, false, false
	for {
		tok, err := d.Token()
		if err != nil {
			return sb.String()
		}
		switch t := tok.(type) {
		case xml.StartElement:
			depth++
			if t.Name.Local == "t" && !inRPh {
				inT = true
			}
			if t.Name.Local == "rPh" { // phonetic hints are not part of the text
				inRPh = true
			}
		case xml.EndElement:
			if depth == 0 {
				return sb.String()
			}
			depth--
			if t.Name.Local == "t" {
				inT = false
			}
			if t.Name.Local == "rPh" {
				inRPh = false
			}
		case xml.CharData:
			if inT {
				sb.Write(t)
			}
		}
	}
}

var cellRefRe = regexp.MustCompile(`^([A-Z]+)(\d+)$`)

func colIndex(letters string) int {
	n := 0
	for _, c := range letters {
		n = n*26 + int(c-'A'+1)
	}
	return n - 1
}

func isDateFormat(id int, code string) bool {
	if (id >= 14 && id <= 22) || (id >= 45 && id <= 47) || (id >= 27 && id <= 36) || (id >= 50 && id <= 58) {
		return true
	}
	if code == "" {
		return false
	}
	c := strings.ToLower(code)
	c = regexp.MustCompile(`"[^"]*"|\[[^\]]*\]|\\.`).ReplaceAllString(c, "") // drop quoted text, colours, escapes
	return strings.ContainsAny(c, "dy") || (strings.Contains(c, "m") && (strings.Contains(c, "h") || strings.Contains(c, "s")))
}

func excelDate(v float64) string {
	if v < 1 || v > 2958465 {
		return strconv.FormatFloat(v, 'f', -1, 64)
	}
	base := time.Date(1899, 12, 30, 0, 0, 0, 0, time.UTC)
	days := math.Floor(v)
	secs := math.Round((v - days) * 86400)
	t := base.AddDate(0, 0, int(days)).Add(time.Duration(secs) * time.Second)
	if secs == 0 {
		return t.Format("2006-01-02")
	}
	return t.Format("2006-01-02 15:04")
}

func numText(s string) string {
	f, err := strconv.ParseFloat(s, 64)
	if err != nil {
		return s
	}
	if f == math.Trunc(f) && math.Abs(f) < 1e15 {
		return strconv.FormatInt(int64(f), 10)
	}
	return strconv.FormatFloat(math.Round(f*1e9)/1e9, 'f', -1, 64)
}

func parseXLSX(b []byte) ([]Sheet, error) {
	z, err := zip.NewReader(bytes.NewReader(b), int64(len(b)))
	if err != nil {
		return nil, errors.New("This Excel file could not be opened. It may be damaged or password protected.")
	}
	wb := zipRead(z, "xl/workbook.xml")
	if wb == nil {
		return nil, errors.New("This file is not an Excel workbook (.xlsx)")
	}
	// sheets and where they are
	var w struct {
		Sheets []struct {
			Name  string `xml:"name,attr"`
			RID   string `xml:"http://schemas.openxmlformats.org/officeDocument/2006/relationships id,attr"`
			State string `xml:"state,attr"`
		} `xml:"sheets>sheet"`
	}
	xml.Unmarshal(wb, &w)
	var rels struct {
		R []xRel `xml:"Relationship"`
	}
	xml.Unmarshal(zipRead(z, "xl/_rels/workbook.xml.rels"), &rels)
	target := map[string]string{}
	for _, r := range rels.R {
		t := r.Target
		if strings.HasPrefix(t, "/") {
			t = strings.TrimPrefix(t, "/")
		} else {
			t = path.Clean("xl/" + t)
		}
		target[r.ID] = t
	}
	// shared strings
	var shared []string
	if ss := zipRead(z, "xl/sharedStrings.xml"); ss != nil {
		d := xml.NewDecoder(bytes.NewReader(ss))
		for {
			tok, err := d.Token()
			if err != nil {
				break
			}
			if se, ok := tok.(xml.StartElement); ok && se.Name.Local == "si" {
				shared = append(shared, textOf(d, se))
			}
		}
	}
	// which cell styles are dates
	var st struct {
		NumFmts []struct {
			ID   int    `xml:"numFmtId,attr"`
			Code string `xml:"formatCode,attr"`
		} `xml:"numFmts>numFmt"`
		Xfs []struct {
			NumFmtID int `xml:"numFmtId,attr"`
		} `xml:"cellXfs>xf"`
	}
	xml.Unmarshal(zipRead(z, "xl/styles.xml"), &st)
	codes := map[int]string{}
	for _, f := range st.NumFmts {
		codes[f.ID] = f.Code
	}
	dateStyle := make([]bool, len(st.Xfs))
	for i, x := range st.Xfs {
		dateStyle[i] = isDateFormat(x.NumFmtID, codes[x.NumFmtID])
	}

	var out []Sheet
	for _, s := range w.Sheets {
		if s.State == "hidden" || s.State == "veryHidden" {
			continue
		}
		data := zipRead(z, target[s.RID])
		if data == nil {
			continue
		}
		rows, err := readSheetXML(data, shared, dateStyle)
		if err != nil {
			return nil, err
		}
		out = append(out, Sheet{Name: s.Name, Rows: trimRows(rows)})
	}
	if len(out) == 0 {
		return nil, errors.New("No sheets with data were found in this Excel file")
	}
	return out, nil
}

func readSheetXML(data []byte, shared []string, dateStyle []bool) ([][]string, error) {
	d := xml.NewDecoder(bytes.NewReader(data))
	var rows [][]string
	rowNo := 0
	var cur []string
	inRow := false
	for {
		tok, err := d.Token()
		if err == io.EOF {
			break
		}
		if err != nil {
			return nil, errors.New("This Excel file could not be read (damaged sheet)")
		}
		se, ok := tok.(xml.StartElement)
		if !ok {
			if ee, ok := tok.(xml.EndElement); ok && ee.Name.Local == "row" && inRow {
				for len(rows) < rowNo-1 {
					rows = append(rows, []string{})
				}
				rows = append(rows, cur)
				inRow = false
				if len(rows) > maxSheetRows {
					return nil, errors.New("This file has too many rows (more than 200,000)")
				}
			}
			continue
		}
		switch se.Name.Local {
		case "row":
			inRow = true
			cur = nil
			rowNo = len(rows) + 1
			for _, a := range se.Attr {
				if a.Name.Local == "r" {
					if n, err := strconv.Atoi(a.Value); err == nil {
						rowNo = n
					}
				}
			}
		case "c":
			var ref, typ string
			style := -1
			for _, a := range se.Attr {
				switch a.Name.Local {
				case "r":
					ref = a.Value
				case "t":
					typ = a.Value
				case "s":
					style, _ = strconv.Atoi(a.Value)
				}
			}
			col := len(cur)
			if m := cellRefRe.FindStringSubmatch(ref); m != nil {
				col = colIndex(m[1])
			}
			// read the cell's value
			var v, inline string
			depth := 0
			for {
				t2, err := d.Token()
				if err != nil {
					break
				}
				if s2, ok := t2.(xml.StartElement); ok {
					if s2.Name.Local == "v" {
						var x string
						d.DecodeElement(&x, &s2)
						v = x
						continue
					}
					if s2.Name.Local == "is" {
						inline = textOf(d, s2)
						continue
					}
					depth++
				}
				if _, ok := t2.(xml.EndElement); ok {
					if depth == 0 {
						break
					}
					depth--
				}
			}
			text := ""
			switch typ {
			case "s":
				if i, err := strconv.Atoi(strings.TrimSpace(v)); err == nil && i >= 0 && i < len(shared) {
					text = shared[i]
				}
			case "inlineStr":
				text = inline
			case "str", "e":
				text = v
			case "b":
				if v == "1" {
					text = "TRUE"
				} else {
					text = "FALSE"
				}
			default:
				if v != "" {
					if style >= 0 && style < len(dateStyle) && dateStyle[style] {
						if f, err := strconv.ParseFloat(v, 64); err == nil {
							text = excelDate(f)
							break
						}
					}
					text = numText(v)
				}
			}
			if col > 16383 {
				continue
			}
			for len(cur) <= col {
				cur = append(cur, "")
			}
			cur[col] = strings.TrimSpace(text)
		}
	}
	return rows, nil
}

/* ---------------- writing ---------------- */

func colName(i int) string {
	s := ""
	for i++; i > 0; i = (i - 1) / 26 {
		s = string(rune('A'+(i-1)%26)) + s
	}
	return s
}

func xmlEsc(s string) string {
	var b bytes.Buffer
	for _, r := range s {
		if r < 0x20 && r != '\t' && r != '\n' && r != '\r' { // not allowed in XML
			continue
		}
		switch r {
		case '<':
			b.WriteString("&lt;")
		case '>':
			b.WriteString("&gt;")
		case '&':
			b.WriteString("&amp;")
		case '"':
			b.WriteString("&quot;")
		default:
			b.WriteRune(r)
		}
	}
	return b.String()
}

var badSheetChars = regexp.MustCompile(`[\\/?*\[\]:]`)

func buildXLSX(sheets []Sheet) ([]byte, error) {
	var buf bytes.Buffer
	z := zip.NewWriter(&buf)
	add := func(name, body string) {
		w, _ := z.Create(name)
		io.WriteString(w, body)
	}
	if len(sheets) == 0 {
		sheets = []Sheet{{Name: "Sheet1"}}
	}
	var ov, wbs, rels strings.Builder
	used := map[string]bool{}
	for i, s := range sheets {
		n := strings.TrimSpace(badSheetChars.ReplaceAllString(s.Name, "-"))
		if n == "" {
			n = "Sheet" + strconv.Itoa(i+1)
		}
		if r := []rune(n); len(r) > 31 {
			n = string(r[:31])
		}
		for used[strings.ToLower(n)] {
			n = n[:min(len(n), 28)] + strconv.Itoa(i+1)
		}
		used[strings.ToLower(n)] = true
		fmt.Fprintf(&ov, `<Override PartName="/xl/worksheets/sheet%d.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`, i+1)
		fmt.Fprintf(&wbs, `<sheet name="%s" sheetId="%d" r:id="rId%d"/>`, xmlEsc(n), i+1, i+1)
		fmt.Fprintf(&rels, `<Relationship Id="rId%d" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet%d.xml"/>`, i+1, i+1)

		// column widths from the content
		widths := map[int]int{}
		for _, r := range s.Rows {
			for c, v := range r {
				if l := utf8.RuneCountInString(v); l > widths[c] {
					widths[c] = l
				}
			}
		}
		var sh strings.Builder
		sh.WriteString(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">`)
		sh.WriteString(`<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`)
		if len(widths) > 0 {
			sh.WriteString("<cols>")
			for c := 0; c < 16384; c++ {
				wd, ok := widths[c]
				if !ok {
					if c > 300 {
						break
					}
					continue
				}
				fmt.Fprintf(&sh, `<col min="%d" max="%d" width="%d" customWidth="1"/>`, c+1, c+1, max(8, min(wd+2, 60)))
			}
			sh.WriteString("</cols>")
		}
		sh.WriteString("<sheetData>")
		for ri, r := range s.Rows {
			fmt.Fprintf(&sh, `<row r="%d">`, ri+1)
			for c, v := range r {
				if v == "" {
					continue
				}
				ref := colName(c) + strconv.Itoa(ri+1)
				style := ""
				if ri == 0 {
					style = ` s="1"`
				}
				isNum := ri > 0 && c < len(s.Num) && s.Num[c]
				if isNum {
					if _, err := strconv.ParseFloat(v, 64); err == nil {
						fmt.Fprintf(&sh, `<c r="%s" s="2"><v>%s</v></c>`, ref, v)
						continue
					}
				}
				fmt.Fprintf(&sh, `<c r="%s" t="inlineStr"%s><is><t xml:space="preserve">%s</t></is></c>`, ref, style, xmlEsc(v))
			}
			sh.WriteString("</row>")
		}
		sh.WriteString("</sheetData></worksheet>")
		add(fmt.Sprintf("xl/worksheets/sheet%d.xml", i+1), sh.String())
	}
	add("[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>`+ov.String()+`</Types>`)
	add("_rels/.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`)
	add("xl/workbook.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>`+wbs.String()+`</sheets></workbook>`)
	add("xl/_rels/workbook.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">`+rels.String()+fmt.Sprintf(`<Relationship Id="rId%d" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>`, len(sheets)+1)+`</Relationships>`)
	add("xl/styles.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.##"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF1EBFD"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf numFmtId="164" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`)
	if err := z.Close(); err != nil {
		return nil, err
	}
	return buf.Bytes(), nil
}

func buildCSV(s Sheet) []byte {
	var buf bytes.Buffer
	buf.Write([]byte{0xEF, 0xBB, 0xBF}) // so Excel reads it as UTF-8
	w := csv.NewWriter(&buf)
	w.UseCRLF = true
	for _, r := range s.Rows {
		w.Write(r)
	}
	w.Flush()
	return buf.Bytes()
}
