import { startDashboard } from './app.js';

startDashboard(document.getElementById('app')).catch((error) => {
    console.error('Failed to start dashboard:', error);
});
