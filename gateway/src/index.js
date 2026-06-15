const express = require('express')
const cors = require('cors')
const path = require('path')
require('dotenv').config()

const { initialise } = require('./db/database')
const incidentsRouter = require('./routes/incidents')
const errorHandler = require('./middleware/errorHandler')

const app = express()
const PORT = process.env.PORT || 3001

// ── Middleware ──────────────────────────────────────────────────────────────
app.use(cors({
    origin: [
        process.env.CLIENT_URL || 'http://localhost:5173',
        'http://localhost:5174', // admin app
    ],
    methods: ['GET', 'POST', 'PATCH'],
    allowedHeaders: ['Content-Type'],
}))

app.use(express.json())
app.use(express.urlencoded({ extended: true }))

// Serve uploaded images statically
// This means http://localhost:3001/uploads/filename.jpg works directly
app.use('/uploads', express.static(path.join(__dirname, '../uploads')))

// ── Routes ──────────────────────────────────────────────────────────────────
app.use('/api/incidents', incidentsRouter)

// ── Health check ─────────────────────────────────────────────────────────────
app.get('/health', (req, res) => {
    res.json({
        status: 'ok',
        service: 'wildwatch-gateway',
        timestamp: new Date().toISOString(),
    })
})

// ── 404 handler ──────────────────────────────────────────────────────────────
app.use((req, res) => {
    res.status(404).json({
        error: 'Not found',
        message: `Route ${req.method} ${req.path} does not exist`,
    })
})

// ── Error handler — must be last ─────────────────────────────────────────────
app.use(errorHandler)

// ── Start ────────────────────────────────────────────────────────────────────
initialise()

app.listen(PORT, () => {
    console.log(`Gateway running on http://localhost:${PORT}`)
    console.log(`Health check: http://localhost:${PORT}/health`)
})