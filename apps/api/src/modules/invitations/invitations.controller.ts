import {
  Controller,
  Get,
  Post,
  Param,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { InvitationsService } from './invitations.service';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('Invitations')
@Controller('invitations')
export class InvitationsController {
  constructor(private readonly invitationsService: InvitationsService) {}

  @Public()
  @Get(':token')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get invitation details by token' })
  @ApiResponse({ status: 200, description: 'Invitation details retrieved' })
  @ApiResponse({ status: 404, description: 'Invitation not found or invalid' })
  getInvitation(@Param('token') token: string) {
    return this.invitationsService.getInvitationByToken(token);
  }

  @Roles(Role.CUSTOMER)
  @Post(':token/accept')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Accept invitation (grants free access or generates Razorpay order)' })
  @ApiResponse({ status: 200, description: 'Invitation accepted or checkout order generated' })
  @ApiResponse({ status: 403, description: 'Forbidden: authenticated customer does not match invited email' })
  acceptInvitation(
    @Param('token') token: string,
    @CurrentUser() currentUser: { id: string; email: string; name?: string },
  ) {
    return this.invitationsService.acceptInvitation(token, currentUser);
  }
}
