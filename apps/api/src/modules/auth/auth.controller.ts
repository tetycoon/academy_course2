import {
  Controller,
  Post,
  Get,
  Body,
  HttpCode,
  HttpStatus,
  UseGuards,
  Req,
  Res,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { Throttle } from '@nestjs/throttler';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { AuthService, RequestContext } from './auth.service';
import { SendOtpDto, VerifyOtpDto } from './dto/otp.dto';
import { CompleteRegistrationDto } from './dto/complete-registration.dto';
import { Public } from '../../common/decorators/public.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('otp/send')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Send a 6-digit OTP to an email' })
  @ApiResponse({ status: 200, description: 'OTP sent successfully' })
  sendOtp(@Body() dto: SendOtpDto) {
    return this.authService.sendOtp(dto);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('otp/verify')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify an OTP' })
  @ApiResponse({ status: 200, description: 'OTP verified successfully' })
  @ApiResponse({ status: 401, description: 'Invalid or expired OTP' })
  verifyOtp(@Body() dto: VerifyOtpDto) {
    return this.authService.verifyOtp(dto);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('verify-otp')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify OTP and log in a customer' })
  @ApiResponse({ status: 200, description: 'Customer logged in successfully' })
  @ApiResponse({ status: 401, description: 'Invalid OTP or no account found' })
  async verifyOtpAndLogin(
    @Body() dto: VerifyOtpDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    return this.withRefreshCookie(
      response,
      await this.authService.verifyOtpAndLogin(dto, this.requestContext(request)),
    );
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('registration/complete')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify OTP and save customer product interest' })
  async completeRegistration(@Body() dto: CompleteRegistrationDto, @Res({ passthrough: true }) response: Response) {
    return this.withRefreshCookie(response, await this.authService.completeRegistration(dto));
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('admin/verify-otp')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify OTP and log in an admin' })
  @ApiResponse({ status: 200, description: 'Admin logged in successfully' })
  @ApiResponse({ status: 401, description: 'Invalid OTP or not an admin email' })
  async adminVerifyOtpAndLogin(
    @Body() dto: VerifyOtpDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    return this.withRefreshCookie(
      response,
      await this.authService.adminLoginWithOtp(dto, this.requestContext(request)),
    );
  }

  @Public()
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Refresh access token' })
  @ApiResponse({ status: 200, description: 'Token refreshed successfully' })
  @ApiResponse({ status: 401, description: 'Invalid refresh token' })
  async refresh(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    const token = request.cookies?.refresh_token;
    const result = await this.authService.refresh(token);
    return this.withRefreshCookie(response, result);
  }

  @UseGuards(JwtAuthGuard)
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Logout (client-side token discard)' })
  @ApiResponse({ status: 200, description: 'Logout successful' })
  async logout(
    @CurrentUser() user: { id: string; email: string; name: string; role: Role; sessionId?: string },
    @Res({ passthrough: true }) response: Response,
  ) {
    response.clearCookie('refresh_token', this.refreshCookieOptions());
    return this.authService.logout(user.sessionId, user);
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get current admin profile' })
  @ApiResponse({ status: 200, description: 'Profile retrieved successfully' })
  getProfile(@CurrentUser() admin: { id: string; email: string; name: string; role: string }) {
    return admin;
  }

  private withRefreshCookie(response: Response, result: { refreshToken: string; refreshExpiresAt?: Date; [key: string]: unknown }) {
    response.cookie('refresh_token', result.refreshToken, { ...this.refreshCookieOptions(), expires: result.refreshExpiresAt });
    const body: Record<string, unknown> = { ...result };
    delete body.refreshToken;
    delete body.refreshExpiresAt;
    return body;
  }

  private requestContext(request: Request): RequestContext {
    return {
      ipAddress: request.ip ?? request.socket?.remoteAddress,
      userAgent: request.headers?.['user-agent'],
    };
  }

  private refreshCookieOptions() {
    return {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict' as const,
      path: '/api/auth/refresh',
    };
  }
}
