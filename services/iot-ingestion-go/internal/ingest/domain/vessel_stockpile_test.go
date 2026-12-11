package domain

import "testing"

// Unit loaded di Trase Emplacement (FID 7) → masuk Stockpile Emplacement (FID 0, kategori Stockpile) → keluar.
func stockpileState(status string) *LiveState {
	fid := int32(7)
	return &LiveState{
		VesselStatus: strp(status), LastInsideFID: &fid, LastInsideVesselStatus: strp(status),
		LocationCategory: strp(CategoryStockpile), SegmentName: strp("Stockpile Emplacement"),
	}
}

func zoneEvent(fid int32, category, status string) *Event {
	return &Event{Derived: Derived{
		EquipmentStatus: strp(status), GeofenceFID: &fid, IsInsideGeofence: boolp(true),
		LocationCategory: strp(category), SegmentName: strp("zona"),
	}}
}

func TestStockpileKeepsLoadedWhileInside(t *testing.T) {
	prev := stockpileState(VesselLoaded)
	e := zoneEvent(0, CategoryStockpile, StatusRunning)
	ApplyVessel(prev, e)
	if *e.VesselStatus != VesselLoaded {
		t.Fatalf("di dalam Stockpile status tidak boleh berubah, dapat %s", *e.VesselStatus)
	}
}

func TestStockpileExitToSameTraseBecomesEmpty(t *testing.T) {
	// keluar ke Trase Emplacement (FID 7, sama dengan acuan lama) → dulu loaded, sekarang empty
	e := zoneEvent(7, "Trase Emplacement", StatusRunning)
	ApplyVessel(stockpileState(VesselLoaded), e)
	if *e.VesselStatus != VesselEmpty {
		t.Fatalf("keluar Stockpile ke trase yang sama harus empty, dapat %s", *e.VesselStatus)
	}
	if e.LastInsideFID == nil || *e.LastInsideFID != 7 || *e.LastInsideVesselStatus != VesselEmpty {
		t.Fatalf("acuan harus baru: FID 7 + empty, dapat %v %v", e.LastInsideFID, e.LastInsideVesselStatus)
	}
}

func TestStockpileExitToOtherTraseBecomesEmpty(t *testing.T) {
	// ke Trase Workshop dengan FID lebih kecil (aturan lama: turun = loaded) → harus empty
	e := zoneEvent(3, "Trase Workshop", StatusRunning)
	ApplyVessel(stockpileState(VesselLoaded), e)
	if *e.VesselStatus != VesselEmpty {
		t.Fatalf("keluar Stockpile ke trase lain harus empty, dapat %s", *e.VesselStatus)
	}
}

func TestStockpileExitToFID0AreaStaysEmptyWhileMoving(t *testing.T) {
	e := zoneEvent(0, "Emplacement", StatusRunning)
	ApplyVessel(stockpileState(VesselLoaded), e)
	if *e.VesselStatus != VesselEmpty {
		t.Fatalf("keluar ke area FID 0 sambil jalan harus empty, dapat %s", *e.VesselStatus)
	}
	if e.LastInsideFID != nil || *e.LastInsideVesselStatus != VesselEmpty {
		t.Fatalf("acuan harus kosong + empty, dapat %v %v", e.LastInsideFID, e.LastInsideVesselStatus)
	}
}

func TestStockpileExitThenStopIsUnknownThenEmptyAgain(t *testing.T) {
	e := zoneEvent(0, "Emplacement", StatusStop)
	ApplyVessel(stockpileState(VesselLoaded), e)
	if *e.VesselStatus != VesselUnknown {
		t.Fatalf("berhenti mesin mati di FID 0 tetap unknown, dapat %s", *e.VesselStatus)
	}
	// jalan lagi: tidak boleh kembali loaded
	prev := &LiveState{VesselStatus: e.VesselStatus, LastInsideFID: e.LastInsideFID, LastInsideVesselStatus: e.LastInsideVesselStatus,
		LocationCategory: strp("Emplacement")}
	e2 := zoneEvent(0, "Emplacement", StatusRunning)
	ApplyVessel(prev, e2)
	if *e2.VesselStatus != VesselEmpty {
		t.Fatalf("setelah jalan lagi harus empty, dapat %s", *e2.VesselStatus)
	}
}

func TestNonStockpileFID0AreaDoesNotResetLoaded(t *testing.T) {
	// Jembatan Timbang (FID 0) bukan tempat bongkar: loaded tetap loaded
	fid := int32(7)
	prev := &LiveState{VesselStatus: strp(VesselLoaded), LastInsideFID: &fid, LastInsideVesselStatus: strp(VesselLoaded),
		LocationCategory: strp("Jembatan Timbang")}
	e := zoneEvent(0, "Jembatan Timbang", StatusRunning)
	ApplyVessel(prev, e)
	if *e.VesselStatus != VesselLoaded {
		t.Fatalf("Jembatan Timbang tidak boleh mengubah loaded, dapat %s", *e.VesselStatus)
	}
}

func TestStockpileWithoutPositionKeepsState(t *testing.T) {
	e := &Event{} // tanpa posisi/zona
	ApplyVessel(stockpileState(VesselLoaded), e)
	if *e.VesselStatus != VesselLoaded {
		t.Fatalf("tanpa posisi status dibawa, dapat %s", *e.VesselStatus)
	}
}
