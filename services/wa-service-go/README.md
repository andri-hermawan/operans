# WhatsApp service (Go + whatsmeow)

Pengganti server WhatsApp lama (`services/index.js`, Node.js + whatsapp-web.js). Tanpa browser/Chromium; sesi login
disimpan di database SIMHA schema `wa`. Port bawaan **8000** (sama dengan yang lama).

## Endpoint

| Endpoint | Akses | Fungsi |
|---|---|---|
| `GET /` | terbuka | status: `ready`, `message` ("Waiting for QR scan" / "WhatsApp client is ready") |
| `GET /health` | terbuka | pemeriksa hidup |
| `GET /qr` | API key (`?key=`) | **halaman login: QR disegarkan otomatis** (pakai ini untuk scan) |
| `GET /qr.png` | API key (boleh `?key=`) | gambar QR saja; 404 bila tidak sedang menunggu scan |
| `POST /logout` | API key | keluarkan nomor dari WhatsApp, lalu scan QR baru |
| `POST /send-message` | API key | `number`, `message` |
| `POST /send-media` | API key | `number`, `caption`, `file` (upload multipart **atau** URL). Selalu dikirim sebagai dokumen |
| `POST /send-group-message` | API key | `id` **atau** `name` grup, lalu `message` **atau** `file` (URL) + `caption` |

Body boleh JSON atau form. Jawaban: `{"status":true,"response":{"id":"…","timestamp":"…"}}`; gagal:
`{"status":false,"message":"…","response":"…"}` dengan kode 400 (input), 401 (API key), 404 (grup), 413 (file besar),
422 (nomor tidak terdaftar), 503 (WhatsApp belum siap).

Nomor boleh `0812-…`, `+62 812 …`, atau `62812…@c.us`; awalan 0 dianggap Indonesia (62).

### API key

Kirim di header `X-API-Key: <WA_API_KEY>` (atau `Authorization: Bearer …`). Layanan **menolak start** bila
`WA_API_KEY` kosong atau kurang dari 16 karakter. Hanya `/qr.png` yang menerima `?key=` (gambar dibuka dari browser).

```powershell
curl -X POST http://localhost:8000/send-message -H "X-API-Key: <kunci>" -H "Content-Type: application/json" -d '{"number":"0812xxxxxxx","message":"Tes"}'
```

## Persiapan sekali

1. **Admin/DBA** menjalankan `db/admin/001_roles_schema_wa.sql` sebagai `postgres`, lalu memasang password `wa_migrator` & `wa_service`.
2. Salin `.env.migrate.example` → `.env.migrate` (isi password), lalu migration (alat `migrate` yang sama dengan service lain):
   ```powershell
   migrate -path migrations -database "<MIGRATE_DATABASE_URL>" up
   ```
3. Salin `.env.example` → `.env`, isi `DATABASE_URL` dan `WA_API_KEY` (`openssl rand -hex 24`).
4. Jalankan: `go run ./cmd/wa` (atau `go build -o wa.exe ./cmd/wa`; di server lewat PM2 `operans-wa`).
5. Buka `http://localhost:8000/qr?key=<WA_API_KEY>` (QR berganti tiap 20 detik, halaman ini menyegarkannya sendiri), scan dari WhatsApp → Perangkat Tertaut. Cukup **sekali**:
   sesi tersimpan di database dan tersambung otomatis setelah restart.

Tabel sesi `whatsmeow_*` dibuat otomatis saat layanan start. Catatan pesan keluar ada di `wa.message_logs`
(jenis, tujuan, hasil; isi pesan tidak disimpan).

## Pindah dari server Node lama

Sesi lama tidak bisa dibawa: matikan server Node, scan QR sekali di layanan ini. Service IoT mengirim alert lewat
`WHATSAPP_API_URL` (`POST /send-message`, bentuk sama); tambahkan `WHATSAPP_API_KEY` di `.env` IoT yang isinya sama
dengan `WA_API_KEY` di sini.

## Struktur

```
cmd/wa/main.go                      perakitan
internal/whatsapp/                  sambungan whatsmeow, QR, pengiriman (memenuhi Gateway & Session)
internal/message/{domain,service,repository,delivery/http}   kirim pesan, unduh file, catatan
internal/session/delivery/http      /, /health, /qr.png, /logout
internal/shared/{config,middleware} .env dan penjaga API key
```
