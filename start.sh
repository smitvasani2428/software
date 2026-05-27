#!/bin/bash

echo "Starting Backend Server..."
(cd backend && node index.js) &
BACKEND_PID=$!

echo "Starting Desktop Application..."
(cd frontend && npm start) &
FRONTEND_PID=$!

echo "Imitation Biz Application started!"
echo "Backend PID: $BACKEND_PID"
echo "Frontend PID: $FRONTEND_PID"
echo "Press Ctrl+C to stop both servers."

# Wait for both processes to finish or be interrupted
wait $BACKEND_PID $FRONTEND_PID
