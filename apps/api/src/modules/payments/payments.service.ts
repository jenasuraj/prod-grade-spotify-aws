import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../infra/prisma/prisma.service.js';
import { RazorpayService } from '../../infra/razorpay/razorpay.service.js';
import { RedisService } from '../../infra/redis/redis.service.js';
import { profileKey } from '../profile/profile.service.js';
import { VerifyPaymentDto } from './dto/verify-payment.dto.js';

// The price lives here, never in the request: the browser only says "I want Premium"
const PREMIUM_PRICE = 9900; // paise = ₹99

const CURRENCY = 'INR';

const ALREADY_PREMIUM = 'You already have Premium';

@Injectable()
export class PaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly razorpay: RazorpayService,
    private readonly redis: RedisService,
  ) {}

  /** Starts a Premium checkout: a Razorpay order the popup opens with, saved as 'created' */
  async createPremiumOrder(userId: number) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { premium: true },
    });
    if (user.premium) throw new ConflictException(ALREADY_PREMIUM);
    const order = await this.razorpay.orders.create({
      amount: PREMIUM_PRICE,
      currency: CURRENCY,
      receipt: `premium-${userId}-${Date.now()}`,
      notes: { userId: String(userId), plan: 'premium' },
    });
    await this.prisma.payment.create({
      data: { userId, orderId: order.id, amount: PREMIUM_PRICE, currency: CURRENCY },
    });
    return {
      orderId: order.id,
      amount: PREMIUM_PRICE,
      currency: CURRENCY,
      keyId: this.razorpay.keyId,
    };
  }

  /** Checks Razorpay's signature, then records the payment and turns Premium on */
  async verify(userId: number, { orderId, paymentId, signature }: VerifyPaymentDto) {
    const payment = await this.prisma.payment.findFirst({
      where: { orderId, userId },
      select: { status: true },
    });
    if (!payment) throw new NotFoundException('Payment not found');
    // A second call for the same payment (a retry, a double click) changes nothing
    if (payment.status === 'paid') return { premium: true };
    if (!this.razorpay.isGenuinePayment(orderId, paymentId, signature))
      throw new BadRequestException('This payment could not be verified');
    const [, user] = await this.prisma.$transaction([
      this.prisma.payment.update({
        where: { orderId },
        data: { status: 'paid', paymentId },
      }),
      this.prisma.user.update({
        where: { id: userId },
        data: { premium: true },
        select: { name: true },
      }),
    ]);
    // The cached profile still says free; dropping it shows the Premium look right away
    await this.redis.del(profileKey(user.name)).catch(() => null);
    return { premium: true };
  }

  /** Your payments, newest first */
  findMine(userId: number) {
    return this.prisma.payment.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        amount: true,
        currency: true,
        status: true,
        paymentId: true,
        createdAt: true,
      },
    });
  }
}
