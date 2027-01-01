import { Body, Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import { ContactDetailsService } from '../../common/services/contact-details.service';
import { ValidateContactDto } from './dto/validate-contact.dto';

/**
 * The country list is genuinely public — registration and checkout need it
 * before anyone has signed in.
 *
 * It lives in its own controller rather than on CustomersController because
 * that class carries `@Roles(Role.ADMIN)`, and a class-level role still applies
 * to a `@Public()` handler: `@Public()` only skips authentication, so the roles
 * guard would still reject an anonymous caller. This mirrors how public
 * certificate verification is already separated from the admin certificates
 * controller.
 */
@ApiTags('Customers')
@Controller('customers')
export class CountriesController {
  constructor(private readonly contactDetailsService: ContactDetailsService) {}

  @Public()
  @Get('countries')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List supported countries and dialling codes' })
  @ApiResponse({ status: 200, description: 'Countries returned' })
  findAll() {
    return this.contactDetailsService.supportedCountries();
  }

  @Public()
  @Post('validate-contact')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Validate a WhatsApp contact number for a country' })
  @ApiResponse({ status: 200, description: 'Contact number is valid' })
  @ApiResponse({ status: 400, description: 'Invalid country or WhatsApp number' })
  validateContact(@Body() dto: ValidateContactDto) {
    const contact = this.contactDetailsService.normalise(dto.mobile, dto.country);
    return {
      valid: true,
      ...contact,
    };
  }
}
