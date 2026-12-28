package domain

// Kode status muatan (ADR 0004).
const (
	VesselLoaded  = "loaded"
	VesselEmpty   = "empty"
	VesselUnknown = "unknown"
)

// VesselStatus = aturan status muatan SISTEM LAMA (calculators/vessel-status.ts; keputusan Fase C):
//
//	unit stop & di luar zona (fid 0)          → unknown
//	di luar zona                              → status zona terakhir di dalam (belum ada → empty)
//	ORIG_FID naik dibanding zona terakhir      → empty  (kembali kosong)
//	ORIG_FID turun                             → loaded (membawa muatan)
//	sama                                       → status sebelumnya (belum ada → empty)
//
// Tambahan (applyVesselStatus): keluar dari zona kategori Stockpile → acuan dibuang, status empty (lihat leftStockpile).
//
// lastFID/lastStatus = zona TERAKHIR di dalam peta (fid ≠ 0) beserta status muatan saat itu.
func VesselStatus(fid int32, lastFID *int32, lastStatus *string, equipmentStatus string) string {
	if fid == 0 && equipmentStatus == StatusStop {
		return VesselUnknown
	}
	var previous string
	if lastStatus != nil && (*lastStatus == VesselLoaded || *lastStatus == VesselEmpty) {
		previous = *lastStatus
	}
	orEmpty := func(s string) string {
		if s == "" {
			return VesselEmpty
		}
		return s
	}
	if fid == 0 {
		return orEmpty(previous)
	}
	if lastFID != nil && *lastFID != 0 {
		switch {
		case fid > *lastFID:
			return VesselEmpty
		case fid < *lastFID:
			return VesselLoaded
		default:
			return orEmpty(previous)
		}
	}
	return VesselEmpty
}

// TypeDumpTruck = KODE tipe master (core.equipment_types) Dump Truck: satu-satunya tipe unit yang punya status muatan
// loaded/empty (keputusan 2026-11-17). Memakai kode, bukan nama, agar mengganti nama tipe di master tidak mengubah perilaku.
const TypeDumpTruck = "DT"

// hasVesselLogic: unit tanpa tipe diperlakukan seperti Dump Truck (data induk belum lengkap, perilaku lama).
func hasVesselLogic(e *Event) bool {
	return e.EquipmentType == nil || *e.EquipmentType == TypeDumpTruck
}

// NonDumpVessel = status muatan unit BUKAN Dump Truck (Water/Fuel Truck, dll.): tidak pernah loaded/empty.
//
//	di dalam zona   → kosong (nil)
//	di luar zona    → unknown (off-track)
//	posisi/zona tidak diketahui → kosong, kecuali ada status sebelumnya yang dibawa pemanggil
func NonDumpVessel(e *Event) *string {
	if e.IsInsideGeofence != nil && !*e.IsInsideGeofence {
		u := VesselUnknown
		return &u
	}
	return nil
}

func operationOf(e *Event) string {
	if e.EquipmentStatus != nil {
		return *e.EquipmentStatus
	}
	return ""
}

// ApplyVessel mengisi status muatan event dari kondisi terakhir unit (prev, boleh nil) dan
// memperbarui acuan "zona terakhir di dalam". Hanya untuk data BERURUTAN (bukan data terlambat).
// Tanpa posisi (zona tidak diketahui) → status & acuan dibawa dari kondisi sebelumnya; unit yang belum punya
// kondisi sebelumnya dianggap di luar zona (fid 0) sehingga hasilnya tetap terisi (empty / unknown), seperti sistem lama.
func ApplyVessel(prev *LiveState, e *Event) {
	applyVesselStatus(prev, e)
	e.LoadSource = nextLoadSource(prev, e)
}

// CategoryStockROM = kategori zona tempat unit menerima muatan (geo.zones.category).
const CategoryStockROM = "Stock ROM"

// nextLoadSource = nama Stock ROM tempat unit menerima muatan.
//   - unit berada di Stock ROM dan belum membawa muatan → nama zona itu (status loaded sering baru terbaca setelah unit
//     keluar dari Stock ROM, jadi nama harus dicatat selagi unit di dalamnya)
//   - sedang membawa muatan → tetap (melewati Stock ROM lain tidak mengubahnya)
//   - keluar dari zona Stockpile (muatan dibongkar) → DIKOSONGKAN; tanpa ini nama siklus lama muncul lagi di siklus
//     berikutnya yang berstatus loaded tanpa melewati Stock ROM (mis. loaded karena ORIG_FID turun)
//   - kembali empty → TIDAK dikosongkan: sensor muatan sering berkedip loaded/empty (bisa dalam hitungan detik), dan
//     nama harus masih ada saat loaded lagi. Nama lama hanya tidak ditampilkan saat empty, dan diganti ketika unit
//     masuk Stock ROM berikutnya (setiap siklus angkut selalu diawali dari Stock ROM).
//
// Tanpa posisi, nilai lama dibawa. Wajib dipanggil SETELAH status muatan event terisi.
func nextLoadSource(prev *LiveState, e *Event) *string {
	if !hasVesselLogic(e) {
		return nil
	}
	var source *string
	prevLoaded := false
	if prev != nil {
		source = prev.LoadSource
		prevLoaded = prev.VesselStatus != nil && *prev.VesselStatus == VesselLoaded
		if leftStockpile(prev, e) {
			source, prevLoaded = nil, false
		}
	}
	if !prevLoaded && e.LocationCategory != nil && *e.LocationCategory == CategoryStockROM && e.SegmentName != nil {
		name := *e.SegmentName
		source = &name
	}
	return source
}

// CategoryStockpile = kategori zona tempat unit membongkar muatan (geo.zones.category), mis. Stockpile Emplacement.
// Zona ini ber-ORIG_FID 0, jadi tidak pernah ikut aturan naik/turun FID.
const CategoryStockpile = "Stockpile"

