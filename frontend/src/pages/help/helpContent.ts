// Isi halaman Help: pertanyaan / istilah per kelompok halaman (urutan = urutan menu).
// Menambah penjelasan = menambah satu objek { q, a } di kelompok yang sesuai. `a` = satu paragraf per elemen array.

export interface HelpItem {
  /** Pertanyaan atau istilah. */
  q: string
  /** Jawaban, satu paragraf per elemen. */
  a: string[]
}

export interface HelpGroup {
  key: string
  title: string
  /** Halaman yang dibahas, ditampilkan sebagai keterangan singkat. */
  pages: string
  items: HelpItem[]
}

export const HELP_GROUPS: HelpGroup[] = [
  {
    key: 'umum',
    title: 'Umum',
    pages: 'Berlaku di semua halaman',
    items: [
      {
        q: 'Apa itu Tanggal Operasional?',
        a: ['Tanggal yang dihitung sejak shift DIMULAI, bukan tanggal kalender saat data masuk.', 'Contoh: Shift 2 yang mulai 18:00 tanggal 27 dan selesai 06:00 tanggal 28 tetap tanggal operasional 27.'],
      },
      {
        q: 'Jam berapa Shift 1 dan Shift 2?',
        a: ['Jam shift diatur per project di System Data → Shift, jadi bisa berbeda antar project.', 'Laporan Cycle Based On Distance memakai jendela sendiri: Shift 1 06:30–18:30 dan Shift 2 18:30–06:30 hari berikutnya.'],
      },
      {
        q: 'Apa arti status Running, Idle, Stop, Offline, dan Breakdown?',
        a: [
          'Running: unit bergerak. Idle: mesin hidup tetapi diam (speed = 0).', 
          'Stop: mesin mati.',
          'Offline: sinyal GSM hilang atau unit tidak mengirim data selama beberapa menit; status yang tampil adalah kondisi terakhir yang diterima.',
          'Breakdown: unit tercatat rusak di Status Breakdown. Status ini menimpa status operasi di tampilan.',
        ],
      },
      {
        q: 'Apa arti status muatan Loaded, Empty, dan Unknown?',
        a: [
          'Hanya Dump Truck yang punya status muatan.', 
          'Loaded = membawa muatan.', 
          'Empty = kosong.',
          'Unknown = unit berhenti di luar zona hauling sehingga muatannya tidak bisa ditentukan.',
          'Status Loaded dibaca dari zona peta FID (besar ke kecil) dan Status Empty dibaca dari zona peta FID (kecil ke besar).',
        ],
      },
      {
        q: 'Kenapa unit mitra (kode berawalan DT8) tidak ikut dihitung?',
        a: ['Unit berkode DT8… adalah unit mitra. Produksi, Rincian per asset, dan beberapa laporan hanya menghitung unit milik sendiri.'],
      },
      {
        q: 'Kenapa saya tidak bisa membuka suatu halaman?',
        a: ['Halaman yang tampil diatur per project, role, dan user oleh superadmin di System Data → Hak Akses. Hubungi superadmin bila butuh akses tambahan.'],
      },
    ],
  },
  {
    key: 'dashboard',
    title: 'Dashboard',
    pages: 'Dashboard',
    items: [
      {
        q: 'Angka di Dashboard mengikuti apa?',
        a: ['Filter Tanggal dan Shift di kanan atas. Pengecualian: bab 1 (Kondisi armada) dan tabel Sisa fuel menampilkan kondisi live saat ini dan tidak mengikuti filter.'],
      },
      {
        q: 'Apa beda Total Asset, Online, Offline, dan Not Connected?',
        a: [
          'Total Asset: semua asset yang punya kondisi live.', 
          'Online: semua asset yang terhubung dan mengirim data ke server.', 
          'Offline: semua asset yang tidak mengirim data keserver dengan indikasi tidak diposisi mendapat signal internet.',
          'Not Connected: semua asset yang tidak mengirim satu pun data keserver dengan indikasi device tidak menyala (perlu dilakukan pengecekan).',
          'Klik pada informasi tersebut untuk melihat daftar unit di balik angka itu.',
        ],
      },
      {
        q: 'Apa itu PA (Physical Availability)?',
        a: ['PA % = (jam tersedia − jam breakdown) ÷ jam tersedia × 100. Jam tersedia = 12 jam untuk satu shift, 24 jam untuk semua shift.', 'Warna: hijau 90% ke atas, kuning 75–89%, merah di bawah 75%.'],
      },
      {
        q: 'Apa itu Utilization?',
        a: ['Utilization % = jam running ÷ jam tersedia. Semakin besar berarti unit semakin banyak dipakai bergerak.'],
      },
      {
        q: 'Apa arti BBM turun, BBM terisi, dan Burn ratio?',
        a: ['BBM turun: total penurunan fuel di tangki pada shift itu (pemakaian).',
            'BBM terisi: total kenaikan fuel (pengisian).', 
            'Burn ratio (km/L): jarak tempuh per liter fuel. Semakin besar semakin irit.'],
      },
      {
        q: 'Bagaimana membaca tabel Sisa fuel di tangki?',
        a: [
          'Sisa (L): sisa fuel saat ini (realtime).', 
          'Level: persen terhadap tangki. Awal (L): sisa fuel saat shift dimulai.',
          'In (L): total kenaikan/pengisian selama shift.', 
          'Out (L): total penurunan/pemakaian selama shift.',
          'L/jam: rata-rata konsumsi = Out ÷ jam mesin hidup (jam running + idle).',
          'Urutan tabel: unit berstatus Running dulu, lalu Idle, Stop, Breakdown, Offline; di tiap status sisa fuel terbanyak lebih dulu. Unit tanpa data fuel (mis. Water Truck dan Fuel Truck) di paling bawah.',
        ],
      },
      {
        q: 'Apa arti kolom Kondisi (Normal, Rendah, Kritis) di Sisa fuel?',
        a: ['Berdasarkan persen isi tangki: Kritis di bawah 15%, Rendah 15–25%, Normal 25% ke atas.'],
      },
      {
        q: 'Apa arti kolom Ref (>70 L): Tunda Isi dan Disarankan Isi?',
        a: ['Acuan standar pengisian.', 
          'Sisa fuel di atas 70 liter = Tunda Isi (belum perlu diisi).', 
          'Sisa 70 liter atau kurang = Disarankan Isi.', 
          'Acuan ini memakai sisa fuel saat ini dan hanya saran, bukan perintah.'],
      },
      {
        q: 'Bagaimana mencetak atau mengunduh tabel?',
        a: ['Tabel Sisa fuel dan Rincian per asset punya tombol Export Excel (semua baris) dan Export PDF (halaman cetak baru, lalu klik "Cetak / Simpan PDF").'],
      },
    ],
  },
  {
    key: 'monitoring',
    title: 'Monitoring',
    pages: 'Live Tracking, Geofencing, Abnormal Alerts, Abnormal Distribution Map, Position History, Speed Heatmap',
    items: [
      {
        q: 'Apa isi popup unit di Live Tracking?',
        a: [
          'Time (waktu data terakhir), Operator, Load (status muatan), Loaded From, Engine (ON/OFF), Speed, Fuel (liter dan persen), Segment (zona peta posisi sekarang), Alert Count, dan Breakdown bila ada.',
          'Link Open in Google Maps membuka posisi unit di Google Maps.',
        ],
      },
      {
        q: 'Apa itu Loaded From?',
        a: ['Nama Stock ROM tempat unit menerima muatan. Hanya tampil saat unit Loaded dan dicatat ketika unit melewati zona Stock ROM.', 'Nama dikosongkan setelah unit membongkar muatan di Stockpile.'],
      },
      {
        q: 'Apa itu Segment, Zona, dan Geofence?',
        a: ['Segment adalah nama area peta tempat unit berada (mis. Km 00+000 - 01+000, Stock ROM DBU, Workshop). Zona dan geofence dikelola di System Data → Map Area / Map Editor.'],
      },
      {
        q: 'Apa saja jenis alert?',
        a: [
          'Overspeed: melebihi batas kecepatan.', 
          'Underspeed: di bawah batas kecepatan minimum.',
          'Off Track: keluar dari jalur (trase).',
          'Fuel Decrease Engine On / Off: fuel turun mendadak saat mesin hidup / saat mesin mati (indikasi kebocoran atau pencurian).',
          'Batas tiap alert diatur di System Data → Alert Rule.',
        ],
      },
      {
        q: 'Apa itu Position History?',
        a: ['Riwayat posisi satu unit pada tanggal dan shift tertentu, bisa diputar ulang di peta.'],
      },
      {
        q: 'Apa itu Speed Heatmap?',
        a: ['Peta kecepatan rata-rata per kotak/segmen jalan, dibedakan saat unit Empty dan Loaded. Dipakai untuk mencari ruas jalan yang lambat.'],
      },
    ],
  },
  {
    key: 'fuel',
    title: 'Fuel',
    pages: 'Fuel History, Fuel Storage, Fuel Calibration',
    items: [
      {
        q: 'Apa itu Fuel History?',
        a: ['Daftar kejadian fuel naik (pengisian) dan turun (pemakaian atau kehilangan) per unit, lengkap dengan waktu, selisih liter, dan volume setelahnya.'],
      },
      {
        q: 'Kenapa sisa fuel dalam liter dan persen kadang tidak sebanding?',
        a: ['Sensor fuel dikalibrasi per unit di System Data → Fuel Calibration (kapasitas tangki dan titik kalibrasi). Unit yang belum dikalibrasi bisa menampilkan angka kurang akurat.'],
      },
      {
        q: 'Kenapa Water Truck dan Fuel Truck tidak punya data fuel?',
        a: ['Unit tersebut tidak memiliki informasi fuel dari sensor, jadi sisa fuelnya kosong ("-") dan diletakkan paling bawah pada tabel.'],
      },
    ],
  },
  {
    key: 'report',
    title: 'Report',
    pages: 'Report dan semua laporan di dalamnya',
    items: [
      {
        q: 'Apa itu Durasi with Rest Time dan without Rest Time?',
        a: [
          'With Rest Time: durasi penuh dari awal sampai akhir.', 
          'Without Rest Time: durasi dikurangi jam istirahat.',
          'Jam istirahat yang dikurangkan: 12:00–13:00 (Shift 1) dan 00:00–01:00 (Shift 2), dalam jam project.',
        ],
      },
      {
        q: 'Bagaimana Cycle Based On Distance dihitung?',
        a: [
          'Satu cycle = unit berangkat dari segmen Km dengan status muatan tertentu, lalu kembali ke segmen awal yang sama dengan status muatan yang sama setelah status berlawanan terkonfirmasi.',
          'Hanya cycle dengan jarak minimal 40 km yang dihitung. Status muatan harus bertahan minimal 2 menit agar dianggap terkonfirmasi (kedipan sensor singkat diabaikan).',
          'Jendela waktu: Shift 1 06:30–18:30, Shift 2 18:30–06:30. NIK dan nama operator diambil dari Setting Operator.',
        ],
      },
      {
        q: 'Apa arti baris (Start) dan (End) di Cycle Based On Distance?',
        a: ['(Start): posisi dan status unit di awal jendela shift.', 
            '(End): posisi dan status di akhir jendela. Waktu End dikosongkan bila jam akhir shift belum tercapai.'],
      },
      {
        q: 'Weighbridge Queue Duration dan Unloading Cycle Duration: apa bedanya?',
        a: [
          'Keduanya mengukur waktu unit Dump Truck bermuatan (loaded) di jalur Km 01+000 - 02+000. Cara menemukan unit yang masuk, kapan mulai dihitung, dan kapan data dibatalkan sama persis. Yang berbeda hanya titik akhirnya.',
          'Weighbridge Queue Duration: dari mulai antri sampai unit SELESAI MENIMBANG (kolom akhir: Selesai Timbang).',
          'Unloading Cycle Duration: dari mulai antri sampai unit KELUAR dari zona bongkar stockpile emplacement (kolom akhir: Keluar Zona).',
          'Datanya diambil dari telemetry tiap unit pada tanggal operasional dan shift yang dipilih. Yang dihitung hanya Dump Truck; bila kolom Unit diisi, hanya unit itu.',
        ],
      },
      {
        q: 'Bagaimana unit dinyatakan masuk dan kapan hitungan Mulai Antri dimulai? (kedua laporan)',
        a: [
          '1. Masuk: unit terbaca loaded dan bukan breakdown pada minimal 3 bacaan berturut-turut di segmen Km 01+000 - 02+000. Satu bacaan tidak cukup karena sensor muatan sering berkedip loaded/empty.',
          '2. Mulai Antri: bacaan pertama dari minimal 2 bacaan berturut-turut dengan speed 0 di segmen antri, selama unit belum tiba di tujuan. Segmen antri Weighbridge: Km 01+000 - 02+000. Segmen antri Unloading: Km 01+000 - 02+000 dan Jembatan Timbang Km 01.',
          '3. Bila unit melewati segmen itu tanpa berhenti, waktu MASUK dipakai sebagai awal, dan barisnya berstatus Non Antrian.',
          '4. Durasi = waktu akhir dikurangi Mulai Antri. Lokasi Awal = segmen saat hitungan mulai; Lokasi Akhir = segmen terakhir sebelum unit keluar.',
          'Kolom Shift menunjukkan shift saat Mulai Antri.',
        ],
      },
      {
        q: 'Kapan Status Antrian dan kapan Non Antrian?',
        a: [
          'Antrian: unit PERNAH berhenti (speed 0, minimal 2 bacaan berturut-turut) di segmen antri sebelum tiba di tujuan. Mulai Antri = waktu mulai berhenti itu. Contoh: unit berhenti 12 menit di Km 01+000 - 02+000 menunggu giliran timbang.',
          'Non Antrian: unit hanya lewat tanpa pernah berhenti. Mulai Antri = waktu unit masuk segmen, sehingga durasinya murni waktu perjalanan sampai tujuan, bukan waktu menunggu.',
          'Karena itu angka rata-rata sebaiknya dibaca bersama kolom Status. Durasi Non Antrian bukan lama menunggu.',
        ],
      },
      {
        q: 'Weighbridge Queue Duration: kapan antrian selesai?',
        a: [
          'Antrian selesai saat unit KELUAR dari tempat timbang yang dipakai (minimal 2 bacaan berturut-turut sudah di luar segmen itu); waktu akhir = titik pertama di luar.',
          'Tempat timbang normal: Jembatan Timbang Km 00. Unit dianggap tiba setelah masuk segmen ini.',
          'Kasus khusus (by case): Muatan KM 01+300. Bila di sana speed di bawah 10 km/h pada minimal 2 bacaan berturut-turut, unit dianggap menimbang di sini dan antrian selesai saat unit keluar dari segmen Muatan KM 01+300. Bila speed 10 km/h ke atas, unit hanya lewat dan antrian belum berhenti.',
          'Berhenti di Muatan KM 01+300 SEBELUM terbukti menimbang di sana tetap dihitung sebagai antri, bukan awal hitungan baru.',
          'Unit yang belum sampai tempat timbang atau belum keluar saat data berakhir tetap ditampilkan dengan tanda "masih antri"; waktu akhirnya adalah data terakhir yang diterima, jadi durasinya terus bertambah.',
        ],
      },
      {
        q: 'Unloading Cycle Duration: kapan siklus selesai?',
        a: [
          'Tujuan = zona berkategori Stockpile dengan segmen Scrapper atau Manual. Zona Stockpile lain tidak dihitung.',
          'Siklus selesai saat unit KELUAR dari zona tujuan, yaitu titik pertama di luar zona setelah minimal 3 bacaan berturut-turut di luar zona. Jeda 1–2 titik di tengah zona (misalnya terbaca Trase Workshop sekejap) tidak dianggap keluar.',
          'Status muatan empty tidak dicek untuk akhir siklus, karena sensor baru terbaca empty sekitar 2 menit setelah keluar dan pada beberapa unit tidak pernah terbaca.',
          'Unit yang masih di zona saat data berakhir ditampilkan dengan tanda "masih di zona".',
        ],
      },
      {
        q: 'Kapan sebuah antrian TIDAK ditampilkan (dibatalkan)?',
        a: [
          'Unit terbaca empty minimal 5 bacaan berturut-turut sebelum tiba di tujuan (dianggap kedipan sensor, bukan muatan sungguhan).',
          'Lebih dari 12 jam sejak masuk tetapi belum tiba di tujuan.',
          'Unit berstatus breakdown di tengah perjalanan (berhenti karena rusak, bukan antri).',
          'Setelah dibatalkan, sistem mencari kemunculan masuk berikutnya dari titik itu, sehingga satu unit bisa punya beberapa baris dalam satu shift.',
        ],
      },
      {
        q: 'Bagaimana membaca tabel, ringkasan, dan Rest Time di kedua laporan ini?',
        a: [
          'Tabel dikelompokkan per Asset ID dan diurutkan dari Mulai Antri paling awal.',
          'Durasi with Rest Time = waktu penuh. Durasi without Rest Time = waktu penuh dikurangi bagian yang beririsan dengan jam istirahat 12:00–13:00 (Shift 1) dan 00:00–01:00 (Shift 2), jam project. Antrian di luar jam istirahat tidak berubah.',
          'Rata-rata durasi dan Antrian terlama di kartu atas dihitung dari durasi with Rest Time, per baris data, dan mencakup baris Antrian maupun Non Antrian.',
          'Muncul peringatan "data terpotong" bila telemetry sebuah unit terlalu banyak sehingga sebagian titik tidak terbaca; durasinya bisa kurang lengkap. Peringatan "unit gagal dimuat" muncul bila datanya gagal diambil; muat ulang halaman.',
        ],
      },
      {
        q: 'Unit apa saja yang masuk Ritase Hauling per Customer?',
        a: ['Unit Dump Truck milik sendiri. Unit mitra DT80…, Water Truck (WT), dan Fuel Truck (FT) tidak dihitung.'],
      },
      {
        q: 'Apa itu Executive Summary?',
        a: ['Ringkasan satu halaman untuk manajemen (Hauling dan Emplacement). Datanya sampai hari sebelumnya dan bisa dicetak sebagai PDF.'],
      },
      {
        q: 'Bagaimana menyimpan laporan sebagai PDF atau Excel?',
        a: ['Pakai tombol Export Excel, atau Cetak / PDF di halaman laporan. Untuk PDF, halaman cetak terbuka di tab baru; klik "Cetak / Simpan PDF" lalu pilih Simpan sebagai PDF.'],
      },
    ],
  },
  {
    key: 'record',
    title: 'Record / Upload',
    pages: 'Transaction dan Plan',
    items: [
      {
        q: 'Bagaimana mengisi data lewat Excel (Upload)?',
        a: ['Di halaman terkait: unduh Template, isi sesuai kolom contoh, lalu Upload. Bila ada baris yang salah, sistem menampilkan keterangannya.', 'Jangan mengubah urutan atau nama kolom pada template.'],
      },
      {
        q: 'Apa itu Setting Operator dan NIK?',
        a: ['Mencatat operator per unit, tanggal, dan shift. Kolom NIK bersifat opsional (maksimal 30 karakter) dan dipakai di laporan seperti Cycle Based On Distance.', 'Format template: Tanggal, Shift, Asset ID, NIK, Operator Name, Description.'],
      },
      {
        q: 'Apa itu Equipment Activation?',
        a: ['Status aktif/tidaknya unit pada tanggal tertentu, beserta keterangan (Remarks). Unit non-aktif tidak dihitung sebagai unit tersedia.'],
      },
      {
        q: 'Apa itu Status Breakdown?',
        a: ['Catatan kerusakan unit: waktu mulai, selesai, dan deskripsi. Jam breakdown dipakai untuk menghitung PA.'],
      },
      {
        q: 'Apa itu WH & Notification dan kenapa Total berwarna merah?',
        a: ['Catatan jam kerja (working hours) unit per shift, dikelompokkan per Asset ID dengan baris Total di bawahnya.', 'Total merah berarti jumlah jam tidak sesuai: seharusnya 12 jam bila satu shift dipilih, atau 24 jam bila semua shift.'],
      },
      {
        q: 'Apa itu Weighbridge, Ritase, Stock Emplacement, Time Sheet, Fuel Filling, dan Rain & Slippery?',
        a: [
          'Weighbridge: hasil timbang muatan.', 
          'Ritase: jumlah perjalanan angkut.', 
          'Stock Emplacement: pergerakan stok di emplacement.',
          'Time Sheet: catatan jam kerja unit.', 
          'Fuel Filling: pengisian fuel ke unit.', 
          'Rain & Slippery: kejadian hujan dan jalan licin.',
        ],
      },
      {
        q: 'Apa itu Plan Yearly dan Plan Monthly?',
        a: ['Target rencana produksi per tahun dan per bulan yang dibandingkan dengan realisasi di laporan.'],
      },
    ],
  },
  {
    key: 'system',
    title: 'System Data',
    pages: 'User, Company, Project, Equipment, Device, Map, Shift, Alert, Hak Akses',
    items: [
      {
        q: 'Apa itu Equipment Category, Type, Brand, Model, dan Class?',
        a: ['Data induk untuk mengelompokkan unit. Type menentukan perilaku sistem; misalnya hanya tipe Dump Truck yang punya status muatan Loaded/Empty.'],
      },
      {
        q: 'Apa itu Device?',
        a: ['Perangkat GPS/IoT yang dipasang di unit dan mengirim posisi serta data fuel.'],
      },
      {
        q: 'Apa itu Map Area dan Map Editor?',
        a: ['Map Area mengatur zona/segmen peta (jalan, Stock ROM, Stockpile, workshop, dll.). Map Editor dipakai menggambar atau mengubah bentuknya.'],
      },
      {
        q: 'Apa itu Alert Category dan Alert Rule?',
        a: ['Alert Category mengelompokkan jenis alert. Alert Rule menentukan batas pemicu per kategori (mis. batas kecepatan atau batas penurunan fuel).'],
      },
      {
        q: 'Apa itu Report Schedule?',
        a: ['Jadwal pengiriman laporan otomatis pada jam tertentu.'],
      },
      {
        q: 'Bagaimana mengatur siapa boleh membuka halaman apa?',
        a: ['Di Hak Akses (khusus superadmin): pilih project, role, atau user, lalu tentukan halaman yang tampil. Halaman Profil dan Help selalu terbuka untuk semua user.'],
      },
    ],
  },
  {
    key: 'sop',
    title: 'Dokumen SOP & AI',
    pages: 'Dokumen SOP',
    items: [
      {
        q: 'Apa yang bisa dilakukan di Dokumen SOP?',
        a: ['Mencari dan membaca dokumen SOP/HSE per halaman. Pencarian memeriksa isi dokumen, bukan hanya judul.', 'Siapa yang boleh melihat dokumen diatur per project dan role.'],
      },
    ],
  },
]
