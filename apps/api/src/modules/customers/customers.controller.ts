import {
  Controller,
  Get,
  Post,
  Param,
  Patch,
  Body,
  Delete,
  Query,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { CustomersService } from './customers.service';
import { UpdateCustomerDto } from './dto/update-customer.dto';
import { CreateInviteCustomerDto } from './dto/create-invite-customer.dto';
import { ImportCustomersDto } from './dto/import-customers.dto';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Role } from '@prisma/client';

@ApiTags('Customers')
@Roles(Role.ADMIN)
@Controller('customers')
export class CustomersController {
  constructor(private readonly customersService: CustomersService) {}

  @Get()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] List customers (paginated)' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'pageSize', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false, type: String })
  findAll(
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
    @Query('search') search?: string,
  ) {
    return this.customersService.findAll({
      page: page ? parseInt(page, 10) : undefined,
      pageSize: pageSize ? parseInt(pageSize, 10) : undefined,
      search,
    });
  }

  @Roles(Role.CUSTOMER)
  @Get('me')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: '[Customer] Get current customer profile' })
  @ApiResponse({ status: 200, description: 'Profile retrieved' })
  getMe(@CurrentUser('id') customerId: string) {
    return this.customersService.getProfile(customerId);
  }

  @Roles(Role.CUSTOMER)
  @Patch('me')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: '[Customer] Update current customer profile' })
  @ApiResponse({ status: 200, description: 'Profile updated' })
  updateMe(@CurrentUser('id') customerId: string, @Body() dto: UpdateCustomerDto) {
    return this.customersService.updateMe(customerId, dto);
  }

  @Get(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Get customer by ID' })
  findOne(@Param('id') id: string) {
    return this.customersService.findOne(id);
  }

  @Patch(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Update a customer' })
  @ApiResponse({ status: 200, description: 'Customer updated' })
  @ApiResponse({ status: 404, description: 'Customer not found' })
  update(@Param('id') id: string, @Body() dto: UpdateCustomerDto) {
    return this.customersService.update(id, dto);
  }

  @Post('invite')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: '[Admin] Create or invite customer and enroll in a course' })
  @ApiResponse({ status: 201, description: 'Customer invited and enrolled' })
  invite(
    @Body() dto: CreateInviteCustomerDto,
    @CurrentUser() adminUser: { id?: string; email?: string; name?: string },
  ) {
    return this.customersService.inviteCustomer(dto, adminUser);
  }

  @Post('import')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Bulk import customers and enroll in a course' })
  @ApiResponse({ status: 200, description: 'Customers imported and enrolled' })
  import(
    @Body() dto: ImportCustomersDto,
    @CurrentUser() adminUser: { id?: string; email?: string; name?: string },
  ) {
    return this.customersService.importCustomers(dto, adminUser);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Soft-delete a customer' })
  remove(@Param('id') id: string) {
    return this.customersService.remove(id);
  }
}
