import {
  Controller,
  Post,
  Get,
  Delete,
  Body,
  Param,
  Query,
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
  ApiQuery,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { AuthService, RequestContext, SessionActor } from './auth.service';
import { SendOtpDto, VerifyOtpDto } from './dto/otp.dto';
import { CompleteRegistrationDto } from './dto/complete-registration.dto';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { SkipAudit } from '../../common/decorators/skip-audit.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { TrustedOriginGuard } from '../../common/guards/trusted-origin.guard';
import { RequestClientInfoService } from '../../common/services/request-client-info.service';

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly requestClientInfoService: RequestClientInfoService,
  ) {}

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('otp/send')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Send a 6-digit OTP to an email' })
  @ApiResponse({ status: 200, description: 'OTP sent successfully' })
  sendOtp(@Body() dto: SendOtpDto, @Req() request: Request) {
    return this.authService.sendOtp(dto, this.requestContext(request));
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('otp/verify')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify an OTP' })
  @ApiResponse({ status: 200, description: 'OTP verified successfully' })
  @ApiResponse({ status: 401, description: 'Invalid or expired OTP' })
  verifyOtp(@Body() dto: VerifyOtpDto, @Req() request: Request) {
    return this.authService.verifyOtp(dto, this.requestContext(request));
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
  async completeRegistration(
    @Body() dto: CompleteRegistrationDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    return this.withRefreshCookie(
      response,
      await this.authService.completeRegistration(dto, this.requestContext(request)),
    );
  }

  // Administrative sign-in is held to a tighter limit than the customer flow:
  // the population of legitimate admins is tiny, so a higher rate here would only
  // ever benefit an attacker.
  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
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
  @UseGuards(TrustedOriginGuard)
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Refresh access token' })
  @ApiResponse({ status: 200, description: 'Token refreshed successfully' })
  @ApiResponse({ status: 401, description: 'Invalid refresh token' })
  async refresh(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    const token = request.cookies?.refresh_token;
    const result = await this.authService.refresh(token, this.requestContext(request));
    return this.withRefreshCookie(response, result);
  }

  @UseGuards(JwtAuthGuard)
  @Post('logout')
  @SkipAudit()
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Log out and revoke the current session' })
  @ApiResponse({ status: 200, description: 'Logout successful' })
  async logout(
    @CurrentUser() user: SessionActor & { sessionId?: string },
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    response.clearCookie('refresh_token', this.refreshCookieOptions());
    return this.authService.logout(user.sessionId, user, this.requestContext(request));
  }

  @Roles(Role.ADMIN)
  @Get('sessions')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: '[Admin] List authentication sessions' })
  @ApiResponse({ status: 200, description: 'Sessions returned' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'pageSize', required: false, type: Number })
  @ApiQuery({ name: 'includeRevoked', required: false, type: Boolean })
  listSessions(
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
    @Query('includeRevoked') includeRevoked?: string,
  ) {
    return this.authService.listSessions({
      page: page ? parseInt(page, 10) : undefined,
      pageSize: pageSize ? parseInt(pageSize, 10) : undefined,
      includeRevoked: includeRevoked === 'true',
    });
  }

  @Roles(Role.ADMIN)
  @Delete('sessions/:id')
  @SkipAudit()
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: '[Admin] Revoke an authentication session' })
  @ApiResponse({ status: 200, description: 'Session revoked' })
  @ApiResponse({ status: 404, description: 'Session not found' })
  revokeSession(
    @Param('id') id: string,
    @CurrentUser() admin: SessionActor,
    @Req() request: Request,
  ) {
    return this.authService.revokeSessionAsAdmin(id, admin, this.requestContext(request));
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get the current authenticated profile' })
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
    return this.requestClientInfoService.info(request);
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
