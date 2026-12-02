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

func TestLoadSourceClearedWhenBackToEmpty(t *testing.T) {
	prev := &LiveState{VesselStatus: strp(VesselLoaded), LoadSource: strp("Stock ROM DBU")}
	e := &Event{Derived: Derived{VesselStatus: strp(VesselEmpty)}}
	if got := nextLoadSource(prev, e); got != nil {
		t.Fatalf("setelah kembali empty harus kosong, got %v", *got)
	}
}

func TestLoadSourceCarriedWithoutPosition(t *testing.T) {
	prev := &LiveState{VesselStatus: strp(VesselLoaded), LoadSource: strp("Stock ROM DBU")}
	e := &Event{Derived: Derived{VesselStatus: strp(VesselLoaded)}}
	if got := nextLoadSource(prev, e); got == nil || *got != "Stock ROM DBU" {
		t.Fatalf("tanpa posisi nilai lama harus dibawa, got %v", got)
	}
}
