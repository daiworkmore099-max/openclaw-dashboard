/**
 * DashboardController - Manages real-time dashboard data updates
 * Handles Gateway connection, periodic status polling, and event subscriptions
 */
class DashboardController {
    constructor() {
        this.client = new GatewayClient();
        this.statusRefreshInterval = 10000; // 10 seconds
        this.timestampRefreshInterval = 30000; // 30 seconds
        this.statusRefreshTimer = null;
        this.timestampRefreshTimer = null;
        this.currentStatus = null;
        this.sessionStartTime = Date.now();
    }

    /**
     * Initialize the dashboard
     */
    async initialize() {
        this.log('Dashboard initializing...');
        
        try {
            // Connect to Gateway
            await this.client.connect();
            this.updateConnectionStatus(true);
            this.log('✓ Connected to Gateway');

            // Get initial status
            await this.refreshStatus();

            // Set up periodic updates
            this.setupPeriodicUpdates();

            // Subscribe to real-time events
            this.setupEventSubscriptions();

        } catch (error) {
            this.log(`✗ Initialization failed: ${error.message}`);
            this.updateConnectionStatus(false);
            // Retry after 5 seconds
            setTimeout(() => this.initialize(), 5000);
        }
    }

    /**
     * Update connection status indicator
     */
    updateConnectionStatus(isConnected) {
        const indicator = document.getElementById('statusIndicator');
        const text = document.getElementById('statusText');
        
        if (isConnected) {
            indicator.textContent = '🟢';
            text.textContent = 'Connected';
        } else {
            indicator.textContent = '🔴';
            text.textContent = 'Disconnected';
        }
    }

    /**
     * Fetch fresh status from Gateway
     */
    async refreshStatus() {
        try {
            const status = await this.client.call('status', {});
            this.currentStatus = status;
            this.updateDashboardCards(status);
            this.log('✓ Status refreshed');
            return status;
        } catch (error) {
            this.log(`✗ Failed to refresh status: ${error.message}`);
            throw error;
        }
    }

    /**
     * Update dashboard cards with real data
     */
    updateDashboardCards(status) {
        if (!status) return;

        // Gateway Health Card
        this.updateGatewayHealthCard(status);

        // Agent Summary Card
        this.updateAgentSummaryCard(status);

        // Session Count Card
        this.updateSessionCountCard(status);
    }

    /**
     * Update Gateway Health Card
     */
    updateGatewayHealthCard(status) {
        const gatewayHealth = document.getElementById('gatewayHealth');
        const gatewayPort = document.getElementById('gatewayPort');
        const gatewayWS = document.getElementById('gatewayWS');

        // Calculate uptime
        const uptime = status.uptime ? this.formatUptime(status.uptime) : 'Unknown';
        const version = status.version || 'Unknown';

        gatewayHealth.innerHTML = `<span class="status-dot success">●</span><span>Healthy</span>`;
        gatewayPort.textContent = '18789';
        gatewayWS.textContent = 'Open';

        // Add uptime and version info (update card dynamically)
        const infoRows = document.querySelectorAll('.card:nth-child(1) .info-row');
        if (infoRows.length >= 3) {
            infoRows[2].innerHTML = `<span class="label">Uptime:</span><span class="value">${uptime}</span>`;
        }
        if (infoRows.length >= 4) {
            infoRows[3].innerHTML = `<span class="label">Version:</span><span class="value">${version}</span>`;
        }
    }

    /**
     * Update Agent Summary Card
     */
    updateAgentSummaryCard(status) {
        const agents = status.agents || [];
        const totalAgents = agents.length;
        const activeAgents = agents.filter(a => a.status === 'running').length;

        document.getElementById('totalAgents').textContent = totalAgents;
        document.getElementById('activeAgents').textContent = activeAgents;
        document.getElementById('agentLastUpdate').textContent = new Date().toLocaleTimeString();
    }

    /**
     * Update Session Count Card
     */
    updateSessionCountCard(status) {
        const sessions = status.sessions || [];
        const activeSessions = sessions.filter(s => s.status === 'running').length;
        const totalSessions = sessions.length;

        document.getElementById('activeSessions').textContent = activeSessions;
        document.getElementById('totalSessions').textContent = totalSessions;
        document.getElementById('sessionLastUpdate').textContent = new Date().toLocaleTimeString();
    }

    /**
     * Set up periodic status updates
     */
    setupPeriodicUpdates() {
        // Refresh full status every 10 seconds
        this.statusRefreshTimer = setInterval(async () => {
            try {
                await this.refreshStatus();
            } catch (error) {
                // Silently fail, will retry next interval
            }
        }, this.statusRefreshInterval);

        // Update timestamps every 30 seconds
        this.timestampRefreshTimer = setInterval(() => {
            this.updateTimestamps();
        }, this.timestampRefreshInterval);
    }

    /**
     * Update displayed timestamps
     */
    updateTimestamps() {
        document.getElementById('agentLastUpdate').textContent = new Date().toLocaleTimeString();
        document.getElementById('sessionLastUpdate').textContent = new Date().toLocaleTimeString();
    }

    /**
     * Subscribe to real-time events from Gateway
     */
    setupEventSubscriptions() {
        // Subscribe to session events
        this.client.subscribe('session.start', (data) => {
            this.log('⚡ New session started');
            this.refreshStatus().catch(() => {});
        });

        this.client.subscribe('session.end', (data) => {
            this.log('⚡ Session ended');
            this.refreshStatus().catch(() => {});
        });

        this.client.subscribe('session.update', (data) => {
            this.log('⚡ Session updated');
            // Partial update - can be lighter than full refresh
        });

        this.client.subscribe('agent.connected', (data) => {
            this.log('⚡ Agent connected');
            this.refreshStatus().catch(() => {});
        });

        this.client.subscribe('agent.disconnected', (data) => {
            this.log('⚡ Agent disconnected');
            this.refreshStatus().catch(() => {});
        });
    }

    /**
     * Format uptime duration
     */
    formatUptime(ms) {
        const seconds = Math.floor(ms / 1000);
        const minutes = Math.floor(seconds / 60);
        const hours = Math.floor(minutes / 60);
        const days = Math.floor(hours / 24);

        if (days > 0) return `${days}d ${hours % 24}h`;
        if (hours > 0) return `${hours}h ${minutes % 60}m`;
        if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
        return `${seconds}s`;
    }

    /**
     * Log message to debug console
     */
    log(message) {
        const debugLog = document.getElementById('debugLog');
        const timestamp = new Date().toLocaleTimeString();
        const logEntry = document.createElement('div');
        logEntry.className = 'log-entry';
        logEntry.textContent = `[${timestamp}] ${message}`;
        debugLog.appendChild(logEntry);
        debugLog.scrollTop = debugLog.scrollHeight;
    }

    /**
     * Clean up resources
     */
    destroy() {
        if (this.statusRefreshTimer) clearInterval(this.statusRefreshTimer);
        if (this.timestampRefreshTimer) clearInterval(this.timestampRefreshTimer);
        if (this.client) this.client.disconnect();
    }
}

// Auto-cleanup on page unload
window.addEventListener('beforeunload', () => {
    if (window.dashboardController) {
        window.dashboardController.destroy();
    }
});
