import { Body, Controller, Get, HttpCode, HttpStatus, Post, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { AuthGuard, type AuthUser } from '../auth/auth.guard.js';
import { VerifyPaymentDto } from './dto/verify-payment.dto.js';
import { PaymentsService } from './payments.service.js';

type AuthRequest = Request & { user: AuthUser };

@Controller('payments')
@UseGuards(AuthGuard)
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Get()
  findMine(@Req() req: AuthRequest) {
    return this.payments.findMine(req.user.id);
  }

  // Step 1: the order the Razorpay popup opens with
  @Post('orders')
  createOrder(@Req() req: AuthRequest) {
    return this.payments.createPremiumOrder(req.user.id);
  }

  // Step 2: the popup's result, checked against Razorpay's signature before anything changes
  @Post('verify')
  @HttpCode(HttpStatus.OK)
  verify(@Req() req: AuthRequest, @Body() dto: VerifyPaymentDto) {
    return this.payments.verify(req.user.id, dto);
  }
}
