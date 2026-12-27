/**
 * Featured topics, shown on the homepage (MainTags) and on /blog/tags (BlogTagsListPage).
 *
 * Hand-curated, roughly by article count. `component` and `react` are left out on purpose: they
 * mostly overlap with Docusaurus. Keep a multiple of 3, both grids have three columns, and
 * mirror any change in main_tags.fr.js.
 */
const MAIN_CARDS = [
  {
    title: "Docker",
    description: "Deep dives into containerization, orchestration, and Docker Compose.",
    url: "/blog/tags/docker",
    icon: "🐳",
  },
  {
    title: "Linux",
    description: "Command line, system administration, and general Linux workflows.",
    url: "/blog/tags/linux",
    icon: "🐧",
  },
  {
    title: "Docusaurus",
    description: "Building, customizing, and extending static sites with Docusaurus.",
    url: "/blog/tags/docusaurus",
    icon: "🦖",
  },
  {
    title: "VS Code",
    description: "Tips, extensions, and configuration guides for Visual Studio Code.",
    url: "/blog/tags/vscode",
    icon: "💻",
  },
  {
    title: "Markdown",
    description: "Advanced formatting and best practices for technical documentation.",
    url: "/blog/tags/markdown",
    icon: "📝",
  },
  {
    title: "Bash",
    description: "Scripting, shell commands, and automation techniques.",
    url: "/blog/tags/bash",
    icon: "⚙️",
  },
  {
    title: "PHP",
    description: "Backend development, framework guides, and language features.",
    url: "/blog/tags/php",
    icon: "🐘",
  },
  {
    title: "Code Quality",
    description: "Static analysis, linters, formatters, and Git hooks for cleaner code.",
    url: "/blog/tags/code-quality",
    icon: "✅",
  },
  {
    title: "Artificial Intelligence",
    description:
      "Local models with Ollama, coding assistants, and AI in daily workflows.",
    url: "/blog/tags/ai",
    icon: "🤖",
  },
  {
    title: "Python",
    description: "Scripting, APIs, and data processing, with a clean Docker-based setup.",
    url: "/blog/tags/python",
    icon: "🐍",
  },
  {
    title: "Zsh",
    description: "Plugins, functions, and productivity tips for a better terminal.",
    url: "/blog/tags/zsh",
    icon: "🚀",
  },
  {
    title: "WSL",
    description: "Guides for Windows Subsystem for Linux (WSL 2) setup and usage.",
    url: "/blog/tags/wsl",
    icon: "🪟",
  },
];

export default MAIN_CARDS;
