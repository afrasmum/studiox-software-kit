package main

import "testing"

func TestSheetsRoundTrip(t *testing.T) {
	b, err := buildXLSX([]Sheet{{Name: "Orders", Rows: [][]string{{"Order", "Total", "Note"}, {"ORD-1", "1250.5", "A & B <ok> ධන්‍යවාද"}, {"", "", ""}, {"ORD-2", "7", ""}}, Num: []bool{false, true, false}}})
	if err != nil {
		t.Fatal(err)
	}
	sh, err := parseSheetFile("x.xlsx", b)
	if err != nil {
		t.Fatal(err)
	}
	r := sh[0].Rows
	if sh[0].Name != "Orders" || len(r) != 4 || r[1][1] != "1250.5" || r[1][2] != "A & B <ok> ධන්‍යවාද" || r[3][0] != "ORD-2" || len(r[2]) != 0 {
		t.Fatalf("%q %#v", sh[0].Name, r)
	}
	csv := buildCSV(sh[0])
	sh2, err := parseSheetFile("x.csv", csv)
	if err != nil || sh2[0].Rows[1][2] != "A & B <ok> ධන්‍යවාද" {
		t.Fatal(err, sh2)
	}
}

func TestCSVDelimiters(t *testing.T) {
	sh, err := parseSheetFile("a.csv", []byte("\xef\xbb\xbfName;Amount\r\nAsha;1500\r\n\"Silva; Ltd\";200\r\n"))
	if err != nil || sh[0].Rows[2][0] != "Silva; Ltd" || sh[0].Rows[1][1] != "1500" {
		t.Fatal(err, sh)
	}
	if _, err := parseSheetFile("a.xls", []byte{0xD0, 0xCF, 0x11, 0xE0, 1, 2}); err == nil {
		t.Fatal("old xls should be refused")
	}
}

func TestExcelDates(t *testing.T) {
	if excelDate(45658) != "2025-01-01" || excelDate(45658.5) != "2025-01-01 12:00" {
		t.Fatal(excelDate(45658), excelDate(45658.5))
	}
	if !isDateFormat(14, "") || !isDateFormat(164, "dd/mm/yyyy") || isDateFormat(164, "#,##0.00") || isDateFormat(165, `"Rs."#,##0`) {
		t.Fatal("date formats")
	}
}
