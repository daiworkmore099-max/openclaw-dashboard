/**
 * TasksController - Manages the Tasks/Sessions page
 * Displays real-time session data from Gateway
 */
class TasksController {
    constructor() {
        this.client = new GatewayClient();
        this.refreshInterval = 10000; // 10 seconds
        this.refreshTimer = null;
        this.currentSessions = [];
    }

    /**
     * Initialize tasks page
     */
    async initialize() {
        try {
            // Connect to Gateway
            await this.client.connect();
            this.updateConnectionStatus(true);

            // Get initial sessions data
            await this.refreshSessions();

            // Set up periodic updates
            this.setupPeriodicUpdates();

            // Subscribe to session events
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
     * Fetch sessions from Gateway
     */
    async refreshSessions() {
        try {
            const status = await this.client.call('status', {});
            this.currentSessions = status.sessions || [];
            this.renderSessionsTable();
            return this.currentSessions;
        } catch (error) {
            this.showError(`Failed to fetch sessions: ${error.message}`);
            throw error;
        }
    }

    /**
     * Render sessions table
     */
    renderSessionsTable() {
        const tbody = document.getElementById('sessionsList');
        const sessionCount = document.getElementById('sessionCount');

        sessionCount.textContent = this.currentSessions.length;

        if (this.currentSessions.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" style="text-align: center; padding: 2rem; color: var(--text-secondary);">No sessions</td></tr>';
            return;
        }

        tbody.innerHTML = this.currentSessions.map(session => {
            const statusDot = this.getStatusDot(session.status);
            const sessionId = session.id ? session.id.substring(0, 16) + '...' : '-';
            const agentId = session.agentId ? session.agentId.substring(0, 12) : '-';
            const tokens = this.formatTokens(session.tokens);
            const duration = this.formatDuration(session.duration);
            const startTime = this.formatTime(session.startTime);

            return `
                <tr style="border-bottom: 1px solid var(--border-color);">
                    <td style="padding: 0.75rem; font-family: monospace; font-size: 0.85rem;">
                        ${sessionId}
                    </td>
                    <td style="padding: 0.75rem; font-size: 0.85rem;">
                        ${agentId}
                    </td>
                    <td style="text-align: center; padding: 0.75rem;">
                        ${statusDot}
                    </td>
                    <td style="padding: 0.75rem; font-size: 0.9rem;">
                        ${session.model || '-'}
                    </td>
                    <td style="text-align: right; padding: 0.75rem; font-family: monospace; font-size: 0.85rem; color: var(--text-secondary);">
                        ${tokens}
                    </td>
                    <td style="text-align: right; padding: 0.75rem; font-size: 0.85rem; color: var(--text-secondary);">
                        ${duration}
                    </td>
                    <td style="text-align: right; padding: 0.75rem; font-size: 0.85rem; color: var(--text-secondary);">
                        ${startTime}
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
        } else if (status === 'completed') {
            return '<span style="color: #3498db; font-size: 1.2rem;">●</span>';
        } else if (status === 'failed') {
            return '<span style="color: var(--error-color); font-size: 1.2rem;">●</span>';
        } else {
            return '<span style="color: var(--text-secondary); font-size: 1.2rem;">●</span>';
        }
    }

    /**
     * Format token usage
     */
    formatTokens(tokens) {
        if (!tokens) return '0 / 0';
        const input = tokens.input || 0;
        const output = tokens.output || 0;
        return `${input} / ${output}`;
    }

    /**
     * Format duration
     */
    formatDuration(duration) {
        if (!duration && duration !== 0) return '-';
        
        const ms = typeof duration === 'string' ? parseInt(duration) : duration;
        const seconds = Math.floor(ms / 1000);
        const minutes = Math.floor(seconds / 60);
        const hours = Math.floor(minutes / 60);

        if (hours > 0) {
            return `${hours}h ${minutes % 60}m`;
        } else if (minutes > 0) {
            return `${minutes}m ${seconds % 60}s`;
        } else {
            return `${seconds}s`;
        }
    }

    /**
     * Format timestamp to readable time
     */
    formatTime(timestamp) {
        if (!timestamp) return '-';
        
        const date = new Date(timestamp);
        return date.toLocaleTimeString();
    }

    /**
     * Set up periodic refresh
     */
    setupPeriodicUpdates() {
        this.refreshTimer = setInterval(async () => {
            try {
                await this.refreshSessions();
            } catch (error) {
                // Silently fail, will retry next interval
            }
        }, this.refreshInterval);
    }

    /**
     * Subscribe to real-time events
     */
    setupEventSubscriptions() {
        this.client.subscribe('session.start', (data) => {
            this.showLiveIndicator();
            this.refreshSessions().catch(() => {});
        });

        this.client.subscribe('session.end', (data) => {
            this.showLiveIndicator();
            this.refreshSessions().catch(() => {});
        });

        this.client.subscribe('session.update', (data) => {
            this.showLiveIndicator();
            // Can be lighter than full refresh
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
        const tbody = document.getElementById('sessionsList');
        tbody.innerHTML = `
            <tr>
                <td colspan="7" style="text-align: center; padding: 2rem; color: var(--error-color);">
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
    if (window.tasksController) {
        window.tasksController.destroy();
    }
});
