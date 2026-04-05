import * as fs from 'fs';
import matter from 'gray-matter';
import { BlogPost } from './types';

const MARKDOWN_IMAGE_REGEX = /!\[[^\]]*]\(([^)\s]+)(?:\s+["'][^"']*["'])?\)/g;
const HTML_IMAGE_REGEX = /<img\s+[^>]*src=["']([^"']+)["'][^>]*>/gi;
const TABLE_SEPARATOR_CELL_REGEX = /^:?-{3,}:?$/;
const CODE_FENCE_REGEX = /^(```+|~~~+)/;

function normalizeTitle(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase();
}

function isRemoteAssetUrl(value: string): boolean {
  return /^(https?:)?\/\//i.test(value) || value.startsWith('data:');
}

function extractTitleFromContent(content: string): { title?: string; content: string } {
  const lines = content.split('\n');

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      continue;
    }

    const headingMatch = /^#\s+(.+?)\s*$/.exec(trimmed);
    if (!headingMatch) {
      return { content: content.trim() };
    }

    const remainingLines = [...lines.slice(0, i), ...lines.slice(i + 1)];
    while (remainingLines.length > 0 && !remainingLines[0].trim()) {
      remainingLines.shift();
    }

    return {
      title: headingMatch[1].trim(),
      content: remainingLines.join('\n').trim(),
    };
  }

  return { content: content.trim() };
}

function stripLeadingHeadingIfMatches(content: string, title: string): string {
  const lines = content.split('\n');

  for (let i = 0; i < lines.length; i += 1) {
    const trimmed = lines[i].trim();

    if (!trimmed) {
      continue;
    }

    const headingMatch = /^#\s+(.+?)\s*$/.exec(trimmed);
    if (!headingMatch) {
      return content.trim();
    }

    if (normalizeTitle(headingMatch[1]) !== normalizeTitle(title)) {
      return content.trim();
    }

    const remainingLines = [...lines.slice(0, i), ...lines.slice(i + 1)];
    while (remainingLines.length > 0 && !remainingLines[0].trim()) {
      remainingLines.shift();
    }

    return remainingLines.join('\n').trim();
  }

  return content.trim();
}

export function parseBlogPost(filePath: string): BlogPost {
  const fileContent = fs.readFileSync(filePath, 'utf-8');
  const { data, content } = matter(fileContent);
  const frontmatterTitle = typeof data.title === 'string' && data.title.trim() ? data.title.trim() : undefined;
  const fallback = extractTitleFromContent(content);
  const title = frontmatterTitle ?? fallback.title;

  if (!title) {
    throw new Error('Missing post title. Add frontmatter `title` or start the file with a `# Heading`.');
  }

  return {
    title,
    content: frontmatterTitle ? stripLeadingHeadingIfMatches(content, frontmatterTitle) : fallback.content,
    tags: Array.isArray(data.tags) ? data.tags as string[] : [],
    description: (data.description as string) || '',
    coverImage: data.cover_image as string | undefined,
    canonicalUrl: data.canonical_url as string | undefined,
  };
}

export function findNonRemoteImageReferences(content: string): string[] {
  const matches = new Set<string>();

  for (const regex of [MARKDOWN_IMAGE_REGEX, HTML_IMAGE_REGEX]) {
    regex.lastIndex = 0;

    let match: RegExpExecArray | null;
    while ((match = regex.exec(content)) !== null) {
      const reference = match[1]?.trim();
      if (reference && !isRemoteAssetUrl(reference)) {
        matches.add(reference);
      }
    }
  }

  return [...matches];
}

export function isRemoteImageReference(reference: string): boolean {
  return isRemoteAssetUrl(reference);
}

function splitMarkdownTableRow(line: string): string[] {
  const trimmed = line.trim();
  if (!trimmed.includes('|')) {
    return [];
  }

  let body = trimmed;
  if (body.startsWith('|')) {
    body = body.slice(1);
  }
  if (body.endsWith('|')) {
    body = body.slice(0, -1);
  }

  const cells: string[] = [];
  let current = '';
  let escaped = false;

  for (const char of body) {
    if (char === '|' && !escaped) {
      cells.push(current.trim());
      current = '';
      continue;
    }

    current += char;
    escaped = char === '\\' && !escaped;
    if (char !== '\\') {
      escaped = false;
    }
  }

  cells.push(current.trim());
  return cells;
}

function looksLikeMarkdownTableHeader(line: string): boolean {
  const cells = splitMarkdownTableRow(line);
  return cells.length > 1;
}

function looksLikeMarkdownTableSeparator(line: string, columnCount: number): boolean {
  const cells = splitMarkdownTableRow(line);
  return cells.length === columnCount && cells.every((cell) => TABLE_SEPARATOR_CELL_REGEX.test(cell));
}

function buildBasicMarkdownTableSeparator(columnCount: number): string {
  return `| ${Array.from({ length: columnCount }, () => '---').join(' | ')} |`;
}

export function prepareHashnodeContent(content: string): string {
  const lines = content.split('\n');
  const normalized: string[] = [];
  let activeFenceMarker: string | null = null;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const trimmed = line.trim();
    const fenceMatch = CODE_FENCE_REGEX.exec(trimmed);

    if (fenceMatch) {
      const marker = fenceMatch[1][0];
      if (activeFenceMarker === null) {
        activeFenceMarker = marker;
      } else if (activeFenceMarker === marker) {
        activeFenceMarker = null;
      }

      normalized.push(line);
      continue;
    }

    if (activeFenceMarker === null && i + 1 < lines.length && looksLikeMarkdownTableHeader(line)) {
      const columnCount = splitMarkdownTableRow(line).length;
      if (looksLikeMarkdownTableSeparator(lines[i + 1], columnCount)) {
        normalized.push(line);
        normalized.push(buildBasicMarkdownTableSeparator(columnCount));
        i += 1;
        continue;
      }
    }

    normalized.push(line);
  }

  return normalized.join('\n');
}
