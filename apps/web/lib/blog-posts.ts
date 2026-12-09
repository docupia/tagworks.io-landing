import type { WorkSlug } from "./works";

/**
 * Blog posts shown at /blog and /blog/[slug]: hosting guides (English, for
 * search) and stories about what I build (any language).
 * The article body is trusted HTML written by TagWorks (not user input).
 * When you publish a post, also add its URL to app/sitemap.xml (tests/blog.test.ts checks this).
 *
 * Drafts (draft: true) are left out of every list, the sitemap and search
 * engines; only the site's super admin (and local development) can open them.
 * Mark spots still to write yourself with "✍️" — a published post may not contain it.
 */
export type BlogPost = {
  slug: string;
  /** "guide" (default): how-to for TagWorks Hosting. "story": how and why something was made. */
  kind?: "guide" | "story";
  /** Language of the post (default "en"). */
  lang?: "en" | "ko";
  /** The work this post is about (default "hosting" for guides). Shown on /works/[slug]. */
  work?: WorkSlug;
  draft?: boolean;
  /** Label shown on cards and above the title. */
  tag: string;
  /**
   * Topic tags for filtering at /blog (read by the tag engine in lib/tags).
   * The published date becomes a date tag automatically, so don't add it here.
   */
  tags: string[];
  short: string;
  card: string;
  title: string;
  description: string;
  h1: string;
  lead: string;
  published: string;
  updated: string;
  readMinutes: number;
  faq: [question: string, answer: string][];
  body: string;
};

/**
 * Published example page shown in the ChatGPT guide ("View a published example").
 * Publish examples/chatgpt-guide-example.html on a TagWorks free account and paste its public URL here.
 * While this is empty, the guide shows no example link.
 */
export const CHATGPT_GUIDE_EXAMPLE_URL = "";

function chatgptExampleLink() {
  return CHATGPT_GUIDE_EXAMPLE_URL
    ? ` <a href="${CHATGPT_GUIDE_EXAMPLE_URL}" target="_blank" rel="noopener">View a published example</a>`
    : "";
}

