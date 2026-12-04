const express = require('express');
const qrcode = require('qrcode');
const axios = require('axios');
const cors = require('cors');
const fileUpload = require('express-fileupload');
const { Client, LocalAuth, MessageMedia } = require('whatsapp-web.js');
const { phoneNumberFormatter } = require('./helpers/formatter');

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(fileUpload({ debug: false }));

/**
 * =========================
 * GLOBAL STATE
 * =========================
 */
let lastQrDataUrl = null;
let ready = false;
let isShuttingDown = false; // Flag untuk mencegah exit handler dipanggil berkali-kali

const patchWhatsAppMediaId = async () => {
    await client.pupPage.evaluate(() => {
        if (!window.WWebJS?.processMediaData || window.WWebJS.processMediaData.__rmkPatched) {
            return;
        }

        const originalProcessMediaData = window.WWebJS.processMediaData;
        const patchedProcessMediaData = async (...args) => {
            const mediaData = await originalProcessMediaData(...args);
            if (mediaData && Object.prototype.hasOwnProperty.call(mediaData, '__x_id')) {
                delete mediaData.__x_id;
            }
            return mediaData;
        };

        patchedProcessMediaData.__rmkPatched = true;
        window.WWebJS.processMediaData = patchedProcessMediaData;
    });
};

/**
 * =========================
 * WHATSAPP CLIENT
 * =========================
 */
const client = new Client({
    authStrategy: new LocalAuth({
        clientId: 'wa-rmk-service'
    }),
    webVersionCache: {
        type: 'local'
    },
    puppeteer: {
        // TIPS: Ubah ke true jika Anda tidak ingin browser terbuka sama sekali
        headless: true, 
        args: [
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--disable-dev-shm-usage',
            '--disable-accelerated-2d-canvas',
            '--no-first-run',
            '--no-zygote'
        ]
    },
    takeoverOnConflict: true,
    takeoverTimeoutMs: 5000,
    restartOnAuthFail: true
});

/**
 * =========================
 * EVENTS
 * =========================
 */
client.on('loading_screen', (percent, message) => {
    console.log(`[WA LOADING] ${percent}% - ${message}`);
});

client.on('qr', async (qr) => {
    lastQrDataUrl = await qrcode.toDataURL(qr);
    ready = false;
    console.log('[WA] QR Code received');
    console.log('[WA] Open http://localhost:8000/qr.png');
});

client.on('authenticated', () => {
    lastQrDataUrl = null; 
    console.log('[WA] Authenticated successfully');
});

client.on('ready', async () => {
    await patchWhatsAppMediaId();
    ready = true;
    console.log('[WA] Client is READY');
    try {
        const state = await client.getState();
        console.log('[WA STATE]', state);
    } catch (err) {
        console.log('[WA STATE ERROR]', err.message);
    }
});

client.on('change_state', (state) => {
    console.log('[WA CHANGE STATE]', state);
});

client.on('auth_failure', (msg) => {
    ready = false;
    console.log('[WA AUTH FAILURE]', msg);
});

client.on('disconnected', (reason) => {
    ready = false;
    console.log('[WA DISCONNECTED]', reason);
});

/**
 * =========================
 * ROUTES
 * =========================
 */
app.get('/', (req, res) => {
    res.json({
        service: 'WA RMK Service',
        status: 'OK',
        ready: ready,
        message: ready
            ? 'WhatsApp client is ready'
            : (lastQrDataUrl ? 'Waiting for QR scan' : 'Initializing WhatsApp client'),
        time: new Date().toISOString()
    });
});

app.get('/qr.png', (req, res) => {
    if (!lastQrDataUrl) {
        return res.status(404).send('QR belum siap atau Anda sudah login.');
    }
    const data = lastQrDataUrl.split(',')[1];
    res.writeHead(200, { 'Content-Type': 'image/png' });
    res.end(Buffer.from(data, 'base64'));
});

app.post('/send-message', async (req, res) => {
    if (!ready) {
        return res.status(503).json({ status: false, message: 'Client belum siap' });
    }
    try {
        const number = phoneNumberFormatter(req.body.number);
        const message = req.body.message;
        const response = await client.sendMessage(number, message, { sendSeen: false });
        res.status(200).json({ status: true, response });
    } catch (err) {
        console.log('[SEND MESSAGE ERROR]', err);
        res.status(500).json({ status: false, response: err.message });
    }
});

