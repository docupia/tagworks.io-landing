import type { WorkSlug } from "./works";

/**
 * Blog posts shown at /blog and /blog/[slug]: hosting guides (English, for
 * search) and stories about what I build (any language).
 * The article body is trusted HTML written by TagWorks (not user input).
 * When you publish a post, run `npm run sitemap` to add it to app/sitemap.xml (tests/blog.test.ts checks this).
 *
 * Drafts (draft: true) are left out of every list, the sitemap and search
 * engines; only the site's super admin (and local development) can open them.
 * Mark spots still to write yourself with "✍️" — a published post may not contain it.
 *
 * Tags: every post has at least one pillar tag (lib/blog-pillars.ts): #만들기 #생각 #취향 #효율화.
 * Content boundaries (brand decision 2026-12-10): no party politics (laws, institutions and how
 * society works are fine, under #생각), and no adult content anywhere on tagworks.io, not even links.
 */
export type BlogPost = {
  slug: string;
  /**
   * "guide" (default): how-to for a work (TagWorks Hosting unless `work` says otherwise).
   * "story": how and why one of the works was made.
   * "essay": thoughts and records that are not about one work.
   */
  kind?: "guide" | "story" | "essay";
  /** Language of the post (default "en"). */
  lang?: "en" | "ko";
  /** The work this post is about (default "hosting" for guides). Shown on /labs/[slug]. */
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
    tags: ["Claude", "Chat assistants", "만들기", "AI와일하기"],
    short: "Publish Claude artifacts as a link",
    card: "Download the HTML from your artifact, upload it to TagWorks and get a permanent link, a QR code and click tracking.",
    title: "How to publish a Claude artifact as a link",
    description: "Turn an HTML artifact you made with Claude into a permanent public link with a QR code and click tracking. Step-by-step, with the limits explained.",
    h1: "How to publish a Claude artifact as a link",
    lead: "Claude can build a full web page in a chat: a landing page, a sign-up form, a calculator or a one-page presentation. This guide shows how to put that page on a permanent public link you can share anywhere, and see who visits and clicks.",
    published: "2026-11-27",
    updated: "2026-12-20",
    readMinutes: 5,
    faq: [
      ["Do visitors need a Claude or TagWorks account?", "No. Anyone with the link can open the page."],
      ["Can I publish a React artifact?", "Not directly. Ask Claude to convert it into one self-contained HTML file first, then upload that file."],
      ["Will the page look exactly like it did in Claude?", "Usually yes. Your HTML, head scripts and external styles are kept. Because public pages run in a sandbox, some browser features may not be available."],
      ["What happens when I update the page?", "Upload the new version to the same link. The URL and QR code stay the same, and editing doesn't count against your plan. Upload every image the page uses each time, because the previous images are replaced."],
    ],
    body: "<p><a href=\"/labs/hosting\">TagWorks is an HTML publisher</a> for pages made with AI: upload one HTML file and get a permanent link, a QR code and click tracking.</p>\n<div class=\"box\">\n<h3>Can I share a Claude artifact without the Publish button?</h3>\n<p>Yes. For an HTML artifact, download the file or copy the code and save it as an <code>.html</code> file. <a href=\"#upload-to-tagworks\">Upload it to TagWorks</a> with any images it uses, then copy the public link.</p>\n</div>\n<h2>Before you start</h2>\n<p>TagWorks publishes HTML pages. Claude artifacts come in different types, and the steps depend on which one you have:</p>\n<ul>\n<li><strong>HTML artifacts</strong> work as they are.</li>\n<li><strong>React artifacts</strong> are components, not a finished HTML file. Ask Claude to convert the artifact into a single HTML file first (the prompt below does this).</li>\n<li><strong>Other types</strong>, such as documents or diagrams, are not web pages. Ask Claude to present the content as an HTML page if you want to publish it.</li>\n</ul>\n<div class=\"box\">\n<h3>What TagWorks accepts</h3>\n<ul>\n<li>One HTML file, plus the PNG, JPG, WebP or GIF images it uses. Images are resized and compressed for you.</li>\n<li>CSS inside the HTML (<code>&lt;style&gt;</code>) or loaded from an <code>https://</code> URL, such as a CDN. Separate local <code>.css</code> files are not uploaded.</li>\n<li>Scripts in the page keep working, but the public page runs in an isolated sandbox, so some browser features may be limited.</li>\n<li>Pages can't hold server code, databases or secret API keys. TagWorks hosts the page, not a backend.</li>\n</ul>\n</div>\n\n<h2>Step by step</h2>\n<ol class=\"steps\">\n<li><strong>Make sure you have one HTML file</strong><p>If your artifact is React or uses several files, ask Claude for a single self-contained HTML file. You can paste this prompt:</p></li>\n</ol>\n<pre><code>Please give me this page as one complete, self-contained HTML file.\n- Put all CSS inside a &lt;style&gt; tag in the &lt;head&gt;.\n- If you use a library, load it from an https:// CDN URL.\n- Refer to images by file name only (for example hero.jpg), so I can upload them with the page.\n- Don&#x27;t use a build step, a framework project or a backend.</code></pre>\n<ol class=\"steps\" start=\"2\" style=\"counter-reset:s 1\">\n<li><strong>Save the HTML to your computer</strong><p>Use the download or copy option in the artifact view. If you copy the code, paste it into a plain text editor and save it as <code>index.html</code>. The exact menu names in Claude can change over time.</p></li>\n<li><strong>Collect your images</strong><p>If the page uses your own images, keep them next to the HTML file with the same file names the HTML refers to.</p></li>\n<li id=\"upload-to-tagworks\"><strong>Upload to TagWorks</strong><p><a href=\"/account/signup\">Create a free account</a>, choose to publish a page, and drop the HTML file together with its images. TagWorks checks the page, then publishes an isolated public copy.</p></li>\n<li><strong>Share the link</strong><p>Copy the link or download the QR code. Add it to your Instagram bio, a newsletter, a message or a printed flyer.</p></li>\n</ol>\n\n<h2>Option: let your AI publish it</h2>\n<p>TagWorks has a remote MCP server at <code>https://tagworks.io/api/mcp</code> (Streamable HTTP) and a REST API. With an AI client that can connect to remote MCP servers and send your API key, you can ask it to publish the page for you instead of uploading by hand. Create a personal API key in your dashboard under <strong>API &amp; MCP</strong>. See the <a href=\"/blog/publish-html-from-claude-code-and-cursor\">Claude Code and Cursor guide</a> for a working setup.</p>\n\n<h2>What you get</h2>\n<div class=\"tablewrap\"><table>\n<thead><tr><th>Feature</th><th>Details</th></tr></thead>\n<tbody>\n<tr><td>Permanent link</td><td>A public URL that stays the same. Visitors don't need an account.</td></tr>\n<tr><td>QR code</td><td>Download it from your dashboard for print, posters or slides.</td></tr>\n<tr><td>Unlimited edits</td><td>Upload a new version anytime. The URL and QR code don't change.</td></tr>\n<tr><td>Analytics</td><td>Visits, where visitors came from (Instagram, blog, direct and more) and which outbound links they clicked.</td></tr>\n</tbody></table></div>\n\n<h2>When TagWorks is a good fit</h2>\n<ul>\n<li>You want a link that isn't tied to a chat and stays the same when you update the page.</li>\n<li>You want to know which channel brings visitors and who clicks your sign-up or buy button.</li>\n<li>You don't want to set up hosting, a domain or a deploy pipeline.</li>\n</ul>\n<p>If you need a backend, user logins or a database, use a full hosting platform instead. TagWorks is built for single pages.</p>\n\n<h2>Pricing</h2>\n<p>The Free plan gives you 1 live link with unlimited edits and basic analytics; free pages show a small TagWorks badge. Starter ($5/month) gives you 5 links without the badge, and Pro ($15/month) gives you 30 links plus visitor journey, period comparison and CSV export. <a href=\"/labs/hosting#pricing\">See pricing</a>.</p>",
  },
  {
    slug: "host-chatgpt-html",
    tag: "ChatGPT",
    tags: ["ChatGPT", "Chat assistants", "만들기", "AI와일하기"],
    short: "Host ChatGPT HTML as a website",
    card: "Save ChatGPT's code as one HTML file, add your images and publish it to a permanent link with click tracking.",
    title: "How to host HTML made by ChatGPT as a website",
    description: "Turn an HTML page written by ChatGPT into a permanent public link with a QR code and click tracking, without setting up hosting.",
    h1: "How to host HTML made by ChatGPT as a website",
    lead: "ChatGPT can write a complete web page in a code block or in Canvas. This guide shows how to turn that code into a public link people can visit, without hosting or a domain.",
    published: "2026-11-27",
    updated: "2026-12-20",
    readMinutes: 5,
    faq: [
      ["Can I paste the code instead of uploading a file?", "Save it as an .html file first, then upload it. Scripts and AI clients can also publish raw HTML through the TagWorks API."],
      ["My page uses a JavaScript library. Will it work?", "Yes, if the library loads from an https:// CDN URL. Local .js files next to the HTML are not uploaded, so put small scripts inside the HTML."],
      ["Can I change the page later?", "Yes. Upload a new version to the same link as often as you like. The URL and QR code don't change."],
    ],
    body: "<p>Publish HTML from ChatGPT with a free <a href=\"/labs/hosting\">TagWorks</a> account. Upload your HTML file and its images to get a permanent link. Anyone can open the link without signing in.</p>\n<h2>Before you start</h2>\n<p>You need the page as one HTML file. If ChatGPT split the code into separate HTML, CSS and JavaScript blocks, ask it to combine them:</p>\n<pre><code>Please give me this page as one complete, self-contained HTML file.\n- Put all CSS inside a &lt;style&gt; tag in the &lt;head&gt;.\n- If you use a library, load it from an https:// CDN URL.\n- Refer to images by file name only (for example hero.jpg), so I can upload them with the page.\n- Don&#x27;t use a build step, a framework project or a backend.</code></pre>\n<div class=\"box\">\n<h3>What TagWorks accepts</h3>\n<ul>\n<li>One HTML file, plus the PNG, JPG, WebP or GIF images it uses. Images are resized and compressed for you.</li>\n<li>CSS inside the HTML (<code>&lt;style&gt;</code>) or loaded from an <code>https://</code> URL, such as a CDN. Separate local <code>.css</code> files are not uploaded.</li>\n<li>Scripts in the page keep working, but the public page runs in an isolated sandbox, so some browser features may be limited.</li>\n<li>Pages can't hold server code, databases or secret API keys. TagWorks hosts the page, not a backend.</li>\n</ul>\n</div>\n\n<h2>Step by step</h2>\n<ol class=\"steps\">\n<li><strong>Copy the full code</strong><p>Use the copy button on the code block, or open the code in Canvas and copy all of it. Check that it starts with <code>&lt;!doctype html&gt;</code> and ends with <code>&lt;/html&gt;</code>.</p></li>\n<li><strong>Save it as an HTML file</strong><p>Paste it into a plain text editor (not a word processor) and save it as <code>index.html</code>. If ChatGPT offers a file download, you can use that instead.</p></li>\n<li><strong>Add your images</strong><p>Put your images next to the file, using the file names the HTML refers to.</p></li>\n<li><strong>Upload to TagWorks</strong><p><a href=\"/account/signup\">Create a free account</a> and drop the HTML file with its images. You get a permanent link right after the check.</p></li>\n<li><strong>Share and track</strong><p>Post the link or QR code, then open your dashboard to see visits, sources and outbound clicks.</p></li>\n</ol>\n\n<div class=\"note\"><p>Tip: if the page looks unstyled after upload, the CSS was probably in a separate file. Ask ChatGPT to move it into a &lt;style&gt; tag and upload again. The link stays the same.</p></div>\n\n<h2>What you get</h2>\n<div class=\"tablewrap\"><table>\n<thead><tr><th>Feature</th><th>Details</th></tr></thead>\n<tbody>\n<tr><td>Permanent link</td><td>A public URL that stays the same. Visitors don't need an account." + chatgptExampleLink() + "</td></tr>\n<tr><td>QR code</td><td>Download it from your dashboard for print, posters or slides.</td></tr>\n<tr><td>Unlimited edits</td><td>Upload a new version anytime. The URL and QR code don't change.</td></tr>\n<tr><td>Analytics</td><td>Visits, where visitors came from (Instagram, blog, direct and more) and which outbound links they clicked.</td></tr>\n</tbody></table></div>\n\n<h2>Pricing</h2>\n<p>The Free plan gives you 1 live link with unlimited edits and basic analytics; free pages show a small TagWorks badge. Starter ($5/month) gives you 5 links without the badge, and Pro ($15/month) gives you 30 links plus visitor journey, period comparison and CSV export. <a href=\"/labs/hosting#pricing\">See pricing</a>.</p>",
  },
  {
    slug: "share-gemini-canvas-page",
    tag: "Gemini",
    tags: ["Gemini", "Chat assistants", "만들기", "AI와일하기"],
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
    body: "<p>To share the page outside Gemini, publish it with <a href=\"/labs/hosting\">TagWorks, an HTML publisher for AI-made pages</a>. You get a link that stays the same when you update the page.</p>\n<h2>Before you start</h2>\n<p>Make sure Canvas produced a web page (HTML), not a document. If the code is split into several files, ask Gemini to combine it:</p>\n<pre><code>Please give me this page as one complete, self-contained HTML file.\n- Put all CSS inside a &lt;style&gt; tag in the &lt;head&gt;.\n- If you use a library, load it from an https:// CDN URL.\n- Refer to images by file name only (for example hero.jpg), so I can upload them with the page.\n- Don&#x27;t use a build step, a framework project or a backend.</code></pre>\n<div class=\"box\">\n<h3>What TagWorks accepts</h3>\n<ul>\n<li>One HTML file, plus the PNG, JPG, WebP or GIF images it uses. Images are resized and compressed for you.</li>\n<li>CSS inside the HTML (<code>&lt;style&gt;</code>) or loaded from an <code>https://</code> URL, such as a CDN. Separate local <code>.css</code> files are not uploaded.</li>\n<li>Scripts in the page keep working, but the public page runs in an isolated sandbox, so some browser features may be limited.</li>\n<li>Pages can't hold server code, databases or secret API keys. TagWorks hosts the page, not a backend.</li>\n</ul>\n</div>\n\n<h2>Step by step</h2>\n<ol class=\"steps\">\n<li><strong>Open the code view</strong><p>In Canvas, switch from the preview to the code and copy all of it. Menu names can change, so look for the code or export option.</p></li>\n<li><strong>Save it as index.html</strong><p>Paste the code into a plain text editor and save it with the <code>.html</code> extension.</p></li>\n<li><strong>Add your images</strong><p>Keep any images you want on the page next to the file, using the same file names as in the code.</p></li>\n<li><strong>Upload to TagWorks</strong><p><a href=\"/account/signup\">Sign up free</a> and drop the file with its images. TagWorks checks the page and gives you a permanent link and QR code.</p></li>\n<li><strong>Share and track</strong><p>See which source brings visitors and which buttons they click.</p></li>\n</ol>\n\n<h2>What you get</h2>\n<div class=\"tablewrap\"><table>\n<thead><tr><th>Feature</th><th>Details</th></tr></thead>\n<tbody>\n<tr><td>Permanent link</td><td>A public URL that stays the same. Visitors don't need an account.</td></tr>\n<tr><td>QR code</td><td>Download it from your dashboard for print, posters or slides.</td></tr>\n<tr><td>Unlimited edits</td><td>Upload a new version anytime. The URL and QR code don't change.</td></tr>\n<tr><td>Analytics</td><td>Visits, where visitors came from (Instagram, blog, direct and more) and which outbound links they clicked.</td></tr>\n</tbody></table></div>\n\n<h2>Pricing</h2>\n<p>The Free plan gives you 1 live link with unlimited edits and basic analytics; free pages show a small TagWorks badge. Starter ($5/month) gives you 5 links without the badge, and Pro ($15/month) gives you 30 links plus visitor journey, period comparison and CSV export. <a href=\"/labs/hosting#pricing\">See pricing</a>.</p>",
  },
  {
    slug: "publish-html-from-claude-code-and-cursor",
    tag: "Claude Code · Cursor",
    tags: ["Claude Code", "Cursor", "Coding agents", "API & MCP", "만들기", "AI와일하기"],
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
    body: "<p><a href=\"/labs/hosting\">TagWorks is an HTML publisher</a> with a REST API and an MCP server, so a coding agent can turn the index.html it wrote into a permanent link.</p>\n<h2>Before you start</h2>\n<div class=\"box\">\n<h3>What TagWorks accepts</h3>\n<ul>\n<li>One HTML file, plus the PNG, JPG, WebP or GIF images it uses. Images are resized and compressed for you.</li>\n<li>CSS inside the HTML (<code>&lt;style&gt;</code>) or loaded from an <code>https://</code> URL, such as a CDN. Separate local <code>.css</code> files are not uploaded.</li>\n<li>Scripts in the page keep working, but the public page runs in an isolated sandbox, so some browser features may be limited.</li>\n<li>Pages can't hold server code, databases or secret API keys. TagWorks hosts the page, not a backend.</li>\n</ul>\n</div>\n<p>Create a personal API key in your dashboard under <strong>API &amp; MCP</strong> if you want to use the API or MCP. Treat it like a password: keep it in an environment variable, never in your code or a public repository.</p>\n\n<h2>Option 1: Drag and drop</h2>\n<ol class=\"steps\">\n<li><strong>Find the file</strong><p>Locate <code>index.html</code> and its images in your project folder.</p></li>\n<li><strong>Upload</strong><p>Drop them into TagWorks and copy the permanent link.</p></li>\n</ol>\n\n<h2>Option 2: REST API</h2>\n<p>Send the page title and the full HTML as JSON:</p>\n<pre><code>export TAGWORKS_API_KEY=\"your-key\"\n\njq -Rs '{title: \"My page\", html: .}' index.html | \\\ncurl https://tagworks.io/api/v1/deploy \\\n  -H \"Authorization: Bearer $TAGWORKS_API_KEY\" \\\n  -H \"Content-Type: application/json\" \\\n  --data-binary @-</code></pre>\n<p>The response includes your page's link. You can add this to a script or ask your agent to run it after it finishes the page.</p>\n\n<h2>Option 3: MCP (let the agent publish)</h2>\n<p>TagWorks runs a remote MCP server:</p>\n<div class=\"tablewrap\"><table>\n<tbody>\n<tr><th>URL</th><td><code>https://tagworks.io/api/mcp</code></td></tr>\n<tr><th>Transport</th><td>Streamable HTTP</td></tr>\n<tr><th>Auth</th><td>Your API key in the <code>Authorization: Bearer</code> header</td></tr>\n</tbody></table></div>\n<p>In Claude Code you can add it from the terminal:</p>\n<pre><code>claude mcp add --transport http tagworks https://tagworks.io/api/mcp \\\n  --header \"Authorization: Bearer $TAGWORKS_API_KEY\"</code></pre>\n<p>For Cursor and other clients, add a remote MCP server with the same URL and header in the client's MCP settings. Setting names differ between clients, so check your client's documentation. After that, you can ask: <em>\"Publish index.html to TagWorks and give me the link.\"</em></p>\n\n<h2>What you get</h2>\n<div class=\"tablewrap\"><table>\n<thead><tr><th>Feature</th><th>Details</th></tr></thead>\n<tbody>\n<tr><td>Permanent link</td><td>A public URL that stays the same. Visitors don't need an account.</td></tr>\n<tr><td>QR code</td><td>Download it from your dashboard for print, posters or slides.</td></tr>\n<tr><td>Unlimited edits</td><td>Upload a new version anytime. The URL and QR code don't change.</td></tr>\n<tr><td>Analytics</td><td>Visits, where visitors came from (Instagram, blog, direct and more) and which outbound links they clicked.</td></tr>\n</tbody></table></div>\n\n<h2>Pricing</h2>\n<p>The Free plan gives you 1 live link with unlimited edits and basic analytics; free pages show a small TagWorks badge. Starter ($5/month) gives you 5 links without the badge, and Pro ($15/month) gives you 30 links plus visitor journey, period comparison and CSV export. <a href=\"/labs/hosting#pricing\">See pricing</a>.</p>",
  },
  {
    slug: "lovable-v0-page-to-link",
    tag: "Lovable · v0",
    tags: ["Lovable", "v0", "App builders", "만들기", "AI와일하기"],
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
    body: "<p>For a single page, <a href=\"/labs/hosting\">TagWorks gives you a permanent HTML link</a> with a QR code and click tracking, without setting up hosting.</p>\n<h2>Is TagWorks right for this page?</h2>\n<div class=\"tablewrap\"><table>\n<thead><tr><th>Your page</th><th>Use</th></tr></thead>\n<tbody>\n<tr><td>One landing, sign-up, event or promo page</td><td>TagWorks works well</td></tr>\n<tr><td>Several pages, user logins, a database or server code</td><td>Keep the platform's own hosting, or another full hosting service</td></tr>\n</tbody></table></div>\n<div class=\"box\">\n<h3>What TagWorks accepts</h3>\n<ul>\n<li>One HTML file, plus the PNG, JPG, WebP or GIF images it uses. Images are resized and compressed for you.</li>\n<li>CSS inside the HTML (<code>&lt;style&gt;</code>) or loaded from an <code>https://</code> URL, such as a CDN. Separate local <code>.css</code> files are not uploaded.</li>\n<li>Scripts in the page keep working, but the public page runs in an isolated sandbox, so some browser features may be limited.</li>\n<li>Pages can't hold server code, databases or secret API keys. TagWorks hosts the page, not a backend.</li>\n</ul>\n</div>\n\n<h2>Step by step</h2>\n<ol class=\"steps\">\n<li><strong>Ask for a single HTML version</strong><p>Ask the tool (or another AI assistant, pasting in the design) to rebuild the page as one self-contained HTML file:</p></li>\n</ol>\n<pre><code>Please give me this page as one complete, self-contained HTML file.\n- Put all CSS inside a &lt;style&gt; tag in the &lt;head&gt;.\n- If you use a library, load it from an https:// CDN URL.\n- Refer to images by file name only (for example hero.jpg), so I can upload them with the page.\n- Don&#x27;t use a build step, a framework project or a backend.</code></pre>\n<ol class=\"steps\" start=\"2\" style=\"counter-reset:s 1\">\n<li><strong>Save the file and images</strong><p>Save the result as <code>index.html</code> and put its images next to it.</p></li>\n<li><strong>Check it in your browser</strong><p>Open the file on your computer. If it looks right locally with its images, it will look right on TagWorks.</p></li>\n<li><strong>Upload to TagWorks</strong><p><a href=\"/account/signup\">Sign up free</a>, drop the file and images, and copy your permanent link.</p></li>\n<li><strong>Share and track</strong><p>Compare which channel sends visitors and who clicks your main button.</p></li>\n</ol>\n\n<h2>What you get</h2>\n<div class=\"tablewrap\"><table>\n<thead><tr><th>Feature</th><th>Details</th></tr></thead>\n<tbody>\n<tr><td>Permanent link</td><td>A public URL that stays the same. Visitors don't need an account.</td></tr>\n<tr><td>QR code</td><td>Download it from your dashboard for print, posters or slides.</td></tr>\n<tr><td>Unlimited edits</td><td>Upload a new version anytime. The URL and QR code don't change.</td></tr>\n<tr><td>Analytics</td><td>Visits, where visitors came from (Instagram, blog, direct and more) and which outbound links they clicked.</td></tr>\n</tbody></table></div>\n\n<h2>Pricing</h2>\n<p>The Free plan gives you 1 live link with unlimited edits and basic analytics; free pages show a small TagWorks badge. Starter ($5/month) gives you 5 links without the badge, and Pro ($15/month) gives you 30 links plus visitor journey, period comparison and CSV export. <a href=\"/labs/hosting#pricing\">See pricing</a>.</p>",
  },
  {
    // How to use TagWorks Notes (project 2 on the home page). Facts match the app as of 2026-12-10.
    slug: "tagworks-notes-guide",
    kind: "guide",
    lang: "ko",
    work: "notes",
    tag: "TagWorks Notes",
    tags: ["TagWorks Notes", "만들기", "메모", "일정"],
    short: "TagWorks Notes 사용법",
    card: "메모를 적고 태그만 붙이면 일정, 금액, 사람, 장소로 알아서 정리돼요. 첫 메모부터 검색, 알림, 여러 기기에서 쓰는 법까지.",
    title: "TagWorks Notes 사용법: 태그만 붙이면 일정·금액·사람이 정리되는 메모",
    description: "TagWorks Notes 사용법. “내일 3시”는 일정, “12,000원”은 금액이 되는 태그, 일정 탭과 알림, 검색 문법, 계정 동기화와 백업까지 한 번에 정리했어요.",
    h1: "TagWorks Notes 사용법",
    lead: "메모를 적고 태그만 붙이면, 태그가 스스로 종류를 알아봐요. “내일 3시”는 일정이 되고 “12,000원”은 금액이 돼요. 가입 없이 바로 써 볼 수 있어요.",
    published: "2026-12-10",
    updated: "2026-12-10",
    readMinutes: 5,
    faq: [
      ["가입해야 쓸 수 있나요?", "아니요. tagworks.io/notes를 열면 바로 쓸 수 있고, 메모는 이 기기의 브라우저에 저장돼요. 여러 기기에서 같은 메모를 보려면 로그인한 뒤 설정에서 계정 동기화를 켜면 돼요."],
      ["메모 내용이 서버에 올라가나요?", "계정 동기화를 켜지 않으면 올라가지 않아요. 일정 알림을 켜면 알림을 보낼 시각만 서버에 저장되고, 메모 내용은 보내지 않아요."],
      ["무료인가요?", "지금은 베타라서 모든 기능이 무료예요. 나중에 유료 기능이 생기면 베타 테스터는 1년 동안 무료로 쓸 수 있어요."],
    ],
    body: `<p><a href="/notes">TagWorks Notes</a>는 메모를 적고 태그만 붙이면, 태그가 스스로 종류를 알아보는 메모 앱이에요. “내일 3시”는 일정이 되고, “12,000원”은 금액이 되고, “@민수”는 사람, “장소: 강남역”은 장소가 돼요. 메모인지 일정인지 지출인지 먼저 고르지 않고 한 곳에 적으면 돼요. 지금은 베타이고, 가입 없이 바로 써 볼 수 있어요.</p>

<h2>첫 메모 적기</h2>
<p><a href="/notes">tagworks.io/notes</a>를 열고 위쪽의 <strong>새 메모</strong>를 누르세요. 내용을 적고, 아래 태그 칸에 태그를 입력한 뒤 Enter를 누르면 태그가 붙어요. <strong>메모 저장</strong>을 누르면 끝이에요.</p>
<p>메모는 이 기기의 브라우저에 저장돼요. 로그인하지 않아도 되고, 적은 내용이 서버로 가지 않아요.</p>

<h2>태그가 알아보는 네 가지</h2>
<ul>
<li><strong>날짜와 시간</strong>: “내일 3시”, “다음주 월요일”, “12/24 19:00”, “2026-12-24”. 적는 순간 실제 날짜로 바꿔 저장해서, 일주일 뒤에 봐도 “내일”이 밀리지 않아요. 오전·오후를 적지 않은 1~6시는 오후로 봐요.</li>
<li><strong>금액</strong>: “12,000원”, “4만 5천원”, “$12.50”, “10달러”, “€9”, “1500엔”. 메모 목록 위에 금액 합계가 바로 나와요.</li>
<li><strong>사람</strong>: “@민수”. 이름에 띄어쓰기가 있으면 “@[김 지영]”처럼 대괄호로 묶어요.</li>
<li><strong>장소</strong>: “장소: 강남역”. 장소 태그를 누르면 지도에서 열려요.</li>
</ul>
<p>나머지(여행, 업무 같은 말)는 일반 태그예요. 날짜처럼 읽히는 말을 그냥 태그로 두고 싶으면 앞에 #을 붙이세요. “#내일”은 날짜가 아니라 그냥 ‘내일’ 태그가 돼요.</p>

<h2>본문에 바로 태그 쓰기</h2>
<p>태그 칸을 쓰지 않고 본문에 바로 적어도 돼요. <code>#여행</code>, <code>@민수</code>처럼 쓰고, 띄어쓰기가 있으면 대괄호로 묶어요: <code>#[내일 3시]</code>, <code>#[12,000원]</code>, <code>📍[강남역 2번 출구]</code>. 저장하면 태그로 알아봐요. 인터넷 주소나 이메일 속의 #, @는 태그로 읽지 않아요.</p>

<h2>일정 탭과 알림</h2>
<p>날짜 태그가 붙은 메모는 위쪽 <strong>일정</strong> 탭에 날짜순으로 모여요. 오늘·내일 할 일과 약속을 한눈에 볼 수 있어요.</p>
<p>오른쪽 위 설정에서 <strong>일정 알림</strong>을 켜면, 시간이 있는 메모를 정시나 몇 분 전, 1시간 전, 하루 전 중 고른 때에 알려 줘요. 알림을 보내려고 일정 시각만 서버에 저장하고, 메모 내용은 보내지 않아요. iPhone에서는 먼저 홈 화면에 추가한 뒤 알림을 켤 수 있어요.</p>

<h2>검색</h2>
<ul>
<li>띄어쓰기로 나열하면 모두 포함: <code>업무 이번주</code></li>
<li><code>|</code>는 하나라도 포함: <code>카페|식당</code></li>
<li><code>-</code>는 제외: <code>업무 -완료</code></li>
<li>날짜 태그: <code>오늘</code>, <code>내일</code>, <code>이번주</code>, <code>이번달</code>, <code>2026-12</code></li>
<li>적은 날: <code>작성:이번달</code> · 사람: <code>@민수</code> · 장소: <code>장소:강남역</code></li>
</ul>
<p>예를 들어 <code>식비 작성:이번달</code>로 찾으면 이번 달에 적은 식비 메모와 그 금액 합계가 한 번에 보여요. 검색창 옆 <strong>?</strong>에 마우스를 올리면 이 규칙을 다시 볼 수 있어요.</p>

<h2>여러 기기에서 쓰기와 백업</h2>
<p>로그인하고 설정에서 <strong>계정 동기화</strong>를 켜면 다른 기기에서도 같은 메모를 볼 수 있어요. 이때부터 메모 내용이 TagWorks 계정에 저장되고, 같은 메모를 두 기기에서 고치면 나중에 고친 내용이 남아요. 인터넷이 끊겨도 적을 수 있고, 다시 연결되면 자동으로 맞춰요.</p>
<p>동기화를 켜지 않았다면 설정의 <strong>백업 내보내기</strong>로 가끔 파일을 받아 두세요. 다른 브라우저에서 <strong>백업 가져오기</strong>로 옮길 수도 있어요.</p>
<p>휴대폰에서는 홈 화면에 추가하면 앱처럼 쓸 수 있어요. iPhone은 공유 → 홈 화면에 추가를 누르세요.</p>

<h2>베타 테스터를 찾고 있어요</h2>
<p>Notes는 지금 베타예요. 평소처럼 써 보면서 불편한 점과 바라는 점을 알려 주실 분을 <a href="/labs/notes/beta">베타 테스터</a>로 모집하고 있어요. 나중에 유료 기능이 생기면 테스터는 1년 동안 무료예요.</p>`,
  },
  {
    // English edition of the Notes guide, rewritten for English readers and the app as of
    // 2026-12-17 (People/Places tabs, boards, public notes, out of beta). Its own post and URL.
    slug: "how-to-use-tagworks-notes",
    kind: "guide",
    lang: "en",
    work: "notes",
    tag: "TagWorks Notes",
    tags: ["TagWorks Notes", "Notes app", "만들기", "Calendar"],
    short: "How to use TagWorks Notes",
    card: "Write a note, add tags, and dates, amounts, people and places sort themselves out. From your first note to boards, reminders, search and syncing devices.",
    title: "How to use TagWorks Notes: tags that turn notes into plans, spending, people and places",
    description: "TagWorks Notes guide: tags that read “tomorrow 3pm” as a date and “$12.50” as an amount, plus Agenda, People and Places tabs, boards, reminders, search and sync.",
    h1: "How to use TagWorks Notes",
    lead: "Write a note, add a few tags, and each tag works out what it is. “tomorrow 3pm” becomes a date, “$12.50” an amount, “@Sam” a person. You can start without an account.",
    published: "2026-12-17",
    updated: "2026-12-17",
    readMinutes: 6,
    faq: [
      ["Do I need an account?", "No. Open tagworks.io/notes and start writing; notes are saved in this browser. To see the same notes on other devices, sign in with a free account and turn on Account sync in Settings."],
      ["Are my notes uploaded to a server?", "Not unless you turn on Account sync. Schedule reminders store only the times of your notes on the server, never their text."],
      ["Is it free?", "Yes. TagWorks Notes is free to use, including sync, reminders and boards."],
    ],
    body: `<p><a href="/notes">TagWorks Notes</a> is a notes app where the tags do the sorting. Instead of choosing first whether something is a note, an event or an expense, you write it down in one place and tag it. Tags that look like dates, amounts, people or places are recognized automatically, and the app builds your agenda, totals and lists from them.</p>

<h2>Write your first note</h2>
<p>Open <a href="/notes">tagworks.io/notes</a> and tap <strong>New note</strong>. Write anything, type a tag in the tag box below and press Enter to add it, then tap <strong>Save note</strong>.</p>
<p>Your notes are saved in this browser on this device. You don't need to sign in, and nothing you write is sent anywhere.</p>

<h2>Four kinds of tags it recognizes</h2>
<ul>
<li><strong>Dates and times</strong>: “tomorrow 3pm”, “next Monday”, “Dec 24 7:00pm”, “2026-12-24”. The date is fixed the moment you save, so “tomorrow” still means the right day when you read the note next week. An hour from 1 to 6 without am/pm is read as afternoon.</li>
<li><strong>Amounts</strong>: “$12.50”, “10 dollars”, “€9”, “£4”, “1500 yen”, “12,000원”. The total of the notes you are looking at appears above the list.</li>
<li><strong>People</strong>: “@Sam”. For a name with a space, use brackets: “@[Sam Lee]”.</li>
<li><strong>Places</strong>: “📍Central Station” or “place: Central Station”. Tap a place tag to open it on a map.</li>
</ul>
<p>Anything else (travel, work, ideas) is a plain tag. If a word looks like a date but you want it as a plain tag, put # in front: “#tomorrow” stays the word, not a date.</p>
<p>Under the tag box, <strong>@ Person</strong> and <strong>📍 Place</strong> buttons add those tags with one tap and suggest names you have used before.</p>

<h2>Tag right in the text</h2>
<p>You can skip the tag box and tag inside the note itself: <code>#travel</code>, <code>@Sam</code>. Wrap anything with spaces in brackets: <code>#[tomorrow 3pm]</code>, <code>#[$12.50]</code>, <code>📍[Gate 2, Central Station]</code>. They become tags when you save. A # or @ inside a web address or an email address is left alone.</p>

<h2>Agenda, People and Places</h2>
<ul>
<li><strong>Agenda</strong> lists every note with a date tag in date order, so today's and tomorrow's plans are in one place.</li>
<li><strong>People</strong> lists everyone you have tagged, with how many notes mention them and the latest one. Handy for “when did I last talk to Sam about this?”</li>
<li><strong>Places</strong> does the same for places, with a map link for each.</li>
</ul>

<h2>Boards</h2>
<p>A board collects the notes tagged with its name. Create a board called “work” and every note tagged <code>#work</code> appears on it, in four columns: <strong>To do</strong>, <strong>In progress</strong>, <strong>In review</strong> and <strong>Done</strong>. Change a card's column from its menu; this works on phones and with a keyboard too.</p>
<ul>
<li>Use <strong>+ #work note</strong> on the board to write a new note that already has the board's tag.</li>
<li>To take a note off the board, remove the tag from the note. The note itself stays.</li>
<li>Open a card to edit the original note without leaving the board.</li>
</ul>

<h2>Reminders</h2>
<p>In Settings (top right), turn on <strong>Schedule reminders</strong> to be notified about notes with a time: on time, a few minutes, an hour or a day before. To send them, only the times of your notes are stored on the server, never their text. On iPhone, add Notes to your Home Screen first, then turn on reminders.</p>

<h2>Search</h2>
<ul>
<li>Words separated by spaces must all match: <code>work week</code></li>
<li><code>|</code> matches any of them: <code>cafe|restaurant</code></li>
<li><code>-</code> excludes: <code>work -done</code></li>
<li>Date tags: <code>today</code>, <code>tomorrow</code>, <code>week</code>, <code>month</code>, <code>2026-12</code></li>
<li>When you wrote it: <code>created:month</code> · people: <code>@Sam</code> · places: <code>place:Central Station</code></li>
</ul>
<p>For example, <code>food created:month</code> shows this month's food notes and the total spent. Hover over <strong>?</strong> next to the search box to see these rules again.</p>

<h2>Share a note publicly</h2>
<p>When you're signed in, <strong>Make public</strong> on a note gives it a link at tagworks.io/n/…. Anyone with the link can read it, and it shows up in TagWorks search. <strong>Make private</strong> takes it down again.</p>

<h2>Use it on several devices, and back up</h2>
<p>Sign in and turn on <strong>Account sync</strong> in Settings to see the same notes on your other devices. From then on your notes are stored in your TagWorks account; if the same note is edited on two devices, the later edit wins. You can keep writing offline, and it catches up when you're back online.</p>
<p>Without sync, use <strong>Export backup</strong> in Settings now and then. <strong>Import backup</strong> moves your notes to another browser.</p>
<p>On a phone, add Notes to your Home Screen to use it like an app. On iPhone: Share → Add to Home Screen.</p>
<p><a href="/notes">Open TagWorks Notes →</a> · <a href="/blog/tagworks-notes-guide" lang="ko" hreflang="ko">한국어로 읽기</a></p>`,
  },
  {
    // Project 3 introduction, from the planning document (2026-12-08). Bamboo Echo is not built yet.
    slug: "bamboo-echo-plan",
    kind: "story",
    lang: "ko",
    work: "bambooecho",
    tag: "Bamboo Echo",
    tags: ["Bamboo Echo", "만들기", "AI와일하기", "기획"],
    short: "Bamboo Echo, AI 시대의 대나무숲을 만들어요",
    card: "가입 없이 목소리로 고민을 털어놓거나 소원을 비는 웹앱. AI가 녹음을 검수하고, 통과한 목소리는 다른 사람이 랜덤으로 들어요. 지금 기획 중인 세 번째 프로젝트를 소개해요.",
    title: "Bamboo Echo: 목소리로 털어놓는 AI 시대의 대나무숲을 만들어요",
    description: "가입 없이 목소리로 고민을 털어놓고 소원을 비는 웹앱 Bamboo Echo. AI 검수 기준, 개인정보 원칙, 첫 버전에 넣을 것과 뺄 것을 기획서 그대로 소개해요.",
    h1: "Bamboo Echo, AI 시대의 대나무숲",
    lead: "“임금님 귀는 당나귀 귀”를 외치던 대나무숲처럼, 어디에도 못 하는 말을 목소리로 털어놓는 곳을 만들고 있어요. 가입은 없고, 숲을 지키는 일은 AI가 해요.",
    published: "2026-12-10",
    updated: "2026-12-10",
    readMinutes: 5,
    faq: [],
    body: `<p><a href="/labs/bambooecho">Bamboo Echo</a>는 TagWorks의 세 번째 프로젝트예요. 가입 없이 목소리로 고민을 털어놓거나 소원을 비는 웹앱이에요. 녹음은 글로 바뀌고 AI가 검수해서, 기준을 통과한 것만 등록되고 다른 사람이 랜덤으로 들어요. 지금은 기획을 마치고 만들기 시작하는 단계라, 이 글은 기획서의 내용을 그대로 옮긴 소개예요.</p>

<h2>어떻게 쓰나요</h2>
<ol>
<li>처음 화면에서 <strong>고민 털어놓기</strong>, <strong>소원 빌기</strong>, <strong>랜덤으로 듣기</strong> 중 하나를 골라요.</li>
<li>처음 한 번만 동의를 받아요. 목소리가 이름 없이 다른 사람에게 들려지고, 1개월 뒤 지워진다는 내용이에요.</li>
<li>최대 1분까지 녹음하고, 다시 들어 본 뒤 보내요.</li>
<li>녹음이 글로 바뀌고 AI가 등록 기준을 확인해요. 결과는 바로 알려 줘요.</li>
<li>등록된 목소리는 다른 사람의 <strong>랜덤 듣기</strong>에 나와요. 듣는 사람은 공감 하나(🤍)를 남기거나 신고할 수 있어요.</li>
</ol>

<h2>숲을 지키는 기준</h2>
<p>익명 공간은 쉽게 망가져요. 그래서 모든 녹음을 AI가 먼저 확인해요.</p>
<ul>
<li><strong>내용이 거의 없는 녹음</strong>(5초 미만, 잡음만 있음)은 “잘 들리지 않았어요”라고 안내하고 다시 녹음하게 해요.</li>
<li><strong>욕설, 혐오 표현, 특정인 비방</strong>, <strong>광고와 연락처</strong>, <strong>성적인 내용, 범죄 모의나 자랑</strong>은 등록하지 않고 사유를 알려 줘요.</li>
<li><strong>실명, 전화번호, 주소, 학교·회사 이름</strong> 같은 개인정보는 글에서 가리고, 음성은 공개하지 않고 글만 올릴지 직접 고르게 해요.</li>
<li><strong>자해나 자살을 암시하는 내용</strong>은 공개하지 않고, 도움받을 수 있는 곳을 바로 보여 줘요. 거절당한 것처럼 느껴지지 않게 따뜻한 말로요.</li>
</ul>
<p>판단이 애매한 녹음은 “보류”로 두고 제가 하루 한 번 직접 확인해요. 등록된 뒤에도 신고가 쌓이면 자동으로 내리고 다시 확인해요.</p>

<h2>소원 빌기</h2>
<p>고민 털어놓기는 무료예요. 소원 빌기는 한 번에 1포인트(1달러)이고, 포인트는 페이팔로 10달러씩 충전해요. 포인트는 검수를 통과한 다음에 차감해서, 등록되지 않은 소원 때문에 포인트를 돌려받을 일이 없게 했어요. “소원이 이루어진다”는 말은 쓰지 않아요. 마음을 담아 비는 곳이에요.</p>

<h2>목소리와 개인정보</h2>
<ul>
<li>회원 정보는 받지 않아요. 도배를 막으려고 기기에 임의의 식별값만 저장해요.</li>
<li>등록되지 않은 녹음은 바로 지워요.</li>
<li>등록된 음성은 1개월 뒤 자동으로 지우고, 글은 개인정보를 가린 버전만 남겨요.</li>
<li>결제는 페이팔이 처리해요. 앱에는 포인트 잔액과 포인트 복구 코드만 남아서, 기기를 바꿔도 복구 코드로 포인트를 되찾을 수 있어요.</li>
<li>개인정보를 지운 글은 동의한 범위 안에서 AI 학습과 통계에 쓰일 수 있어요. 녹음 전에 이 내용을 알리고 동의를 받아요(만 14세 이상).</li>
</ul>

<h2>첫 버전에서 빼는 것</h2>
<p>회원가입, 댓글, 1:1 대화, 음성 변조, 데이터 판매는 첫 버전에 넣지 않아요. 털어놓고, 듣고, 공감하는 것만 먼저 잘 만들려고 해요. 공개하기 전에 개인정보처리방침과 이용약관을 따로 만들 거예요.</p>

<h2>만드는 과정도 여기에 올릴게요</h2>
<p>Bamboo Echo는 tagworks.io/bambooecho에서 만들어질 예정이에요. 만드는 과정과 공개 소식은 이 블로그에 올릴게요. <a href="/subscribe">새 글을 메일로 받기</a>를 신청하면 공개될 때 알려 드려요.</p>`,
  },
  {
    // Bamboo Echo went live as a text-only MVP (2026-12-14). Linked from the home project card.
    slug: "bamboo-echo-text-mvp",
    kind: "story",
    lang: "ko",
    work: "bambooecho",
    tag: "Bamboo Echo",
    tags: ["Bamboo Echo", "만들기", "제작기", "대나무숲"],
    short: "텍스트 대나무숲 Bamboo Echo를 열었어요",
    card: "목소리와 AI 검수는 잠시 미뤄 두고, 글로 털어놓고 한 장씩 넘겨 읽는 가장 단순한 대나무숲부터 만들었어요. 답답할 때 잠깐 쉬어 가는 곳이자 쇼츠 소재 창고예요.",
    title: "Bamboo Echo: 기획은 목소리였는데, 일단 텍스트 대나무숲부터 열었어요",
    description: "AI 시대의 대나무숲 Bamboo Echo의 첫 버전. 목소리 대신 텍스트로, 익명 글을 랜덤 순서로 한 장씩 넘겨 읽는 MVP를 만든 이유와 정해 둔 규칙을 정리했어요.",
    h1: "텍스트 대나무숲부터 열었어요",
    lead: "기획서에는 목소리로 털어놓고 AI가 검수하는 대나무숲을 그려 놨는데, 막상 만들다 보니 가장 단순한 것부터 먼저 써 보고 싶어졌어요. 그래서 글로만 된 대나무숲을 먼저 열었어요.",
    published: "2026-12-14",
    updated: "2026-12-14",
    readMinutes: 3,
    faq: [],
    body: `<p><a href="/bambooecho">Bamboo Echo</a>를 열었어요. <a href="/blog/bamboo-echo-plan">기획 글</a>에서 소개한 것처럼 원래는 목소리로 털어놓고 AI가 검수하는 대나무숲이었는데, 이번에 연 건 그보다 훨씬 단순한 <strong>텍스트 버전</strong>이에요. 솔직히 말하면 제대로 된 서비스라기보다 MVP를 한번 만들어 본 것에 가까워요.</p>

<h2>왜 이렇게 단순하게 만들었나</h2>
<p>이유는 두 가지예요.</p>
<ul>
<li><strong>답답할 때 잠깐 들르는 곳.</strong> 일하다 숨이 막힐 때, 누군가의 엉뚱한 고백이나 소소한 푸념을 몇 장 넘기다 보면 머리가 좀 풀려요. 거창한 기능보다 “넘기는 손맛”이 먼저라고 생각했어요.</li>
<li><strong>쇼츠 영상 소재.</strong> 한 장에 이야기 하나, 넘기면 다음 이야기. 이 형식이 그대로 짧은 영상 한 컷이 돼요. 숲에 모인 이야기를 골라 쇼츠로 만들어 볼 생각이에요.</li>
</ul>
<p>목소리 녹음, 음성을 글로 바꾸기, AI 검수까지 한 번에 만들면 시간이 오래 걸리고, 정작 사람들이 숲을 어떻게 쓰는지는 늦게 알게 돼요. 그래서 핵심인 “털어놓고, 넘겨 읽기”만 먼저 만들었어요.</p>

<h2>어떻게 쓰나요</h2>
<ol>
<li><a href="/bambooecho">tagworks.io/bambooecho</a>를 열면 누군가 남긴 이야기가 카드 한 장으로 나와요. 읽기는 로그인 없이 돼요.</li>
<li>휴대폰에서는 오른쪽에서 왼쪽으로 넘기고, 컴퓨터에서는 › 버튼이나 키보드 → 키로 다음 이야기를 봐요.</li>
<li>털어놓고 싶을 땐 위쪽 <strong>+ 털어놓기</strong>를 눌러 아무 말이나 써요. 쓰기는 로그인한 사람만 할 수 있어요.</li>
</ol>

<h2>정해 둔 규칙</h2>
<ul>
<li><strong>익명이에요.</strong> 읽는 사람에게는 글과 날짜만 보여요. 누가 썼는지는 하루 횟수를 세고 문제가 생겼을 때 대응하는 데만 쓰고, 화면에는 어디에도 나오지 않아요.</li>
<li><strong>하루 10번까지.</strong> 한국 시간 자정에 다시 채워져요. 숲이 한 사람의 이야기로만 채워지지 않게 하려는 장치예요.</li>
<li><strong>A4 한 장 정도까지.</strong> 한 번에 2,000자까지 쓸 수 있어요. 카드 한 장에 다 담길 만큼이에요.</li>
</ul>

<h2>만들면서 고민한 것</h2>
<p>제일 신경 쓴 건 “랜덤”이에요. 넘길 때마다 서버에 무작위 글 하나를 달라고 하면 방금 본 글이 금방 또 나오고, 넘길 때마다 기다리게 돼요. 그래서 처음 열 때 글 순서를 한 번에 미리 섞어 두고, 그 순서대로 앞의 몇 장만 먼저 불러와요. 덕분에 넘기는 게 끊기지 않고, 한 바퀴를 다 돌기 전에는 같은 이야기가 다시 나오지 않아요. 다 보면 새로 섞어요.</p>
<p>카드 오른쪽에는 연필로 그린 듯한 대나무를 넣었어요. 글자와는 겹치지 않게 여백에만 두었어요. 텍스트만 있는 화면이 너무 차갑지 않았으면 했거든요.</p>

<h2>다음에 할 것</h2>
<ul>
<li>신고 버튼. 익명 공간이라 부적절한 글이 올라올 수 있어서, 지금은 관리자 삭제만 있는 상태예요.</li>
<li>숲에 모인 이야기로 쇼츠 만들어 보기.</li>
<li>쓰는 사람이 늘면, 기획대로 목소리와 AI 검수를 하나씩 붙여 볼게요.</li>
</ul>
<p>답답한 날 한번 들러서 몇 장 넘겨 보고, 하고 싶은 말이 있으면 아무 말이나 남겨 주세요. <a href="/bambooecho">Bamboo Echo 열기 →</a></p>`,
  },
  {
    // Notes: People and Places views + quick person/place tagging; Notes leaves beta (2026-12-14).
    slug: "tagworks-notes-people-places",
    kind: "story",
    lang: "ko",
    work: "notes",
    tag: "TagWorks Notes",
    tags: ["TagWorks Notes", "만들기", "제작기", "메모"],
    short: "Notes에 인물·장소 탭이 생겼어요",
    card: "메모에 붙인 @사람과 📍장소를 한곳에 모아 보는 인물·장소 탭, 버튼 하나로 붙이는 태그와 이름 추천. 그리고 Notes가 베타를 마치고 정식으로 열렸어요.",
    title: "TagWorks Notes에 인물·장소 탭이 생겼어요 (그리고 베타를 마쳤어요)",
    description: "TagWorks Notes에서 @인물·📍장소 태그를 버튼으로 쉽게 붙이고, 상단 인물·장소 탭에서 사람과 장소별로 메모를 모아 보는 방법. Notes는 이번 업데이트와 함께 베타를 마치고 정식 서비스가 됐어요.",
    h1: "Notes에 인물·장소 탭이 생겼어요",
    lead: "“이 얘기 누구랑 했더라?”, “그 가게 어디였지?” 메모를 뒤지다 보면 결국 사람과 장소로 찾게 돼요. 그래서 Notes에 인물과 장소를 따로 모아 보는 탭을 만들었어요.",
    published: "2026-12-14",
    updated: "2026-12-14",
    readMinutes: 3,
    faq: [],
    body: `<p><a href="/notes">TagWorks Notes</a>는 원래부터 <code>@민수</code>는 사람, <code>📍강남역</code>은 장소로 알아보는 태그가 있었어요. 다만 이걸 아는 사람이 거의 없었고, 붙여 둔 사람과 장소를 다시 모아 볼 방법도 없었어요. 이번 업데이트는 그 두 가지를 고쳤어요.</p>

<h2>버튼으로 붙이는 인물·장소 태그</h2>
<p>메모를 쓸 때 태그 칸 아래에 <strong>@ 인물</strong>, <strong>📍 장소</strong> 버튼이 생겼어요.</p>
<ol>
<li>“@ 인물”을 누르면 태그 칸에 <code>@</code>가 미리 들어가요. 이름만 쓰고 Enter를 누르면 끝이에요.</li>
<li>“📍 장소”도 같아요. <code>장소: 판교</code>처럼 써도 장소 태그가 돼요.</li>
<li>몇 글자만 쳐도 다른 메모에서 이미 쓴 이름이 칩으로 떠요. 눌러서 붙이면 철자가 똑같이 맞춰져서, 같은 사람이 “민수”와 “민 수”로 갈라지지 않아요.</li>
</ol>
<p>본문에 바로 <code>@지영</code>, <code>📍판교</code>라고 써도 예전처럼 태그가 돼요. 버튼은 그걸 모르는 사람을 위한 지름길이에요.</p>

<h2>상단에 생긴 인물·장소 탭</h2>
<p>위쪽 탭이 <strong>메모 · 일정 · 인물 · 장소</strong> 네 개가 됐어요.</p>
<ul>
<li><strong>인물</strong> 탭에는 태그한 사람이 최근에 쓴 순서대로 모여요. 사람마다 메모가 몇 개인지와 최근 메모 세 개가 보이고, 누르면 바로 열려요.</li>
<li><strong>장소</strong> 탭도 같고, 장소 옆의 “지도 ↗”를 누르면 지도에서 바로 찾아 줘요.</li>
<li>“모두 보기”를 누르면 그 사람이나 장소가 들어간 메모만 검색해서 보여 줘요.</li>
</ul>
<p>휴대폰에서는 탭이 네 개라 한 줄에 다 들어가지 않아서, 탭을 제목 아래 한 줄로 내렸어요. 엄지로 누르기도 더 편해요.</p>

<h2>베타를 마쳤어요</h2>
<p>이번 업데이트와 함께 Notes는 베타를 마치고 정식 서비스가 됐어요. 메모는 지금처럼 기기에 먼저 저장되고, 원하면 계정 동기화를 켜서 여러 기기에서 쓸 수 있어요. 베타 동안 써 보고 의견을 주신 분들께 고마워요. 이미 베타 테스터로 신청하신 분의 혜택은 그대로예요.</p>

<h2>이렇게 써 보세요</h2>
<ul>
<li>회의 메모에 참석자를 <code>@</code>로 붙여 두면, 다음 회의 전에 인물 탭에서 그 사람과 나눈 이야기를 한 번에 볼 수 있어요.</li>
<li>맛집이나 가게를 <code>📍</code>로 남겨 두면 장소 탭이 나만의 지도 목록이 돼요.</li>
<li><code>@민수 #[내일 7시] 📍강남역</code>처럼 사람·시간·장소를 같이 붙이면 일정 탭과 인물·장소 탭에 모두 나타나요.</li>
</ul>
<p><a href="/notes">TagWorks Notes 열기 →</a> · 처음이라면 <a href="/blog/tagworks-notes-guide">사용법</a>부터 읽어 보세요.</p>`,
  },
  {
    // English edition of the People/Places announcement, rewritten for English readers (2026-12-17).
    slug: "tagworks-notes-people-and-places",
    kind: "story",
    lang: "en",
    work: "notes",
    tag: "TagWorks Notes",
    tags: ["TagWorks Notes", "Notes app", "만들기", "Product update"],
    short: "TagWorks Notes now has People and Places tabs",
    card: "See every @person and 📍place you've tagged in one place, add those tags with a tap and pick names you've used before. And Notes is out of beta.",
    title: "TagWorks Notes now has People and Places tabs (and it's out of beta)",
    description: "Tag people and places in TagWorks Notes with one tap, then find notes by person or place in the new People and Places tabs. Notes is also out of beta.",
    h1: "TagWorks Notes now has People and Places tabs",
    lead: "“Who did I talk to about this?” “What was that shop called?” When you dig through old notes, you usually end up searching by person or place. So Notes now gathers them in tabs of their own.",
    published: "2026-12-17",
    updated: "2026-12-17",
    readMinutes: 3,
    faq: [],
    body: `<p><a href="/notes">TagWorks Notes</a> has always read <code>@Sam</code> as a person and <code>📍Central Station</code> as a place. But hardly anyone knew, and there was no way to see the people and places you had tagged all together. This update fixes both.</p>

<h2>Tag people and places with a tap</h2>
<p>Under the tag box, there are now two buttons: <strong>@ Person</strong> and <strong>📍 Place</strong>.</p>
<ol>
<li>Tap <strong>@ Person</strong> and the tag box starts with <code>@</code>. Type the name and press Enter.</li>
<li><strong>📍 Place</strong> works the same way. Typing <code>place: Soho</code> also makes a place tag.</li>
<li>After a few letters, names you have already used in other notes appear as chips. Pick one and the spelling matches exactly, so the same person doesn't split into “Sam” and “Sam L”.</li>
</ol>
<p>Writing <code>@Jane</code> or <code>📍Soho</code> straight into the note still works as before. The buttons are a shortcut for anyone who didn't know.</p>

<h2>New People and Places tabs</h2>
<p>The tabs at the top now include <strong>People</strong> and <strong>Places</strong>, next to Notes and Agenda.</p>
<ul>
<li><strong>People</strong> lists everyone you have tagged, most recently used first. Each person shows how many notes mention them and the latest three, which open with a tap.</li>
<li><strong>Places</strong> works the same way, with a map link next to each place.</li>
<li><strong>Show all</strong> runs a search for every note with that person or place.</li>
</ul>
<p>On phones the tabs no longer fit on one line next to the title, so they now sit in their own row below it, which is also easier to reach with a thumb.</p>

<h2>Notes is out of beta</h2>
<p>With this update, TagWorks Notes left beta and is now a regular, free service. Notes are still saved on your device first, and you can turn on Account sync to use them on several devices. Thank you to everyone who tried it during the beta and sent feedback.</p>

<h2>Ways to use it</h2>
<ul>
<li>Tag the people at a meeting with <code>@</code>. Before the next meeting, the People tab shows everything you discussed with them.</li>
<li>Save restaurants and shops with <code>📍</code>, and the Places tab becomes your own map list.</li>
<li>Combine a person, a time and a place, like <code>@Sam #[tomorrow 7pm] 📍Soho</code>, and the note shows up in Agenda, People and Places at once.</li>
</ul>
<p><a href="/notes">Open TagWorks Notes →</a> · New to Notes? Start with <a href="/blog/how-to-use-tagworks-notes">How to use TagWorks Notes</a>. · <a href="/blog/tagworks-notes-people-places" lang="ko" hreflang="ko">한국어로 읽기</a></p>`,
  },
  {
    // Health Routine MVP: routines by time, morning weight (2026-12-15).
    slug: "health-routine-mvp",
    kind: "story",
    lang: "ko",
    work: "healthroutine",
    tag: "TagWorks Health Routine",
    tags: ["TagWorks Health Routine", "만들기", "제작기", "운동"],
    short: "운동 루틴과 아침 몸무게를 한 화면에 담은 건강루틴 관리기",
    card: "매일 하는 운동을 시간과 함께 루틴으로 등록하고, 체크하거나 갯수를 적어요. 아침 몸무게와 변화, 2주 달성표까지 한 화면에서 봐요.",
    title: "운동은 작심삼일, 몸무게는 어쩌다 한 번. 그래서 건강루틴 관리기를 만들었어요",
    description: "TagWorks Health Routine MVP 제작기. 매일 하는 운동 루틴을 시간과 함께 등록해 체크·갯수로 기록하고, 아침 몸무게 변화와 2주 달성표를 한 화면에서 보는 앱의 원리와 사용법.",
    h1: "건강루틴 관리기",
    lead: "팔굽혀펴기 30개, 스트레칭 10분, 물 여덟 잔. 매일 하겠다고 마음먹는 건 쉬운데, 사흘쯤 지나면 했는지 안 했는지도 헷갈려요. 몸무게는 생각날 때만 재니 변화가 보이지 않고요. 그래서 루틴과 몸무게를 한 화면에 두는 작은 앱을 만들었어요.",
    published: "2026-12-15",
    updated: "2026-12-15",
    readMinutes: 4,
    faq: [],
    body: `<h2>습관이 끊기는 지점</h2>
<p>운동 습관이 끊기는 건 의지보다 <strong>기록이 흩어져 있어서</strong>인 경우가 많았어요. 운동은 메모 앱에, 몸무게는 체중계 앱에, 다짐은 머릿속에 있으니, 오늘 뭘 했고 그게 몸에 어떤 변화로 이어지는지 한 번에 보이지 않았죠.</p>
<p>그래서 원칙을 하나로 정했어요. <strong>하는 일(루틴)과 그 결과(몸무게)를 같은 화면에서 본다.</strong></p>

<h2>루틴: 정해진 시간에, 체크하거나 세거나</h2>
<p>루틴은 두 가지 방식으로 등록해요.</p>
<ul>
<li><strong>했다 / 안 했다</strong> — 스트레칭, 산책처럼 했는지만 중요한 것.</li>
<li><strong>갯수 세기</strong> — 팔굽혀펴기 30회, 물 8잔처럼 하루 목표가 있는 것. 단위는 회·분·잔·km 등 자유롭게 적어요.</li>
</ul>
<p>루틴마다 <strong>시간</strong>을 정해요. 오늘 화면은 그 시간 순서대로 루틴을 보여 주고, 시간이 지났는데 아직 안 한 루틴은 빨간색 “시간 지남”으로 표시해요. 갯수는 − / + 버튼으로 하나씩 올리거나, 숫자를 바로 적거나, “목표만큼”을 한 번 눌러 채울 수 있어요. 깜빡한 날은 ‹ 버튼으로 전날로 가서 채우면 돼요.</p>

<h2>아침 몸무게: 하루 한 번, 변화만 본다</h2>
<p>몸무게는 하루에 한 번, 아침에 재는 값만 적어요. 같은 조건에서 재야 비교가 되니까요. 적고 나면 세 가지를 바로 보여 줘요.</p>
<ul>
<li><strong>지난 기록보다, 일주일 전보다, 처음보다</strong> 얼마나 변했는지. 줄면 초록, 늘면 주황이에요.</li>
<li>목표 몸무게를 정했다면 <strong>목표까지</strong> 남은 무게. 빼는 목표든 찌우는 목표든 알아서 계산해요.</li>
<li><strong>최근 30일 그래프</strong>와 목표선.</li>
</ul>
<p>하루하루의 숫자는 물 한 잔에도 흔들려요. 그래서 하루 차이보다 일주일, 처음과의 차이를 나란히 두었어요.</p>
<p>몸무게 단위는 나라마다 달라서 직접 골라요. 기본은 kg이고, 파운드(lb), 근(斤, 500g), 스톤(st)도 있어요. 기록은 늘 kg로 저장하고 보여 줄 때만 바꾸니, 중간에 단위를 바꿔도 지난 기록은 그대로예요.</p>

<h2>2주 달성표와 연속 기록</h2>
<p>하루 단위로 보면 “오늘 못 했네”만 남지만, 2주를 펼쳐 놓으면 흐름이 보여요. 루틴마다 14일 칸을 완료·일부·안 함으로 칠하고, 날짜별 달성률을 아래에 적어 둬요. 오늘 화면의 루틴 옆에는 🔥 연속 달성일이 붙어요. 오늘 아직 안 했어도 어제까지의 연속은 그대로 보여 주니, 끊기 아까워서라도 하게 되더라고요.</p>

<h2>MVP라서 아직 없는 것</h2>
<ul>
<li><strong>알림</strong> — 정한 시간에 휴대폰 알림을 보내는 건 아직이에요. 지금은 앱을 열었을 때 시간이 지난 루틴을 표시하는 데까지예요.</li>
<li><strong>여러 기기 동기화</strong> — 로그인 없이 이 기기(브라우저)에만 저장돼요. 설정에서 백업 파일로 내보내고 가져올 수 있어요.</li>
</ul>
<p>직접 몇 주 써 보면서 아침 몸무게 알림과 루틴 시간 알림부터 붙여 볼 생각이에요.</p>
<p><a href="/healthroutine">건강루틴 관리기 열기 →</a> · <a href="/labs/healthroutine">소개 페이지</a></p>`,
  },
  {
    // Account Book MVP: misc budget booked up front, bank check (2026-12-15).
    slug: "accountbook-misc-envelope-mvp",
    kind: "story",
    lang: "ko",
    work: "accountbook",
    tag: "TagWorks Account Book",
    tags: ["TagWorks Account Book", "만들기", "제작기", "가계부"],
    short: "잡비는 미리 빼 두는 가계부를 만들었어요",
    card: "모든 지출을 적지 못하는 걸 인정하는 가계부. 매달 잡비 예산을 1일에 미리 지출로 빼 두고, 통장 잔고와 맞춰 보며 잡비가 실제로 얼마나 남았는지 확인해요.",
    title: "가계부가 늘 통장과 안 맞아서, 잡비는 미리 빼 두는 가계부를 만들었어요",
    description: "TagWorks Account Book MVP 제작기. 매달 잡비 예산을 미리 지출로 처리하고, 통장 잔고와 장부의 차이로 남은 잡비를 확인하는 가계부의 원리와 사용법.",
    h1: "잡비는 미리 빼 두는 가계부",
    lead: "가계부를 쓸 때마다 같은 데서 무너졌어요. 커피 한 잔, 편의점 한 번을 다 적지 못하고, 월말에 열어 보면 장부와 통장이 맞지 않았죠. 그래서 이번엔 처음부터 “다 못 적는다”를 인정하는 가계부를 만들었어요.",
    published: "2026-12-15",
    updated: "2026-12-15",
    readMinutes: 4,
    faq: [],
    body: `<h2>가계부가 무너지는 이유</h2>
<p>보통 가계부는 모든 돈의 흐름을 적어야 맞아떨어지게 설계돼 있어요. 그런데 현실에서는 큰돈보다 자잘한 돈이 문제예요. 월세나 월급은 잊지 않지만, 삼천 원짜리 커피와 만 원짜리 장보기는 꼭 몇 개씩 빠져요. 그게 쌓이면 장부와 통장이 어긋나고, 어긋난 장부는 더 이상 쳐다보기 싫어져요.</p>
<p>그래서 거꾸로 생각했어요. 자잘한 지출을 다 적게 만드는 대신, <strong>자잘한 지출은 처음부터 한 덩어리로 미리 빼 두면</strong> 어떨까?</p>

<h2>원리: 잡비 봉투를 1일에 미리 쓴다</h2>
<ol>
<li><strong>매달 잡비 예산을 정해요.</strong> 예를 들어 한 달 30만 원.</li>
<li><strong>그 돈은 매월 1일에 이미 쓴 것으로 처리돼요.</strong> 장부 잔액에서 바로 빠져요.</li>
<li><strong>큰 수입과 지출만 적어요.</strong> 월급, 월세, 통신비, 보험처럼 잊어버리지 않는 것들이요.</li>
<li><strong>잡비 사용은 적어도 되고 안 적어도 돼요.</strong> 적으면 “잡비 봉투”만 줄어들고 장부 잔액은 그대로예요. 이미 빼 둔 돈이니까요.</li>
</ol>
<p>이렇게 하면 장부 잔액은 늘 “잡비를 다 썼다고 쳤을 때 남는 돈”이 돼요. 조금 보수적인 숫자라서, 오히려 마음이 편해요.</p>

<h2>통장과 맞추면 남은 잡비가 보여요</h2>
<p>이 가계부에서 제일 좋아하는 부분이에요. 가끔 통장 잔고를 입력하면, <strong>통장 − 장부의 차이가 곧 실제로 남은 잡비</strong>예요.</p>
<ul>
<li>시작 잔고 250만 원, 잡비 예산 30만 원, 월급 320만 원, 월세·통신비 97만 원을 적었다면 장부 잔액은 443만 원이에요.</li>
<li>통장을 보니 452만 원이에요. 차이 +9만 원, 잡비가 9만 원 남았다는 뜻이에요.</li>
<li>반대로 통장이 더 적다면 잡비를 넘게 썼거나, 적지 않은 지출이 있다는 신호예요.</li>
</ul>
<p>잡비를 하나도 안 적었어도 이 계산은 맞아요. 장부와 통장의 차이를 “오류”가 아니라 “잡비의 결과”로 읽는 거죠. 차이를 확인한 뒤에는 “장부를 통장에 맞추기”를 눌러 두 숫자를 같게 만들고 새로 시작하면 돼요.</p>

<h2>MVP에 들어 있는 것</h2>
<ul>
<li>장부 잔액, 이번 달 잡비 봉투(예산·적어 둔 사용·남은 돈과 막대), 잔고 맞추기, 월별 내역.</li>
<li>“+ 기록”으로 지출·수입·잡비 사용을 날짜와 메모와 함께 적기.</li>
<li>돈 단위는 직접 정해요. 원, $, RM처럼 고르거나 원하는 글자를 적고, 금액 앞에 붙일지 뒤에 붙일지도 정할 수 있어요.</li>
<li>로그인 없이 써요. 가계부는 이 기기(브라우저)에만 저장되고, 설정에서 백업 파일로 내보내고 가져올 수 있어요.</li>
</ul>
<p>일부러 넣지 않은 것도 있어요. 식비·교통비 같은 카테고리는 아직 없어요. “다 적지 않는다”가 이 가계부의 출발점이라, 메모 한 줄이면 충분하다고 봤어요.</p>

<h2>논리적으로 완벽하진 않아요</h2>
<p>잡비 봉투에서 남은 돈이 다음 달로 넘어가는지, 큰 지출을 실수로 빼먹은 건지는 통장 차이만으로는 구분이 안 돼요. 그래서 이 가계부는 회계 장부라기보다 <strong>현실과 장부가 다르다는 걸 인정하고, 그 차이를 잡비라는 이름으로 관리하는 도구</strong>에 가까워요. 직접 몇 달 써 보면서 여러 기기 동기화, 카테고리, 월말 정산 같은 걸 붙일지 정하려고 해요.</p>
<p><a href="/accountbook">TagWorks Account Book 열기 →</a> · <a href="/labs/accountbook">소개 페이지</a></p>`,
  },
  {
    // Draft (first post of the personal brand, brand decision 2026-12-10). Written by Claude from the
    // decision document only; fill the ✍️ parts in your own words and check the career facts.
    // To publish: remove draft, set published/updated to the day, run `npm run sitemap`.
    slug: "tagworks-personal-brand",
    kind: "essay",
    lang: "ko",
    draft: true,
    tag: "TagWorks",
    tags: ["TagWorks", "생각", "회고"],
    short: "태그웍스를 개인 브랜드로 바꿉니다",
    card: "HTML 호스팅 서비스 하나였던 태그웍스를, 비효율을 고치는 25년차 개발자의 개인 브랜드로 바꿉니다. 이 사이트에 올라올 네 가지 이야기를 소개해요.",
    title: "태그웍스를 개인 브랜드로 바꿉니다",
    description: "비효율을 보면 못 참는 25년차 개발자의 개인 브랜드로 태그웍스를 바꿉니다. 만들기·생각하기·즐기기·일하기, 이 사이트의 네 기둥을 소개해요.",
    h1: "태그웍스를 개인 브랜드로 바꿉니다",
    lead: "태그웍스는 지금까지 HTML 호스팅 서비스 하나를 위한 사이트였어요. 오늘부터는 제가 만드는 것과 생각하는 것을 기록하고 보여 주는 개인 브랜드 사이트로 바꿉니다.",
    published: "2026-12-10",
    updated: "2026-12-10",
    readMinutes: 5,
    faq: [],
    body: `<h2>무엇이 바뀌나요</h2>
<p>목표를 바꿨어요. 매출을 내야 하는 서비스 사이트에서, <strong>만든 것을 기록하고 보여 주는 사이트</strong>로요. 방문자가 적어도 실패가 아니라, 기록이 하나씩 쌓이는 구조예요.</p>
<p>이름은 그대로 태그웍스, 주소도 그대로 tagworks.io예요. 운영하던 <a href="/hosting">TagWorks Hosting</a>은 진열대의 상품 하나로 계속 운영합니다.</p>
<p>✍️ <strong>(직접 채우기)</strong> 이렇게 바꾸기로 한 계기를 두세 문장으로 적어 주세요.</p>

<h2>비효율을 보면 못 참는 사람</h2>
<blockquote><p>비효율을 보면 못 참는 25년차 개발자. 법학을 공부했고, AI와 함께 더 나은 방법을 만들어 보는 곳.</p></blockquote>
<p>이 사이트를 한 문장으로 줄이면 이렇습니다. 개발자로 25년을 버틸 수 있었던 힘을 돌아보면, 결국 <strong>효율을 높이려는 노력과 그걸 이뤄냈을 때의 쾌감</strong>이었어요.</p>
<p>✍️ <strong>(직접 채우기)</strong> 비효율을 고쳤을 때 짜릿했던 장면 하나. 예: 사람이 손으로 하던 일을 시스템끼리 주고받게 바꾼 일.</p>
<p>그래서 효율성은 이 사이트의 여러 관심사 중 하나가 아니라, 모든 것을 꿰는 축이에요.</p>
<ul>
<li><a href="/labs/notes">TagWorks Notes</a>는 흩어진 정보를 찾는 시간을 줄이는 도구예요.</li>
<li>REST API 연동은 사람이 손으로 하던 일을 시스템끼리 주고받게 만드는 일이에요.</li>
<li>AI는 지금 가장 큰 효율화 수단이라고 생각해요. 잘 쓰는 방법을 직접 보여 드리려고 해요.</li>
<li>야구나 덤벨 기록 같은 취향도 결국 “더 쉽게, 더 빨리 보고 싶다”는 같은 마음이에요.</li>
</ul>

<h2>어떤 사람이 만드나요</h2>
<p>25년차 개발자예요. 그 전에는 삼성생명, 두루넷 등에서 5년쯤 회사 생활을 했어요. 한국 인터넷의 초창기부터 지금의 AI 시대까지 직접 겪어 왔어요.</p>
<p>대학에서는 법학을 공부했어요. 그래서 법과 철학, 그리고 인류의 미래에 대한 고민을 놓지 못해요. 일로는 결제·예약·커머스 같은 서비스의 REST API 문서를 읽고 연동하는 일을 많이 했어요.</p>
<p>아이디어를 내고 웹사이트와 앱을 만드는 걸 좋아해요. 요즘은 비즈니스를 효율적으로 만드는 도구와, 간단한 캐주얼 게임에 관심이 많아요.</p>

<h2>여기에 올라올 네 가지</h2>
<p>이 사이트는 네 기둥으로 이뤄져요. 즐기고 생각하는 이야기가 사람을 머물게 하고, 만든 것이 실력을 보여 주고, 그게 함께 일하는 데로 이어지는 흐름이에요.</p>
<ul>
<li><strong>만들기</strong>: 앱, 캐주얼 게임, 업무 효율화 도구와 그 제작기. API 연동 이야기와 AI와 일을 나눈 방법도요. <a href="/labs">랩스</a> · <a href="/blog?q=%23%EB%A7%8C%EB%93%A4%EA%B8%B0">#만들기</a></li>
<li><strong>생각하기</strong>: 법과 철학, AI 시대의 책임·노동·저작권, 인류의 미래, 그리고 두루넷 시절부터 AI까지의 회사 생활 회고. #생각</li>
<li><strong>즐기기</strong>: 야구 직관, 덤벨, 드라마·예능, 음악 기록. 이 기록은 TagWorks Notes로 써요. 그래서 취향 글이 곧 앱 시연이 돼요. #취향</li>
<li><strong>일하기</strong>: API·결제·예약 연동, 반복 업무 자동화, AI 에이전트(MCP) 도입, 효율 진단. <a href="/consulting">컨설팅</a> · #효율화</li>
</ul>

<h2>지금 진열대에 있는 것</h2>
<p><a href="/labs/hosting">TagWorks Hosting</a>은 AI로 만든 HTML 페이지를 고정 링크로 공개하고, 방문자가 어디서 와서 무엇을 눌렀는지 보여 줘요. <a href="/labs/notes">TagWorks Notes</a>는 태그가 스스로 종류를 알아보는 메모 앱이에요. 지금 베타이고, <a href="/labs/notes/beta">베타 테스터</a>를 모집하고 있어요.</p>
<p>✍️ <strong>(직접 채우기)</strong> 마무리 한마디. 예: 앞으로 어떤 글과 작품을 올릴지, 어떻게 지켜봐 주면 좋을지.</p>`,
  },
  {
    // Draft: written by Claude from how Notes was actually built. Fill in the ✍️ parts in your own words,
    // set published/updated to the publishing day, remove draft, and run `npm run sitemap`.
    slug: "making-tagworks-notes",
    kind: "story",
    lang: "ko",
    work: "notes",
    draft: true,
    tag: "TagWorks Notes",
    tags: ["TagWorks Notes", "만들기", "제작기"],
    short: "TagWorks Notes를 만든 이야기",
    card: "메모인지 일정인지 지출인지 고르지 않고 적는 메모 앱. 태그가 스스로 종류를 알아보게 만든 과정과 고민을 적었어요.",
    title: "태그가 스스로 종류를 알아보는 메모 앱, TagWorks Notes를 만든 이야기",
    description: "“내일 3시”는 일정, “12,000원”은 금액이 되는 메모 앱 TagWorks Notes를 만들며 정한 것들: 태그 엔진, 알림, 기기 저장과 계정 동기화.",
    h1: "TagWorks Notes를 만든 이야기",
    lead: "적기 전에 이게 메모인지, 일정인지, 지출인지 먼저 고르지 않아도 되는 메모 앱을 만들었어요. 태그만 붙이면 태그가 스스로 종류를 알아봅니다.",
    // Planned as the second post, after "tagworks-personal-brand".
    published: "2026-12-11",
    updated: "2026-12-11",
    readMinutes: 6,
    faq: [],
    body: `<p>✍️ <strong>(직접 채우기)</strong> 이 앱을 만들게 된 계기를 두세 문장으로 적어 주세요. 예: 메모, 일정, 가계부를 따로 쓰면서 불편했던 순간, 메모에 적어 둔 약속을 놓친 일 등.</p>
<p>그래서 <a href="/labs/notes">TagWorks Notes</a>를 만들었어요. 메모를 적고 태그를 붙이면, 태그가 스스로 자기가 무엇인지 알아봐요. “내일 3시”는 날짜가 되고, “12,000원”은 금액이 되고, “@민수”는 사람, “장소: 강남역”은 장소가 됩니다.</p>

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
  {
    // Work Alone beta launch (2026-12-23): Web Design Lab 0004 as an everyday app, no account.
    slug: "work-alone-beta",
    kind: "story",
    lang: "en",
    work: "workalone",
    tag: "TagWorks Work Alone",
    tags: ["TagWorks Work Alone", "만들기", "Product update", "To-do app"],
    short: "Work Alone: a to-do list you work off, not one you file",
    card: "A new beta in Everyday Apps. Hand a task in at the window, put it up on the whiteboard, rub it clean and throw the paper in the bin. No account needed.",
    title: "Work Alone: a to-do list for the desk in front of you (beta)",
    description: "Work Alone is a new TagWorks beta: a to-do list as an office mini-game. Pile up tasks, focus on one on the whiteboard, rub it clean and bin it. No account needed.",
    h1: "Work Alone: a to-do list for the desk in front of you",
    lead: "It's Christmas season, so the name is a nod to Home Alone. Kevin gets the house to himself; you get an office to yourself, a pile of papers on the desk, and one big whiteboard that says what to do right now.",
    published: "2026-12-23",
    updated: "2026-12-23",
    readMinutes: 3,
    faq: [],
    body: `<p><a href="/workalone">Work Alone</a> is the newest app in <a href="/everyday-apps">Everyday Apps</a>, out today as a beta. It started as <a href="/webdesign/0004">Web Design Lab experiment 0004</a>, a to-do list drawn as a little cartoon office. It turned out to be a to-do list worth using every day, so it now has a home of its own.</p>

<h2>Not a database of tasks</h2>
<p>Most to-do apps want to become a filing system. Projects, due dates, priorities, labels, recurring rules. That's useful when you're planning a quarter. It's less useful at 2 pm, when you just need to get the next thing done.</p>
<p>Work Alone doesn't try to organise anything. There are no categories, no dates and no history to search. It only shows two things:</p>
<ul>
<li><strong>The pile on your desk</strong>: everything you've handed in and haven't finished.</li>
<li><strong>The whiteboard</strong>: the one task you picked, written large, so it's the only thing in front of you.</li>
</ul>
<p>That's the whole idea. The list tells you what's waiting. The board tells you what you're doing.</p>

<h2>Hand it in, whatever it is</h2>
<p>Type a task at the reception window on the left and press Enter. A courier carries the paper over and drops it on your desk. A daily routine, something that came up in a meeting, an errand on the way home: it doesn't matter what kind of task it is. It goes on the pile, and the pile grows as you add more.</p>
<p>Getting things out of your head and onto the desk is the first relief. You don't have to decide yet when or how. You just have to hand it in.</p>

<h2>One task on the board</h2>
<p>Click a paper on the desk and the task goes up on the whiteboard behind you. Now there's one thing to do. The rest of the pile is still there, but it isn't asking for attention.</p>
<p>When the task is done, rub the board clean. Longer tasks take a few more rubs. It's a small physical action, and that's on purpose: finishing should feel like something happened, not like ticking a box.</p>

<h2>Then throw it in the bin</h2>
<p>A finished paper goes back on the desk, marked done. Drag it into the bin by the window. The counter on the wall goes up, the pile gets shorter, and you get the small, slightly silly satisfaction of a good throw.</p>
<p>That loop of handing in, working on, wiping clean and binning is where the satisfaction comes from. Crossing out a line is fine. Throwing the paper away is better.</p>

<h2>No account, just this device</h2>
<ul>
<li>No sign-up and no login. Open <a href="/workalone">/workalone</a> and start typing.</li>
<li>Your desk is saved in this browser on this device. If you clear the site's data, the desk is cleared too.</li>
<li>On a phone, the reception window moves above the office so it stays easy to type in.</li>
<li>The weather outside the office window follows your city, and the clock on the wall shows your time.</li>
</ul>
<p>Because it's a beta, there's no backup file or sync between devices yet. If you use it every day and want either, tell me at <a href="mailto:info@tagworks.io">info@tagworks.io</a>. That's exactly the kind of feedback that decides what comes next.</p>

<p><a href="/workalone">Open Work Alone →</a> · <a href="/labs/workalone">About Work Alone</a></p>`,
  },
];

/** Published posts: what lists, the sitemap and related links show. */
export const BLOG_POSTS: BlogPost[] = ALL_BLOG_POSTS.filter((post) => !post.draft);

/**
 * Lists show the newest first: by publish date, and for the same date the post
 * added later to ALL_BLOG_POSTS first.
 */
export function newestFirst(posts: readonly BlogPost[]): BlogPost[] {
  const order = new Map(ALL_BLOG_POSTS.map((post, index) => [post.slug, index]));
  return [...posts].sort((a, b) =>
    (a.published < b.published ? 1 : a.published > b.published ? -1 : 0)
    || (order.get(b.slug) ?? 0) - (order.get(a.slug) ?? 0));
}

export const postKind = (post: BlogPost) => post.kind ?? "guide";
export const postLang = (post: BlogPost) => post.lang ?? "en";
export const postWork = (post: BlogPost): WorkSlug | undefined => post.work ?? (postKind(post) === "guide" ? "hosting" : undefined);

/** A post by slug, drafts included (the page decides who may see a draft). */
export function getBlogPost(slug: string) {
  return ALL_BLOG_POSTS.find((post) => post.slug === slug);
}
