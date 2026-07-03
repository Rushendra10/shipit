const en = {
  // Header
  "app.title": "ShipIt",
  "app.subtitle": "Describe a product → a live landing page, deployed in 60 seconds. Built on EdgeOne Makers.",

  // Empty state
  "empty.title": "ShipIt",
  "empty.hint": "Describe any product idea in one sentence. I'll research it, design a landing page, and deploy it to a real public URL — live, in under a minute.",
  "empty.features": "Research · Generate · Deploy live",

  // Chat input
  "chat.placeholder": "Describe your product idea...  ⏎ Send · Shift+⏎ Newline",
  "chat.hint": "ShipIt · Claude Agent SDK + EdgeOne Makers one-click deploy",

  // Preset questions
  "preset.1": "A booking app for dog groomers.",
  "preset.2": "An AI meal planner for busy college students.",
  "preset.4": "A marketplace for renting camera gear locally.",
  "preset.screenshotEdgeOne": "A habit tracker that donates to charity when you slip.",
  "preset.skill.sandboxAlgorithms": "A tool that turns voice notes into shareable blog posts.",

  // Skill indicators
  "skill.sandboxAlgorithms": "Sandbox Algorithms",

  // Tool indicators
  "tool.commands": "Commands",
  "tool.files": "Files",
  "tool.codeRunner": "Code Runner",
  "tool.browser": "Browser",

  // Web search activity (in-bubble chip)
  "webSearch.error.wsaMissing": "Web search unavailable — needs a {0} API key",
  "webSearch.error.wsaCta": "Get a key",

  // Status & errors
  "status.error": "Request failed. Please check if the backend service is running.",
  "status.stopped": "⏹ *Generation stopped*",
  "status.backendError": "Backend abort request failed. The server may still be running.",

  // Debug panel
  "debug.title": "Trace",
  "debug.events": "events",
  "debug.clear": "Clear",
  "debug.empty": "Waiting for SSE events...",
  "debug.emptyHint": "After sending a message, all raw backend data will be displayed here.",

  // Language toggle
  "lang.switch": "中文",

  // Sidebar
  "sidebar.label": "Conversation list",
  "sidebar.title": "Chats",
  "sidebar.newChat": "New chat",
  "sidebar.loading": "Loading conversations...",
  "sidebar.loadMore": "Load more",
  "sidebar.loadingMore": "Loading...",
  "sidebar.emptyTitle": "No conversations yet",
  "sidebar.emptyHint": "Click \"New chat\" to start your first conversation.",
  "sidebar.delete": "Delete conversation",
  "sidebar.deleteConfirm": "Permanently delete this conversation? This cannot be undone.",

  // Aria labels (button hover/screen-reader)
  "aria.send": "Send",
  "aria.clearHistory": "Clear history",
  "aria.stopGeneration": "Stop generation",

  // ─── Floating bottom-right action badges ─────────────────────────────
  "floatingLink.deploy": "Deploy",
  "floatingLink.github": "GitHub",
} as const;

export default en;
