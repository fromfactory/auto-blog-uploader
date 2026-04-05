#!/usr/bin/env node

import * as dotenv from 'dotenv';
import * as path from 'path';
dotenv.config({ path: path.join(process.cwd(), '.env') });

import { Command } from 'commander';
import { findNonRemoteImageReferences, isRemoteImageReference, parseBlogPost } from './markdown';
import { getHashnodeConfig, getDevtoConfig } from './config';
import { HashnodePublisher } from './publishers/hashnode';
import { DevtoPublisher } from './publishers/devto';

const program = new Command();

program
  .name('blog-publish')
  .description('Publish markdown blog posts to multiple platforms')
  .version('1.0.0');

program
  .command('publish <file>')
  .description('Publish a markdown file to configured platforms')
  .option('--hashnode', 'Publish to Hashnode only')
  .option('--devto', 'Publish to DEV Community only')
  .option('--dry-run', 'Parse and show what would be published without actually publishing')
  .action(async (file: string, options: { hashnode?: boolean; devto?: boolean; dryRun?: boolean }) => {
    const filePath = path.resolve(process.cwd(), file);

    let post;
    try {
      post = parseBlogPost(filePath);
    } catch (err) {
      console.error(`Error parsing ${file}: ${err instanceof Error ? err.message : String(err)}`);
      process.exit(1);
    }

    const hashnodeConfig = getHashnodeConfig();
    const devtoConfig = getDevtoConfig();

    const anyFlagSet = options.hashnode || options.devto;

    const publishToHashnode = anyFlagSet ? !!options.hashnode : hashnodeConfig.enabled;
    const publishToDevto = anyFlagSet ? !!options.devto : devtoConfig.enabled;

    const platforms: string[] = [];
    if (publishToHashnode) platforms.push('Hashnode');
    if (publishToDevto) platforms.push('DEV Community');

    if (platforms.length === 0) {
      console.error('No platforms configured or selected. Check your .env file or use --hashnode/--devto flags.');
      process.exit(1);
    }

    console.log(`\nPost: "${post.title}"`);
    console.log(`Tags: ${post.tags.join(', ') || '(none)'}`);
    if (post.description) console.log(`Description: ${post.description}`);
    if (post.canonicalUrl) console.log(`Canonical URL: ${post.canonicalUrl}`);

    const nonRemoteImages = findNonRemoteImageReferences(post.content);
    if (nonRemoteImages.length > 0) {
      console.warn('\nWarning: the post contains image paths that are not public URLs:');
      for (const imagePath of nonRemoteImages) {
        console.warn(`- ${imagePath}`);
      }
      console.warn('Hashnode and DEV Community cannot load local files from your machine. Use absolute https:// image URLs for inline images.');
    }

    if (post.coverImage && !isRemoteImageReference(post.coverImage)) {
      console.warn(`\nWarning: cover_image "${post.coverImage}" is not a public URL. Use an absolute https:// image URL.`);
    }

    console.log(`\nPublishing to: ${platforms.join(', ')}`);

    if (options.dryRun) {
      console.log('\n[dry-run] No posts were published.');
      return;
    }

    console.log('');

    let hashnodeUrl: string | undefined;

    // Publish to Hashnode first (primary source)
    if (publishToHashnode) {
      if (!hashnodeConfig.enabled) {
        console.error('Hashnode: missing HASHNODE_TOKEN or HASHNODE_PUBLICATION_ID in .env');
        process.exit(1);
      }
      const result = await new HashnodePublisher().publish(post, hashnodeConfig);
      if (result.success) {
        hashnodeUrl = result.url;
        console.log(`✓ ${result.platform}: ${result.url || 'published'}`);
      } else {
        console.error(`✗ ${result.platform}: ${result.error}`);
        process.exit(1);
      }
    }

    // Publish to DEV Community with Hashnode URL as canonical link
    if (publishToDevto) {
      if (!devtoConfig.enabled) {
        console.error('DEV Community: missing DEVTO_API_KEY in .env');
        process.exit(1);
      }
      // Use Hashnode URL as canonical to designate Hashnode as the primary source
      const devtoPost = hashnodeUrl ? { ...post, canonicalUrl: hashnodeUrl } : post;
      const result = await new DevtoPublisher().publish(devtoPost, devtoConfig);
      if (result.success) {
        console.log(`✓ ${result.platform}: ${result.url || 'published'}`);
      } else {
        console.error(`✗ ${result.platform}: ${result.error}`);
        process.exit(1);
      }
    }
  });

program.parse(process.argv);
