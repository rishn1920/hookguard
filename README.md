# hookguard-dlq-cli

CLI tool for testing, debugging, and managing webhook dead-letter queues. Simulate failures, retry payloads, and verify webhook endpoint health.

## Installation

```bash
npm install -g hookguard-dlq-cli
```

## Usage

### Send a test webhook payload

```bash
hookguard-dlq send https://api.example.com/webhooks/orders --method POST --body '{"order_id":123}'
```

### Test webhook endpoint with simulated failures

```bash
hookguard-dlq test https://api.example.com/webhooks --fail-rate 0.3 --count 10
```

### List DLQ entries (requires HookGuard API)

```bash
export HOOKGUARD_API_KEY=your_key
hookguard-dlq list --status failed
```

### Replay a failed webhook

```bash
hookguard-dlq replay wh_001
```

## Options

| Command | Option | Description | Default |
|---------|--------|-------------|---------|
| `send` | `-m, --method` | HTTP method | `POST` |
| `send` | `-b, --body` | Request body (JSON) | `{}` |
| `send` | `-H, --header` | Custom header (Key:Value) | - |
| `test` | `-r, --fail-rate` | Failure rate (0-1) | `0.2` |
| `test` | `-n, --count` | Number of test requests | `10` |
| `list` | `--status` | Filter by status | `failed` |

## Environment Variables

| Variable | Description |
|----------|-------------|
| `HOOKGUARD_API_KEY` | API key for HookGuard API (required for list/replay) |
| `HOOKGUARD_API_URL` | API base URL | `https://api.hookguard.app` |

## License

MIT
