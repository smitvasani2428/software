// Mobile App PWA/React-Native Mock Server
// In a real scenario, this would be a React Native app or a PWA served from the backend.
// Since we want read-only screens, we'll create a simple express server to serve a basic HTML/JS read-only mobile view.

const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
app.use(cors());

// Serve static HTML file
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

const PORT = 3001; // Mobile access port

app.listen(PORT, '0.0.0.0', () => {
    console.log(`Mobile App Viewer running on port ${PORT}`);
    console.log(`This should be accessed via local WiFi IP address, e.g., http://192.168.x.x:${PORT}`);
});
