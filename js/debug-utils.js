/**
 * DebugUtils - Helper utilities for testing and debugging the dashboard
 * Use these in the browser console for troubleshooting
 */

const DebugUtils = {
    /**
     * Get current connection status
     */
    getConnectionStatus() {
        if (typeof DashboardController !== 'undefined') {
            const client = new GatewayClient();
            return client.getStatus();
        }
        return { error: 'Dashboard not loaded' };
    },

    /**
     * Test Gateway connection
     */
    async testConnection() {
        console.log('🔌 Testing Gateway connection...');
        const client = new GatewayClient({ debug: true });
        
        try {
            await client.connect();
            console.log('✓ Connected to Gateway');
            
            const health = await client.call('health', {});
            console.log('✓ Health check successful:', health);
            
            client.disconnect();
            return { success: true, health };
        } catch (error) {
            console.error('✗ Connection failed:', error.message);
            return { success: false, error: error.message };
        }
    },

    /**
     * Fetch current status
     */
    async fetchStatus() {
        console.log('📊 Fetching current status...');
        const client = new GatewayClient({ debug: false });
        
        try {
            await client.connect();
            const status = await client.call('status', {});
            client.disconnect();
            
            console.log('✓ Status fetched');
            console.log('  Agents:', status.agents?.length || 0);
            console.log('  Sessions:', status.sessions?.length || 0);
            console.log('  Uptime:', this.formatUptime(status.uptime));
            console.log('  Version:', status.version);
            
            return status;
        } catch (error) {
            console.error('✗ Failed to fetch status:', error.message);
            return null;
        }
    },

    /**
     * Monitor events in real-time
     */
    async monitorEvents(duration = 60000) {
        console.log('👁️  Monitoring events for', Math.round(duration / 1000), 'seconds...');
        const client = new GatewayClient({ debug: false });
        
        try {
            await client.connect();
            
            const eventCount = {};
            const events = [
                'session.start', 'session.end', 'session.update',
                'agent.connected', 'agent.disconnected', 'agent.status'
            ];
            
            events.forEach(event => {
                eventCount[event] = 0;
                client.subscribe(event, (data) => {
                    eventCount[event]++;
                    console.log(`⚡ ${event}`, data);
                });
            });

            console.log('✓ Subscribed to all events');
            
            // Show summary after duration
            setTimeout(() => {
                console.log('\n📈 Event Summary:');
                console.table(eventCount);
                client.disconnect();
            }, duration);
            
        } catch (error) {
            console.error('✗ Failed to setup monitoring:', error.message);
        }
    },

    /**
     * List all agents in detail
     */
    async listAgents() {
        const status = await this.fetchStatus();
        if (!status || !status.agents) {
            console.log('No agents found');
            return;
        }

        console.log('\n📋 Agents:');
        console.table(status.agents.map(a => ({
            ID: a.id,
            Status: a.status,
            Model: a.model,
            Session: a.currentSession?.substring(0, 20) + '...',
            'Last Activity': new Date(a.lastActivity).toLocaleTimeString()
        })));
    },

    /**
     * List all sessions in detail
     */
    async listSessions() {
        const status = await this.fetchStatus();
        if (!status || !status.sessions) {
            console.log('No sessions found');
            return;
        }

        console.log('\n📋 Sessions:');
        console.table(status.sessions.map(s => ({
            ID: s.id?.substring(0, 20) + '...',
            Agent: s.agentId,
            Status: s.status,
            Model: s.model,
            'Input Tokens': s.tokens?.input || 0,
            'Output Tokens': s.tokens?.output || 0,
            Duration: this.formatDuration(s.duration),
            'Start Time': new Date(s.startTime).toLocaleTimeString()
        })));
    },

    /**
     * Format duration
     */
    formatDuration(ms) {
        if (!ms) return '-';
        const seconds = Math.floor(ms / 1000);
        const minutes = Math.floor(seconds / 60);
        const hours = Math.floor(minutes / 60);
        
        if (hours > 0) return `${hours}h ${minutes % 60}m`;
        if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
        return `${seconds}s`;
    },

    /**
     * Format uptime
     */
    formatUptime(ms) {
        if (!ms) return 'Unknown';
        const seconds = Math.floor(ms / 1000);
        const minutes = Math.floor(seconds / 60);
        const hours = Math.floor(minutes / 60);
        const days = Math.floor(hours / 24);

        if (days > 0) return `${days}d ${hours % 24}h`;
        if (hours > 0) return `${hours}h ${minutes % 60}m`;
        if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
        return `${seconds}s`;
    },

    /**
     * Get page information
     */
    getPageInfo() {
        const currentPage = window.location.pathname.split('/').pop() || 'index.html';
        const hasGatewayClient = typeof GatewayClient !== 'undefined';
        const hasDashboardController = typeof DashboardController !== 'undefined';
        const hasAgentsController = typeof AgentsController !== 'undefined';
        const hasTasksController = typeof TasksController !== 'undefined';

        console.log('📄 Page Information:');
        console.log('  Current Page:', currentPage);
        console.log('  GatewayClient loaded:', hasGatewayClient);
        console.log('  DashboardController loaded:', hasDashboardController);
        console.log('  AgentsController loaded:', hasAgentsController);
        console.log('  TasksController loaded:', hasTasksController);
    },

    /**
     * Print help
     */
    help() {
        console.log(`
🆘 Dashboard Debug Utils

Available Commands:
  DebugUtils.help()                    - Show this help message
  DebugUtils.getConnectionStatus()     - Get current connection status
  DebugUtils.testConnection()          - Test Gateway connection
  DebugUtils.fetchStatus()             - Fetch current status from Gateway
  DebugUtils.listAgents()              - List all connected agents
  DebugUtils.listSessions()            - List all sessions
  DebugUtils.monitorEvents(60000)      - Monitor events for N milliseconds
  DebugUtils.getPageInfo()             - Show page information

Examples:
  // Test if Gateway is reachable
  await DebugUtils.testConnection()

  // See all agents
  await DebugUtils.listAgents()

  // Monitor events for 30 seconds
  await DebugUtils.monitorEvents(30000)

  // Get detailed status
  const status = await DebugUtils.fetchStatus()
  console.log(status)
        `);
    }
};

// Make available globally
window.DebugUtils = DebugUtils;

// Print help when loaded
console.log('%c=== Dashboard Debug Utils Loaded ===', 'color: #0f3460; font-weight: bold; font-size: 12px;');
console.log('Type: DebugUtils.help() for available commands');
