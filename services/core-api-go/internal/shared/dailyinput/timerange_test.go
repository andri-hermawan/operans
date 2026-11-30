package dailyinput

import (
	"strings"
	"testing"
	"time"

	shiftdomain "simha/core-api/internal/shift/domain"
)

func rangeFixture() (*ProjectData, shiftdomain.Shift) {
	return &ProjectData{Loc: time.UTC}, shiftdomain.Shift{Code: "SHIFT_1", Name: "Shift 1", Start: "06:00", End: "18:00"}
}

func str(s string) *string { return &s }

// Pasangan biasa (Status Breakdown, Work Hour): jam mulai & selesai harus bersamaan.
func TestRangeMulaiTanpaSelesaiDitolakBilaTidakOpenEnd(t *testing.T) {
	pd, sh := rangeFixture()
	var errs []RowIssue
	pd.Range(sh, "2026-11-30", true, str("08:00"), nil, nil, RangeCols{Start: "a_start", End: "a_end", Hours: "a_hours"}, &errs)
	if len(errs) != 1 || !strings.Contains(errs[0].Message, "bersamaan") {
		t.Fatalf("harus ditolak: %+v", errs)
	}
}

// Rain & Slippery (OpenEnd): hujan baru mulai → hanya jam mulai tersimpan, belum ada selesai & total.
func TestRangeOpenEnd(t *testing.T) {
	pd, sh := rangeFixture()
	cols := RangeCols{Start: "rain_start", End: "rain_stop", Hours: "rain_hours", OpenEnd: true}

	var errs []RowIssue
	start, end, hours := pd.Range(sh, "2026-11-30", true, str("08:00"), str(""), nil, cols, &errs)
	if len(errs) != 0 || start == nil || end != nil || hours != nil {
		t.Fatalf("mulai saja: start=%v end=%v hours=%v errs=%+v", start, end, hours, errs)
	}

	// diisi selesai belakangan → total dihitung
	errs = nil
	start, end, hours = pd.Range(sh, "2026-11-30", true, str("08:00"), str("09:30"), nil, cols, &errs)
	if len(errs) != 0 || start == nil || end == nil || hours == nil || *hours != 1.5 {
		t.Fatalf("lengkap: hours=%v errs=%+v", hours, errs)
	}

	// selesai tanpa mulai tetap ditolak
	errs = nil
	pd.Range(sh, "2026-11-30", true, nil, str("09:30"), nil, cols, &errs)
	if len(errs) != 1 || !strings.Contains(errs[0].Message, "wajib diisi") {
		t.Fatalf("selesai tanpa mulai harus ditolak: %+v", errs)
	}

	// selesai lebih awal dari mulai tetap ditolak
	errs = nil
	pd.Range(sh, "2026-11-30", true, str("10:00"), str("09:00"), nil, cols, &errs)
	if len(errs) != 1 {
		t.Fatalf("selesai < mulai harus ditolak: %+v", errs)
	}
}
