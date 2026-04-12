import { Body, Controller, Post, UseGuards, UsePipes } from '@nestjs/common';
import { JwtAuthGuard } from '@/common/jwt-auth.guard';
import { CurrentUser, type AuthenticatedUser } from '@/common/current-user.decorator';
import { UploadsService } from './uploads.service';
import { ZodValidationPipe } from '@/common/zod-validation.pipe';
import { presignUploadSchema, type PresignUploadDto } from './dto/presign.dto';
import { finalizeUploadSchema, type FinalizeUploadDto } from './dto/finalize-upload.dto';

@Controller('uploads')
@UseGuards(JwtAuthGuard)
export class UploadsController {
  constructor(private readonly uploadsService: UploadsService) {}

  @Post('presign')
  @UsePipes(new ZodValidationPipe(presignUploadSchema))
  presign(@CurrentUser() user: AuthenticatedUser, @Body() body: PresignUploadDto) {
    return this.uploadsService.presignUpload(user.id, body);
  }

  @Post('finalize')
  @UsePipes(new ZodValidationPipe(finalizeUploadSchema))
  finalize(@CurrentUser() user: AuthenticatedUser, @Body() body: FinalizeUploadDto) {
    return this.uploadsService.finalizeUpload(user.id, body);
  }
}
