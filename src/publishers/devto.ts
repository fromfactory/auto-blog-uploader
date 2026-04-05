import axios from 'axios';
import { BlogPost, DevtoConfig, PublishResult } from '../types';

export class DevtoPublisher {
  async publish(post: BlogPost, config: DevtoConfig): Promise<PublishResult> {
    try {
      const tags = post.tags.slice(0, 4);

      const response = await axios.post(
        'https://dev.to/api/articles',
        {
          article: {
            title: post.title,
            body_markdown: post.content,
            tags,
            description: post.description,
            canonical_url: post.canonicalUrl,
            cover_image: post.coverImage,
            published: true,
          },
        },
        {
          headers: {
            'api-key': config.apiKey,
            'Content-Type': 'application/json',
          },
        }
      );

      return {
        platform: 'devto',
        success: true,
        url: response.data.url,
      };
    } catch (error: unknown) {
      const message =
        axios.isAxiosError(error)
          ? error.response?.data?.error ?? error.message
          : error instanceof Error
          ? error.message
          : String(error);

      return {
        platform: 'devto',
        success: false,
        error: message,
      };
    }
  }
}
