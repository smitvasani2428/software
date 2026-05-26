const express = require('express');
const cors = require('cors');
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
require('dotenv').config();
const { sendWhatsAppMessage, isWhatsAppReady } = require('./whatsapp');

const app = express();
const prisma = new PrismaClient({});
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'supersecretkey123';

// Auth Middleware (Relaxed for Prototype PC & Mobile read access over local network)
const authenticateToken = (req, res, next) => {
    // For prototype simplicity, allow all. In production, implement real JWT handling in Frontend.
    req.user = { role: 'ADMIN' };
    next();
};

const adminOnly = (req, res, next) => {
    // For prototype simplicity, allow all.
    next();
}

// Routes

// --- Auth ---
app.post('/api/auth/register', async (req, res) => {
    try {
        const { username, password, role } = req.body;
        const hashedPassword = await bcrypt.hash(password, 10);
        const user = await prisma.user.create({
            data: { username, password: hashedPassword, role: role || 'READ_ONLY' }
        });
        res.json({ message: "User created", userId: user.id });
    } catch(err) {
        res.status(400).json({ error: err.message });
    }
});

app.post('/api/auth/login', async (req, res) => {
    const { username, password } = req.body;
    const user = await prisma.user.findUnique({ where: { username } });
    if (!user) return res.status(400).json({ error: "User not found" });

    const validPassword = await bcrypt.compare(password, user.password);
    if (!validPassword) return res.status(400).json({ error: "Invalid password" });

    const token = jwt.sign({ id: user.id, username: user.username, role: user.role }, JWT_SECRET);
    res.json({ token, role: user.role });
});


// --- Artisans (Karigars) ---
app.get('/api/artisans', authenticateToken, async (req, res) => {
    const artisans = await prisma.artisan.findMany({
        include: { workOrders: true }
    });
    res.json(artisans);
});

app.post('/api/artisans', authenticateToken, adminOnly, async (req, res) => {
    try {
        const artisan = await prisma.artisan.create({ data: req.body });
        res.json(artisan);
    } catch(err) {
        res.status(400).json({ error: err.message });
    }
});

app.get('/api/artisans/:id', authenticateToken, async (req, res) => {
    const artisan = await prisma.artisan.findUnique({
        where: { id: parseInt(req.params.id) },
        include: {
            workOrders: {
                include: { itemProcess: { include: { process: true, item: true } } }
            },
            transactions: true
        }
    });
    res.json(artisan);
});


// --- Process Master ---
app.get('/api/processes', authenticateToken, async (req, res) => {
    const processes = await prisma.processMaster.findMany();
    res.json(processes);
});

app.post('/api/processes', authenticateToken, adminOnly, async (req, res) => {
    try {
        const proc = await prisma.processMaster.create({ data: req.body });
        res.json(proc);
    } catch(err) {
        res.status(400).json({ error: err.message });
    }
});


// --- Items & Item Processes ---
app.get('/api/items', authenticateToken, async (req, res) => {
    const items = await prisma.item.findMany({
        include: { processes: { include: { process: true } } }
    });
    res.json(items);
});

app.post('/api/items', authenticateToken, adminOnly, async (req, res) => {
    try {
        const { name, description, processes } = req.body;
        // processes is array of { processId, stepOrder, rateType, laborRate }
        const item = await prisma.item.create({
            data: {
                name,
                description,
                processes: {
                    create: processes
                }
            },
            include: { processes: true }
        });
        res.json(item);
    } catch(err) {
        res.status(400).json({ error: err.message });
    }
});


// --- Raw Materials ---
app.get('/api/materials', authenticateToken, async (req, res) => {
    const materials = await prisma.rawMaterial.findMany();
    res.json(materials);
});

app.post('/api/materials', authenticateToken, adminOnly, async (req, res) => {
    try {
        const material = await prisma.rawMaterial.create({ data: req.body });
        res.json(material);
    } catch(err) {
        res.status(400).json({ error: err.message });
    }
});

app.put('/api/materials/:id/stock', authenticateToken, adminOnly, async (req, res) => {
    const { stock } = req.body;
    try {
        const material = await prisma.rawMaterial.update({
            where: { id: parseInt(req.params.id) },
            data: { stock }
        });
        res.json(material);
    } catch(err) {
        res.status(400).json({ error: err.message });
    }
});


// --- Work Orders ---
app.get('/api/workorders', authenticateToken, async (req, res) => {
    const wo = await prisma.workOrder.findMany({
        include: {
            artisan: true,
            itemProcess: { include: { item: true, process: true } },
            materials: { include: { material: true } }
        }
    });
    res.json(wo);
});

