export interface BlogPost {
  title: string;
  content: string;
  tags: string[];
  description: string;
  coverImage?: string;
  canonicalUrl?: string;
}

export interface PublisherConfig {
  enabled: boolean;
}

export interface HashnodeConfig extends PublisherConfig {
  token: string;
  publicationId: string;
}

export interface DevtoConfig extends PublisherConfig {
  apiKey: string;
}

export interface PublishResult {
  platform: string;
  success: boolean;
  url?: string;
  error?: string;
}
