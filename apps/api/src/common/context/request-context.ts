import { Injectable, NestMiddleware } from '@nestjs/common';
import { AsyncLocalStorage } from 'async_hooks';
import { NextFunction, Request, Response } from 'express';
import { DeviceService } from '../services/device.service';
import { RequestClientInfoService } from '../services/request-client-info.service';

export interface RequestContextData {
  deviceId: string;
  ipAddress: string;
  userAgent?: string;
}

const storage = new AsyncLocalStorage<RequestContextData>();

/**
 * Per-request context (device, address, user agent) readable anywhere in the
 * call stack.
 *
 * Access rules need to know which device is asking, but the check belongs deep
 * inside EnrollmentAccessService — shared by videos, materials and Q&A — where
 * no request object is available. Threading a device argument through every
 * service and caller would spread one concern across dozens of signatures.
 * AsyncLocalStorage keeps the rule in one place instead.
 *
 * Every read is optional: anything outside an HTTP request (queue workers,
 * scheduled jobs, tests) simply sees no context and carries on.
 */
@Injectable()
export class RequestContextService {
  get(): RequestContextData | undefined {
    return storage.getStore();
  }

  /** Device for the current request, or undefined outside one. */
  deviceId(): string | undefined {
    return storage.getStore()?.deviceId;
  }

  run<T>(data: RequestContextData, callback: () => T): T {
    return storage.run(data, callback);
  }
}

/**
 * Populates the context and issues the device cookie. Registered for every
 * route so the id exists before any handler runs.
 */
@Injectable()
export class RequestContextMiddleware implements NestMiddleware {
  constructor(
    private readonly deviceService: DeviceService,
    private readonly requestClientInfoService: RequestClientInfoService,
  ) {}

  use(request: Request, response: Response, next: NextFunction) {
    const { ipAddress, userAgent } = this.requestClientInfoService.info(request);
    const deviceId = this.deviceService.resolve(request, response);

    storage.run({ deviceId, ipAddress, userAgent }, () => next());
  }
}