/** Every post, drafts included. Use BLOG_POSTS for anything public. */
export const ALL_BLOG_POSTS: BlogPost[] = [
  {
    slug: "publish-claude-artifacts",
    tag: "Claude",
    tags: ["Claude", "Chat assistants"],
    short: "Publish Claude artifacts as a link",
    card: "Download the HTML from your artifact, upload it to TagWorks and get a permanent link, a QR code and click tracking.",
    title: "How to publish a Claude artifact as a link",
    description: "Turn an HTML artifact you made with Claude into a permanent public link with a QR code and click tracking. Step-by-step, with the limits explained.",
    h1: "How to publish a Claude artifact as a link",
    lead: "Claude can build a full web page in a chat: a landing page, a sign-up form, a calculator or a one-page presentation. This guide shows how to put that page on a permanent public link you can share anywhere, and see who visits and clicks.",
    published: "2026-11-27",
    updated: "2026-11-27",
    readMinutes: 5,
    faq: [
      ["Do visitors need a Claude or TagWorks account?", "No. Anyone with the link can open the page."],
      ["Can I publish a React artifact?", "Not directly. Ask Claude to convert it into one self-contained HTML file first, then upload that file."],
      ["Will the page look exactly like it did in Claude?", "Usually yes. Your HTML, head scripts and external styles are kept. Because public pages run in a sandbox, some browser features may not be available."],
      ["What happens when I update the page?", "Upload the new version to the same link. The URL and QR code stay the same, and editing doesn't count against your plan. Upload every image the page uses each time, because the previous images are replaced."],
    ],
    body: "<p><a href=\"/hosting\">TagWorks is an HTML publisher</a> for pages made with AI: upload one HTML file and get a permanent link, a QR code and click tracking.</p>\n<h2>Before you start</h2>\n<p>TagWorks publishes HTML pages. Claude artifacts come in different types, and the steps depend on which one you have:</p>\n<ul>\n<li><strong>HTML artifacts</strong> work as they are.</li>\n<li><strong>React artifacts</strong> are components, not a finished HTML file. Ask Claude to convert the artifact into a single HTML file first (the prompt below does this).</li>\n<li><strong>Other types</strong>, such as documents or diagrams, are not web pages. Ask Claude to present the content as an HTML page if you want to publish it.</li>\n</ul>\n<div class=\"box\">\n<h3>What TagWorks accepts</h3>\n<ul>\n<li>One HTML file, plus the PNG, JPG, WebP or GIF images it uses. Images are resized and compressed for you.</li>\n<li>CSS inside the HTML (<code>&lt;style&gt;</code>) or loaded from an <code>https://</code> URL, such as a CDN. Separate local <code>.css</code> files are not uploaded.</li>\n<li>Scripts in the page keep working, but the public page runs in an isolated sandbox, so some browser features may be limited.</li>\n<li>Pages can't hold server code, databases or secret API keys. TagWorks hosts the page, not a backend.</li>\n</ul>\n</div>\n\n<h2>Step by step</h2>\n<ol class=\"steps\">\n<li><strong>Make sure you have one HTML file</strong><p>If your artifact is React or uses several files, ask Claude for a single self-contained HTML file. You can paste this prompt:</p></li>\n</ol>\n<pre><code>Please give me this page as one complete, self-contained HTML file.\n- Put all CSS inside a &lt;style&gt; tag in the &lt;head&gt;.\n- If you use a library, load it from an https:// CDN URL.\n- Refer to images by file name only (for example hero.jpg), so I can upload them with the page.\n- Don&#x27;t use a build step, a framework project or a backend.</code></pre>\n<ol class=\"steps\" start=\"2\" style=\"counter-reset:s 1\">\n<li><strong>Save the HTML to your computer</strong><p>Use the download or copy option in the artifact view. If you copy the code, paste it into a plain text editor and save it as <code>index.html</code>. The exact menu names in Claude can change over time.</p></li>\n<li><strong>Collect your images</strong><p>If the page uses your own images, keep them next to the HTML file with the same file names the HTML refers to.</p></li>\n<li><strong>Upload to TagWorks</strong><p><a href=\"/account/signup\">Create a free account</a>, choose to publish a page, and drop the HTML file together with its images. TagWorks checks the page, then publishes an isolated public copy.</p></li>\n<li><strong>Share the link</strong><p>Copy the link or download the QR code. Add it to your Instagram bio, a newsletter, a message or a printed flyer.</p></li>\n</ol>\n\n<h2>Option: let your AI publish it</h2>\n<p>TagWorks has a remote MCP server at <code>https://tagworks.io/api/mcp</code> (Streamable HTTP) and a REST API. With an AI client that can connect to remote MCP servers and send your API key, you can ask it to publish the page for you instead of uploading by hand. Create a personal API key in your dashboard under <strong>API &amp; MCP</strong>. See the <a href=\"/blog/publish-html-from-claude-code-and-cursor\">Claude Code and Cursor guide</a> for a working setup.</p>\n\n<h2>What you get</h2>\n<div class=\"tablewrap\"><table>\n<thead><tr><th>Feature</th><th>Details</th></tr></thead>\n<tbody>\n<tr><td>Permanent link</td><td>A public URL that stays the same. Visitors don't need an account.</td></tr>\n<tr><td>QR code</td><td>Download it from your dashboard for print, posters or slides.</td></tr>\n<tr><td>Unlimited edits</td><td>Upload a new version anytime. The URL and QR code don't change.</td></tr>\n<tr><td>Analytics</td><td>Visits, where visitors came from (Instagram, blog, direct and more) and which outbound links they clicked.</td></tr>\n</tbody></table></div>\n\n<h2>When TagWorks is a good fit</h2>\n<ul>\n<li>You want a link that isn't tied to a chat and stays the same when you update the page.</li>\n<li>You want to know which channel brings visitors and who clicks your sign-up or buy button.</li>\n<li>You don't want to set up hosting, a domain or a deploy pipeline.</li>\n</ul>\n<p>If you need a backend, user logins or a database, use a full hosting platform instead. TagWorks is built for single pages.</p>\n\n<h2>Pricing</h2>\n<p>The Free plan gives you 1 live link with unlimited edits and basic analytics; free pages show a small TagWorks badge. Starter ($5/month) gives you 5 links without the badge, and Pro ($15/month) gives you 30 links plus visitor journey, period comparison and CSV export. <a href=\"/hosting#pricing\">See pricing</a>.</p>",
  },
  {
    slug: "host-chatgpt-html",
    tag: "ChatGPT",
    tags: ["ChatGPT", "Chat assistants"],
    short: "Host ChatGPT HTML as a website",
    card: "Save ChatGPT's code as one HTML file, add your images and publish it to a permanent link with click tracking.",
    title: "How to host HTML made by ChatGPT as a website",
    description: "Turn an HTML page written by ChatGPT into a permanent public link with a QR code and click tracking, without setting up hosting.",
    h1: "How to host HTML made by ChatGPT as a website",
    lead: "ChatGPT can write a complete web page in a code block or in Canvas. This guide shows how to turn that code into a public link people can visit, without hosting or a domain.",
    published: "2026-11-27",
    updated: "2026-11-27",
    readMinutes: 5,
    faq: [
      ["Can I paste the code instead of uploading a file?", "Save it as an .html file first, then upload it. Scripts and AI clients can also publish raw HTML through the TagWorks API."],
      ["My page uses a JavaScript library. Will it work?", "Yes, if the library loads from an https:// CDN URL. Local .js files next to the HTML are not uploaded, so put small scripts inside the HTML."],
      ["Can I change the page later?", "Yes. Upload a new version to the same link as often as you like. The URL and QR code don't change."],
    ],
    body: "<p>You don't need a hosting account. <a href=\"/hosting\">TagWorks works as a permanent HTML link generator</a>: drop in the file ChatGPT wrote and share the link it gives you.</p>\n<h2>Before you start</h2>\n<p>You need the page as one HTML file. If ChatGPT split the code into separate HTML, CSS and JavaScript blocks, ask it to combine them:</p>\n<pre><code>Please give me this page as one complete, self-contained HTML file.\n- Put all CSS inside a &lt;style&gt; tag in the &lt;head&gt;.\n- If you use a library, load it from an https:// CDN URL.\n- Refer to images by file name only (for example hero.jpg), so I can upload them with the page.\n- Don&#x27;t use a build step, a framework project or a backend.</code></pre>\n<div class=\"box\">\n<h3>What TagWorks accepts</h3>\n<ul>\n<li>One HTML file, plus the PNG, JPG, WebP or GIF images it uses. Images are resized and compressed for you.</li>\n<li>CSS inside the HTML (<code>&lt;style&gt;</code>) or loaded from an <code>https://</code> URL, such as a CDN. Separate local <code>.css</code> files are not uploaded.</li>\n<li>Scripts in the page keep working, but the public page runs in an isolated sandbox, so some browser features may be limited.</li>\n<li>Pages can't hold server code, databases or secret API keys. TagWorks hosts the page, not a backend.</li>\n</ul>\n</div>\n\n<h2>Step by step</h2>\n<ol class=\"steps\">\n<li><strong>Copy the full code</strong><p>Use the copy button on the code block, or open the code in Canvas and copy all of it. Check that it starts with <code>&lt;!doctype html&gt;</code> and ends with <code>&lt;/html&gt;</code>.</p></li>\n<li><strong>Save it as an HTML file</strong><p>Paste it into a plain text editor (not a word processor) and save it as <code>index.html</code>. If ChatGPT offers a file download, you can use that instead.</p></li>\n<li><strong>Add your images</strong><p>Put your images next to the file, using the file names the HTML refers to.</p></li>\n<li><strong>Upload to TagWorks</strong><p><a href=\"/account/signup\">Create a free account</a> and drop the HTML file with its images. You get a permanent link right after the check.</p></li>\n<li><strong>Share and track</strong><p>Post the link or QR code, then open your dashboard to see visits, sources and outbound clicks.</p></li>\n</ol>\n\n<div class=\"note\"><p>Tip: if the page looks unstyled after upload, the CSS was probably in a separate file. Ask ChatGPT to move it into a &lt;style&gt; tag and upload again. The link stays the same.</p></div>\n\n<h2>What you get</h2>\n<div class=\"tablewrap\"><table>\n<thead><tr><th>Feature</th><th>Details</th></tr></thead>\n<tbody>\n<tr><td>Permanent link</td><td>A public URL that stays the same. Visitors don't need an account." + chatgptExampleLink() + "</td></tr>\n<tr><td>QR code</td><td>Download it from your dashboard for print, posters or slides.</td></tr>\n<tr><td>Unlimited edits</td><td>Upload a new version anytime. The URL and QR code don't change.</td></tr>\n<tr><td>Analytics</td><td>Visits, where visitors came from (Instagram, blog, direct and more) and which outbound links they clicked.</td></tr>\n</tbody></table></div>\n\n<h2>Pricing</h2>\n<p>The Free plan gives you 1 live link with unlimited edits and basic analytics; free pages show a small TagWorks badge. Starter ($5/month) gives you 5 links without the badge, and Pro ($15/month) gives you 30 links plus visitor journey, period comparison and CSV export. <a href=\"/hosting#pricing\">See pricing</a>.</p>",
  },
  {
    slug: "share-gemini-canvas-page",
    tag: "Gemini",
    tags: ["Gemini", "Chat assistants"],
    short: "Share a Gemini Canvas page as a link",
    card: "Copy the code from Gemini Canvas, save it as one HTML file and publish it with a permanent link and analytics.",
    title: "How to share a Gemini Canvas web page as a link",
    description: "Export the HTML from a Gemini Canvas web page and publish it to a permanent public link with a QR code and click tracking.",
    h1: "How to share a Gemini Canvas web page as a link",
    lead: "Gemini Canvas can build interactive web pages and prototypes. When you want the page on a link you control, with visit and click tracking, you can export the code and publish it on TagWorks.",
    published: "2026-11-27",
    updated: "2026-11-27",
    readMinutes: 5,
    faq: [
      ["Is the TagWorks link different from Gemini's own share option?", "Yes. A TagWorks link is a standalone web page on its own URL, with a QR code and visit and click analytics. You can update it without changing the link."],
      ["Does my page need to be public?", "Yes. TagWorks publishes public pages that anyone with the link can open. Don't put private or confidential information on them."],
      ["Will interactive elements work?", "Most will. Scripts are kept, but the public page runs in a sandbox, so some browser features may be limited."],
    ],
    body: "<p>To share the page outside Gemini, publish it with <a href=\"/hosting\">TagWorks, an HTML publisher for AI-made pages</a>. You get a link that stays the same when you update the page.</p>\n<h2>Before you start</h2>\n<p>Make sure Canvas produced a web page (HTML), not a document. If the code is split into several files, ask Gemini to combine it:</p>\n<pre><code>Please give me this page as one complete, self-contained HTML file.\n- Put all CSS inside a &lt;style&gt; tag in the &lt;head&gt;.\n- If you use a library, load it from an https:// CDN URL.\n- Refer to images by file name only (for example hero.jpg), so I can upload them with the page.\n- Don&#x27;t use a build step, a framework project or a backend.</code></pre>\n<div class=\"box\">\n<h3>What TagWorks accepts</h3>\n<ul>\n<li>One HTML file, plus the PNG, JPG, WebP or GIF images it uses. Images are resized and compressed for you.</li>\n<li>CSS inside the HTML (<code>&lt;style&gt;</code>) or loaded from an <code>https://</code> URL, such as a CDN. Separate local <code>.css</code> files are not uploaded.</li>\n<li>Scripts in the page keep working, but the public page runs in an isolated sandbox, so some browser features may be limited.</li>\n<li>Pages can't hold server code, databases or secret API keys. TagWorks hosts the page, not a backend.</li>\n</ul>\n</div>\n\n<h2>Step by step</h2>\n<ol class=\"steps\">\n<li><strong>Open the code view</strong><p>In Canvas, switch from the preview to the code and copy all of it. Menu names can change, so look for the code or export option.</p></li>\n<li><strong>Save it as index.html</strong><p>Paste the code into a plain text editor and save it with the <code>.html</code> extension.</p></li>\n<li><strong>Add your images</strong><p>Keep any images you want on the page next to the file, using the same file names as in the code.</p></li>\n<li><strong>Upload to TagWorks</strong><p><a href=\"/account/signup\">Sign up free</a> and drop the file with its images. TagWorks checks the page and gives you a permanent link and QR code.</p></li>\n<li><strong>Share and track</strong><p>See which source brings visitors and which buttons they click.</p></li>\n</ol>\n\n<h2>What you get</h2>\n<div class=\"tablewrap\"><table>\n<thead><tr><th>Feature</th><th>Details</th></tr></thead>\n<tbody>\n<tr><td>Permanent link</td><td>A public URL that stays the same. Visitors don't need an account.</td></tr>\n<tr><td>QR code</td><td>Download it from your dashboard for print, posters or slides.</td></tr>\n<tr><td>Unlimited edits</td><td>Upload a new version anytime. The URL and QR code don't change.</td></tr>\n<tr><td>Analytics</td><td>Visits, where visitors came from (Instagram, blog, direct and more) and which outbound links they clicked.</td></tr>\n</tbody></table></div>\n\n<h2>Pricing</h2>\n<p>The Free plan gives you 1 live link with unlimited edits and basic analytics; free pages show a small TagWorks badge. Starter ($5/month) gives you 5 links without the badge, and Pro ($15/month) gives you 30 links plus visitor journey, period comparison and CSV export. <a href=\"/hosting#pricing\">See pricing</a>.</p>",
  },
  {
    slug: "publish-html-from-claude-code-and-cursor",
    tag: "Claude Code · Cursor",
    tags: ["Claude Code", "Cursor", "Coding agents", "API & MCP"],
    short: "Publish from Claude Code or Cursor",
    card: "Upload index.html by hand, call the REST API, or connect the TagWorks MCP server so your agent publishes for you.",
    title: "Publish HTML from Claude Code or Cursor with the TagWorks API and MCP",
    description: "Publish an HTML page from your coding agent with the TagWorks REST API or remote MCP server, or upload the file by hand. Includes a curl example.",
    h1: "Publish HTML from Claude Code or Cursor",
    lead: "When a coding agent like Claude Code or Cursor writes a page on your computer, you can publish it three ways: drag and drop, the REST API, or the TagWorks MCP server.",
    published: "2026-11-27",
    updated: "2026-11-27",
    readMinutes: 5,
    faq: [
      ["Do I need a paid plan to use the API or MCP?", "No. You need a TagWorks account and a personal API key. Your plan's link limit still applies."],
      ["Can I deploy a whole project folder?", "No. TagWorks publishes one HTML file and the images it uses. For multi-page apps or anything with a backend, use a full hosting platform."],
      ["Where should I keep my API key?", "In an environment variable or your client's secret settings. If a key is exposed, delete it in the dashboard and create a new one."],
    ],
    body: "<p><a href=\"/hosting\">TagWorks is an HTML publisher</a> with a REST API and an MCP server, so a coding agent can turn the index.html it wrote into a permanent link.</p>\n<h2>Before you start</h2>\n<div class=\"box\">\n<h3>What TagWorks accepts</h3>\n<ul>\n<li>One HTML file, plus the PNG, JPG, WebP or GIF images it uses. Images are resized and compressed for you.</li>\n<li>CSS inside the HTML (<code>&lt;style&gt;</code>) or loaded from an <code>https://</code> URL, such as a CDN. Separate local <code>.css</code> files are not uploaded.</li>\n<li>Scripts in the page keep working, but the public page runs in an isolated sandbox, so some browser features may be limited.</li>\n<li>Pages can't hold server code, databases or secret API keys. TagWorks hosts the page, not a backend.</li>\n</ul>\n</div>\n<p>Create a personal API key in your dashboard under <strong>API &amp; MCP</strong> if you want to use the API or MCP. Treat it like a password: keep it in an environment variable, never in your code or a public repository.</p>\n\n<h2>Option 1: Drag and drop</h2>\n<ol class=\"steps\">\n<li><strong>Find the file</strong><p>Locate <code>index.html</code> and its images in your project folder.</p></li>\n<li><strong>Upload</strong><p>Drop them into TagWorks and copy the permanent link.</p></li>\n</ol>\n\n<h2>Option 2: REST API</h2>\n<p>Send the page title and the full HTML as JSON:</p>\n<pre><code>export TAGWORKS_API_KEY=\"your-key\"\n\njq -Rs '{title: \"My page\", html: .}' index.html | \\\ncurl https://tagworks.io/api/v1/deploy \\\n  -H \"Authorization: Bearer $TAGWORKS_API_KEY\" \\\n  -H \"Content-Type: application/json\" \\\n  --data-binary @-</code></pre>\n<p>The response includes your page's link. You can add this to a script or ask your agent to run it after it finishes the page.</p>\n\n<h2>Option 3: MCP (let the agent publish)</h2>\n<p>TagWorks runs a remote MCP server:</p>\n<div class=\"tablewrap\"><table>\n<tbody>\n<tr><th>URL</th><td><code>https://tagworks.io/api/mcp</code></td></tr>\n<tr><th>Transport</th><td>Streamable HTTP</td></tr>\n<tr><th>Auth</th><td>Your API key in the <code>Authorization: Bearer</code> header</td></tr>\n</tbody></table></div>\n<p>In Claude Code you can add it from the terminal:</p>\n<pre><code>claude mcp add --transport http tagworks https://tagworks.io/api/mcp \\\n  --header \"Authorization: Bearer $TAGWORKS_API_KEY\"</code></pre>\n<p>For Cursor and other clients, add a remote MCP server with the same URL and header in the client's MCP settings. Setting names differ between clients, so check your client's documentation. After that, you can ask: <em>\"Publish index.html to TagWorks and give me the link.\"</em></p>\n\n<h2>What you get</h2>\n<div class=\"tablewrap\"><table>\n<thead><tr><th>Feature</th><th>Details</th></tr></thead>\n<tbody>\n<tr><td>Permanent link</td><td>A public URL that stays the same. Visitors don't need an account.</td></tr>\n<tr><td>QR code</td><td>Download it from your dashboard for print, posters or slides.</td></tr>\n<tr><td>Unlimited edits</td><td>Upload a new version anytime. The URL and QR code don't change.</td></tr>\n<tr><td>Analytics</td><td>Visits, where visitors came from (Instagram, blog, direct and more) and which outbound links they clicked.</td></tr>\n</tbody></table></div>\n\n<h2>Pricing</h2>\n<p>The Free plan gives you 1 live link with unlimited edits and basic analytics; free pages show a small TagWorks badge. Starter ($5/month) gives you 5 links without the badge, and Pro ($15/month) gives you 30 links plus visitor journey, period comparison and CSV export. <a href=\"/hosting#pricing\">See pricing</a>.</p>",
  },
  {
    slug: "lovable-v0-page-to-link",
    tag: "Lovable · v0",
    tags: ["Lovable", "v0", "App builders"],
    short: "Share a Lovable or v0 page as a link",
    card: "For a single landing or sign-up page, export it as one HTML file and publish it with analytics. Full apps need their own hosting.",
    title: "How to share a page from Lovable or v0 as a single link",
    description: "When a single landing page is all you need, turn a Lovable or v0 design into one HTML file and publish it with a QR code and click tracking.",
    h1: "How to share a page from Lovable or v0 as a single link",
    lead: "Lovable and v0 usually build full web apps with many files. If what you need is one landing, sign-up or promo page, you can turn it into a single HTML file and publish it on TagWorks with a QR code and click tracking.",
    published: "2026-11-27",
    updated: "2026-11-27",
    readMinutes: 5,
    faq: [
      ["Can I upload the project Lovable or v0 exported?", "Not as a project. TagWorks takes one HTML file and its images, so convert the page into a single file first."],
      ["Will my forms work?", "A form that sends data to an outside service over https (for example a form tool's URL) can work. TagWorks doesn't store form submissions itself."],
      ["Why use TagWorks if the tool already hosts my app?", "For a single page you share in many places: you get a permanent link, a QR code and analytics that show which channel brings visitors and clicks."],
    ],
    body: "<p>For a single page, <a href=\"/hosting\">TagWorks gives you a permanent HTML link</a> with a QR code and click tracking, without setting up hosting.</p>\n<h2>Is TagWorks right for this page?</h2>\n<div class=\"tablewrap\"><table>\n<thead><tr><th>Your page</th><th>Use</th></tr></thead>\n<tbody>\n<tr><td>One landing, sign-up, event or promo page</td><td>TagWorks works well</td></tr>\n<tr><td>Several pages, user logins, a database or server code</td><td>Keep the platform's own hosting, or another full hosting service</td></tr>\n</tbody></table></div>\n<div class=\"box\">\n<h3>What TagWorks accepts</h3>\n<ul>\n<li>One HTML file, plus the PNG, JPG, WebP or GIF images it uses. Images are resized and compressed for you.</li>\n<li>CSS inside the HTML (<code>&lt;style&gt;</code>) or loaded from an <code>https://</code> URL, such as a CDN. Separate local <code>.css</code> files are not uploaded.</li>\n<li>Scripts in the page keep working, but the public page runs in an isolated sandbox, so some browser features may be limited.</li>\n<li>Pages can't hold server code, databases or secret API keys. TagWorks hosts the page, not a backend.</li>\n</ul>\n</div>\n\n<h2>Step by step</h2>\n<ol class=\"steps\">\n<li><strong>Ask for a single HTML version</strong><p>Ask the tool (or another AI assistant, pasting in the design) to rebuild the page as one self-contained HTML file:</p></li>\n</ol>\n<pre><code>Please give me this page as one complete, self-contained HTML file.\n- Put all CSS inside a &lt;style&gt; tag in the &lt;head&gt;.\n- If you use a library, load it from an https:// CDN URL.\n- Refer to images by file name only (for example hero.jpg), so I can upload them with the page.\n- Don&#x27;t use a build step, a framework project or a backend.</code></pre>\n<ol class=\"steps\" start=\"2\" style=\"counter-reset:s 1\">\n<li><strong>Save the file and images</strong><p>Save the result as <code>index.html</code> and put its images next to it.</p></li>\n<li><strong>Check it in your browser</strong><p>Open the file on your computer. If it looks right locally with its images, it will look right on TagWorks.</p></li>\n<li><strong>Upload to TagWorks</strong><p><a href=\"/account/signup\">Sign up free</a>, drop the file and images, and copy your permanent link.</p></li>\n<li><strong>Share and track</strong><p>Compare which channel sends visitors and who clicks your main button.</p></li>\n</ol>\n\n<h2>What you get</h2>\n<div class=\"tablewrap\"><table>\n<thead><tr><th>Feature</th><th>Details</th></tr></thead>\n<tbody>\n<tr><td>Permanent link</td><td>A public URL that stays the same. Visitors don't need an account.</td></tr>\n<tr><td>QR code</td><td>Download it from your dashboard for print, posters or slides.</td></tr>\n<tr><td>Unlimited edits</td><td>Upload a new version anytime. The URL and QR code don't change.</td></tr>\n<tr><td>Analytics</td><td>Visits, where visitors came from (Instagram, blog, direct and more) and which outbound links they clicked.</td></tr>\n</tbody></table></div>\n\n<h2>Pricing</h2>\n<p>The Free plan gives you 1 live link with unlimited edits and basic analytics; free pages show a small TagWorks badge. Starter ($5/month) gives you 5 links without the badge, and Pro ($15/month) gives you 30 links plus visitor journey, period comparison and CSV export. <a href=\"/hosting#pricing\">See pricing</a>.</p>",
  },
  {
    // Draft: written by Claude from how Notes was actually built. Fill in the ✍️ parts in your own words,
    // set published/updated to the publishing day, remove draft, and add the URL to app/sitemap.xml.
    slug: "making-tagworks-notes",
    kind: "story",
    lang: "ko",
    work: "notes",
    draft: true,
    tag: "TagWorks Notes",
    tags: ["TagWorks Notes", "만드는 이야기"],
    short: "TagWorks Notes를 만든 이야기",
    card: "메모인지 일정인지 지출인지 고르지 않고 적는 메모 앱. 태그가 스스로 종류를 알아보게 만든 과정과 고민을 적었어요.",
    title: "태그가 스스로 종류를 알아보는 메모 앱, TagWorks Notes를 만든 이야기",
    description: "“내일 3시”는 일정, “12,000원”은 금액이 되는 메모 앱 TagWorks Notes를 만들며 정한 것들: 태그 엔진, 알림, 기기 저장과 계정 동기화.",
    h1: "TagWorks Notes를 만든 이야기",
    lead: "적기 전에 이게 메모인지, 일정인지, 지출인지 먼저 고르지 않아도 되는 메모 앱을 만들었어요. 태그만 붙이면 태그가 스스로 종류를 알아봅니다.",
    published: "2026-12-09",
    updated: "2026-12-09",
    readMinutes: 6,
    faq: [],
    body: `<p>✍️ <strong>(직접 채우기)</strong> 이 앱을 만들게 된 계기를 두세 문장으로 적어 주세요. 예: 메모, 일정, 가계부를 따로 쓰면서 불편했던 순간, 메모에 적어 둔 약속을 놓친 일 등.</p>
<p>그래서 <a href="/works/notes">TagWorks Notes</a>를 만들었어요. 메모를 적고 태그를 붙이면, 태그가 스스로 자기가 무엇인지 알아봐요. “내일 3시”는 날짜가 되고, “12,000원”은 금액이 되고, “@민수”는 사람, “장소: 강남역”은 장소가 됩니다.</p>

<h2>태그가 종류를 알아보게 하기</h2>
<p>처음 정한 원칙은 하나였어요. <strong>적는 사람이 종류를 고르지 않는다.</strong> 일정 앱, 가계부 앱, 메모 앱을 오가지 않고 한 곳에 적되, 나중에 일정으로도, 합계로도 볼 수 있게 하는 거예요.</p>
<p>그래서 태그를 붙이는 순간 태그 엔진이 종류를 판단해요. 정확한 날짜인지, 금액인지, 사람인지, 장소인지, 자연어 날짜인지를 순서대로 확인하고, 어디에도 해당하지 않으면 그냥 태그(#여행 같은)로 둡니다.</p>
<ul>
<li><strong>날짜</strong>: “내일 3시”, “다음주 화요일”, “12월 24일 19:00”</li>
<li><strong>금액</strong>: “12,000원”, “4만 5천원”, “$12.50”, “1500엔”</li>
<li><strong>사람·장소</strong>: “@민수”, “장소: 강남역”</li>
</ul>
<p>본문 속에서도 똑같이 동작해요. “#[내일 3시] 치과”처럼 적으면 본문의 태그도 일정이 됩니다.</p>

<h2>“내일”은 내일이 되면 오늘이 된다</h2>
<p>만들면서 가장 오래 고민한 건 자연어 날짜였어요. “내일 3시”라고 저장해 두면, 다음 날 다시 열었을 때 그 “내일”은 하루 더 뒤로 밀려 버려요. 그래서 자연어 날짜는 <strong>적는 순간 실제 날짜로 고정</strong>해서 저장해요. 화면에는 “12월 10일 (목) 오후 3:00”처럼 읽기 쉽게 보여 주고요.</p>
<p>몇 가지 규칙도 정했어요. 오전·오후 없이 “3시”라고 쓰면 오후 3시로 봐요(1~6시는 오후로 읽는 게 대부분 맞았어요). “15:00”처럼 콜론을 쓰면 24시간제로 읽고, 주는 월요일부터 시작해요.</p>
<p>✍️ <strong>(직접 채우기, 선택)</strong> 이 규칙을 정하면서 실제로 헷갈렸던 예가 있다면 한두 줄 덧붙여 주세요.</p>

<h2>일정과 알림, 그런데 메모 내용은 서버로 보내지 않기</h2>
<p>날짜 태그가 붙은 메모는 일정 탭에 날짜별로 모여요. 여기에 알림을 붙이고 싶었는데, 알림을 보내려면 서버가 “언제” 보낼지 알아야 해요. 그렇다고 메모 내용까지 서버에 보낼 이유는 없었어요.</p>
<p>그래서 서버에는 <strong>알림 시각만</strong> 저장해요. 알림이 도착하면 기기 안의 서비스 워커가 기기에 저장된 메모에서 내용을 찾아 보여 줘요. 알림 시점은 정시부터 하루 전까지 고를 수 있고, 기본은 30분 전이에요.</p>

<h2>기기에 먼저 저장하고, 동기화는 원할 때만</h2>
<p>메모는 처음부터 기기(브라우저)에 저장되도록 만들었어요. 그래서 로그인 없이 바로 쓸 수 있고, 인터넷이 끊겨도 동작하고, 앱처럼 설치할 수도 있어요.</p>
<p>여러 기기에서 쓰고 싶은 분을 위해 계정 동기화도 넣었지만, <strong>직접 켜야만</strong> 동작해요. 동기화를 켜면 메모 내용이 서버에 저장되니까, 그건 사용자가 고를 일이라고 생각했어요. 같은 메모를 두 기기에서 고치면 나중에 고친 내용이 남아요.</p>

<h2>같은 엔진으로 블로그 태그도</h2>
<p>재미있는 부산물도 있어요. 이 블로그의 태그 필터도 Notes와 같은 태그 엔진으로 동작해요. 띄어쓰기는 모두 포함, <code>|</code>는 하나라도 포함, <code>-</code>는 제외. Notes에서 메모를 찾는 방식 그대로 <a href="/blog">블로그 글</a>을 걸러 볼 수 있어요.</p>

<h2>다음에 만들 것</h2>
<p>지금은 베타예요. 다음으로는 “할 일·완료” 같은 상태 태그와 “★4” 같은 평점 태그, 사람·장소별로 모아 보기를 생각하고 있어요.</p>
<p>✍️ <strong>(직접 채우기)</strong> 베타 테스터 모집 안내나, 써 보고 의견을 보내 달라는 한마디(연락처: info@tagworks.io).</p>
<p><a href="/notes">TagWorks Notes 써 보기 →</a></p>`,
  },
];

/** Published posts: what lists, the sitemap and related links show. */
export const BLOG_POSTS: BlogPost[] = ALL_BLOG_POSTS.filter((post) => !post.draft);

export const postKind = (post: BlogPost) => post.kind ?? "guide";
export const postLang = (post: BlogPost) => post.lang ?? "en";
export const postWork = (post: BlogPost): WorkSlug | undefined => post.work ?? (postKind(post) === "guide" ? "hosting" : undefined);

/** A post by slug, drafts included (the page decides who may see a draft). */
export function getBlogPost(slug: string) {
  return ALL_BLOG_POSTS.find((post) => post.slug === slug);
}
