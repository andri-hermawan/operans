-- Tooltip unit: untuk unit bermuatan (loaded), tampilkan Stock ROM tempat muatan diterima.
-- Diisi layanan ingest (nama zona kategori "Stock ROM"); kosong = belum diketahui / tidak bermuatan.
ALTER TABLE iot.equipment_live_states ADD COLUMN load_source varchar(200);

COMMENT ON COLUMN iot.equipment_live_states.load_source IS 'Nama Stock ROM tempat unit menerima muatan (berarti hanya saat vessel_status = loaded)';