app.post('/send-media', async (req, res) => {
    if (!ready) {
        return res.status(503).json({ status: false, message: 'Client belum siap' });
    }
    try {
        const number = phoneNumberFormatter(req.body.number);
        const caption = req.body.caption || '';
        const numberId = await client.getNumberId(number);

        if (!numberId) {
            return res.status(422).json({ status: false, message: 'Nomor WhatsApp tidak terdaftar' });
        }

        const chatId = numberId._serialized;

        const uploadedFile = req.files && req.files.file
            ? (Array.isArray(req.files.file) ? req.files.file[0] : req.files.file)
            : null;
        const fileUrl = typeof req.body.file === 'string' ? req.body.file : null;

        if (!uploadedFile && !fileUrl) {
            return res.status(400).json({ status: false, message: 'File tidak boleh kosong' });
        }

        let mimetype;
        let data;
        let filename;
        let filesize;

        if (uploadedFile) {
            mimetype = (uploadedFile.mimetype || 'application/octet-stream').split(';')[0].trim();
            data = uploadedFile.data.toString('base64');
            filename = uploadedFile.name || 'file';
            filesize = uploadedFile.size;
        } else {
            const axiosRes = await axios.get(fileUrl, { responseType: 'arraybuffer' });
            mimetype = (axiosRes.headers['content-type'] || 'application/octet-stream').split(';')[0].trim();
            data = axiosRes.data.toString('base64');
            const urlPath = fileUrl.split('?')[0];
            filename = urlPath.substring(urlPath.lastIndexOf('/') + 1) || 'file';
            filesize = axiosRes.data.length;
        }

        if (!mimetype || !data || !filename) {
            throw new Error('Data media tidak lengkap');
        }

        const media = new MessageMedia(mimetype, data, filename, filesize);

        const response = await client.sendMessage(chatId, media, {
            caption,
            sendMediaAsDocument: true,
            waitUntilMsgSent: true,
            sendSeen: false
        });
        res.status(200).json({ status: true, response });
    } catch (err) {
        console.log('[SEND MEDIA ERROR]', err);
        res.status(500).json({ status: false, response: err.message });
    }
});

app.post('/send-group-message', async (req, res) => {
    if (!ready) {
        return res.status(503).json({ status: false, message: 'Client belum siap' });
    }
    try {
        let { id: chatId, name: groupName, message, file: fileUrl, caption } = req.body;

        if (!chatId) {
            const chats = await client.getChats();
            const group = chats.find(c => c.isGroup && c.name === groupName);

            if (!group) throw new Error('Grup tidak ditemukan');
            chatId = group.id._serialized;
        }

        let result;
        if (fileUrl) {
            const axiosRes = await axios.get(fileUrl, { responseType: 'arraybuffer' });
            const contentType = axiosRes.headers['content-type'] || 'application/octet-stream';
            const media = new MessageMedia(contentType, axiosRes.data.toString('base64'));
            result = await client.sendMessage(chatId, media, { caption, sendSeen: false });
        } else {
            result = await client.sendMessage(chatId, message, { sendSeen: false });
        }

        res.status(200).json({ status: true, response: result });
    } catch (err) {
        console.log('[SEND GROUP ERROR]', err);
        res.status(500).json({ status: false, response: err.message });
    }
});

/**
 * =========================
 * GLOBAL ERROR HANDLER
 * =========================
 */
process.on('uncaughtException', function (err) {
    console.log('[UNCAUGHT EXCEPTION]', err);
});
process.on('unhandledRejection', function (err) {
    console.log('[UNHANDLED REJECTION]', err);
});

/**
 * =========================
 * WINDOWS SIGINT FIX
 * =========================
 * Menangani paksaan exit di Windows agar tidak membunuh proses 
 * sebelum Chromium ditutup dengan aman.
 */
if (process.platform === 'win32') {
    const rl = require('readline').createInterface({
        input: process.stdin,
        output: process.stdout
    });
    rl.on('SIGINT', function () {
        process.emit('SIGINT');
    });
}

/**
 * =========================
 * GRACEFUL SHUTDOWN (Ctrl+C / Kill)
 * =========================
 */
const exitHandler = async (signal) => {
    if (isShuttingDown) return; // Cegah pemanggilan ganda
    isShuttingDown = true;
    
    console.log(`\n[SYS] Menerima sinyal ${signal}. Menutup tab Chromium...`);
    try {
        if (client) {
            await client.destroy();
            console.log('[SYS] Tab Chromium berhasil ditutup.');
        }
    } catch (err) {
        console.log('[SYS] Gagal menutup tab Chromium:', err.message);
    }
    
    // Beri sedikit jeda agar OS benar-benar membersihkan memory
    setTimeout(() => {
        console.log('[SYS] Aplikasi berhenti dengan aman.');
        process.exit(0);
    }, 1000); 
};

// Daftarkan event listener untuk mematikan secara aman
process.on('SIGINT', () => exitHandler('SIGINT'));
process.on('SIGTERM', () => exitHandler('SIGTERM'));
process.on('SIGUSR1', () => exitHandler('SIGUSR1')); // Untuk Nodemon
process.on('SIGUSR2', () => exitHandler('SIGUSR2')); // Untuk Nodemon

/**
 * =========================
 * START SERVER
 * =========================
 */
const forceReadyCheck = setInterval(async () => {
    if (ready) {
        clearInterval(forceReadyCheck);
        return;
    }
    try {
        if (client.pupBrowser && client.pupPage) {
            const state = await client.getState();
            const isInsideWhatsApp = await client.pupPage.evaluate(() => {
                return (
                    !!document.querySelector('#pane-side') &&
                    typeof window.WWebJS?.sendMessage === 'function'
                );
            });

            if (state === 'CONNECTED' && isInsideWhatsApp) {
                await patchWhatsAppMediaId();
                console.log('[SYS-BACKUP] WhatsApp terdeteksi sudah terbuka penuh di browser.');
                ready = true;
                console.log('[WA] Client is READY (Forced)');
                clearInterval(forceReadyCheck);
            }
        }
    } catch (e) {
        // Silent error
    }
}, 10000);

app.get('/shutdown-service', async (req, res) => {
    res.json({ status: true, message: 'Service sedang menutup diri secara aman.' });
    await exitHandler('API /shutdown-service');
});

const PORT = 8000;
app.listen(PORT, async () => {
    console.log(`[SYS] Server running on port ${PORT}`);
    await client.initialize();
});