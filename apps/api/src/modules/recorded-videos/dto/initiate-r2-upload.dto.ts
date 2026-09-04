import { IsBoolean, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength } from 'class-validator';
export class InitiateR2UploadDto {
  @IsUUID() courseId: string;
  @IsString() @MinLength(2) @MaxLength(200) title: string;
  @IsString() @MaxLength(200) filename: string;
  @IsString() mimeType: string;
  @IsInt() @Min(1) @Max(500 * 1024 * 1024) fileSize: number;
  @IsOptional() @IsString() @MaxLength(200) moduleName?: string;
  @IsOptional() @IsString() @MaxLength(20) duration?: string;
  @IsOptional() @IsInt() @Min(0) order?: number;
  @IsOptional() @IsBoolean() isFree?: boolean;
}
