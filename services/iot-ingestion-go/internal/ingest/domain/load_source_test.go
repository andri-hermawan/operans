package domain

import "testing"

func strp(s string) *string { return &s }

func stockROM(name string) *Event {
	return &Event{Derived: Derived{GeofenceFID: new(int32), LocationCategory: strp(CategoryStockROM), SegmentName: strp(name)}}
}

func TestLoadSourceRecordedInStockROMThenKeptWhileLoaded(t *testing.T) {
	// unit kosong masuk Stock ROM → nama dicatat
	e := stockROM("Stock ROM DBU")
	ApplyVessel(nil, e)
	if e.LoadSource == nil || *e.LoadSource != "Stock ROM DBU" {
		t.Fatalf("load source = %v, want Stock ROM DBU", e.LoadSource)
	}
	// keluar ke Jembatan Timbang, status sudah loaded → nama tetap
	prev := &LiveState{VesselStatus: strp(VesselLoaded), LoadSource: e.LoadSource}
	e2 := &Event{Derived: Derived{GeofenceFID: new(int32), LocationCategory: strp("Jembatan Timbang"), SegmentName: strp("Jembatan Timbang DBU"), VesselStatus: strp(VesselLoaded)}}
	if got := nextLoadSource(prev, e2); got == nil || *got != "Stock ROM DBU" {
		t.Fatalf("saat loaded harus tetap Stock ROM DBU, got %v", got)
	}
	// melewati Stock ROM lain saat loaded → tidak berganti
	e3 := stockROM("Stock ROM CPM")
	e3.VesselStatus = strp(VesselLoaded)
	if got := nextLoadSource(prev, e3); *got != "Stock ROM DBU" {
		t.Fatalf("melewati ROM lain saat loaded tidak boleh mengganti, got %v", *got)
	}
}

func TestLoadSourceSurvivesLoadedEmptyFlicker(t *testing.T) {
	// loaded → empty (berkedip) → loaded: nama tidak boleh hilang
	prev := &LiveState{VesselStatus: strp(VesselLoaded), LoadSource: strp("Stock ROM DBU")}
	flicker := &Event{Derived: Derived{VesselStatus: strp(VesselEmpty)}}
	src := nextLoadSource(prev, flicker)
	if src == nil || *src != "Stock ROM DBU" {
		t.Fatalf("saat berkedip ke empty nama harus tetap, got %v", src)
	}
	back := &Event{Derived: Derived{VesselStatus: strp(VesselLoaded)}}
	if got := nextLoadSource(&LiveState{VesselStatus: strp(VesselEmpty), LoadSource: src}, back); got == nil || *got != "Stock ROM DBU" {
		t.Fatalf("setelah loaded lagi nama harus masih ada, got %v", got)
	}
}

func TestLoadSourceReplacedByNextStockROM(t *testing.T) {
	prev := &LiveState{VesselStatus: strp(VesselEmpty), LoadSource: strp("Stock ROM DBU")}
	if got := nextLoadSource(prev, stockROM("Stock ROM UN")); *got != "Stock ROM UN" {
		t.Fatalf("masuk Stock ROM baru harus mengganti, got %v", *got)
	}
}

func TestLoadSourceCarriedWithoutPosition(t *testing.T) {
	prev := &LiveState{VesselStatus: strp(VesselLoaded), LoadSource: strp("Stock ROM DBU")}
	e := &Event{Derived: Derived{VesselStatus: strp(VesselLoaded)}}
	if got := nextLoadSource(prev, e); got == nil || *got != "Stock ROM DBU" {
		t.Fatalf("tanpa posisi nilai lama harus dibawa, got %v", got)
	}
}

func TestLoadSourceClearedWhenLeavingStockpile(t *testing.T) {
	prev := &LiveState{VesselStatus: strp(VesselLoaded), LoadSource: strp("Stock ROM SWE"), LocationCategory: strp(CategoryStockpile)}
	out := &Event{Derived: Derived{GeofenceFID: new(int32), LocationCategory: strp("Trase Utama"), SegmentName: strp("Km 00+000 - 01+000"), VesselStatus: strp(VesselEmpty)}}
	if got := nextLoadSource(prev, out); got != nil {
		t.Fatalf("keluar Stockpile harus mengosongkan nama, got %v", *got)
	}
	// masih di dalam Stockpile → nama belum dibuang
	in := &Event{Derived: Derived{GeofenceFID: new(int32), LocationCategory: strp(CategoryStockpile), SegmentName: strp("Stockpile A"), VesselStatus: strp(VesselLoaded)}}
	if got := nextLoadSource(prev, in); got == nil || *got != "Stock ROM SWE" {
		t.Fatalf("di dalam Stockpile nama harus tetap, got %v", got)
	}
}
