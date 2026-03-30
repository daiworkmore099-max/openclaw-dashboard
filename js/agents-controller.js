/**
 * AgentsController - Manages the Agents page
 * Displays real-time agent status from Gateway
 */
class AgentsController {
    constructor() {
        this.client = new GatewayClient();
        this.refreshInterval = 10000; // 10 seconds
        this.refreshTimer = null;
        this.currentAgents = [];
    }

    /**
     * Initialize agents page
     */
    async initialize() {
        try {
            // Connect to Gateway
            await this.client.connect();
            this.updateConnectionStatus(true);

            // Get initial agents data
            await this.refreshAgents();

            // Set up periodic updates
            this.setupPeriodicUpdates();

            // Subscribe to agent events
            this.setupEventSubscriptions();

        } catch (error) {
            this.showError(`Failed to connect: ${error.message}`);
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
     * Fetch agents from Gateway
     */
    async refreshAgents() {
        try {
            const status = await this.client.call('status', {});
            this.currentAgents = status.agents || [];
            this.renderAgentsTable();
            return this.currentAgents;
        } catch (error) {
            this.showError(`Failed to fetch agents: ${error.message}`);
            throw error;
        }
    }

    /**
     * Render agents table
     */
    renderAgentsTable() {
        const tbody = document.getElementById('agentsList');
        const agentCount = document.getElementById('agentCount');

        agentCount.textContent = this.currentAgents.length;

        if (this.currentAgents.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; padding: 2rem; color: var(--text-secondary);">No agents connected</td></tr>';
            return;
        }

        tbody.innerHTML = this.currentAgents.map(agent => {
            const statusDot = this.getStatusDot(agent.status);
            const lastActivity = this.formatTime(agent.lastActivity);
            const sessionId = agent.currentSession 
                ? agent.currentSession.substring(0, 12) + '...' 
                : '-';

            return `
                <tr style="border-bottom: 1px solid var(--border-color); hover { background-color: var(--bg-primary); }">
                    <td style="padding: 0.75rem; font-family: monospace; font-size: 0.85rem;">
                        ${agent.id}
                    </td>
                    <td style="text-align: center; padding: 0.75rem;">
                        ${statusDot}
                    </td>
                    <td style="padding: 0.75rem; font-size: 0.9rem;">
                        ${agent.model || '-'}
                    </td>
                    <td style="padding: 0.75rem; font-family: monospace; font-size: 0.85rem; color: var(--text-secondary);">
                        ${sessionId}
                    </td>
                    <td style="text-align: right; padding: 0.75rem; font-size: 0.85rem; color: var(--text-secondary);">
                        ${lastActivity}
                    </td>
                </tr>
            `;
        }).join('');
    }

    /**
     * Get status indicator dot
     */
    getStatusDot(status) {
        if (status === 'running') {
            return '<span style="color: var(--success-color); font-size: 1.2rem;">●</span>';
        } else if (status === 'idle') {
            return '<span style="color: #f39c12; font-size: 1.2rem;">●</span>';
        } else {
            return '<span style="color: var(--error-color); font-size: 1.2rem;">●</span>';
        }
    }

    /**
     * Format timestamp to relative time
     */
    formatTime(timestamp) {
        if (!timestamp) return 'Never';
        
        const date = new Date(timestamp);
        const now = new Date();
        const diffMs = now - date;
        const diffSecs = Math.floor(diffMs / 1000);
        const diffMins = Math.floor(diffSecs / 60);
        const diffHours = Math.floor(diffMins / 60);
        const diffDays = Math.floor(diffHours / 24);

        if (diffSecs < 60) return `${diffSecs}s ago`;
        if (diffMins < 60) return `${diffMins}m ago`;
        if (diffHours < 24) return `${diffHours}h ago`;
        return `${diffDays}d ago`;
    }

    /**
     * Set up periodic refresh
     */
    setupPeriodicUpdates() {
        this.refreshTimer = setInterval(async () => {
            try {
                await this.refreshAgents();
            } catch (error) {
                // Silently fail, will retry next interval
            }
        }, this.refreshInterval);
    }

    /**
     * Subscribe to real-time events
     */
    setupEventSubscriptions() {
        this.client.subscribe('agent.connected', (data) => {
            this.showLiveIndicator();
            this.refreshAgents().catch(() => {});
        });

        this.client.subscribe('agent.disconnected', (data) => {
            this.showLiveIndicator();
            this.refreshAgents().catch(() => {});
        });

        this.client.subscribe('agent.status', (data) => {
            this.showLiveIndicator();
            this.refreshAgents().catch(() => {});
        });
    }

    /**
     * Show live update indicator
     */
    showLiveIndicator() {
        const indicator = document.getElementById('liveIndicator');
        indicator.style.display = 'inline-block';
        setTimeout(() => {
            indicator.style.display = 'none';
        }, 2000);
    }

    /**
     * Show error message
     */
    showError(message) {
        const tbody = document.getElementById('agentsList');
        tbody.innerHTML = `
            <tr>
                <td colspan="5" style="text-align: center; padding: 2rem; color: var(--error-color);">
                    ✗ ${message}
                </td>
            </tr>
        `;
    }

    /**
     * Clean up
     */
    destroy() {
        if (this.refreshTimer) clearInterval(this.refreshTimer);
        if (this.client) this.client.disconnect();
    }
}

window.addEventListener('beforeunload', () => {
    if (window.agentsController) {
        window.agentsController.destroy();
    }
});