// leftStockpile = true pada titik pertama setelah unit KELUAR dari zona Stockpile (posisi diketahui).
// Selama di dalam zona, status tidak diubah. Begitu keluar, unit pasti sudah membongkar muatan:
// acuan "zona terakhir di dalam" dibuang dan status menjadi empty. Tanpa ini, kembali ke trase yang sama
// (FID sama dengan acuan lama) malah memulihkan loaded.
func leftStockpile(prev *LiveState, e *Event) bool {
	if prev == nil || e.GeofenceFID == nil {
		return false
	}
	wasIn := prev.LocationCategory != nil && *prev.LocationCategory == CategoryStockpile
	nowIn := e.LocationCategory != nil && *e.LocationCategory == CategoryStockpile
	return wasIn && !nowIn
}

func applyVesselStatus(prev *LiveState, e *Event) {
	if !hasVesselLogic(e) {
		e.VesselStatus, e.LastInsideFID, e.LastInsideVesselStatus = NonDumpVessel(e), nil, nil
		return
	}
	var lastFID *int32
	var lastStatus, prevVessel *string
	if prev != nil {
		lastFID, lastStatus, prevVessel = prev.LastInsideFID, prev.LastInsideVesselStatus, prev.VesselStatus
	}
	if leftStockpile(prev, e) { // muatan sudah dibongkar: acuan lama dibuang, mulai dari kosong
		empty := VesselEmpty
		lastFID, lastStatus = nil, &empty
	}
	if e.GeofenceFID == nil {
		e.VesselStatus, e.LastInsideFID, e.LastInsideVesselStatus = prevVessel, lastFID, lastStatus
		if e.VesselStatus == nil {
			status := VesselStatus(0, lastFID, lastStatus, operationOf(e))
			e.VesselStatus = &status
		}
		return
	}
	op := operationOf(e)
	fid := *e.GeofenceFID
	status := VesselStatus(fid, lastFID, lastStatus, op)
	e.VesselStatus = &status
	if fid != 0 {
		e.LastInsideFID, e.LastInsideVesselStatus = &fid, &status
	} else {
		e.LastInsideFID, e.LastInsideVesselStatus = lastFID, lastStatus
	}
}

// VesselPoint = zona (ORIG_FID) dan status muatan pada SATU baris telemetry yang sudah tersimpan.
type VesselPoint struct {
	FID    *int32
	Status *string
}

// ApplyVesselLateFrom mengisi status muatan data TERLAMBAT dari baris telemetry unit SEBELUM waktu data ini
// (before = baris tersimpan terakhir yang lebih lama; nil = tidak ada).
//
// Mengapa bukan memakai acuan kondisi terakhir (ApplyVesselLate): data terlambat itu terjadi SEBELUM kondisi
// terakhir, sedangkan acuan sudah maju ke zona yang lebih jauh. Zona data lama hampir selalu ber-FID lebih kecil dari
// acuan itu, sehingga terbaca "FID turun = loaded" padahal unit masih kosong (status muatan berkedip loaded di tengah empty).
// Dengan membandingkan ke baris sebelumnya pada waktunya sendiri, aturan naik/turun FID tetap berlaku di urutan yang benar.
//
//	zona & baris sebelumnya sama-sama di dalam peta (fid ≠ 0) → aturan naik/turun FID terhadap baris sebelumnya
//	selain itu (salah satunya fid 0 / tanpa posisi)           → ikut status baris sebelumnya
func ApplyVesselLateFrom(before *VesselPoint, e *Event) {
	if !hasVesselLogic(e) {
		e.VesselStatus = NonDumpVessel(e)
		return
	}
	var prevStatus *string
	if before != nil && before.Status != nil && (*before.Status == VesselLoaded || *before.Status == VesselEmpty) {
		prevStatus = before.Status
	}
	var status string
	switch {
	case e.GeofenceFID != nil && *e.GeofenceFID != 0 && before != nil && before.FID != nil && *before.FID != 0:
		status = VesselStatus(*e.GeofenceFID, before.FID, prevStatus, operationOf(e))
	case prevStatus != nil:
		status = *prevStatus
	default:
		var fid int32
		if e.GeofenceFID != nil {
			fid = *e.GeofenceFID
		}
		status = VesselStatus(fid, nil, nil, operationOf(e))
	}
	e.VesselStatus = &status
}

// ApplyVesselLate mengisi status muatan untuk data TERLAMBAT (alat sempat offline lalu mengirim ulang data lama)
// tanpa baris pembanding (cadangan bila ApplyVesselLateFrom tidak bisa dipakai, mis. database tidak terjangkau).
// Urutan data ini tidak diketahui, jadi acuan "zona terakhir di dalam" dipakai apa adanya dan TIDAK diperbarui
// (kondisi terakhir unit tidak boleh terganggu data lama). Hasilnya perkiraan, tetapi kolom tidak pernah kosong.
func ApplyVesselLate(prev *LiveState, e *Event) {
	if !hasVesselLogic(e) {
		e.VesselStatus = NonDumpVessel(e)
		return
	}
	var lastFID *int32
	var lastStatus, prevVessel *string
	if prev != nil {
		lastFID, lastStatus, prevVessel = prev.LastInsideFID, prev.LastInsideVesselStatus, prev.VesselStatus
	}
	if e.GeofenceFID == nil && prevVessel != nil { // tanpa posisi: ikut status terakhir unit
		e.VesselStatus = prevVessel
		return
	}
	var fid int32
	if e.GeofenceFID != nil {
		fid = *e.GeofenceFID
	}
	status := VesselStatus(fid, lastFID, lastStatus, operationOf(e))
	e.VesselStatus = &status
}
