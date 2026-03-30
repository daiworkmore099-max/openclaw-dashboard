/**
 * GatewayClient - WebSocket client for OpenClaw Gateway
 * Provides methods to connect, call APIs, and subscribe to events
 */
class GatewayClient {
    constructor(options = {}) {
        this.gatewayUrl = options.gatewayUrl || 'ws://localhost:18789';
        this.token = options.token || null;
        this.ws = null;
        this.messageId = 0;
        this.pendingRequests = new Map();
        this.subscriptions = new Map();
        this.reconnectAttempts = 0;
        this.maxReconnectAttempts = 5;
        this.reconnectDelay = 1000; // ms
        this.isConnecting = false;
        this.isConnected = false;
        this.debug = options.debug !== false; // Debug logging enabled by default
    }

    /**
     * Connect to the Gateway WebSocket
     * @param {string} token - Optional authentication token
     * @returns {Promise} Resolves when connected
     */
    connect(token) {
        return new Promise((resolve, reject) => {
            if (this.isConnecting) {
                reject(new Error('Connection already in progress'));
                return;
            }

            if (this.isConnected) {
                resolve();
                return;
            }

            this.isConnecting = true;
            if (token) this.token = token;

            try {
                this.log(`Connecting to Gateway at ${this.gatewayUrl}`);
                this.ws = new WebSocket(this.gatewayUrl);

                this.ws.onopen = () => {
                    this.isConnected = true;
                    this.isConnecting = false;
                    this.reconnectAttempts = 0;
                    this.log('✓ Connected to Gateway');
                    resolve();
                };

                this.ws.onmessage = (event) => {
                    this.handleMessage(event.data);
                };

                this.ws.onerror = (error) => {
                    this.isConnecting = false;
                    this.log(`✗ WebSocket error: ${error.message || 'Unknown error'}`);
                    if (!this.isConnected) {
                        reject(new Error(`WebSocket connection failed: ${error.message || 'Unknown error'}`));
                    }
                };

                this.ws.onclose = () => {
                    this.isConnected = false;
                    this.isConnecting = false;
                    this.log('✗ Disconnected from Gateway');
                    this.attemptReconnect();
                };

                // Timeout after 5 seconds
                const timeout = setTimeout(() => {
                    if (this.isConnecting) {
                        this.isConnecting = false;
                        reject(new Error('Connection timeout'));
                    }
                }, 5000);

            } catch (error) {
                this.isConnecting = false;
                this.log(`✗ Connection error: ${error.message}`);
                reject(error);
            }
        });
    }

    /**
     * Attempt to reconnect with exponential backoff
     */
    attemptReconnect() {
        if (this.reconnectAttempts >= this.maxReconnectAttempts) {
            this.log(`✗ Max reconnection attempts (${this.maxReconnectAttempts}) reached`);
            return;
        }

        this.reconnectAttempts++;
        const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1);
        this.log(`Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts})`);

        setTimeout(() => {
            this.connect();
        }, delay);
    }

    /**
     * Make an API call to the Gateway
     * @param {string} method - Method name
     * @param {object} params - Method parameters
     * @returns {Promise} Resolves with the response
     */
    call(method, params = {}) {
        return new Promise((resolve, reject) => {
            if (!this.isConnected) {
                reject(new Error('Not connected to Gateway'));
                return;
            }

            const messageId = ++this.messageId;
            const request = {
                id: messageId,
                method: method,
                params: params
            };

            if (this.token) {
                request.token = this.token;
            }

            // Store the pending request with timeout
            const timeout = setTimeout(() => {
                this.pendingRequests.delete(messageId);
                reject(new Error(`Request timeout: ${method}`));
            }, 10000); // 10 second timeout

            this.pendingRequests.set(messageId, {
                resolve,
                reject,
                timeout,
                method
            });

            try {
                this.log(`→ Calling ${method}(${JSON.stringify(params)})`);
                this.ws.send(JSON.stringify(request));
            } catch (error) {
                this.pendingRequests.delete(messageId);
                clearTimeout(timeout);
                reject(error);
            }
        });
    }

    /**
     * Subscribe to events from the Gateway
     * @param {string} event - Event name
     * @param {function} callback - Callback function
     * @returns {function} Unsubscribe function
     */
    subscribe(event, callback) {
        if (!this.subscriptions.has(event)) {
            this.subscriptions.set(event, []);
        }

        const callbacks = this.subscriptions.get(event);
        callbacks.push(callback);
        this.log(`✓ Subscribed to event: ${event}`);

        // Return unsubscribe function
        return () => {
            const idx = callbacks.indexOf(callback);
            if (idx !== -1) {
                callbacks.splice(idx, 1);
                this.log(`✓ Unsubscribed from event: ${event}`);
            }
        };
    }

    /**
     * Handle incoming WebSocket messages
     */
    handleMessage(data) {
        try {
            const message = JSON.parse(data);

            if (message.id) {
                // Response to a call
                const pending = this.pendingRequests.get(message.id);
                if (pending) {
                    this.pendingRequests.delete(message.id);
                    clearTimeout(pending.timeout);

                    if (message.error) {
                        this.log(`✗ ${pending.method} error: ${message.error}`);
                        pending.reject(new Error(message.error));
                    } else {
                        this.log(`← ${pending.method} response: ${JSON.stringify(message.result)}`);
                        pending.resolve(message.result);
                    }
                }
            } else if (message.event) {
                // Event broadcast
                this.log(`⚡ Event: ${message.event}`);
                const callbacks = this.subscriptions.get(message.event) || [];
                callbacks.forEach(cb => {
                    try {
                        cb(message.data);
                    } catch (err) {
                        this.log(`✗ Event callback error: ${err.message}`);
                    }
                });
            }
        } catch (error) {
            this.log(`✗ Message parse error: ${error.message}`);
        }
    }

    /**
     * Disconnect from the Gateway
     */
    disconnect() {
        if (this.ws) {
            this.ws.close();
            this.ws = null;
        }
        this.isConnected = false;
        this.pendingRequests.clear();
        this.log('Disconnected from Gateway');
    }

    /**
     * Internal logging method
     */
    log(message) {
        if (this.debug) {
            const timestamp = new Date().toISOString().split('T')[1].split('.')[0];
            console.log(`[GatewayClient ${timestamp}] ${message}`);
        }
    }

    /**
     * Check if currently connected
     */
    isReady() {
        return this.isConnected;
    }

    /**
     * Get connection status info
     */
    getStatus() {
        return {
            connected: this.isConnected,
            connecting: this.isConnecting,
            url: this.gatewayUrl,
            reconnectAttempts: this.reconnectAttempts,
            pendingRequests: this.pendingRequests.size,
            subscriptions: this.subscriptions.size
        };
    }
}

// Export for Node.js environments
if (typeof module !== 'undefined' && module.exports) {
    module.exports = GatewayClient;
}

// Test in browser console when loaded
if (typeof window !== 'undefined') {
    window.addEventListener('load', () => {
        console.log('%c=== GatewayClient Loaded ===', 'color: #0f3460; font-weight: bold; font-size: 12px;');
        console.log('Usage: const client = new GatewayClient();');
        console.log('Commands: client.connect() → client.call("health", {})');
    });
}
