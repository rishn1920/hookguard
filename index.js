#!/usr/bin/env node
/**
 * HookGuard DLQ CLI - Webhook dead-letter queue testing tool
 * 
 * Usage:
   hookguard-dlq send <url> [--method POST] [--body '{}']
   hookguard-dlq test <url> [--fail-rate 0.3]
   hookguard-dlq list [--status failed]
   hookguard-dlq replay <webhook-id>
   hookguard-dlq --version
   hookguard-dlq --help
 */

const { Command } = require('commander');
const { version } = require('./package.json');
const program = new Command();

program
  .name('hookguard-dlq')
  .description('CLI tool for testing and managing webhook dead-letter queues')
  .version(version);

program
  .command('send <url>')
  .description('Send a test webhook payload to a URL')
  .option('-m, --method <method>', 'HTTP method', 'POST')
  .option('-b, --body <body>', 'Request body (JSON)', '{}')
  .option('-H, --header <header>', 'Custom header (Key:Value)', (val, memo) => {
    const [key, value] = val.split(':');
    memo[key.trim()] = value.trim();
    return memo;
  }, {})
  .action(async (url, options) => {
    try {
      const body = JSON.parse(options.body);
      const res = await fetch(url, {
        method: options.method,
        headers: { 'Content-Type': 'application/json', ...options.header },
        body: JSON.stringify(body)
      });
      console.log(`✓ Sent to ${url}`);
      console.log(`  Status: ${res.status}`);
      console.log(`  Body: ${await res.text()}`);
      if (!res.ok) {
        console.error(`✗ HTTP ${res.status} from ${url}`);
        process.exitCode = 1;
      }
    } catch (e) {
      console.error(`✗ Failed: ${e.message}`);
      process.exit(1);
    }
  });

program
  .command('test <url>')
  .description('Test webhook endpoint with simulated failures')
  .option('-r, --fail-rate <rate>', 'Failure rate (0-1)', '0.2')
  .option('-n, --count <count>', 'Number of test requests', '10')
  .action(async (url, options) => {
    const failRate = parseFloat(options.failRate);
    const count = parseInt(options.count);
    let success = 0;
    let failed = 0;

    console.log(`Testing ${url} with ${count} requests (fail rate: ${failRate * 100}%)...\n`);

    for (let i = 0; i < count; i++) {
      const shouldFail = Math.random() < failRate;
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ test: true, id: i, should_fail: shouldFail })
        });
        if (res.ok) {
          success++;
          process.stdout.write('.');
        } else {
          failed++;
          process.stdout.write('F');
        }
      } catch (e) {
        failed++;
        process.stdout.write('F');
      }
    }

    console.log(`\n\nResults: ${success} passed, ${failed} failed`);
    process.exit(failed > 0 ? 1 : 0);
  });

program
  .command('list')
  .description('List webhook DLQ entries (requires HookGuard API)')
  .option('--status <status>', 'Filter by status (failed, disabled, active)', 'failed')
  .action(async (options) => {
    const apiKey = process.env.HOOKGUARD_API_KEY;
    if (!apiKey) {
      console.error('✗ HOOKGUARD_API_KEY environment variable required');
      process.exit(1);
    }
    try {
      const res = await fetch(`${process.env.HOOKGUARD_API_URL || 'https://api.hookguard.app'}/webhooks?status=${options.status}`, {
        headers: { 'Authorization': `Bearer ${apiKey}` }
      });
      if (!res.ok) {
        console.error(`✗ API error: HTTP ${res.status}`);
        process.exit(1);
      }
      const data = await res.json();
      if (!Array.isArray(data.webhooks)) {
        console.error('✗ Unexpected API response: missing webhooks list');
        process.exit(1);
      }
      console.log(`Webhooks with status '${options.status}':`);
      data.webhooks.forEach(w => {
        console.log(`  ${w.id} | ${w.url} | HTTP ${w.http_status} | ${w.attempts} attempts`);
      });
    } catch (e) {
      console.error(`✗ Failed: ${e.message}`);
      process.exit(1);
    }
  });

program
  .command('replay <webhook-id>')
  .description('Replay a specific webhook by ID')
  .action(async (id) => {
    const apiKey = process.env.HOOKGUARD_API_KEY;
    if (!apiKey) {
      console.error('✗ HOOKGUARD_API_KEY environment variable required');
      process.exit(1);
    }
    try {
      const res = await fetch(`${process.env.HOOKGUARD_API_URL || 'https://api.hookguard.app'}/webhooks/${id}/replay`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${apiKey}` }
      });
      if (res.ok) {
        console.log(`✓ Webhook ${id} replayed successfully`);
      } else {
        console.error(`✗ Replay failed: HTTP ${res.status}`);
        process.exit(1);
      }
    } catch (e) {
      console.error(`✗ Failed: ${e.message}`);
      process.exit(1);
    }
  });

program.parse(process.argv);