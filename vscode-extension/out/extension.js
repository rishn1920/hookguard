"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.activate = activate;
exports.deactivate = deactivate;
const vscode = __importStar(require("vscode"));
function activate(context) {
    console.log('HookGuard Webhook Monitor is now active!');
    // Command: Check Webhook Health
    const checkWebhooksCmd = vscode.commands.registerCommand('hookguard.checkWebhooks', async () => {
        vscode.commands.executeCommand('workbench.view.extension.hookguard');
    });
    // Command: Replay Failed Webhook
    const replayWebhookCmd = vscode.commands.registerCommand('hookguard.replayWebhook', async () => {
        vscode.window.showInformationMessage('HookGuard: Replay webhook functionality available in panel.');
    });
    context.subscriptions.push(checkWebhooksCmd, replayWebhookCmd);
    // Register the webhook panel view provider
    const panelProvider = new HookguardWebhookPanelProvider(context.extensionUri);
    context.subscriptions.push(vscode.window.registerWebviewViewProvider(HookguardWebhookPanelProvider.viewType, panelProvider));
}
function deactivate() { }
class HookguardWebhookPanelProvider {
    constructor(_extensionUri) {
        this._extensionUri = _extensionUri;
    }
    resolveWebviewView(webviewView, context, _token) {
        this._view = webviewView;
        webviewView.webview.options = {
            enableScripts: true,
            localResourceRoots: [this._extensionUri]
        };
        webviewView.webview.html = this._getHtml(webviewView.webview);
        webviewView.webview.onDidReceiveMessage((data) => {
            switch (data.type) {
                case 'replay':
                    vscode.commands.executeCommand('hookguard.replayWebhook', data.id);
                    break;
                case 'refresh':
                    this._updateWebview(webviewView);
                    break;
            }
        });
        this._updateWebview(webviewView);
    }
    async refresh() {
        if (this._view) {
            this._updateWebview(this._view);
        }
    }
    _getHtml(webview) {
        const nonce = getNonce();
        return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>HookGuard Webhook Monitor</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #1e1e1e; color: #cccccc; padding: 16px; }
    header { padding: 12px 0 16px; border-bottom: 1px solid #333; margin-bottom: 16px; }
    header h1 { font-size: 16px; color: #569cd6; margin-bottom: 4px; }
    header p { font-size: 12px; color: #858585; }
    .content { display: flex; flex-direction: column; gap: 12px; }
    .section { background: #252526; border: 1px solid #333; border-radius: 6px; padding: 12px; }
    .section h2 { font-size: 13px; color: #cccccc; margin-bottom: 8px; display: flex; justify-content: space-between; align-items: center; }
    .badge { font-size: 10px; padding: 2px 6px; border-radius: 4px; background: #333333; color: #858585; }
    .badge.ok { background: #3e7c59; color: #ce9178; }
    .badge.warn { background: #7c2d12; color: #f48771; }
    .webhook-item { background: #1e1e1e; border: 1px solid #333; border-radius: 6px; padding: 10px; margin-bottom: 8px; display: flex; justify-content: space-between; align-items: flex-start; cursor: pointer; }
    .webhook-item:hover { background: #2a2d2e; }
    .webhook-info { flex: 1; }
    .webhook-url { font-size: 12px; color: #d4d4d4; word-break: break-all; margin-bottom: 4px; }
    .webhook-meta { font-size: 11px; color: #858585; display: flex; gap: 12px; }
    .actions { display: flex; gap: 6px; }
    button { background: #0e639c; color: white; border: none; border-radius: 4px; padding: 6px 12px; font-size: 12px; cursor: pointer; font-weight: 500; }
    button:hover { background: #1177d1; }
    button.secondary { background: #333333; }
    button.secondary:hover { background: #404040; }
    button:disabled { opacity: 0.5; cursor: not-allowed; }
    .empty { text-align: center; color: #858585; font-size: 13px; padding: 20px; }
    .status-bar { display: flex; justify-content: space-between; font-size: 11px; color: #858585; margin-top: 8px; }
    .spinner { width: 12px; height: 12px; border: 2px solid #333; border-top-color: #569cd6; border-radius: 50%; animation: spin 1s linear infinite; display: inline-block; margin-right: 6px; }
    @keyframes spin { to { transform: rotate(360deg); } }
  </style>
</head>
<body>
  <header>
    <h1>🪝 HookGuard Monitor</h1>
    <p>Webhook health &amp; dead-letter queue</p>
  </header>
  <div class="content">
    <div class="section">
      <h2><span>Webhook Status</span><span id="status-badge" class="badge">Checking...</span></h2>
      <div id="status-detail" style="font-size: 11px; color: #858585;"></div>
    </div>
    <div class="section">
      <h2>Recent Failures</h2>
      <div id="failures-list">
        <div class="empty">Loading webhook data...</div>
      </div>
    </div>
    <div class="status-bar">
      <span id="sync-time">--</span>
      <button class="secondary" id="refresh-btn">Refresh</button>
    </div>
  </div>
  <script>
    const vscode = acquireVsCodeApi();
    let webhooks = [];
    let isLoading = false;

    const statusBadge = document.getElementById('status-badge');
    const statusDetail = document.getElementById('status-detail');
    const failuresList = document.getElementById('failures-list');
    const syncTime = document.getElementById('sync-time');
    const refreshBtn = document.getElementById('refresh-btn');

    async function init() {
      await loadData();
      render();
      setInterval(loadAndRender, 60000);
    }

    async function loadData() {
      isLoading = true;
      try {
        const response = await fetch('https://api.example.com/webhooks', {
          headers: { 'Authorization': 'Bearer ' + localStorage.getItem('hookguard_api_key') }
        });
        if (response.ok) {
          const data = await response.json();
          webhooks = data.webhooks || [];
          syncTime.textContent = new Date().toLocaleTimeString();
        }
      } catch (e) {
        // Use mock data if API unavailable
        webhooks = [
          { id: 'wh_001', url: 'https://api.merchant.com/webhooks/orders', topic: 'order.created', http_status: 502, status: 'failed', attempts: 3 },
          { id: 'wh_002', url: 'https://erp.client.com/hooks/inventory', topic: 'order.updated', http_status: 200, status: 'active', attempts: 1 },
          { id: 'wh_003', url: 'https://crm.agency.com/hooks/customer', topic: 'customer.created', http_status: 429, status: 'disabled', attempts: 6 }
        ];
      }
      isLoading = false;
    }

    async function loadAndRender() {
      await loadData();
      render();
    }

    function render() {
      if (isLoading) {
        failuresList.innerHTML = '<div class="empty">Loading webhooks...</div>';
        return;
      }

      const failures = webhooks.filter(w => w.status === 'failed' || w.status === 'disabled');
      const active = webhooks.filter(w => w.status === 'active');

      statusBadge.textContent = failures.length > 0 ? '⚠️ Issues' : '✅ All OK';
      statusBadge.className = failures.length > 0 ? 'badge warn' : 'badge ok';
      statusDetail.textContent = \`\${active.length} active, \${failures.length} failed/disabled\`;

      if (failures.length === 0) {
        failuresList.innerHTML = '<div class="empty">No webhook failures. All systems operational.</div>';
        return;
      }

      failuresList.innerHTML = failures.map(w => \`
        <div class="webhook-item">
          <div class="webhook-info">
            <div class="webhook-url">\${escapeHtml(w.url)}</div>
            <div class="webhook-meta">
              <span>\${w.topic}</span>
              <span>HTTP \${w.http_status}</span>
              <span>\${w.attempts} attempt\${w.attempts > 1 ? 's' : ''}</span>
            </div>
          </div>
          <div class="actions">
            <button class="secondary" onclick="replayWebhook('\${w.id}')" \${!w.id ? 'disabled' : ''}>Replay</button>
          </div>
        </div>
      \`).join('');
    }

    async function replayWebhook(id) {
      const btn = event.currentTarget;
      const original = btn.textContent;
      btn.textContent = 'Sending...';
      btn.disabled = true;

      try {
        const response = await fetch('https://api.example.com/replay', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + localStorage.getItem('hookguard_api_key') },
          body: JSON.stringify({ webhookId: id })
        });
        if (response.ok) {
          btn.textContent = 'Replayed ✓';
          setTimeout(() => { btn.textContent = 'Replay'; btn.disabled = false; }, 1500);
          await loadData();
          render();
          vscode.postMessage({ type: 'refresh' });
        } else {
          btn.textContent = 'Failed';
          setTimeout(() => { btn.textContent = 'Replay'; btn.disabled = false; }, 1500);
        }
      } catch (e) {
        btn.textContent = 'Error';
        setTimeout(() => { btn.textContent = 'Replay'; btn.disabled = false; }, 1500);
      }
    }

    refreshBtn.addEventListener('click', async () => {
      refreshBtn.disabled = true;
      refreshBtn.textContent = 'Refreshing...';
      try {
        await loadData();
        render();
      } finally {
        refreshBtn.disabled = false;
        refreshBtn.textContent = 'Refresh';
      }
    });

    window.replayWebhook = replayWebhook;
    init();

    function escapeHtml(text) {
      const div = document.createElement('div');
      div.textContent = text;
      return div.innerHTML;
    }
  </script>
</body>
</html>`;
    }
    _updateWebview(webview) {
        webview.webview.html = this._getHtml(webview.webview);
    }
}
HookguardWebhookPanelProvider.viewType = 'hookguardWebhookPanel';
function getNonce() {
    let text = '';
    const possible = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    for (let i = 0; i < 32; i++) {
        text += possible.charAt(Math.floor(Math.random() * possible.length));
    }
    return text;
}
//# sourceMappingURL=extension.js.map