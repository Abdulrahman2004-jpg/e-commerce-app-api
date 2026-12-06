import {
  DeleteObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  ObjectCannedACL,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { StorageEnum } from '../enum/multer.enum';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import { Upload } from '@aws-sdk/lib-storage';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { ConfigService } from '@nestjs/config';
import { BadRequestException, Injectable } from '@nestjs/common';

@Injectable()
export class S3Service {
  private client: S3Client;
  private mainFolderName = '';
  constructor(private readonly configService: ConfigService) {
    this.client = new S3Client({
      region: this.configService.get<string>('aws.region')!,
      credentials: {
        accessKeyId: this.configService.get<string>('aws.accessKeyId')!,
        secretAccessKey: this.configService.get<string>('aws.secretAccessKey')!,
      },
    });
    this.mainFolderName = this.configService.get<string>('aws.s3FolderName')!;
  }

  async uploadFile({
    file,
    store_type = StorageEnum.memory,
    path = 'General',
    ACL = ObjectCannedACL.private,
  }: {
    file: Express.Multer.File;
    store_type?: StorageEnum;
    path?: string;
    ACL?: ObjectCannedACL;
  }): Promise<string> {
    const command = new PutObjectCommand({
      Bucket: this.configService.get<string>('aws.bucketName')!,
      Key: `${this.mainFolderName}/${path}/${randomUUID()}__${file.originalname}`,
      Body:
        store_type === StorageEnum.memory
          ? file.buffer
          : fs.createReadStream(file.path),
      ContentType: file.mimetype,
      ACL,
    });

    if (!command.input.Key) {
      throw new BadRequestException('fail to upload file');
    }

    await this.client.send(command);
    return command.input.Key;
  }

  async uploadLargeFile({
    file,
    store_type = StorageEnum.disk,
    path = 'General',
    ACL = ObjectCannedACL.private,
  }: {
    file: Express.Multer.File;
    store_type?: StorageEnum;
    path?: string;
    ACL?: ObjectCannedACL;
  }): Promise<string> {
    const command = new Upload({
      client: this.client,
      params: {
        Bucket: this.configService.get<string>('aws.bucketName')!,
        Key: `${this.mainFolderName}/${path}/${randomUUID()}__${file.originalname}`,
        Body:
          store_type === StorageEnum.memory
            ? file.buffer
            : fs.createReadStream(file.path),
        ContentType: file.mimetype,
        ACL,
      },
    });
    command.on('httpUploadProgress', (progress) => {
      console.log(progress);
    });
    const result = await command.done();
    return result.Key!;
  }

  async uploadFiles({
    files,
    store_type = StorageEnum.disk,
    path = 'General',
    ACL = ObjectCannedACL.private,
    isLarge = false,
  }: {
    files: Express.Multer.File[];
    store_type?: StorageEnum;
    path?: string;
    ACL?: ObjectCannedACL;
    isLarge?: boolean;
  }) {
    let urls: string[] = [];
    if (isLarge) {
      urls = await Promise.all(
        files.map((file) => {
          return this.uploadLargeFile({ file, store_type, path, ACL });
        }),
      );
    } else {
      urls = await Promise.all(
        files.map((file) => {
          return this.uploadFile({ file, store_type, path, ACL });
        }),
      );
    }
    return urls;
  }

  async createPreSignedUrl({
    fileName,
    contentType,
    path,
    expiresIn = 60,
  }: {
    fileName: string;
    contentType: string;
    path?: string;
    expiresIn?: number;
  }) {
    const Key = `${this.mainFolderName}/${path}/${randomUUID()}__${fileName}`;
    const command = new PutObjectCommand({
      Bucket: this.configService.get<string>('aws.bucketName')!,
      Key,
      ContentType: contentType,
    });

    const url = await getSignedUrl(this.client, command, { expiresIn });
    return { url, key: Key };
  }

  async getFile({ key }: { key: string }) {
    const command = new GetObjectCommand({
      Bucket: this.configService.get<string>('aws.bucketName')!,
      Key: key,
    });
    return await this.client.send(command);
  }

  async getPreAssignedUrl({
    key,
    expiresIn = 60,
    download,
  }: {
    key: string;
    expiresIn?: number;
    download?: string | undefined;
  }) {
    const command = new GetObjectCommand({
      Bucket: this.configService.get<string>('aws.bucketName')!,
      Key: key,
      ResponseContentDisposition: download
        ? `attachment; filename="${key.split('/').pop()}"`
        : undefined,
    });
    const url = await getSignedUrl(this.client, command, { expiresIn });
    return url;
  }

  async getFiles(folderName: string) {
    const command = new ListObjectsV2Command({
      Bucket: this.configService.get<string>('aws.bucketName'),
      Prefix: `${this.mainFolderName}/${folderName}`,
    });

    return await this.client.send(command);
  }

  async checkFileExists(Key: string) {
    try {
      const command = new HeadObjectCommand({
        Bucket: this.configService.get<string>('aws.bucketName'),
        Key,
      });
      await this.client.send(command);
      return true;
    } catch (error: unknown) {
      if (error instanceof Error && error.name === 'NotFound') {
        return false;
      }
      throw error;
    }
  }

  async deleteFile(Key: string) {
    /**
     * Note: S3 DeleteObject is idempotent, meaning it returns a success response (204)
     * even if the file does not exist. We use HeadObject here to manually verify
     * existence so we can return a 404 error to the client if the file is missing.
     */
    const isExist = await this.checkFileExists(Key);

    if (!isExist)
      throw new BadRequestException('file not exist or already deleted');

    const command = new DeleteObjectCommand({
      Bucket: this.configService.get<string>('aws.bucketName'),
      Key,
    });

    return await this.client.send(command);
  }

  async deleteFiles(Keys: string[]) {
    const keyMapped = Keys.map((key) => ({ Key: key }));

    const command = new DeleteObjectsCommand({
      Bucket: this.configService.get<string>('aws.bucketName'),
      Delete: {
        Objects: keyMapped,
      },
    });

    return await this.client.send(command);
  }

  async deleteFolder(folderName: string) {
    const folderData = await this.getFiles(folderName);

    if (!folderData.Contents || folderData.Contents.length == 0) {
      throw new BadRequestException('no content found');
    }
    const data = folderData.Contents?.map((key) => {
      return key.Key;
    });

    return await this.deleteFiles(data as string[]);
  }
}
