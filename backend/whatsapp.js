const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');

let whatsappReady = false;

const client = new Client({
    authStrategy: new LocalAuth(),
    puppeteer: {
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox']
    }
});

client.on('qr', (qr) => {
    // Generate and scan this code with your phone
    console.log('SCAN THIS QR CODE WITH WHATSAPP:');
    qrcode.generate(qr, { small: true });
});

client.on('ready', () => {
    console.log('WhatsApp Client is ready!');
    whatsappReady = true;
});

client.on('disconnected', () => {
    console.log('WhatsApp Client disconnected!');
    whatsappReady = false;
});

client.initialize().catch(err => {
    console.error("Failed to initialize WhatsApp client:", err);
});

const sendWhatsAppMessage = async (phoneNumber, message) => {
    if (!whatsappReady) {
        console.log('WhatsApp not ready, cannot send message.');
        return false;
    }

    try {
        // WhatsApp number format: country code + number @c.us
        // Example for India: 919876543210@c.us
        // Let's assume numbers are stored with country code without '+'
        let formattedNumber = phoneNumber;
        if (!formattedNumber.includes('@c.us')) {
            formattedNumber = `${phoneNumber}@c.us`;
        }

        await client.sendMessage(formattedNumber, message);
        console.log(`Message sent successfully to ${phoneNumber}`);
        return true;
    } catch (error) {
        console.error(`Failed to send message to ${phoneNumber}:`, error);
        return false;
    }
};

module.exports = {
    sendWhatsAppMessage,
    isWhatsAppReady: () => whatsappReady
};
