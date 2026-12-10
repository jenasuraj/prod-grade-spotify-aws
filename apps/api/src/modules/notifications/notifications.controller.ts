import { Controller, Get, Patch, Req, Sse, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { AuthGuard, type AuthUser } from '../auth/auth.guard.js';
import { NotificationsService } from './notifications.service.js';

type AuthRequest = Request & { user: AuthUser };

@Controller('notifications')
@UseGuards(AuthGuard)
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  findMine(@Req() req: AuthRequest) {
    return this.notifications.findMine(req.user.id);
  }

  @Patch('read')
  markAllRead(@Req() req: AuthRequest) {
    return this.notifications.markAllRead(req.user.id);
  }

  // Server-sent events: the browser keeps this request open and gets each new notification on it
  @Sse('stream')
  stream(@Req() req: AuthRequest) {
    return this.notifications.stream(req.user.id);
  }
}
