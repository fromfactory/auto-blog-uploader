import axios from 'axios';
import { BlogPost, HashnodeConfig, PublishResult } from '../types';
import { prepareHashnodeContent } from '../markdown';

const HASHNODE_API = 'https://gql.hashnode.com/';

const PUBLISH_POST_MUTATION = `
  mutation PublishPost($input: PublishPostInput!) {
    publishPost(input: $input) {
      post {
        url
      }
    }
  }
`;

export class HashnodePublisher {
  async publish(post: BlogPost, config: HashnodeConfig): Promise<PublishResult> {
    try {
      const tags = post.tags.map((tag) => ({
        name: tag,
        slug: tag.toLowerCase().replace(/\s+/g, '-'),
      }));

      const input: Record<string, unknown> = {
        title: post.title,
        contentMarkdown: prepareHashnodeContent(post.content),
        publicationId: config.publicationId,
        tags,
        metaTags: {
          description: post.description,
        },
      };

      if (post.coverImage) {
        input.coverImageOptions = { coverImageURL: post.coverImage };
      }

      if (post.canonicalUrl) {
        input.originalArticleURL = post.canonicalUrl;
      }

      const response = await axios.post(
        HASHNODE_API,
        {
          query: PUBLISH_POST_MUTATION,
          variables: { input },
        },
        {
          headers: {
            Authorization: `Bearer ${config.token}`,
            'Content-Type': 'application/json',
          },
        }
      );

      const errors = response.data?.errors;
      if (errors && errors.length > 0) {
        return {
          platform: 'hashnode',
          success: false,
          error: errors[0].message,
        };
      }

      const url = response.data?.data?.publishPost?.post?.url;
      return {
        platform: 'hashnode',
        success: true,
        url,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return {
        platform: 'hashnode',
        success: false,
        error: message,
      };
    }
  }
}
