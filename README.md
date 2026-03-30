# OpenClaw Dashboard MVP - Phase 1

A web-based dashboard for monitoring and managing OpenClaw Gateway and agents.

## Project Structure

```
openclaw-dashboard/
├── index.html              # Redirect to dashboard
├── dashboard.html          # Main dashboard page
├── agents.html             # Agents management page (placeholder)
├── tasks.html              # Tasks management page (placeholder)
├── css/
│   └── style.css           # Dark-themed stylesheet
├── js/
│   └── gateway-client.js   # WebSocket gateway client library
└── README.md               # This file
```

## Features

### Phase 1 (Current)

✓ **Dashboard Layout**
- Dark theme with accent colors (#0f3460, #e94560)
- Responsive design (desktop & mobile)
- Header with connection status indicator
- Sidebar navigation

✓ **Gateway Connection**
- WebSocket client for Gateway communication
- Auto-reconnection with exponential backoff
- Request/response handling
- Event subscription system

✓ **Dashboard Cards**
- Gateway Health: Port and WebSocket status
- Agent Summary: Active/total agents
- Session Count: Active and daily sessions
- Debug Console: Real-time log output

## Usage

### Opening the Dashboard

1. Open `index.html` or `dashboard.html` in a web browser
2. The dashboard will attempt to connect to the Gateway at `ws://localhost:18789`
3. Watch the debug console for connection status

### Using the Gateway Client

#### In Browser Console

```javascript
// Create client
const client = new GatewayClient();

// Connect to Gateway
await client.connect();

// Make API calls
const health = await client.call('health', {});
console.log(health);

// Subscribe to events
client.subscribe('agent-update', (data) => {
    console.log('Agent updated:', data);
});

// Disconnect
client.disconnect();
```

#### Configuration

```javascript
const client = new GatewayClient({
    gatewayUrl: 'ws://192.168.1.100:18789', // Custom gateway URL
    token: 'your-auth-token',               // Authentication token
    debug: true                             // Enable debug logging
});
```

## Gateway Client API

### Methods

#### `connect(token?)`
Connect to the Gateway WebSocket.
```javascript
await client.connect('optional-token');
```

#### `call(method, params?)`
Make an API call to the Gateway.
```javascript
const result = await client.call('health', {});
const agents = await client.call('agents.list', { limit: 10 });
```

#### `subscribe(event, callback)`
Subscribe to Gateway events.
```javascript
const unsubscribe = client.subscribe('session-update', (data) => {
    console.log('New session:', data);
});

// Unsubscribe when done
unsubscribe();
```

#### `disconnect()`
Disconnect from the Gateway.
```javascript
client.disconnect();
```

#### `isReady()`
Check connection status.
```javascript
if (client.isReady()) {
    // Make API calls
}
```

#### `getStatus()`
Get detailed connection info.
```javascript
console.log(client.getStatus());
// {
//   connected: true,
//   connecting: false,
//   url: 'ws://localhost:18789',
//   reconnectAttempts: 0,
//   pendingRequests: 0,
//   subscriptions: 2
// }
```

## Color Scheme

- **Background Primary**: `#1a1a2e`
- **Background Surface**: `#16213e`
- **Accent Primary**: `#0f3460`
- **Accent Secondary**: `#e94560` (highlight/error)
- **Text Primary**: `#eeeeee`
- **Text Secondary**: `#aaaaaa`

## Testing the Gateway Connection

### From Browser Console

```javascript
// Step 1: Create and connect
const client = new GatewayClient();
await client.connect();

// Step 2: Test health endpoint
const result = await client.call('health', {});
console.log('Gateway Health:', result);

// Step 3: Check status
console.log('Connection Status:', client.getStatus());
```

### Expected Output

```
✓ Connected to Gateway
Gateway Health: { version: "...", uptime: 12345, ... }
Connection Status: {
  connected: true,
  connecting: false,
  url: "ws://localhost:18789",
  reconnectAttempts: 0,
  pendingRequests: 0,
  subscriptions: 0
}
```

## Troubleshooting

### Connection Refused

**Issue**: `WebSocket connection failed`

**Solutions**:
1. Verify Gateway is running: `openclaw gateway status`
2. Check Gateway port: Default is `18789`
3. Check firewall rules if connecting from another machine
4. Verify correct Gateway URL in client config

### Request Timeout

**Issue**: `Request timeout: health`

**Solutions**:
1. Check network connectivity
2. Verify Gateway is responsive: `curl http://localhost:18789/health`
3. Increase timeout in Gateway Client if needed

### Debug Logging

Enable detailed logging:

```javascript
const client = new GatewayClient({ debug: true });
client.connect().catch(err => console.error('Failed:', err));
```

Check browser console (F12) for detailed logs.

## Next Steps

- **Phase 2**: Real-time agent monitoring
- **Phase 3**: Task execution and management
- **Phase 4**: Performance metrics and analytics
- **Phase 5**: User authentication and RBAC

## Development

### Running Locally

```bash
# If you have a simple HTTP server
python3 -m http.server 8000

# Or use Node.js
npx http-server
```

Then open: `http://localhost:8000`

### Browser Requirements

- Chrome/Edge 60+
- Firefox 55+
- Safari 11+
- WebSocket support required

## License

Part of the OpenClaw project.
