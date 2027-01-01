import { ExecutionContext, ForbiddenException, ValidationPipe } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@prisma/client';
import { RolesGuard } from '../../common/guards/roles.guard';
import { SetStreamPlaybackDto } from './dto/set-stream-playback.dto';
import { RecordedVideosController } from './recorded-videos.controller';

describe('RecordedVideosController Stream Security & Validation', () => {
  const validationPipe = new ValidationPipe({
    whitelist: true,
    transform: true,
    forbidNonWhitelisted: true,
  });

  it('validates SetStreamPlaybackDto strictly with @IsBoolean()', async () => {
    const metadata = { type: 'body' as const, metatype: SetStreamPlaybackDto, data: '' };

    await expect(validationPipe.transform({ enabled: true }, metadata)).resolves.toEqual({
      enabled: true,
    });
    await expect(validationPipe.transform({ enabled: false }, metadata)).resolves.toEqual({
      enabled: false,
    });
    await expect(validationPipe.transform({ enabled: 'false' }, metadata)).rejects.toThrow();
    await expect(validationPipe.transform({}, metadata)).rejects.toThrow();
  });

  it('requires Role.ADMIN on all Stream copy, sync, and playback-toggle endpoints', () => {
    const reflector = new Reflector();
    const guard = new RolesGuard(reflector);

    const adminOnlyMethods: Array<keyof RecordedVideosController> = [
      'copyToStream',
      'syncStreamStatus',
      'setStreamPlayback',
    ];

    for (const method of adminOnlyMethods) {
      const handler = RecordedVideosController.prototype[method];
      const roles = reflector.get<Role[]>('roles', handler);
      expect(roles).toEqual([Role.ADMIN]);

      const makeContext = (role: Role) =>
        ({
          getHandler: () => handler,
          getClass: () => RecordedVideosController,
          switchToHttp: () => ({
            getRequest: () => ({ user: { id: 'user-1', role } }),
          }),
        }) as unknown as ExecutionContext;

      expect(() => guard.canActivate(makeContext(Role.CUSTOMER))).toThrow(ForbiddenException);
      expect(guard.canActivate(makeContext(Role.ADMIN))).toBe(true);
    }
  });
});
