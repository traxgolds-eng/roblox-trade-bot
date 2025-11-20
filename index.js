require("dotenv").config();
const { Client, GatewayIntentBits } = require("discord.js");
const { google } = require("googleapis");
const fs = require("fs");

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent
    ]
});

console.log("TOKEN TERDETEKSI:", process.env.TOKEN);
console.log("SHEET:", process.env.SHEET_ID);

// --- GOOGLE SHEET AUTH ---
const auth = new google.auth.GoogleAuth({
    keyFile: "credentials.json",
    scopes: ["https://www.googleapis.com/auth/spreadsheets"]
});

const sheets = google.sheets({ version: "v4", auth });

// === FUNGSI AMBIL DATA ===
async function getStockData() {
    try {
        const response = await sheets.spreadsheets.values.get({
            spreadsheetId: process.env.SHEET_ID,
            range: "'STOCK LIVE'!A:C"   // <<< RANGE YANG BENAR
        });

        const rows = response.data.values;

        if (!rows || rows.length === 0) return null;

        let data = [];
        for (let i = 1; i < rows.length; i++) {
            data.push({
                item: rows[i][0] || "",
                stock: rows[i][1] || "",
                keterangan: rows[i][2] || ""
            });
        }

        return data;
    } catch (err) {
        console.error("❌ ERROR GET DATA:", err);
        return null;
    }
}

// === FUNGSI UPDATE STOCK ===
async function updateStock(itemName, newStock) {
    try {
        const response = await sheets.spreadsheets.values.get({
            spreadsheetId: process.env.SHEET_ID,
            range: "'STOCK LIVE'!A:C"   // <<< RANGE YANG BENAR
        });

        const rows = response.data.values;
        if (!rows) return false;

        let foundRow = -1;

        for (let i = 1; i < rows.length; i++) {
            if (rows[i][0].toLowerCase() === itemName.toLowerCase()) {
                foundRow = i + 1; // karena row API mulai dari 1
                break;
            }
        }

        if (foundRow === -1) return false;

        await sheets.spreadsheets.values.update({
            spreadsheetId: process.env.SHEET_ID,
            range: `'STOCK LIVE'!B${foundRow}`,   // <<< TIDAK ADA KUTIP BERLEBIH
            valueInputOption: "RAW",
            resource: {
                values: [[newStock]]
            }
        });

        return true;
    } catch (err) {
        console.error("❌ ERROR UPDATE:", err);
        return false;
    }
}

// === DISCORD BOT ===
client.on("clientReady", () => {
    console.log(`Bot sudah online sebagai ${client.user.tag}`);
});

client.on("messageCreate", async (msg) => {
    if (msg.author.bot) return;

    // COMMAND: CEK STOCK
    if (msg.content === "!stock") {
        const data = await getStockData();
        if (!data) return msg.reply("❌ Tidak bisa mengambil data.");

        let message = "**📦 STOCK LIST:**\n";

        data.forEach(d => {
            message += `\n**${d.item}** → ${d.stock} (${d.keterangan})`;
        });

        msg.reply(message);
    }

    // COMMAND: UPDATE STOCK (contoh: !update apple 10)
    if (msg.content.startsWith("!update")) {
        const parts = msg.content.split(" ");
        if (parts.length < 3)
            return msg.reply("Format salah. Contoh: `!update apple 10`");

        const item = parts[1];
        const jumlah = parts[2];

        const success = await updateStock(item, jumlah);

        if (!success) return msg.reply("❌ Item tidak ditemukan.");
        msg.reply(`✔️ Stock **${item}** telah diupdate menjadi **${jumlah}**`);
    }
});

// START BOT
client.login(process.env.TOKEN);
