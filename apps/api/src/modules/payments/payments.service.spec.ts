import { jest } from '@jest/globals';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../../infra/prisma/prisma.service.js';
import { RazorpayService } from '../../infra/razorpay/razorpay.service.js';
import { RedisService } from '../../infra/redis/redis.service.js';
import { PaymentsService } from './payments.service.js';

const proof = { orderId: 'order_1', paymentId: 'pay_1', signature: 'sig' };

describe('PaymentsService', () => {
  let service: PaymentsService;
  const users = {
    findUniqueOrThrow: jest.fn<(args: unknown) => Promise<{ premium: boolean }>>(),
    update: jest.fn<(args: unknown) => Promise<unknown>>(),
  };
  const payments = {
    create: jest.fn<(args: unknown) => Promise<unknown>>(),
    findFirst: jest.fn<(args: unknown) => Promise<{ status: string } | null>>(),
    update: jest.fn<(args: unknown) => Promise<unknown>>(),
    findMany: jest.fn<(args: unknown) => Promise<unknown[]>>(),
  };
  const transaction = jest.fn<(ops: unknown[]) => Promise<unknown[]>>();
  const redis = { del: jest.fn<(key: string) => Promise<number>>() };
  const razorpay = {
    keyId: 'rzp_test_key',
    orders: { create: jest.fn<(args: unknown) => Promise<{ id: string }>>() },
    isGenuinePayment: jest.fn<(orderId: string, paymentId: string, signature: string) => boolean>(),
  };

  beforeEach(async () => {
    jest.resetAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentsService,
        {
          provide: PrismaService,
          useValue: { user: users, payment: payments, $transaction: transaction },
        },
        { provide: RazorpayService, useValue: razorpay },
        { provide: RedisService, useValue: redis },
      ],
    }).compile();
    service = module.get(PaymentsService);
    transaction.mockResolvedValue([{}, { name: 'suraj' }]);
    redis.del.mockResolvedValue(1);
  });

  it('a checkout makes a ₹99 Razorpay order and saves it as created', async () => {
    users.findUniqueOrThrow.mockResolvedValue({ premium: false });
    razorpay.orders.create.mockResolvedValue({ id: 'order_1' });
    expect(await service.createPremiumOrder(7)).toEqual({
      orderId: 'order_1',
      amount: 9900,
      currency: 'INR',
      keyId: 'rzp_test_key',
    });
    expect(razorpay.orders.create).toHaveBeenCalledWith(
      expect.objectContaining({ amount: 9900, currency: 'INR' }),
    );
    expect(payments.create).toHaveBeenCalledWith({
      data: { userId: 7, orderId: 'order_1', amount: 9900, currency: 'INR' },
    });
  });

  it('someone who already has Premium is not charged again', async () => {
    users.findUniqueOrThrow.mockResolvedValue({ premium: true });
    await expect(service.createPremiumOrder(7)).rejects.toThrow(ConflictException);
    expect(razorpay.orders.create).not.toHaveBeenCalled();
  });

  it('a genuine payment is recorded as paid and turns Premium on, together', async () => {
    payments.findFirst.mockResolvedValue({ status: 'created' });
    razorpay.isGenuinePayment.mockReturnValue(true);
    expect(await service.verify(7, proof)).toEqual({ premium: true });
    expect(razorpay.isGenuinePayment).toHaveBeenCalledWith('order_1', 'pay_1', 'sig');
    expect(payments.update).toHaveBeenCalledWith({
      where: { orderId: 'order_1' },
      data: { status: 'paid', paymentId: 'pay_1' },
    });
    expect(users.update).toHaveBeenCalledWith({
      where: { id: 7 },
      data: { premium: true },
      select: { name: true },
    });
    expect(transaction).toHaveBeenCalledTimes(1);
    // The cached profile is dropped, so it shows Premium straight away
    expect(redis.del).toHaveBeenCalledWith('profile:suraj');
  });

  it('a made-up signature changes nothing', async () => {
    payments.findFirst.mockResolvedValue({ status: 'created' });
    razorpay.isGenuinePayment.mockReturnValue(false);
    await expect(service.verify(7, proof)).rejects.toThrow(BadRequestException);
    expect(transaction).not.toHaveBeenCalled();
  });

  it("someone else's order, or an unknown one, is not found", async () => {
    payments.findFirst.mockResolvedValue(null);
    await expect(service.verify(7, proof)).rejects.toThrow(NotFoundException);
    expect(payments.findFirst).toHaveBeenCalledWith({
      where: { orderId: 'order_1', userId: 7 },
      select: { status: true },
    });
  });

  it('verifying an already paid order again is a no-op', async () => {
    payments.findFirst.mockResolvedValue({ status: 'paid' });
    expect(await service.verify(7, proof)).toEqual({ premium: true });
    expect(razorpay.isGenuinePayment).not.toHaveBeenCalled();
    expect(transaction).not.toHaveBeenCalled();
  });
});
