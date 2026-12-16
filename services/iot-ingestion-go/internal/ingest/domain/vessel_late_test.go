package domain

import "testing"

func late(fid *int32, status string) *Event {
	e := &Event{}
	e.GeofenceFID = fid
	e.EquipmentStatus = &status
	return e
}

func vp(fid int32, status string) *VesselPoint { return &VesselPoint{FID: &fid, Status: &status} }
func f32(v int32) *int32                          { return &v }

// Kasus DT10244 16/12/2026: titik terlambat di Km 00–01 (FID 1) tidak boleh jadi loaded hanya karena kondisi
// terakhir unit sudah maju ke FID 3–4.
func TestApplyVesselLateFrom(t *testing.T) {
	run := StatusRunning
	cases := []struct {
		name   string
		before *VesselPoint
		fid    *int32
		want   string
	}{
		{"FID sama dengan baris sebelumnya: ikut status (empty)", vp(1, VesselEmpty), f32(1), VesselEmpty},
		{"FID naik: empty", vp(1, VesselLoaded), f32(2), VesselEmpty},
		{"FID turun: loaded", vp(4, VesselEmpty), f32(3), VesselLoaded},
		{"baris sebelumnya di area FID 0: ikut statusnya", vp(0, VesselEmpty), f32(1), VesselEmpty},
		{"baris sebelumnya di area FID 0 loaded: tetap loaded", vp(0, VesselLoaded), f32(1), VesselLoaded},
		{"sekarang di area FID 0: ikut status sebelumnya", vp(1, VesselLoaded), f32(0), VesselLoaded},
		{"tanpa posisi: ikut status sebelumnya", vp(1, VesselEmpty), nil, VesselEmpty},
		{"tanpa baris sebelumnya: empty", nil, f32(1), VesselEmpty},
		{"status sebelumnya unknown dianggap tidak ada", vp(1, VesselUnknown), f32(2), VesselEmpty},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			e := late(c.fid, run)
			ApplyVesselLateFrom(c.before, e)
			if e.VesselStatus == nil || *e.VesselStatus != c.want {
				got := "<nil>"
				if e.VesselStatus != nil {
					got = *e.VesselStatus
				}
				t.Fatalf("dapat %s, seharusnya %s", got, c.want)
			}
		})
	}
}

// Perbedaan dengan ApplyVesselLate: acuan kondisi terakhir sudah di FID 4, titik lama di FID 1 → dulu loaded (salah).
func TestApplyVesselLateFromMenggantikanAcuanBasi(t *testing.T) {
	prev := &LiveState{LastInsideFID: f32(4), LastInsideVesselStatus: strp(VesselEmpty)}
	old := late(f32(1), StatusRunning)
	ApplyVesselLate(prev, old)
	if *old.VesselStatus != VesselLoaded {
		t.Fatalf("asumsi tes: cara lama menghasilkan loaded, dapat %s", *old.VesselStatus)
	}
	e := late(f32(1), StatusRunning)
	ApplyVesselLateFrom(vp(1, VesselEmpty), e)
	if *e.VesselStatus != VesselEmpty {
		t.Fatalf("cara baru harus empty, dapat %s", *e.VesselStatus)
	}
}
