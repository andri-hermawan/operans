// Hitung isi tangki silinder horizontal dari tinggi cairan.
// Tangki rebah tidak linear: di tengah, tiap mm menambah lebih banyak liter daripada di dasar atau puncak.
// Dipakai sebagai pengganti sementara; nanti diganti tabel kalibrasi asli dari database.

/** Volume (liter) pada tinggi `height` (mm). `capacity` liter = volume saat penuh, `maxHeight` mm = diameter tangki. */
export function volumeAtHeight(capacity: number, maxHeight: number, height: number): number {
  const radius = maxHeight / 2
  const u = Math.max(-1, Math.min(1, (radius - height) / radius))
  return (capacity * (Math.acos(u) - u * Math.sqrt(1 - u * u))) / Math.PI
}

/** Kebalikannya: tinggi (mm) untuk volume tertentu (pencarian biner, cukup untuk menggambar garis batas). */
export function heightAtVolume(capacity: number, maxHeight: number, volume: number): number {
  let low = 0
  let high = maxHeight
  for (let i = 0; i < 30; i++) {
    const mid = (low + high) / 2
    if (volumeAtHeight(capacity, maxHeight, mid) < volume) low = mid
    else high = mid
  }
  return low
}
