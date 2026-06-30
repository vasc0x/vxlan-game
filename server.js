// Simple Express server to serve the VXLAN game

const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname)));

// Basic routes
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// API routes for future backend functionality
app.post('/api/scenario/validate', (req, res) => {
    const { scenarioId, answer } = req.body;
    // Validation logic would go here
    res.json({ success: true, feedback: 'Answer validated' });
});

app.get('/api/stats', (req, res) => {
    // Return game statistics
    res.json({
        scenariosCompleted: 0,
        quizScore: 0,
        achievements: []
    });
});

// Start server
app.listen(PORT, () => {
    console.log(`\n🌐 VXLAN Fabric Learning Game Server\n`);
    console.log(`Running at: http://localhost:${PORT}`);
    console.log(`\nOpen your browser and navigate to http://localhost:${PORT}`);
    console.log(`\nPress Ctrl+C to stop the server\n`);
});
