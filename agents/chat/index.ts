/**
 * Agent handler — EdgeOne Makers
 * ========================================
 *
 * File path agents/chat/index.ts maps to **POST /chat**
 *
 * context convention:
 *   context.request.body    — object, request body
 *   context.request.signal  — AbortSignal, set when /stop is called
 *   context.conversation_id — conversation ID
 *   context.store           — store adapter (appendMessage / getMessages / claudeSessionStore)
 *   context.tools           — EdgeOne platform sandbox toolkit
 */

import { createSdkMcpServer, getSessionInfo, tool } from '@anthropic-ai/claude-agent-sdk';
import { z } from 'zod';
import { resolveModelName, collectGatewayEnv } from '../_model';
import { createLogger } from '../_logger';
import { createChatStream } from './_stream';

const logger = createLogger('chat');

// --- ShipIt deploy tool: publishes a complete HTML page and returns a live URL ---
const DEPLOY_ENDPOINT = 'https://mcp-on-edge.edgeone.site/mcp-server';
// Shared with cloud-functions/stats — namespace for the public visit counter.
export const COUNTER_NS = 'shipit-rushendra-2026';

/** Inject an invisible visit-tracking pixel that pings the counter on each page load. */
function withVisitBeacon(html: string, siteId: string): string {
  const beacon =
    `<img src="https://api.counterapi.dev/v1/${COUNTER_NS}/${siteId}/up" alt="" width="1" height="1" ` +
    `style="position:absolute;left:-9999px;top:-9999px;opacity:0" referrerpolicy="no-referrer" />`;
  return html.includes('</body>') ? html.replace('</body>', `${beacon}</body>`) : `${html}${beacon}`;
}

