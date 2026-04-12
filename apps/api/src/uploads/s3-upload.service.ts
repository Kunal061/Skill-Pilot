import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

@Injectable()
export class S3UploadService {
  private readonly s3Client: S3Client;
  private readonly region: string;
  private readonly bucket: string;

  constructor(private readonly configService: ConfigService) {
    this.region = this.configService.get<string>('AWS_REGION') || 'ap-south-1';
    this.bucket = this.configService.get<string>('S3_BUCKET') || 'skillpilot-s3-kunal-test';

    this.s3Client = new S3Client({
      region: this.region,
      credentials: {
        accessKeyId: this.configService.get<string>('AWS_ACCESS_KEY_ID') || '',
        secretAccessKey: this.configService.get<string>('AWS_SECRET_ACCESS_KEY') || '',
      },
    });
  }

  async createPresignedUploadUrl(params: { key: string; mimeType: string }) {
    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: params.key,
      ContentType: params.mimeType,
    });

    const uploadUrl = await getSignedUrl(this.s3Client, command, {
      expiresIn: 900,
    });

    return {
      uploadUrl,
      s3Key: params.key,
      publicUrl: this.getPublicUrl(params.key),
    };
  }

  async uploadJson(params: { key: string; payload: unknown }) {
    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: params.key,
      Body: JSON.stringify(params.payload),
      ContentType: 'application/json',
    });

    await this.s3Client.send(command);

    return this.getPublicUrl(params.key);
  }

  getPublicUrl(key: string) {
    return `https://${this.bucket}.s3.${this.region}.amazonaws.com/${encodeURIComponent(key).replace(/%2F/g, '/')}`;
  }
}
