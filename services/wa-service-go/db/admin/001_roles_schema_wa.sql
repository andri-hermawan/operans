-- WhatsApp service — persiapan database oleh ADMIN (dijalankan SEKALI sebagai postgres / DBA).
-- Pola sama dengan core-api, IoT, dan AI Brain.
--
--   psql -h 192.168.2.47 -p 5432 -U postgres -d simha -f db/admin/001_roles_schema_wa.sql
--
-- Password TIDAK ditulis di file ini. Setelah file selesai dijalankan, pasang password di psql:
--   \password wa_migrator
--   \password wa_service

-- 1) Dua akun: pemilik schema (hanya untuk migration) dan akun layanan
CREATE ROLE wa_migrator LOGIN;
CREATE ROLE wa_service  LOGIN CONNECTION LIMIT 10;

-- 2) Boleh masuk ke database simha
GRANT CONNECT ON DATABASE simha TO wa_migrator, wa_service;

-- 3) Schema milik WhatsApp service. wa_service diberi CREATE karena pustaka whatsmeow membuat dan memperbarui
--    tabel sesinya sendiri (whatsmeow_*) saat layanan start; tabel itu hanya berisi sesi WhatsApp.
CREATE SCHEMA wa AUTHORIZATION wa_migrator;
GRANT USAGE, CREATE ON SCHEMA wa TO wa_service;