app.post('/api/workorders', authenticateToken, adminOnly, async (req, res) => {
    // req.body contains: artisanId, itemProcessId, quantity, materials [{ materialId, quantityUsed }]
    const { artisanId, itemProcessId, quantity, materials } = req.body;

    try {
        // Find ItemProcess to calculate labor
        const itemProc = await prisma.itemProcess.findUnique({ where: { id: itemProcessId } });
        let totalLaborCost = itemProc.laborRate * quantity;

        // Calculate material cost
        let totalMaterialCost = 0;
        const processedMaterials = [];

        for(let m of materials) {
            const rawMat = await prisma.rawMaterial.findUnique({ where: { id: m.materialId } });
            const cost = rawMat.costPerUnit * m.quantityUsed;
            totalMaterialCost += cost;

            // Reduce stock
            await prisma.rawMaterial.update({
                where: { id: m.materialId },
                data: { stock: rawMat.stock - m.quantityUsed }
            });

            processedMaterials.push({
                materialId: m.materialId,
                quantityUsed: m.quantityUsed,
                cost: cost,
                providedBy: m.providedBy || 'COMPANY'
            });
        }

        const wo = await prisma.workOrder.create({
            data: {
                artisanId,
                itemProcessId,
                quantity,
                totalLaborCost,
                totalMaterialCost,
                materials: {
                    create: processedMaterials
                }
            },
            include: { materials: true }
        });

        // WhatsApp Notification
        const artisan = await prisma.artisan.findUnique({ where: { id: artisanId } });
        if (artisan && artisan.phone && artisan.whatsappEnabled) {
            const msg = `નમસ્તે ${artisan.name},\nતમને નવું કામ સોંપવામાં આવ્યું છે.\nOrder ID: #${wo.id}\nQuantity: ${quantity}\nકૃપા કરીને સમયસર પૂરું કરો.`;
            sendWhatsAppMessage(artisan.phone, msg);
        }

        res.json(wo);
    } catch(err) {
        res.status(400).json({ error: err.message });
    }
});

app.put('/api/workorders/:id/complete', authenticateToken, adminOnly, async (req, res) => {
    try {
        const id = parseInt(req.params.id);
        const wo = await prisma.workOrder.update({
            where: { id },
            data: {
                status: 'COMPLETED',
                completedDate: new Date()
            }
        });

        // Add labor cost to artisan's balance (CREDIT transaction)
        await prisma.transaction.create({
            data: {
                artisanId: wo.artisanId,
                type: 'CREDIT',
                amount: wo.totalLaborCost,
                description: `Work Order #${wo.id} Completed`
            }
        });

        await prisma.artisan.update({
            where: { id: wo.artisanId },
            data: { balance: { increment: wo.totalLaborCost } }
        });

        // If this is the last step, maybe add to Inventory?
        // Simplifying: Manual inventory update

        // WhatsApp Notification
        const artisan = await prisma.artisan.findUnique({ where: { id: wo.artisanId } });
        if (artisan && artisan.phone && artisan.whatsappEnabled) {
            const msg = `નમસ્તે ${artisan.name},\nતમારું કામ (Order #${wo.id}) જમા થઈ ગયું છે.\nતમારા ખાતામાં ₹${wo.totalLaborCost} જમા થયા છે.\nકુલ બાકી નીકળતી રકમ: ₹${artisan.balance + wo.totalLaborCost}`;
            sendWhatsAppMessage(artisan.phone, msg);
        }

        res.json(wo);
    } catch(err) {
        res.status(400).json({ error: err.message });
    }
});


// --- Transactions (Payments & Rojmel) ---
app.post('/api/transactions', authenticateToken, adminOnly, async (req, res) => {
    const { artisanId, amount, type, description } = req.body;
    try {
        const trans = await prisma.transaction.create({
            data: { artisanId, amount, type, description }
        });

        if(artisanId) {
            // If DEBIT (paying artisan), reduce balance. If CREDIT, increase.
            const incrementAmount = type === 'CREDIT' ? amount : -amount;
            await prisma.artisan.update({
                where: { id: artisanId },
                data: { balance: { increment: incrementAmount } }
            });
        }

        res.json(trans);
    } catch(err) {
        res.status(400).json({ error: err.message });
    }
});

// Seed Initial Admin User Helper
app.get('/api/setup', async (req, res) => {
    const user = await prisma.user.findUnique({where: {username: 'admin'}});
    if(user) return res.json({message: "Admin exists"});

    const hashedPassword = await bcrypt.hash('admin123', 10);
    await prisma.user.create({
        data: { username: 'admin', password: hashedPassword, role: 'ADMIN' }
    });
    res.json({message: "Admin created (admin/admin123)"});
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on port ${PORT}`);
});
