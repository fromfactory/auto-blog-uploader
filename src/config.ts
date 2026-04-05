import * as dotenv from 'dotenv';
import { HashnodeConfig, DevtoConfig } from './types';

dotenv.config();

export function getHashnodeConfig(): HashnodeConfig {
  const token = process.env.HASHNODE_TOKEN || '';
  const publicationId = process.env.HASHNODE_PUBLICATION_ID || '';
  return {
    enabled: !!(token && publicationId),
    token,
    publicationId,
  };
}

export function getDevtoConfig(): DevtoConfig {
  const apiKey = process.env.DEVTO_API_KEY || '';
  return {
    enabled: !!apiKey,
    apiKey,
  };
}
