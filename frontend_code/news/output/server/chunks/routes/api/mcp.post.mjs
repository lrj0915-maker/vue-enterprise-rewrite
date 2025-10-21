import { c as defineEventHandler, r as readBody } from '../../_/nitro.mjs';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { z } from 'zod';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { p as packageJSON } from '../../_/package.mjs';
import { _ as _sources } from '../../_/sources.mjs';
import 'node:crypto';
import 'node:http';
import 'node:https';
import 'node:events';
import 'node:buffer';
import 'node:fs';
import 'node:url';
import 'consola';
import 'node:process';
import 'jose';
import 'node:path';
import 'better-sqlite3';

const description = Object.entries(_sources).filter(([_, source]) => {
  if (source.redirect) {
    return false;
  }
  return true;
}).map(([id, source]) => {
  return source.title ? `${source.name}-${source.title} id is ${id}` : `${source.name} id is ${id}`;
}).join(";");

function getServer() {
  const server = new McpServer(
    {
      name: "NewsNow",
      version: packageJSON.version
    },
    { capabilities: { logging: {} } }
  );
  server.tool(
    "get_hotest_latest_news",
    `get hotest or latest news from source by {id}, return {count: 10} news.`,
    {
      id: z.string().describe(`source id. e.g. ${description}`),
      count: z.any().default(10).describe("count of news to return.")
    },
    async ({ id, count }) => {
      const res = await $fetch(`/api/s?id=${id}`);
      return {
        content: res.items.slice(0, count).map((item) => {
          return {
            text: `[${item.title}](${item.url})`,
            type: "text"
          };
        })
      };
    }
  );
  server.server.onerror = console.error.bind(console);
  return server;
}

const mcp_post = defineEventHandler(async (event) => {
  const req = event.node.req;
  const res = event.node.res;
  const server = getServer();
  try {
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: void 0 });
    transport.onerror = console.error.bind(console);
    await server.connect(transport);
    await transport.handleRequest(req, res, await readBody(event));
    res.on("close", () => {
      transport.close();
      server.close();
    });
    return res;
  } catch (e) {
    console.error(e);
    return {
      jsonrpc: "2.0",
      error: {
        code: -32603,
        message: "Internal server error"
      },
      id: null
    };
  }
});

export { mcp_post as default };
