# HookGuard Webhook Monitor

Monitor WooCommerce webhook health and dead-letter queue directly from VS Code. View failed webhooks, retry payloads, and get alerts when webhooks go silent.

## Features

- **Webhook Health Dashboard:** See all your webhooks at a glance — active, failed, or disabled
- **Failure Classification:** Instantly see which webhooks are failing (4xx permanent vs 5xx/timeout transient)
- **One-Click Replay:** Replay failed webhook payloads with idempotency keys
- **Status Monitoring:** Real-time status badges and attempt counters
- **VS Code Panel:** Dedicated sidebar panel for continuous monitoring

## Installation

1. Install from VS Code Marketplace (coming soon)
2. Or install from VSIX: `code --install-hookguard-webhook-monitor.vsix`

## Configuration

| Setting | Description | Default |
|---------|-------------|---------|
| `hookguard.apiEndpoint` | URL of your HookGuard API | (empty) |
| `hookguard.apiKey` | API key for authentication | (empty) |
| `hookguard.pollInterval` | Poll interval in seconds | 300 |

## Commands

| Command | Description |
|---------|-------------|
| `HookGuard: Check Webhook Health` | Refresh webhook status from API |
| `HookGuard: Replay Failed Webhook` | Replay a selected failed webhook |

## Requirements

- VS Code 1.80.0 or higher
- HookGuard API endpoint (optional — works with mock data for demo)

## Extension Settings

This extension contributes the following settings:

* `hookguard.apiEndpoint`: API endpoint URL
* `hookguard.apiKey`: Authentication API key
* `hookguard.pollInterval`: Poll interval in seconds

## Known Issues

- Currently uses mock data when no API endpoint is configured
- Real API integration requires HookGuard backend

## Release Notes

### 1.0.0

- Initial release
- Webhook health dashboard
- One-click replay functionality
- VS Code sidebar panel

---

**Built with ❤️ by Mark / Axiom**

**Companion products:**
- HookGuard for WooCommerce (WordPress.org plugin)
- HookGuard Chrome Extension
