-- Catatan pesan keluar WhatsApp service (audit & bahan pengembangan berikutnya: antrian, laporan, retry).
-- Isi pesan TIDAK disimpan, hanya jenis, tujuan, dan hasil kirim.
-- Tabel sesi WhatsApp (whatsmeow_*) dibuat sendiri oleh layanan saat start.
CREATE TABLE wa.message_logs (
    id            bigserial   PRIMARY KEY,
    created_at    timestamptz NOT NULL DEFAULT now(),
    kind          varchar(10) NOT NULL,           -- text | media | group
    target        varchar(100) NOT NULL,          -- nomor (62812...) atau id grup (…@g.us)
    status        varchar(10) NOT NULL,           -- sent | failed
    wa_message_id varchar(100),                   -- id pesan dari WhatsApp (bila terkirim)
    error         text,                           -- alasan gagal
    CONSTRAINT ck_message_logs_kind   CHECK (kind IN ('text', 'media', 'group')),
    CONSTRAINT ck_message_logs_status CHECK (status IN ('sent', 'failed'))
);

CREATE INDEX ix_message_logs_created_at ON wa.message_logs (created_at DESC);

GRANT SELECT, INSERT ON wa.message_logs TO wa_service;
GRANT USAGE ON SEQUENCE wa.message_logs_id_seq TO wa_service;
