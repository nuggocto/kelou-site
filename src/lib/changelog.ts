// Reads Kelou's CHANGELOG.md from GitHub when the site builds, so a rebuild
// after a release is all the changelog needs. A failed fetch fails the build
// rather than publishing an empty or stale list.

export const REPO = "https://github.com/nuggocto/kelou";
const SOURCE = "https://raw.githubusercontent.com/nuggocto/kelou/shrek/CHANGELOG.md";

export interface Release {
  version: string;
  date: string;
  summary: string[]; // paragraphs, as HTML
  items: string[]; // list items, as HTML
}

let cached: Promise<Release[]> | null = null;

// Both pages need the list; fetch it once per build.
export function loadChangelog(): Promise<Release[]> {
  cached ??= fetchChangelog();
  return cached;
}

async function fetchChangelog(): Promise<Release[]> {
  const response = await fetch(SOURCE);
  if (!response.ok) {
    throw new Error(`Fetching ${SOURCE} failed: ${response.status} ${response.statusText}`);
  }
  const releases = parseChangelog(await response.text());
  if (releases.length === 0) throw new Error(`No releases found in ${SOURCE}`);
  return releases;
}

export function parseChangelog(markdown: string): Release[] {
  const releases: Release[] = [];
  for (const block of markdown.split(/^## /m).slice(1)) {
    const [heading, ...lines] = block.split("\n");
    const match = heading.match(/^(\d+\.\d+\.\d+)\s+-\s+(\d{4}-\d{2}-\d{2})/);
    if (!match) continue;

    const summary: string[] = [];
    const items: string[] = [];
    let paragraph: string[] = [];
    let item: string[] | null = null;
    const endParagraph = () => {
      if (paragraph.length) summary.push(inline(paragraph.join(" ")));
      paragraph = [];
    };
    const endItem = () => {
      if (item) items.push(inline(item.join(" ")));
      item = null;
    };

    for (const line of lines) {
      if (line.startsWith("- ")) {
        endParagraph();
        endItem();
        item = [line.slice(2).trim()];
      } else if (item && /^\s+\S/.test(line)) {
        item.push(line.trim());
      } else if (line.trim() === "") {
        endParagraph();
        endItem();
      } else {
        endItem();
        paragraph.push(line.trim());
      }
    }
    endParagraph();
    endItem();
    releases.push({ version: match[1], date: match[2], summary, items });
  }
  return releases;
}

function escape(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

// The changelog uses only `code` and **bold**.
function inline(text: string): string {
  return text
    .split(/(`[^`]+`)/)
    .map((part) =>
      part.startsWith("`") && part.endsWith("`") && part.length > 1
        ? `<code>${escape(part.slice(1, -1))}</code>`
        : escape(part).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>"),
    )
    .join("");
}

export function formatDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${d} ${months[m - 1]} ${y}`;
}
