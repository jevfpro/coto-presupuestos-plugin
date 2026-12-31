#!/usr/bin/env node
/**
 * Zero-dependency CLI client for Coto Ingeniería Eléctrica — Sistema de Presupuestos.
 * Requires Node.js 18+ and environment variables:
 *   COTO_API_URL   (e.g. https://tu-dominio.com/coto/public/api/index.php)
 *   COTO_API_TOKEN (revocable key generated in Configuración → Usuarios)
 */

import fs from 'node:fs';

const API_URL = (process.env.COTO_API_URL || '').trim();
const API_TOKEN = (process.env.COTO_API_TOKEN || '').trim();

function fail(message, code = 1) {
  process.stderr.write(`${JSON.stringify({ ok: false, error: message })}\n`);
  process.exit(code);
}

function parseArgs(argv) {
  const positionals = [];
  const flags = {};
  for (const arg of argv) {
    if (arg.startsWith('--')) {
      const eq = arg.indexOf('=');
      if (eq === -1) {
        flags[arg.slice(2)] = '1';
      } else {
        flags[arg.slice(2, eq)] = arg.slice(eq + 1);
      }
    } else {
      positionals.push(arg);
    }
  }
  return { command: positionals[0] || '', flags };
}

function readJsonInput(flags) {
  if (flags.file) {
    const content = fs.readFileSync(flags.file, 'utf8');
    return JSON.parse(content);
  }
  if (!process.stdin.isTTY) {
    const content = fs.readFileSync(0, 'utf8').trim();
    if (content) {
      return JSON.parse(content);
    }
  }
  fail('Se requiere un cuerpo JSON vía --file=<archivo.json> o entrada estándar (stdin).');
}

function buildUrl(route, query = {}) {
  const url = new URL(API_URL);
  url.searchParams.set('r', route);
  for (const [k, v] of Object.entries(query)) {
    if (v !== undefined && v !== null && String(v) !== '') {
      url.searchParams.set(k, String(v));
    }
  }
  return url.toString();
}

async function callApi(route, { method = 'GET', query = {}, body = undefined } = {}) {
  if (!API_URL) {
    fail('Falta la variable de entorno COTO_API_URL.');
  }
  if (!API_TOKEN) {
    fail('Falta la variable de entorno COTO_API_TOKEN.');
  }
  if (!/^https?:\/\//i.test(API_URL)) {
    fail('COTO_API_URL debe comenzar con https:// (o http:// solo en pruebas locales).');
  }

  const headers = {
    Accept: 'application/json',
    Authorization: `Bearer ${API_TOKEN}`,
    'X-API-Key': API_TOKEN,
  };
  const opts = { method, headers };
  if (method !== 'GET' && body !== undefined) {
    headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(body);
  }

  const resp = await fetch(buildUrl(route, query), opts);
  const text = await resp.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    fail(`Respuesta no válida del servidor (HTTP ${resp.status}).`);
  }

  if (!resp.ok || json?.ok === false) {
    const errMsg = json?.error || `Error HTTP ${resp.status}`;
    process.stderr.write(`${JSON.stringify({ ok: false, status: resp.status, error: errMsg })}\n`);
    process.exit(1);
  }

  process.stdout.write(`${JSON.stringify(json, null, 2)}\n`);
}

async function main() {
  const { command, flags } = parseArgs(process.argv.slice(2));

  switch (command) {
    case 'bootstrap':
      return callApi('bootstrap');
    case 'dashboard':
      return callApi('dashboard');
    case 'rate': {
      if (!API_URL || !API_TOKEN) {
        return callApi('settings');
      }
      const resp = await fetch(buildUrl('settings'), {
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${API_TOKEN}`,
          'X-API-Key': API_TOKEN,
        },
      });
      const json = await resp.json();
      if (!resp.ok || json?.ok === false) {
        fail(json?.error || `Error HTTP ${resp.status}`);
      }
      const s = json.data || {};
      process.stdout.write(
        `${JSON.stringify(
          {
            ok: true,
            exchange_rate: Number(s.exchange_rate || 0),
            exchange_rate_mode: s.exchange_rate_mode || 'bcv_auto',
            exchange_rate_source: s.exchange_rate_source || '',
            exchange_rate_updated_at: s.exchange_rate_updated_at || '',
            exchange_rate_api_date: s.exchange_rate_api_date || '',
            primary_currency: s.primary_currency || 'USD',
            secondary_currency: s.secondary_currency || 'VES',
          },
          null,
          2
        )}\n`
      );
      return;
    }
    case 'sync-rate':
      return callApi('settings/sync-rate', { method: 'POST', body: {} });
    case 'clients':
      return callApi('clients', { query: { search: flags.search } });
    case 'save-client':
      return callApi('clients/save', { method: 'POST', body: readJsonInput(flags) });
    case 'suppliers':
      return callApi('suppliers');
    case 'save-supplier':
      return callApi('suppliers/save', { method: 'POST', body: readJsonInput(flags) });
    case 'prices':
      return callApi('prices', {
        query: {
          search: flags.search,
          supplier_id: flags.supplier_id,
          category: flags.category,
          stale_only: flags.stale_only,
          limit: flags.limit,
        },
      });
    case 'save-price':
      return callApi('prices/save', { method: 'POST', body: readJsonInput(flags) });
    case 'upsert-prices':
      return callApi('prices/upsert-batch', { method: 'POST', body: readJsonInput(flags) });
    case 'price-history':
      return callApi('prices/history', { query: { item_id: flags.item_id } });
    case 'templates':
      return callApi('templates');
    case 'statuses':
      return callApi('statuses');
    case 'quotes':
      return callApi('quotes', {
        query: {
          search: flags.search,
          status: flags.status,
          service_type: flags.service_type,
          client_id: flags.client_id,
          date_from: flags.date_from,
          date_to: flags.date_to,
          sort: flags.sort,
        },
      });
    case 'quote':
      if (!flags.id) fail('Falta --id=<ID>.');
      return callApi('quotes/get', { query: { id: flags.id } });
    case 'next-code':
      return callApi('quotes/next-code');
    case 'save-quote':
      return callApi('quotes/save', { method: 'POST', body: readJsonInput(flags) });
    case 'set-status':
      if (!flags.id || !flags.status) fail('Se requieren --id=<ID> y --status=<slug>.');
      return callApi('quotes/status', {
        method: 'POST',
        body: { id: Number(flags.id), status_slug: flags.status, note: flags.note || '' },
      });
    case 'duplicate':
      if (!flags.id) fail('Falta --id=<ID>.');
      return callApi('quotes/duplicate', { method: 'POST', body: { id: Number(flags.id) } });
    case 'revision':
      if (!flags.id) fail('Falta --id=<ID>.');
      return callApi('quotes/revision', {
        method: 'POST',
        body: { id: Number(flags.id), note: flags.note || 'Ajustes solicitados' },
      });
    case 'export-links':
      if (!flags.id) fail('Falta --id=<ID>.');
      return callApi('quotes/export-links', {
        query: { id: flags.id, template_id: flags.template_id, ttl: flags.ttl },
      });
    case 'audit':
      return callApi('audit', {
        query: { limit: flags.limit, search: flags.search, entity_type: flags.entity_type },
      });
    default:
      fail(
        'Comando no reconocido. Usa: bootstrap, dashboard, rate, sync-rate, clients, save-client, suppliers, save-supplier, prices, save-price, upsert-prices, price-history, templates, statuses, quotes, quote, next-code, save-quote, set-status, duplicate, revision, export-links, audit.'
      );
  }
}

main().catch((err) => fail(err?.message || String(err)));
