# auto-blog-uploader

CLI tool to publish markdown blog posts to multiple platforms simultaneously: Hashnode and DEV Community.

## Installation

```bash
pnpm install
pnpm run build
```

To use globally:

```bash
pnpm link
```

## Configuration

Copy `.env.example` to `.env` and fill in your API credentials:

```bash
cp .env.example .env
```

Required environment variables:

| Variable | Platform | Description |
|---|---|---|
| `HASHNODE_TOKEN` | Hashnode | Personal access token from hashnode.com/settings/developer |
| `HASHNODE_PUBLICATION_ID` | Hashnode | Publication ID from your publication settings |
| `DEVTO_API_KEY` | DEV Community | API key from dev.to/settings/extensions |

You only need to set the variables for the platforms you want to publish to.

## Usage

### Publish to all configured platforms

```bash
blog-publish publish my-post.md
```
Not globally
```bash
node dist/index.js publish my-post.md
```

### Publish to a specific platform

```bash
blog-publish publish my-post.md --hashnode
blog-publish publish my-post.md --devto
```

### Publishing workflow

Hashnode is the primary source. When publishing to both platforms, DEV Community automatically receives Hashnode's published URL as the canonical link.

Medium is not included in the automated workflow. To cross-post to Medium, import your article manually from Hashnode and set the canonical URL to the Hashnode article.

### Dry run (preview without publishing)

```bash
blog-publish publish my-post.md --dry-run
```

### During development (without building)

```bash
pnpm run dev -- publish my-post.md
```

## Frontmatter

Your markdown file can include a YAML frontmatter block at the top:

```markdown
---
title: My Blog Post Title
description: A short description of the post
tags:
  - typescript
  - nodejs
  - tutorial
cover_image: https://example.com/cover.png
canonical_url: https://myblog.com/my-post
---

Post content goes here...
```

If `title` is omitted from frontmatter, the CLI will fall back to the first top-level markdown heading (`# My Title`) and remove that heading from the published body to avoid a duplicated title.

If a YAML value contains special characters such as `:`, wrap it in quotes, for example `title: "My Title: With a Colon"`.

### Supported fields

| Field | Required | Description |
|---|---|---|
| `title` | Recommended | Post title. If omitted, the first `# Heading` in the markdown body is used instead. If the title contains `:`, quote it. |
| `tags` | No | Array of tags (Medium: max 5, DEV: max 4) |
| `description` | No | Short post description / subtitle |
| `cover_image` | No | URL to a cover image |
| `canonical_url` | No | Original URL if cross-posting. When publishing to both Hashnode and DEV Community, Hashnode's URL is automatically used as the canonical link for DEV Community. |

### Inline images

Inline markdown images inside the article body must use public URLs, for example:

```markdown
![Architecture Diagram](https://example.com/images/diagram.png)
```

Local paths such as `![Diagram](./diagram.png)` or `![Diagram](head.png)` are published as-is and will not load on Hashnode or DEV Community because those platforms cannot access files on your machine.
