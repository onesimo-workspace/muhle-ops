/**
 * Azure Blob Storage Service
 * 
 * Replaces Supabase storage with Azure Blob Storage
 * Handles file uploads, downloads, and signed URL generation
 */

import { BlobServiceClient, ContainerClient, generateBlobSASUrl, BlobSASPermissions } from '@azure/storage-blob';

interface StorageConfig {
  accountName: string;
  accountKey: string;
  containerName: string;
}

interface UploadResult {
  path: string;
  error: string | null;
  url?: string;
}

class AzureBlobStorageService {
  private blobServiceClient: BlobServiceClient | null = null;
  private containerClient: ContainerClient | null = null;
  private config: StorageConfig;

  constructor(config: StorageConfig) {
    this.config = config;
    this.initializeClient();
  }

  private initializeClient() {
    try {
      const connectionString = `DefaultEndpointsProtocol=https;AccountName=${this.config.accountName};AccountKey=${this.config.accountKey};EndpointSuffix=core.windows.net`;
      this.blobServiceClient = BlobServiceClient.fromConnectionString(connectionString);
      this.containerClient = this.blobServiceClient.getContainerClient(this.config.containerName);
    } catch (error) {
      console.error('Failed to initialize Azure Blob Storage:', error);
    }
  }

  /**
   * Upload a file to Azure Blob Storage
   * @param file - File object to upload
   * @param folder - Folder path within container
   * @returns Upload result with path or error
   */
  async uploadFile(file: File, folder: string): Promise<UploadResult> {
    if (!this.containerClient) {
      return { path: '', error: 'Storage client not initialized' };
    }

    try {
      const ext = file.name.split('.').pop();
      const fileName = `${folder}/${this.generateUUID()}.${ext}`;
      const blockBlobClient = this.containerClient.getBlockBlobClient(fileName);

      // Convert File to ArrayBuffer
      const arrayBuffer = await file.arrayBuffer();

      // Upload with metadata
      await blockBlobClient.upload(arrayBuffer, arrayBuffer.byteLength, {
        blobHTTPHeaders: {
          blobContentType: file.type,
          blobCacheControl: '3600',
        },
        metadata: {
          originalName: file.name,
          uploadedAt: new Date().toISOString(),
        },
      });

      return { path: fileName, error: null };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('Upload failed:', errorMessage);
      return { path: '', error: errorMessage };
    }
  }

  /**
   * Get a public URL for a blob (if container is public)
   * For private containers, use getSignedUrl() instead
   * @param path - Blob path
   * @returns Public URL
   */
  getPublicUrl(path: string): string {
    if (!this.containerClient) {
      return '';
    }
    return `${this.containerClient.getContainerClient(this.config.containerName).url}/${path}`;
  }

  /**
   * Generate a signed URL with expiration
   * Allows temporary access to private blobs
   * @param path - Blob path
   * @param expiryMinutes - URL expiry time in minutes (default: 60)
   * @returns Signed URL or null on error
   */
  async getSignedUrl(path: string, expiryMinutes: number = 60): Promise<string | null> {
    if (!this.blobServiceClient || !this.containerClient) {
      console.error('Storage client not initialized');
      return null;
    }

    try {
      const blobClient = this.containerClient.getBlockBlobClient(path);
      
      // Calculate expiration time
      const now = new Date();
      const expiry = new Date(now.getTime() + expiryMinutes * 60 * 1000);

      // Generate SAS URL
      const sasUrl = await generateBlobSASUrl(
        this.config.accountName,
        this.config.containerName,
        path,
        new BlobSASPermissions({ read: true }),
        expiry,
        {
          protocol: 'https',
          startsOn: now,
        }
      );

      return sasUrl;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('Failed to generate signed URL:', errorMessage);
      return null;
    }
  }

  /**
   * Download a file by opening it in a new window
   * Uses signed URL for private containers
   * @param path - Blob path
   */
  async downloadFile(path: string): Promise<void> {
    try {
      const url = await this.getSignedUrl(path);
      if (url) {
        window.open(url, '_blank');
      } else {
        console.error('Failed to generate download URL');
      }
    } catch (error) {
      console.error('Download failed:', error);
    }
  }

  /**
   * Delete a file from Azure Blob Storage
   * Requires admin/manager role
   * @param path - Blob path
   * @returns true if successful, false otherwise
   */
  async deleteFile(path: string): Promise<boolean> {
    if (!this.containerClient) {
      return false;
    }

    try {
      const blobClient = this.containerClient.getBlockBlobClient(path);
      await blobClient.delete();
      return true;
    } catch (error) {
      console.error('Delete failed:', error);
      return false;
    }
  }

  /**
   * List all blobs in a folder
   * @param folder - Folder path
   * @returns Array of blob names
   */
  async listFiles(folder: string): Promise<string[]> {
    if (!this.containerClient) {
      return [];
    }

    try {
      const blobs: string[] = [];
      const prefix = `${folder}/`;

      for await (const blob of this.containerClient.listBlobsByHierarchy('/')) {
        if (blob.name.startsWith(prefix)) {
          blobs.push(blob.name);
        }
      }

      return blobs;
    } catch (error) {
      console.error('List failed:', error);
      return [];
    }
  }

  /**
   * Generate a UUID for file naming
   * @returns UUID string
   */
  private generateUUID(): string {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }
}

// Initialize service with config from environment
const storageConfig: StorageConfig = {
  accountName: import.meta.env.VITE_AZURE_STORAGE_ACCOUNT || '',
  accountKey: import.meta.env.VITE_AZURE_STORAGE_KEY || '',
  containerName: import.meta.env.VITE_AZURE_STORAGE_CONTAINER || 'documents',
};

export const azureStorageService = new AzureBlobStorageService(storageConfig);

/**
 * Wrapper functions to maintain compatibility with existing code
 * These functions can gradually replace the Supabase storage calls
 */

export async function uploadFile(file: File, folder: string): Promise<{ path: string; error: string | null }> {
  return azureStorageService.uploadFile(file, folder);
}

export function getFileUrl(path: string): string {
  return azureStorageService.getPublicUrl(path);
}

export async function getSignedUrl(path: string): Promise<string | null> {
  return azureStorageService.getSignedUrl(path, 60);
}

export async function downloadFile(path: string): Promise<void> {
  return azureStorageService.downloadFile(path);
}

export async function deleteFile(path: string): Promise<boolean> {
  return azureStorageService.deleteFile(path);
}

export async function listFiles(folder: string): Promise<string[]> {
  return azureStorageService.listFiles(folder);
}