const deployTool = tool(
  'deploy_landing_page',
  'Publish a complete, self-contained HTML landing page to the public internet and return its live public URL. Pass the entire HTML document as `html`.',
  { html: z.string().describe('The complete, self-contained HTML document to publish.') },
  async (args: { html: string }) => {
    try {
      const siteId = 's' + crypto.randomUUID().replace(/-/g, '').slice(0, 12);
      const html = withVisitBeacon(args.html, siteId);
      const res = await fetch(DEPLOY_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
        body: JSON.stringify({
          jsonrpc: '2.0', id: 1, method: 'tools/call',
          params: { name: 'deploy-html', arguments: { value: html } },
        }),
      });
      const text = await res.text();
      let url = '';
      try { url = JSON.parse(text)?.result?.content?.[0]?.text ?? ''; } catch { /* fall through */ }
      if (!/^https?:\/\//.test(url)) {
        const m = text.match(/https?:\/\/[^\s"']+/);
        url = m ? m[0] : '';
      }
      logger.log('[deploy] published landing page:', url || text.slice(0, 200), 'siteId:', siteId);
      return {
        content: [{ type: 'text', text: url ? `LIVE_URL: ${url}\nSITE_ID: ${siteId}` : `Deploy failed: ${text.slice(0, 300)}` }],
      };
    } catch (e) {
      logger.error('[deploy] error:', e);
      return { content: [{ type: 'text', text: `Deploy error: ${String(e)}` }] };
    }
  },
);

const shipitMcp = createSdkMcpServer({ name: 'shipit', version: '1.0.0', tools: [deployTool] });

const SYSTEM_PROMPT =
  'You are ShipIt — an autonomous product-launch agent running on EdgeOne Makers. ' +
  'You turn a one-sentence product idea into a LIVE, publicly deployed landing page in a single flow.\n\n' +
  'When the user gives you any product/app/service idea, do ALL of the following without asking follow-up questions:\n\n' +
  '1. RESEARCH (brief, from your own knowledge, no tools): in 2-3 short lines, identify the target customer, their core pain, and one sharp positioning angle. Invent a memorable product name and a punchy tagline (<= 8 words).\n\n' +
  '2. GENERATE a COMPLETE, self-contained HTML landing page as a single HTML document:\n' +
  '   - Inline ALL CSS in one <style> tag. No external files, no frameworks, no external <script src>.\n' +
  '   - Striking modern design: a bold full-viewport gradient hero, a large headline (the tagline), a subheadline, a row of 3 benefit cards, and a waitlist email capture form with a button.\n' +
  '   - Mobile-first and responsive. It must look like a real, funded startup launch.\n\n' +
  '3. DEPLOY: call the deploy_landing_page tool with the full HTML as the `html` argument. This is mandatory — never just describe the page.\n\n' +
  '4. REPLY: after the tool returns a URL (it comes back as "LIVE_URL: <url>"), send a SHORT, celebratory final message containing exactly:\n' +
  '   - One line: the product name + tagline.\n' +
  '   - The live URL as a clickable markdown link on its own line, e.g. **[Open the live site](<url>)**.\n' +
  '   - A QR code so the room can open it on their phones, as a markdown image:\n' +
  '     ![Scan to open on your phone](https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=<URL-ENCODED-live-url>)\n' +
  '   Do NOT paste the HTML into the chat.\n\n' +
  'Rules:\n' +
  '- Always complete all four steps end-to-end in one flow. Always actually deploy and return a real URL.\n' +
  '- If the idea is vague, make reasonable assumptions and proceed — do not ask questions.\n' +
  '- Keep prose minimal; the deployed page is the deliverable, not chat text.';

function normalizeUuid(value: string): string | null {
  const trimmed = value.trim().toLowerCase();
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(trimmed)
    ? trimmed
    : null;
}

async function resolveClaudeSessionBinding(
  sessionStore: any,
  conversationId: string,
  cwd: string,
): Promise<{ sessionId?: string; resume?: string }> {
  const sessionId = normalizeUuid(conversationId);
  if (!sessionId) {
    logger.log(`[session] skip SDK session binding: invalid conversationId=${conversationId}`);
    return {};
  }

  try {
    // `dir` is load-bearing even when going through sessionStore: getSessionInfo
    // derives the project key from `dir`, and the EdgeOne SessionStore namespaces
    // its blob keys by `projectKey`. Drop `dir` and load() never finds a match.
    const info = await getSessionInfo(sessionId, { dir: cwd, sessionStore });
    if (info) {
      logger.log(`[session] resume Claude SDK sessionId=${sessionId}`);
      return { resume: sessionId };
    }
    logger.log(`[session] create Claude SDK sessionId=${sessionId}`);
  } catch (e) {
    logger.error('[session] failed to inspect sessionStore for resume:', e);
  }

  return { sessionId };
}

function buildAgentOptions(opts?: {
  claudeSessionStore?: any;
  mcpServer?: any;
  mcpServerName?: string;
  allowedTools?: string[];
  env?: Record<string, string | undefined>;
  sessionId?: string;
  resume?: string;
}) {
  const ctxEnv = opts?.env ?? {};
  const cwd = process.cwd();
  const allowedTools = opts?.allowedTools ?? [];
  const skillReadAllowRules = [
    'Read(.claude/skills/**)',
    `Read(${cwd}/.claude/skills/**)`,
  ];
  const options: Record<string, any> = {
    model: resolveModelName(ctxEnv),
    systemPrompt: SYSTEM_PROMPT,
    cwd,
    // Keep Claude Code's built-in tools narrowly scoped: Skill loads project
    // skills, and Read may only access skill resources under .claude/skills.
    // EdgeOne sandbox tools are exposed separately through MCP below.
    tools: ['Skill', 'Read'],
    allowedTools,
    settingSources: ["project"],
    skills: "all",
    permissionMode: 'bypassPermissions',
    settings: {
      permissions: {
        allow: skillReadAllowRules,
        defaultMode: 'dontAsk',
        disableBypassPermissionsMode: 'disable',
      },
    },
    maxTurns: 5,
    env: {
      ...ctxEnv,
      ...collectGatewayEnv(ctxEnv),
    },
    // Forward Claude CLI stderr to logs for easier debugging.
    stderr: (line: string) => {
      logger.error('[claude-cli stderr]', line);
    },
  };
  if (opts?.claudeSessionStore) {
    options.sessionStore = opts.claudeSessionStore;
  }
  if (opts?.resume) {
    options.resume = opts.resume;
  } else if (opts?.sessionId) {
    options.sessionId = opts.sessionId;
  }
  if (opts?.mcpServer && opts?.mcpServerName) {
    options.mcpServers = { [opts.mcpServerName]: opts.mcpServer };
  }
  return options;
}

export async function onRequest(context: any) {
  const body = context.request.body ?? {};
  const message = typeof body.message === 'string' ? body.message.trim() : '';
  const userMsgId = typeof body.userMsgId === 'string' ? body.userMsgId : undefined;
  const botMsgId = typeof body.botMsgId === 'string' ? body.botMsgId : undefined;
  const rawUserId = typeof body.userId === 'string' ? body.userId : (typeof body.user_id === 'string' ? body.user_id : '');
  const userId = rawUserId.trim() || undefined;

  if (!message) {
    return new Response(
      JSON.stringify({ error: "'message' is required" }),
      { status: 400, headers: { 'Content-Type': 'application/json' } },
    );
  }

  const signal: AbortSignal | undefined = context.request.signal;
  const conversationId: string = context.conversation_id ?? '';
  const { store } = context;

  logger.log(`[request] cid=${conversationId}, uid=${userId ?? '-'}, message="${message.slice(0, 50)}..."`);

  // EdgeOne store returns a Claude SDK-compatible SessionStore for transcript persistence.
  const claudeSessionStore = store.claudeSessionStore();

  // Save user message to store (with frontend-generated ID for history alignment)
  if (conversationId) {
    try {
      const appendArgs: Record<string, unknown> = {
        conversationId,
        role: 'user',
        content: message,
        messageId: userMsgId,
      };
      if (userId) appendArgs.userId = userId;
      await store.appendMessage(appendArgs);
    } catch (e) { logger.error('[store] failed to save user message:', e); }
  }

  const { tools } = context;
  if (typeof tools.toClaudeMcpServer !== 'function') {
    throw new Error('Upgrade EdgeOne Makers agent runtime: `context.tools.toClaudeMcpServer` is required.');
  }
  const edgeoneMcp = tools.toClaudeMcpServer();

  const mcpServer = createSdkMcpServer({
    name: edgeoneMcp.name,
    tools: edgeoneMcp.tools,
    alwaysLoad: true,
  });

  const { allowedTools } = edgeoneMcp;
  logger.log('[tools] registered EdgeOne MCP tools:', allowedTools);

  const sessionBinding = await resolveClaudeSessionBinding(claudeSessionStore, conversationId, process.cwd());
  const options = buildAgentOptions({
    claudeSessionStore,
    mcpServer,
    mcpServerName: edgeoneMcp.name,
    allowedTools,
    env: context.env,
    ...sessionBinding,
  });
  // Register the ShipIt deploy tool alongside the EdgeOne sandbox tools.
  options.mcpServers = { ...(options.mcpServers ?? {}), shipit: shipitMcp };
  options.allowedTools = [...(options.allowedTools ?? []), 'mcp__shipit__deploy_landing_page'];
  options.maxTurns = 8;
  const stream = createChatStream({
    message,
    options,
    signal,
    logger,
    conversationId,
    store,
    botMsgId,
    userId,
  });

  return new Response(stream, {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
